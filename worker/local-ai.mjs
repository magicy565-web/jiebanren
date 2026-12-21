// Private workstation runner only. It is never imported by the hosted Worker.
// Signed browser sessions and real local OpenMausBot processes replace hosted
// account/Fleet infrastructure only for an explicitly started loopback pilot.
import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto'
import {join,isAbsolute} from 'node:path'
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises'
import {localDB} from './sqlite.mjs'
import {modelClient,converse} from '../provisioner/dialogue.mjs'
import worker from '../dist/server/index.js'

const port=Number(process.env.JBR_LOCAL_PORT||43823)
const directory=process.env.JBR_LOCAL_DATA
const model=process.env.JBR_LOCAL_MODEL
const baseUrl=process.env.JBR_LOCAL_MODEL_URL
const cliPath=process.env.OMB_CLI_PATH
const host='127.0.0.1:'+port,base='http://'+host
if(!directory||!isAbsolute(directory)||!cliPath||!isAbsolute(cliPath)||!Number.isInteger(port)||port<1024||port>65535)
  throw Error('Set JBR_LOCAL_DATA, OMB_CLI_PATH and the local port')
await stat(cliPath)
const generate=modelClient({baseUrl,model})
const models=await (await fetch(baseUrl+'/models',{redirect:'error',signal:AbortSignal.timeout(6000)})).json()
if(!models.data?.some(m=>m.id===model))throw Error('Local model is not available')
await mkdir(directory,{recursive:true,mode:0o700})
const keypath=join(directory,'session.key')
try{await writeFile(keypath,randomBytes(32),{mode:0o600,flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
const master=await readFile(keypath)
if(master.length!==32)throw Error('Invalid local key file')
const mac=value=>createHmac('sha256',master).update(value).digest('hex')
const DB=localDB(join(directory,'space.sqlite3'))
let runner,starting,stopping=false
const entities=new Map()
const cookieName='jbr_local_'+port
function identity(req,res){
  const value=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(s=>s.startsWith(cookieName+'='))?.split('=')[1]||''
  const [actor,signature]=value.split('.')
  if(/^[a-f0-9]{48}$/.test(actor)&&/^[a-f0-9]{64}$/.test(signature||'')&&
      timingSafeEqual(Buffer.from(signature),Buffer.from(mac('browser:'+actor))))return actor
  if(req.method!=='GET')return null
  const created=randomBytes(24).toString('hex')
  res.setHeader('Set-Cookie',cookieName+'='+created+'.'+mac('browser:'+created)+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000')
  return created
}
let concurrent=0
const env={DB,JBR_ENABLE_LOCAL_RUNTIME:'1',JBR_OMB_TOKEN_KEK:Buffer.from(mac('token-key'),'hex').toString('base64'),
  JBR_PROVISIONER_TOKEN:mac('provisioner'),OPENMAUSBOT_FLEET_DOMAIN:'local.example.invalid',
  LOCAL_RUNTIME:{
    async ask(messages){
      if(concurrent>=3)throw Error('busy')
      concurrent++
      try{return await converse(messages,{generate,model})}finally{concurrent--}
    },
    url:slug=>entities.get(slug)?.url||'',
    pair:async(slug,options)=>entities.get(slug).pair(options)
  }}
for(const name of ['JBR_NATIVE_EXTERNAL_ENABLED','JBR_NATIVE_EMAIL_PROVIDER','JBR_NATIVE_SENDGRID_API_KEY','JBR_NATIVE_EMAIL_FROM'])
  if(process.env[name]!==undefined)env[name]=process.env[name]
async function startRunner(){
  if(runner||starting||stopping)return
  starting=true
  try{
    const {createLocalRunner}=await import('../provisioner/local-runner.mjs')
    runner=await createLocalRunner({worker,env,entities,cliPath,generate,model,directory})
    console.log('Local team service ready')
  }catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')console.error('Local team service unavailable:',error.code||error.name)}
  finally{starting=false}
}
await startRunner()
const interval=setInterval(startRunner,3000)
interval.unref()
const server=createServer(async(req,res)=>{
  try{
    if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')||
       (req.headers.origin&&req.headers.origin!==base)||!['GET','HEAD','POST'].includes(req.method)||
       (req.method==='POST'&&req.headers.origin!==base)){
      res.writeHead(403);res.end();return
    }
    const url=new URL(req.url,base)
    if(url.origin!==base||url.pathname.startsWith('/api/provisioner')){
      res.writeHead(404);res.end();return
    }
    const actor=identity(req,res)
    if(!actor){res.writeHead(401,{'content-type':'application/json'});res.end('{"error":"请刷新页面"}');return}
    const headers=new Headers({'oai-authenticated-user-id':actor})
    for(const k of ['content-type','content-length','origin','sec-fetch-site','x-jbr-space'])if(req.headers[k])headers.set(k,req.headers[k])
    const request=new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})})
    const output=await worker.fetch(request,env)
    res.writeHead(output.status,{...Object.fromEntries(output.headers),'x-frame-options':'DENY','cache-control':'private, no-store'})
    if(output.body)Readable.fromWeb(output.body).pipe(res)
    else res.end()
    if(url.pathname.startsWith('/api/space')&&runner)runner.wake()
  }catch{if(!res.headersSent)res.writeHead(500);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Local AI ready on '+base+'/space'))
async function close(){
  if(stopping)return
  stopping=true
  clearInterval(interval)
  server.close()
  await runner?.close()
  DB.close()
  process.exit(0)
}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,close)
