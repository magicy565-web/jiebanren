// Opt-in test only. Starts a new, empty, local OpenMausBot with no user profile,
// no real provider and no inherited credentials. Never imported by the application.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {once} from 'node:events'
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {OpenMausCli} from '../../provisioner/openmaus-cli.mjs'

const loopback='127.0.0.1'
async function listen(server){
  server.listen(0,loopback)
  await once(server,'listening')
  return server.address().port
}
const close=async server=>{
  if(!server.listening)return
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
}
async function unused(){
  const s=createServer()
  const n=await listen(s)
  await close(s)
  return n
}

export async function isolate({path,respond}){
  if(!path||typeof respond!=='function')throw Error('Explicit CLI path and local fixture required')
  const home=await mkdtemp(join(tmpdir(),'jbr-test-omb-'))
  const cliPath=resolve(path),localFetch=globalThis.fetch
  const requests=[]
  const upstream=createServer(async(req,res)=>{
    try{
      if(req.url==='/v1/models'){
        res.writeHead(200,{'content-type':'application/json'})
        return res.end(JSON.stringify({data:[{id:'fixture-model'}]}))
      }
      if(req.method!=='POST'){res.writeHead(404);return res.end()}
      let body=''
      for await(const chunk of req)body+=chunk
      const request=JSON.parse(body)
      const content=request.messages.findLast(m=>m.role==='user')?.content
      const prompt=typeof content==='string'?content:JSON.stringify(content??'')
      requests.push({prompt,model:request.model,tools:request.tools?.length??0})
      const answer=await respond(prompt,request)
      res.writeHead(200,{'content-type':'text/event-stream'})
      const choices=[{index:0,delta:{content:answer},finish_reason:'stop'}]
      res.end('data: '+JSON.stringify({choices})+'\n\ndata: [DONE]\n\n')
    }catch{res.writeHead(500);res.end()}
  })
  let child
  const stop=async()=>{
    if(child&&child.exitCode===null&&child.signalCode===null){
      const ended=once(child,'close')
      child.kill()
      await ended
    }
    await close(upstream)
    // Only the fresh mkdtemp folder above is removed; never accept an existing data path.
    await rm(home,{recursive:true,force:true,maxRetries:5})
  }
  try{
    const modelPort=await listen(upstream)
    const port=await unused()
    let webhookPort=await unused()
    while(webhookPort===port)webhookPort=await unused()
    const base='http://'+loopback+':'+port
    const env={}
    for(const [k,v] of Object.entries(process.env))if(['SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','LANG','LC_ALL','TZ','NODE_COMPILE_CACHE'].includes(k.toUpperCase()))env[k.toUpperCase()]=v
    const t=join(home,'tmp')
    await mkdir(t)
    Object.assign(env,{HOME:home,USERPROFILE:home,APPDATA:join(home,'AppData','Roaming'),LOCALAPPDATA:join(home,'AppData','Local'),
      XDG_CONFIG_HOME:join(home,'.config'),XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local','share'),
      TEMP:t,TMP:t,TMPDIR:t,HERMES_HOME:join(home,'.hermes'),OMB_DATA_DIR:home,OMB_PORT:String(port),OMB_WEBHOOK_PORT:String(webhookPort),
      OMB_TEST_SEALED_PATH:'1',OMB_DISABLE_ANNOUNCEMENTS:'1',OMB_DISABLE_MODEL_MANIFEST_FETCH:'1',
      OMB_BOTS_SAVE_CHECK:'1',OMB_THREAD_ROWS_CHECK:'1',PATH:dirname(process.execPath)})
    const config={features:{smartSetupChoices:false},openaiCompat:{key:'synthetic-fixture-key',
      url:'http://127.0.0.1:'+modelPort+'/v1',model:'fixture-model'},defaultModelSelection:{instanceId:'openaiCompat',model:'fixture-model'}}
    await writeFile(join(home,'config.json'),JSON.stringify(config),{flag:'wx'})
    child=spawn(process.execPath,[cliPath,'serve','--port',String(port),'--data-dir',home,'--no-pair','--no-open','--local'],
      {cwd:home,env,windowsHide:true,stdio:'ignore'})
    let identity
    for(let i=0;i<650;i++){
      if(child.exitCode!==null)break
      try{
        const response=await localFetch(base+'/.well-known/openmausbot/environment',{redirect:'error',signal:AbortSignal.timeout(1000)})
        const id=(await readFile(join(home,'environment-id'),'utf8')).trim()
        if(response.ok&&id.length>20&&(await response.json()).environmentId===id){identity=id;break}
      }catch{}
      await delay(150)
    }
    if(!identity)throw Error('No matching isolated OpenMausBot server, exit '+child.exitCode)
    const request=async (path,options={})=>{
      const r=await localFetch(base+path,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})
      if(!r.ok)throw Error('OpenMausBot fixture '+path+' status '+r.status)
      return r
    }
    const post=async(path,data)=> (await request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})).json()
    const grant=()=>post('/api/auth/pairing',{label:'JBR isolated verification',tokenTtlMs:900000})
    const clientFor=(url,signal)=>{
      const cli=new OpenMausCli({cliPath,url,signal,workDir:join(home,'cli'),fetchImpl:localFetch})
      // Transport adaptation is restricted to this new, ID-checked local process.
      cli.url=base
      return cli
    }
    return {stop,identity,grant,post,request,requests,clientFor,home}
  }catch(error){await stop();throw error}
}
