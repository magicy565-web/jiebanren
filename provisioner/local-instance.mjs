// A Windows-only, local owner process. Never reuse the desktop profile, saved
// connections or model credentials. Fleet's normal HTTPS transport is unchanged.
import {spawn} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {lstat,mkdir,readFile,readdir,realpath,rename,writeFile} from 'node:fs/promises'
import {createServer} from 'node:net'
import {basename,dirname,isAbsolute,join,parse,resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {OpenMausCli,OpenMausCliError} from './openmaus-cli.mjs'

const loopback='127.0.0.1'
const marker='.jbr-local-instance.json'
const localFetch=globalThis.fetch
const slugPattern=/^jbr-[a-f0-9]{16}$/
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const demand=(ok,message)=>{if(!ok)throw new Error(message)}
const localPath=path=>typeof path==='string'&&isAbsolute(path)&&/^[a-z]:[\\/]/i.test(path)&&!path.slice(2).includes(':')
async function checkFolder(folder) {
  const stat=await lstat(folder)
  demand(stat.isDirectory()&&!stat.isSymbolicLink()&&(await realpath(folder)).toLowerCase()===resolve(folder).toLowerCase(),
    'A direct local folder is required.')
}
async function privateText(file) {
  const stat=await lstat(file)
  demand(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.size<65536,'Invalid local instance file.')
  return (await readFile(file,'utf8')).trim()
}
async function checkTree(home,folder=home) {
  for(const entry of await readdir(folder,{withFileTypes:true})){
    const file=join(folder,entry.name)
    if(entry.isSymbolicLink()){
      // The bundled runtime links provider caches to HOME/.codex under
      // this same private profile. Never follow links outside the instance.
      demand((await realpath(file)).toLowerCase().startsWith(home.toLowerCase()+'\\'),
        'External links are not allowed in a local instance.')
    }
    else if(entry.isDirectory())await checkTree(home,file)
    else demand(entry.isFile()&&(await lstat(file)).nlink===1,'Linked files are not allowed in a local instance.')
  }
}
async function prepare(root,slug,modelUrl,model) {
  const home=join(root,slug)
  const entries=await readdir(root,{withFileTypes:true})
  demand(entries.every(e=>e.isDirectory()&&slugPattern.test(e.name)),'Use a dedicated empty local instance root.')
  let identity
  if(entries.some(e=>e.name===slug)){
    await checkFolder(home)
    const saved=JSON.parse(await privateText(join(home,marker)))
    demand(saved.version===1&&saved.slug===slug&&idPattern.test(saved.identity)&&saved.home===home.toLowerCase(),
      'This directory does not belong to this local instance.')
    identity=saved.identity
    demand(await privateText(join(home,'environment-id'))===identity,'The local environment identity changed.')
    await checkTree(home)
  }else{
    await mkdir(home,{mode:0o700})
    identity=randomUUID()
    await writeFile(join(home,'environment-id'),identity+'\n',{flag:'wx',mode:0o600})
    await writeFile(join(home,marker),JSON.stringify({version:1,slug,identity,home:home.toLowerCase()}),{flag:'wx',mode:0o600})
  }
  for(const name of ['tmp','cli'])await mkdir(join(home,name),{recursive:true,mode:0o700})
  // This settings file is owned by this adapter. A restart may change the
  // local gateway's port. No key or external provider setting is read back.
  const config={features:{smartSetupChoices:false},
    openaiCompat:{key:'local-only',url:modelUrl,model},defaultModelSelection:{instanceId:'openaiCompat',model}}
  const pending=join(home,'.config-'+randomUUID()+'.tmp')
  await writeFile(pending,JSON.stringify(config),{flag:'wx',mode:0o600})
  await rename(pending,join(home,'config.json'))
  return {home,identity}
}

function localEnvironment(home) {
  const env={PATH:dirname(process.execPath)}
  for(const name of ['SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','LANG','LC_ALL','TZ']){
    if(process.env[name])env[name]=process.env[name]
  }
  const temp=join(home,'tmp')
  return Object.assign(env,{
    HOME:home,USERPROFILE:home,APPDATA:join(home,'AppData','Roaming'),LOCALAPPDATA:join(home,'AppData','Local'),
    XDG_CONFIG_HOME:join(home,'.config'),XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local','share'),
    TEMP:temp,TMP:temp,TMPDIR:temp,HERMES_HOME:join(home,'.hermes'),OMB_DATA_DIR:home,
    OMB_TEST_SEALED_PATH:'1',OMB_DISABLE_ANNOUNCEMENTS:'1',OMB_DISABLE_MODEL_MANIFEST_FETCH:'1',
    OMB_DISABLE_MODEL_CATALOG_FETCH:'1',
    OMB_BOTS_SAVE_CHECK:'1',OMB_THREAD_ROWS_CHECK:'1',OMB_LAN:'0',OMB_LOOPBACK_TRUST:'owner'
  })
}
async function unusedPort(){
  const server=createServer(socket=>socket.destroy())
  server.listen(0,loopback)
  await once(server,'listening')
  const port=server.address().port
  await new Promise(done=>server.close(done))
  return port
}

export async function startLocalInstance({cliPath,directory,modelUrl,model,slug}={}) {
  demand(process.platform==='win32','The local OpenMausBot adapter requires Windows.')
  demand(typeof slug==='string'&&slugPattern.test(slug),'Invalid local workspace slug.')
  demand(localPath(directory)&&resolve(directory)!==parse(directory).root,'A dedicated local directory is required.')
  demand(localPath(cliPath)&&basename(cliPath).toLowerCase()==='openmausbot.js','An installed OpenMausBot CLI is required.')
  const gateway=typeof modelUrl==='string'&&/^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/v1$/.exec(modelUrl)
  demand(gateway&&Number(gateway[1])<=65535,'A loopback model gateway is required.')
  demand(typeof model==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,150}$/.test(model)&&
    !model.includes('://')&&!model.includes('..'),'Invalid local model name.')
  const root=resolve(directory)
  cliPath=resolve(cliPath)
  const serverPath=join(dirname(cliPath),'index.js')
  for(const file of [cliPath,serverPath])demand((await lstat(file)).isFile(),'Installed OpenMausBot bundle required.')
  await checkFolder(root)
  const lock=createServer(socket=>socket.destroy())
  const lockId=createHash('sha256').update(join(root,slug).toLowerCase()).digest('hex')
  lock.listen('\\\\.\\pipe\\jbr-local-'+lockId)
  await once(lock,'listening')
  let child,ended,stopping
  const lifetime=new AbortController()
  const stop=()=>stopping??=(async()=>{
    lifetime.abort()
    if(child&&child.exitCode===null&&child.signalCode===null){
      if(child.connected)child.disconnect()
      const timer=setTimeout(()=>child.kill(),5000)
      try{await ended}finally{clearTimeout(timer)}
    }
    await new Promise(done=>lock.close(done))
  })()
  try{
    const {home,identity}=await prepare(root,slug,modelUrl,model)
    const port=await unusedPort()
    let webhookPort=await unusedPort()
    while(webhookPort===port)webhookPort=await unusedPort()
    const url='http://'+loopback+':'+port
    const env={...localEnvironment(home),OMB_PORT:String(port),OMB_WEBHOOK_PORT:String(webhookPort)}
    const bundleRoot=dirname(dirname(cliPath))
    for(const folder of ['dist','ui']){
      const candidate=join(bundleRoot,folder)
      if((await lstat(join(candidate,'index.html')).catch(()=>null))?.isFile()){env.OMB_STATIC_DIR=candidate;break}
    }
    // Launch the exact bundled server entry used by "serve --local", directly.
    // Avoid a detached grandchild on Windows. Losing the parent closes IPC.
    const watch="process.once('disconnect',()=>{if(!process.emit('SIGTERM'))process.exit(0);setTimeout(()=>process.exit(0),4500).unref()})"
    child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(watch),serverPath],
      {cwd:home,env,windowsHide:true,shell:false,stdio:['ignore','ignore','ignore','ipc']})
    // On Windows a closed IPC channel can outlive the child's exit event.
    // Process exit is the boundary needed before re-opening its data files.
    ended=new Promise(done=>{child.once('exit',done);child.once('error',done)})
    child.once('error',()=>lifetime.abort())
    child.once('exit',()=>lifetime.abort())
    const request=(path,options={})=>localFetch(url+path,{...options,redirect:'error',
      signal:AbortSignal.any([lifetime.signal,AbortSignal.timeout(12000),...(options.signal?[options.signal]:[])])})
    const verify=async()=>{
      lifetime.signal.throwIfAborted()
      const [descriptor,health]=await Promise.all([request('/.well-known/openmausbot/environment'),request('/api/health')])
      const server=await health.json()
      demand(descriptor.ok&&health.ok&&server.app==='openmausbot'&&server.pid===child.pid&&
        (await descriptor.json()).environmentId===identity&&await privateText(join(home,'environment-id'))===identity,
        'OpenMausBot process or environment identity mismatch.')
    }
    for(let i=0;;i++){
      try{await verify();break}
      catch(e){
        if(lifetime.signal.aborted||i>=400||e?.cause?.code!=='ECONNREFUSED')throw e
        await delay(150)
      }
    }
    const post=(path,data,signal)=>request(path,{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},
      body:JSON.stringify(data),signal})
    const grant=async()=>{
      await verify()
      const response=await post('/api/auth/pairing',{label:'接班人 · 本机经营空间'})
      demand(response.ok,'Unable to create local pairing grant.')
      const {code}=await response.json()
      demand(typeof code==='string'&&/^[A-HJ-NP-Z2-9]{12}$/.test(code.replace(/-/g,'')),'Invalid local pairing grant.')
      return code
    }
    const pair=async options=>{
      demand(options?.method==='POST'&&typeof options.body==='string'&&options.body.length<=4096,'Invalid pairing request.')
      const {code,attemptId,label}=JSON.parse(options.body)
      await verify()
      return post('/api/auth/pair',{code,attemptId,label},options.signal)
    }
    const clientFor=(httpsUrl,signal)=>{
      const logical=new URL(httpsUrl)
      demand(logical.protocol==='https:'&&logical.origin===httpsUrl&&logical.hostname.startsWith(slug+'.'),
        'Wrong local workspace address.')
      const cli=new OpenMausCli({cliPath,url:httpsUrl,workDir:join(home,'cli'),signal:signal?
        AbortSignal.any([signal,lifetime.signal]):lifetime.signal,
        fetchImpl:(target,options)=>{
          demand(target.origin===url&&target.pathname==='/api/bot-defaults','Invalid local endpoint.')
          return request('/api/bot-defaults',options)
        },
        spawnImpl:(node,args,options)=>spawn(node,args,{...options,env:{
          ...localEnvironment(options.cwd),TEMP:options.cwd,TMP:options.cwd,TMPDIR:options.cwd
        }})})
      Object.defineProperty(cli,'url',{value:url,writable:false,configurable:false})
      const run=cli.run.bind(cli)
      cli.run=async(...args)=>{
        try{await verify()}catch{throw new OpenMausCliError('tenant_offline')}
        return run(...args)
      }
      return cli
    }
    return Object.freeze({url,identity,grant,pair,clientFor,stop})
  }catch(error){await stop();throw error}
}
