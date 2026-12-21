// Optional, stateless first conversation. No tenant/session secrets or company
// ledger are available to this process. It cannot create an account or a team.
import {createServer} from 'node:http'
import {timingSafeEqual} from 'node:crypto'

export const objectSchema=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
export const stringSchema={type:'string',minLength:1}
const dialogueCardSchema=(label,detail)=>({type:'object',properties:{[label]:{type:'string',minLength:1,maxLength:36},[detail]:{type:'string',minLength:1,maxLength:200}},required:[label,detail],additionalProperties:false})
const answerSchema=objectSchema({reply:stringSchema,ready:{type:'boolean'},goal:{type:'string',maxLength:12000},suggestions:{type:'array',maxItems:3,items:dialogueCardSchema('title','prompt')},preview:{type:'array',maxItems:3,items:dialogueCardSchema('name','task')}})
const cardLink=/\[[^\]]*\]\s*(?:\(|\[)|^\s*\[[^\]]+\]:\s*\S|<(?:[a-z][a-z0-9+.-]*:|a\s|[^<>\s]+@)/im
const sensitive=/omb_(sess|pair|install|token)_|bearer\s+\S+|\bsk-[a-zA-Z0-9_-]{16,}|(?:^|[^\w-])(?:[A-HJ-NP-Z2-9]{4}-){2}[A-HJ-NP-Z2-9]{4}(?![\w-])/i
const greeting=/^(?:[嗨哈喽嘿啊哎呀嗯哦好在吗呢你您早安晚上午大老板亲测试哈囉 ]{1,8}|[hH][eEaAiIuU]+[Ll]*[Oo]*|[hH][iIyY]+|hey|test|在不在|打个招呼|你好啊|你是谁|你叫什么|你能干什么|能做什么|[hH][eE]+[lL]+[oO]*)[?!？！。，、.，\s~～]*$/iu
const company=/(?:^|[，。,\n\s]|我们是|公司叫|我叫|来自|我的公司是|我是)([\u3400-\u9fffA-Za-z0-9（）()·&]{2,65}(?:有限公司|集团公司|股份公司|有限责任公司|贸易公司|公司))(?=$|[，。,、!?！？\s])/u
function literalFacts(lines){
  let enterprise='',alias=''
  const business=[]
  for(const sentence of lines){
    const value=sentence.trim()
    if(greeting.test(value))continue
    const name=value.replace(/^(?:我们是|公司叫|我叫|来自|我的公司是|我是)/,'').match(company)?.[1]
    if(name)enterprise=name
    if(name&&value.endsWith(name)&&value.length-name.length<=6)continue
    const user=value.match(/^(?:请?叫我|称呼我|我姓|我叫)([^，,。！？\s]{1,14})(?:[，,。！？]|$)/u)?.[1]
    if(user&&!user.endsWith('公司')){alias=user;if(value.endsWith(user))continue}
    business.push(value)
  }
  return {enterprise,alias,business}
}
export function checkMessages(messages){
  if(!Array.isArray(messages)||!messages.length||messages.length>16||messages.at(-1)?.role!=='user')throw Error('messages')
  let length=0
  for(const m of messages){
    if(!['assistant','user'].includes(m?.role)||typeof m.content!=='string'||!m.content.trim()||m.content.length>4000||
        sensitive.test(m.content)||m.content.includes('\0'))throw Error('messages')
    length+=m.content.length
  }
  if(length>12000)throw Error('messages')
}
function validateCards(value,label,detail,maxItems=3){
  if(value===undefined)return undefined
  if(!Array.isArray(value)||value.length>maxItems)throw Error('Invalid cards')
  return value.map(row=>{
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==2||!Object.hasOwn(row,label)||!Object.hasOwn(row,detail))throw Error('Invalid cards')
    const head=row[label],body=row[detail]
    if(typeof head!=='string'||typeof body!=='string'||!head.trim()||!body.trim()||[...head].length>36||[...body].length>200||sensitive.test(head)||sensitive.test(body)||cardLink.test(head)||cardLink.test(body))throw Error('Invalid cards')
    return {[label]:head.trim(),[detail]:body.trim()}
  })
}
function parseStructuredAnswer(value){
  if(typeof value!=='string')throw Error('Invalid model answer')
  const text=value.trim()
  // Providers sometimes wrap a valid JSON response in one markdown fence even
  // when the prompt asks for JSON only. Accept that exact wrapper and reject
  // any prose before or after it so schema checks remain authoritative.
  const fenced=text.match(/^```(?:json)?[ \t]*\r?\n?([\s\S]*?)\r?\n?```$/i)
  const source=fenced?fenced[1].trim():text
  try{return JSON.parse(source)}catch{throw Error('Invalid model answer')}
}
export function modelClient({baseUrl,model,apiKey='',loopbackOnly=true,fetchImpl=globalThis.fetch,jsonSchema=true,omitTemperature=false}){
  const origin=new URL(baseUrl)
  const local=['127.0.0.1','[::1]','localhost'].includes(origin.hostname)
  if(origin.username||origin.password||origin.search||origin.hash||!model||
     (loopbackOnly?!local:!local&&origin.protocol!=='https:')||!['http:','https:'].includes(origin.protocol)||typeof fetchImpl!=='function')
    throw Error('Invalid model endpoint')
  const endpoint=origin.href.replace(/\/$/,'')+'/chat/completions'
  return async (messages,{schema,max=384,timeout=95000,temperature=0.15}={})=>{
    let inputMessages=messages
    const params={model,max_tokens:max,stream:false}
    if(!omitTemperature)params.temperature=temperature
    if(schema&&jsonSchema)params.response_format={type:'json_schema',json_schema:{name:'answer',strict:true,schema}}
    else if(schema){inputMessages=messages.map(message=>({...message}));const system=inputMessages.findIndex(message=>message.role==='system');const instruction='只返回符合以下 JSON Schema 的 JSON 对象，不要 Markdown 或额外文字。\n'+JSON.stringify(schema);if(system>=0)inputMessages[system].content+='\n\n'+instruction;else inputMessages.unshift({role:'system',content:instruction})}
    params.messages=inputMessages
    const res=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
      headers:{'content-type':'application/json',...(apiKey?{authorization:'Bearer '+apiKey}:{})},body:JSON.stringify(params)})
    if(!res.ok)throw Error('Model status '+res.status)
    const raw=await res.text();if(raw.length>262144)throw Error('Invalid model answer')
    let result;try{result=JSON.parse(raw)}catch{throw Error('Invalid model answer')}
    const output=result.choices?.[0]?.message?.content?.trim()
    if(!output||sensitive.test(output)||result.choices[0].finish_reason==='length')throw Error('Invalid model answer')
    return output
  }
}
export async function converse(messages,{generate,model}){
  checkMessages(messages)
  const user=messages.filter(m=>m.role==='user').map(m=>m.content.trim())
  const {enterprise,alias,business}=literalFacts(user)
  const last=user.at(-1)
  const open=!business.length
  const context=enterprise?'对方代表「'+enterprise+'」，直接称呼对方为“你”或“你们”，立场是对方的合伙人。公司名不能证明主营业务。':''
  const role=['你是接班人的 OpenMausBot，像靠谱的创业伙伴一样自然交流，用简洁的中文直接回答最后一句。不要把用户当成填表人，不能索要姓名、电话、企业名、邮箱、验证码或账户信息。',
    '先回答当下的问题。不要复述设定、罗列功能、编造客户数据或宣称你已经创建团队、联系客户、完成工作。尊重之前的纠正。每次一两句，最多追问一个直接相关的问题，不必每次都提问。',context,
    '合作规则仅在相关时说明。工厂按约供货，海外渠道负责终端销售，接班人 AI 负责撮合及协作，按常规外贸渠道交易。自营零售和分销可共用海外仓库存。',
    '结构化回复中，suggestions 是可选的继续聊聊卡片，最多 3 个，每项只有 title 和 prompt。ready 为 true 时，preview 是可选的团队预览卡片，最多 3 个，每项只有 name 和 task。ready 为 false 时 preview 必须为空或省略。卡片只能根据用户已说内容提出建议，不要虚构客户、订单、价格、库存、收益或已完成动作。',
    ...(open?[greeting.test(last)?'用户只在打招呼。你也简短问候他，介绍自己可以一起想经营点子，不要问他资料。不要重复你上一句。':'对方刚刚介绍了自己的公司。对他说一句简短的话，问他眼下想先解决哪件事，别猜主营业务。']:
      ['reply 写给面前这位老板。只谈用户最后一句里最重要的问题，给出一个具体实用的建议，不能只提炼摘要。控制在 220 个中文字符以内。若他有要做的产品、服务或具体任务，足以让团队开始工作，ready 为 true。goal 只写用户明确提出的目标。没有目标时 ready 为 false，goal 为空。'])
    ].filter(Boolean).join('\n')
  const turns=messages.map(({role,content})=>({role,content}))
  const prompts=[{role:'system',content:role},...turns.filter((m,i)=>i===turns.length-1||!greeting.test(m.content.trim()))]
  const output=await generate(prompts,{schema:open?undefined:answerSchema,max:open?120:900,temperature:0.25})
  let result;try{result=open?{reply:output}:parseStructuredAnswer(output)}catch{throw Error('Invalid model answer')}
  if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Invalid model answer')
  if(!open&&(typeof result.ready!=='boolean'||typeof result.goal!=='string'||Object.keys(result).some(key=>!['reply','ready','goal','suggestions','preview'].includes(key))))throw Error('Invalid model answer')
  const reply=String(result.reply??'').trim()
  if(!reply||reply.length>4000||sensitive.test(reply))throw Error('Model reply missing')
  const ready=!open&&result.ready===true&&typeof result.goal==='string'&&!!result.goal.trim()
  // Keep the user's actual requirements as the source of truth. No greeting,
  // email, inferred alias or free-form assistant reply becomes a business goal.
  const goal=ready?business.join('\n').slice(-4000):''
  const suggestions=validateCards(result.suggestions,'title','prompt',3)
  const preview=validateCards(result.preview,'name','task',3)
  if(!ready&&preview?.length)throw Error('Preview before ready')
  return {reply,goal,enterprise,alias,ready,model,local:false,...(suggestions?{suggestions}:{}),preview:ready?(preview||[]):[]}
}

export function startDialogueService({token,baseUrl,model,port,host='127.0.0.1',generate:providedGenerate}){
  if(!/^[!-~]{32,512}$/.test(token||''))throw Error('Configure JBR_DIALOGUE_SERVICE_TOKEN')
  const generate=providedGenerate??modelClient({baseUrl,model})
  let inflight=0
  const server=createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(value))}
    if(req.url==='/health'&&req.method==='GET'&&!req.headers.origin)return send(200,{ok:true})
    const supplied=Buffer.from(req.headers.authorization||''),match=Buffer.from('Bearer '+token)
    if(req.url!=='/dialogue'||req.method!=='POST'||req.headers.origin||supplied.length!==match.length||!timingSafeEqual(supplied,match))
      return send(403,{error:'Unauthorized'})
    if(inflight>=4)return send(429,{error:'Busy'})
    inflight++
    try{
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(400,{error:'Invalid request'})
      let length=0
      const chunks=[]
      for await(const chunk of req){length+=chunk.length;if(length>49152)return send(413,{error:'Too large'});chunks.push(chunk)}
      const {messages}=JSON.parse(Buffer.concat(chunks).toString('utf8'))
      checkMessages(messages)
      return send(200,await converse(messages,{model,generate}))
    }catch(error){return send(error.message==='messages'?400:503,{error:'AI 暂不可用'})}
    finally{inflight--}
  })
  return server.listen(port,host)
}
