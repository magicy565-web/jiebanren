// Narrow OpenAI-compatible adapter for local, small-context inference.
// No scripted content. The actual configured soul and task go to the model.
import {createServer} from 'node:http'
import {once} from 'node:events'
import {objectSchema as obj,stringSchema as str} from './dialogue.mjs'
const array=(items,minItems,maxItems)=>({type:'array',items,minItems,maxItems})
const person=obj({name:str,title:str,responsibilities:array(str,1,3),style:str,personality:str,habits:str})
const unit=obj({name:str,scope:str,purpose:str,agents:array(person,1,2)})
const optional={type:'string'}
const line=obj({name:str,region:optional,brand:optional,mode:str,memo:optional,departments:array(unit,1,3)})
const organization=obj({businesses:array(line,1,3),shared_departments:array(unit,0,2)})
const introduction=obj({greeting:str,result:obj({kind:{type:'string',enum:['checklist','steps','draft']},
  title:str,items:array(str,2,4),next_step:str})})
function asText(content){
  if(typeof content==='string')return content
  return Array.isArray(content)?content.map(x=>typeof x==='string'?x:x?.text||'').join('\n'):''
}
export async function localModelGateway({generate,model}){
  let current=null
  const server=createServer(async(req,res)=>{
    const send=(code,body)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body))}
    try{
      if(req.headers.origin||req.headers.host!=='127.0.0.1:'+server.address().port)return send(403,{})
      if(req.method==='GET'&&req.url==='/v1/models')return send(200,{data:[{id:model,object:'model'}]})
      if(req.url!=='/v1/chat/completions'||req.method!=='POST')return send(404,{})
      const chunks=[]
      let size=0
      for await(const part of req){size+=part.length;if(size>1048576)return send(413,{});chunks.push(part)}
      const input=JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const last=asText(input.messages.findLast(m=>m.role==='user')?.content)
      if(!last||input.model!==model)return send(400,{})
      const active=current&&last.includes(current.text)?current:null
      let messages,schema,max=700
      if(active){
        const {soul,text}=active
        if(text.startsWith('请为这位经营者')){schema=organization;max=2200}
        else if(text.startsWith('你刚加入这个团队'))schema=introduction
        messages=[{role:'system',content:soul},{role:'user',content:text}]
      }else{
        // Native OpenMausBot conversations must not inherit another bot's task.
        messages=input.messages.filter(m=>['system','assistant','user'].includes(m.role))
          .slice(-7).map(m=>({role:m.role,content:asText(m.content).slice(-1800)})).filter(m=>m.content)
      }
      const content=await generate(messages,{schema,max,timeout:255000,temperature:0.14})
      if(!input.stream)return send(200,{model,choices:[{index:0,message:{role:'assistant',content},finish_reason:'stop'}]})
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'})
      res.end('data: '+JSON.stringify({model,choices:[{index:0,delta:{content},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n')
    }catch{if(!res.headersSent)send(502,{error:{message:'本机模型没有返回有效内容'}});else res.end()}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return {
    url:'http://127.0.0.1:'+server.address().port+'/v1',
    wrap(cli){
      const turn=cli.turn.bind(cli)
      cli.turn=async args=>{
        const bot=await cli.run(['bots','get',args.botId],{token:args.token})
        if(!bot.soul||bot.id!==args.botId||current)throw Error('Local profile not available')
        current={soul:bot.soul,text:args.text}
        try{return await turn(args)}finally{current=null}
      }
      return cli
    },
    close(){server.close();server.closeAllConnections()}
  }
}
