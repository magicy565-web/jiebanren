import {spawn} from 'node:child_process'
import {createHash,randomBytes} from 'node:crypto'
import {mkdir, mkdtemp, open, rm, unlink, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {isSessionToken} from './secrets.mjs'

export class OpenMausCliError extends Error {
  constructor(code, exitCode=null) {
    super(code)
    this.name='OpenMausCliError'
    this.code=code
    this.exitCode=exitCode
  }
}

const deny=(code,status)=>{throw new OpenMausCliError(code,status)}
const key=s=>s.trim().toLowerCase()
// OpenMausBot 0.1.213 app/shared/tool-scope-support.ts: native-and-mcp.
// Only these drivers can enforce an empty tool allowlist. Check again in team apply.
const noToolDrivers=new Set(['grok','grokBuild','grokAgent','piAgent','openai-compat','mistral','minimax',
  'cerebras','groq','greenference','modelgo','meta'])
export const sendKey=(...parts)=>'jbr_'+createHash('sha256').update(JSON.stringify(parts)).digest('hex')
export const validId=value=>typeof value==='string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)
function safeEnvironment(directory) {
  const env={HOME:directory,USERPROFILE:directory,XDG_CONFIG_HOME:directory,TMP:directory,TEMP:directory,TMPDIR:directory}
  for(const name of ['PATH','LANG','LC_ALL','SYSTEMROOT','WINDIR','SystemRoot']) {
    if(process.env[name]) env[name]=process.env[name]
  }
  return env
}

export function parseJsonOutput(stdout) {
  try {return JSON.parse(stdout)} catch {deny('invalid_json')}
}
// Exercise the exact fd mapping used below with non-sensitive bytes. Some
// Linux deployments restrict procfs even for the process's own descriptors.
export async function selfCheckTokenFile(directory) {
  if(process.platform!=='linux')deny('linux_required')
  const dir=await mkdtemp(path.join(directory,'fd-test-'))
  const filename=path.join(dir,'probe')
  const nonce=randomBytes(32).toString('hex')
  let handle
  try{
    await writeFile(filename,nonce,{mode:0o600,flag:'wx'})
    handle=await open(filename,'r')
    await unlink(filename)
    const script="const x=require('node:fs').readFileSync('/proc/self/fd/3','utf8').trim();process.exitCode=x===process.argv[1]?0:1"
    await new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['-e',script,nonce],{
        cwd:dir,env:safeEnvironment(dir),shell:false,stdio:['ignore','ignore','ignore',handle.fd],timeout:10000
      })
      const failure=()=>reject(new OpenMausCliError('fd_check_failed'))
      child.on('error',failure)
      child.on('close',code=>code===0?resolve():failure())
    })
  }finally{
    await handle?.close()
    await rm(dir,{recursive:true,force:true})
  }
}
export function extractBotRows(data) {
  if(!Array.isArray(data?.bots)||data.bots.some(b=>!validId(b?.id)||typeof b.name!=='string')) deny('invalid_bots')
  return data.bots.map(({id,name,description,section,title})=>({id,name,description,section,title}))
}
export function parseTurn(data,sendId) {
  // The headless run report contains reply.text from the last role=bot text.
  // Never search for an arbitrary string in the job tree or use an owner's message.
  if(!validId(data?.threadId)||data.sendId!==sendId) deny('invalid_receipt')
  if(data.state==='needs-input' && data.exitCode===3)
    return {state:'needs-input',thread:data.threadId,reply:''}
  if(data.ok!==true||data.exitCode!==0||data.state!=='completed'||
      typeof data.reply?.text!=='string'||!data.reply.text.trim()) deny('missing_reply')
  const reply=data.reply.text.trim()
  if(!Array.isArray(data.messages))deny('invalid_receipt')
  const last=data.messages.findLast(m=>m?.role==='bot'&&m.kind==='text'&&typeof m.text==='string'&&m.text.trim())
  if(last?.text?.trim()!==reply)deny('invalid_receipt')
  return {state:'completed',thread:data.threadId,reply}
}

export class OpenMausCli {
  constructor({node=process.execPath,cliPath,url,workDir,spawnImpl=spawn,fetchImpl=fetch,signal}) {
    if(!path.isAbsolute(cliPath)||!path.isAbsolute(workDir)) deny('invalid_path')
    const origin=new URL(url)
    if(origin.protocol!=='https:'||origin.origin!==url) deny('invalid_origin')
    this.node=node
    this.cliPath=cliPath
    this.url=url
    this.workDir=workDir
    this.spawnImpl=spawnImpl
    this.fetchImpl=fetchImpl
    this.signal=signal
  }

  async run(args,{token,timeoutMs=45_000,stdinText='',allow=[]}={}) {
    if(!isSessionToken(token)) deny('pairing')
    this.signal?.throwIfAborted()
    await mkdir(this.workDir,{recursive:true,mode:0o700})
    const dir=await mkdtemp(path.join(this.workDir,'omb-'))
    const file=path.join(dir,'session')
    let handle
    try {
      await writeFile(file,token,{mode:0o600,flag:'wx'})
      if(process.platform==='linux'){
        handle=await open(file,'r')
        await unlink(file) // anonymous, read-only descriptor, gone even on a crash
      }
      const cliArgs=[this.cliPath,...args,'--url',this.url,'--token-file',handle?'/proc/self/fd/3':file,'--json','--quiet']
      const {code,stdout}=await new Promise((resolve,reject)=>{
        const child=this.spawnImpl(this.node,cliArgs,{
          cwd:dir,shell:false,windowsHide:true,
          stdio:['pipe','pipe','ignore',...(handle?[handle.fd]:[])],
          signal:this.signal,env:safeEnvironment(dir)
        })
        let size=0,stopped=false
        const parts=[]
        const terminate=()=>{stopped=true;child.kill('SIGKILL')}
        const timer=setTimeout(terminate,timeoutMs)
        child.stdout.on('data',chunk=>{
          size+=chunk.length
          if(size>4*1024*1024)terminate()
          else parts.push(chunk)
        })
        child.stdin.on('error',()=>{})
        child.on('error',()=>{clearTimeout(timer);reject(new OpenMausCliError('cli_spawn'))})
        child.on('close',code=>{
          clearTimeout(timer)
          if(stopped||code===null)reject(new OpenMausCliError('cli_interrupted'))
          else resolve({code,stdout:Buffer.concat(parts).toString('utf8')})
        })
        child.stdin.end(stdinText)
      })
      // Do not echo CLI stderr, stdout, arguments or upstream errors into events.
      if(code!==0&&!allow.includes(code)) {
        if(args[0]==='whoami'||code===5) deny('pairing',code)
        if(args[0]==='team'&&code===1&&/native tool selection|excludes native tools|tool selection is not supported/.test(stdout))
          deny('unsupported_engine',code)
        if(args[0]==='doctor'&&code===1) deny('ai_setup',code)
        if(args[0]==='run'&&code===4) deny('turn_timeout',code)
        if(code===3)deny('owner_approval',code)
        deny('cli_refused',code)
      }
      return parseJsonOutput(stdout)
    } finally {
      await handle?.close()
      await rm(dir,{recursive:true,force:true})
    }
  }

  async identify(token) {
    const data=await this.run(['whoami'],{token})
    if(data?.ok!==true||data.url!==this.url||data.botShell||data.session?.kind!=='session'||
       !Array.isArray(data.session.scopes)||!data.session.scopes.includes('admin')||
       !validId(data.server?.environmentId)||
       (data.session.expiresAt!=null&&data.session.expiresAt<=Date.now()))deny('pairing')
    return data.server.environmentId
  }

  async requireEngine(token) {
    const health=await this.run(['doctor'],{token})
    if(health?.ok!==true||health.health?.app!=='openmausbot'||!(health.availableEngineCount>0)) deny('ai_setup')
    const models=await this.run(['models'],{token})
    // Same default endpoint used by OpenMausBot's own headless team-apply.
    const options={headers:{authorization:'Bearer '+token,accept:'application/json'},redirect:'error',
      signal:AbortSignal.any([AbortSignal.timeout(20000),...(this.signal?[this.signal]:[])])}
    const defaults=await this.fetchImpl(new URL('/api/bot-defaults',this.url),options).catch(()=>deny('tenant_offline'))
    if([401,403].includes(defaults.status))deny('pairing')
    if(!defaults.ok)deny('ai_setup')
    const selection=(await defaults.json().catch(()=>deny('ai_setup')))?.modelSelection
    const engine=models?.instances?.find(i=>i.instanceId===selection?.instanceId)
    if(!selection?.model||!engine||engine.snapshot?.state!=='available'||engine.enabled===false||
        !(engine.models?.default===selection.model||engine.models?.options?.some(x=>x.id===selection.model))) deny('ai_setup')
    if(!noToolDrivers.has(engine.driverKind))deny('unsupported_engine')
    return selection
  }

  async listBots(token){return extractBotRows(await this.run(['bots'],{token}))}

  async requireRestrictedProfile(botId,token) {
    const bot=await this.run(['bots','get',botId],{token})
    // Nothing here grants or restores permissions. If the owner changed them in
    // OpenMausBot, stop dispatching instead of silently adopting the broader scope.
    if(bot?.id!==botId||bot.approvalMode!=='ask'||bot.computer!=='off'||bot.browser!==false||
       !Array.isArray(bot.toolScope?.allow)||bot.toolScope.allow.length||bot.chiefOfStaff===true||
       bot.autoApprove===true||bot.alwaysAllow?.length)deny('profile_scope')
  }

  async apply(config,token,{existingId}={}) {
    if(config.bots.length!==1||config.teams.length!==1||config.teams[0].prune)deny('invalid_profile')
    const desired=config.bots[0]
    const before=await this.listBots(token)
    const matching=rows=>rows.filter(bot=>key(bot.name)===key(desired.name))
    const found=matching(before)
    if(found.length>1||existingId&&(found.length!==1||found[0].id!==existingId)) deny('identity_conflict')
    // A name/section collision with a changed title is still a different
    // person. Never silently adopt that bot when resuming an interrupted run.
    if(found.length&&(found[0].description!==desired.description||
      found[0].section!==desired.team||found[0].title!==desired.title))deny('identity_conflict')
    const dir=await mkdtemp(path.join(this.workDir,'profile-'))
    try{
      const file=path.join(dir,'organization.json')
      await writeFile(file,JSON.stringify(config),{flag:'wx',mode:0o600})
      const command=['team','apply',file]
      const check=()=>this.run([...command,'--check'],{token,allow:[6]})
      const plan=await check()
      if(found.length){
        if(plan.ok===true)return found[0]
        // A crash may leave this run's own POST without its PATCH or receipt.
        // Only finish that exact pending bot. Never rewrite a recorded user's edits.
        if(existingId||!desired.description?.startsWith('[JBR:')||plan.changed!==1||plan.created!==0||
          !Array.isArray(plan.plan)||plan.plan.length!==1||!plan.plan[0]?.startsWith('bot "' + desired.name + '": update ')||
          plan.deleted!==0||plan.applied!==false)deny('identity_conflict')
      }else if(plan.applied!==false||plan.deleted!==0||plan.changed!==0||!(plan.created>0)){
        deny('identity_conflict')
      }
      const applied=await this.run(command,{token,timeoutMs:150000})
      if(!applied?.ok||applied.deleted!==0)deny('apply_incomplete')
      const after=matching(await this.listBots(token))
      if(after.length!==1||after[0].section!==desired.team||after[0].description!==desired.description||
         after[0].title!==desired.title||
         (found.length&&after[0].id!==found[0].id)||(await check())?.ok!==true)deny('apply_incomplete')
      return after[0]
    }finally{await rm(dir,{recursive:true,force:true})}
  }

  async turn({token,botId,sendId,text,title}) {
    if(!validId(botId)||!/^[a-zA-Z0-9_-]{16,80}$/.test(sendId)||!text?.trim()||text.length>20000) deny('invalid_turn')
    await this.requireRestrictedProfile(botId,token)
    const args=['run','--bot',botId,'-','--task','new','--title',title,
      '--send-id',sendId,'--wait','turn','--timeout','5m','--on-input','exit']
    const result=await this.run(args,{token,stdinText:text,allow:[3],timeoutMs:330000})
    if(result?.targetId&&result.targetId!==botId)deny('invalid_receipt')
    return parseTurn(result,sendId)
  }
}
