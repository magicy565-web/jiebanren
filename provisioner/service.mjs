#!/usr/bin/env node
import {setTimeout as wait} from 'node:timers/promises'
import {access,mkdir,stat} from 'node:fs/promises'
import {createConnector} from './connector.mjs'
import {readConfig} from './config.mjs'
import {selfCheckTokenFile} from './openmaus-cli.mjs'
import {PlatformApiError} from './platform-api.mjs'

async function serve(){
  if(Number(process.versions.node.split('.')[0])<24)throw new Error('Node.js 24+ required.')
  if(process.platform!=='linux'||process.getuid()===0)throw new Error('Use a non-root Fleet operator on Linux.')
  const config=readConfig()
  const mode=process.argv[2]??'serve'
  if(!['serve','--once','--check'].includes(mode))throw new Error('Expected serve, --check, or --once.')
  process.umask(0o077)
  await access(config.cliPath)
  if(!(await stat(config.fleetSocket)).isSocket())throw new Error('Invalid Fleet socket.')
  await mkdir(config.dataDir,{recursive:true,mode:0o700})
  for(const directory of [config.dataDir,config.vaultDir,config.workDir]){
    await mkdir(directory,{recursive:true,mode:0o700})
    const meta=await stat(directory)
    if(!meta.isDirectory()||meta.uid!==process.getuid()||(meta.mode&0o077))throw new Error('Private directory required.')
  }
  await selfCheckTokenFile(config.workDir)
  const connector=createConnector(config)
  const {ok}=await connector.fleet.health()
  const list=await connector.fleet.listWorkspaces()
  if(!ok||list?.domain!==config.fleetDomain||!Array.isArray(list?.workspaces))throw new Error('Unexpected Fleet response.')
  console.info('Private descriptor, Fleet socket and domain verified.')
  if(mode==='--check')return
  const stop=new AbortController()
  for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>stop.abort())
  let backoff=config.pollMs
  while(!stop.signal.aborted){
    try{
      const result=await connector.once()
      if(result)console.info('Job result:',result.status)
      if(mode==='--once')return
      backoff=config.pollMs
      if(result)continue
    }catch(error){
      const status=error instanceof PlatformApiError?error.status:0
      console.error('Job interrupted. Check platform and lease state.',status)
      if(mode==='--once'||[401,403].includes(status)){process.exitCode=1;return}
      backoff=Math.min(backoff*2,60000)
    }
    await wait(backoff,undefined,{signal:stop.signal}).catch(()=>{})
  }
}
serve().catch(()=>{
  console.error('Startup failed. Check Linux operator, Node version, Fleet socket/domain, CLI path, private directory and server configuration.')
  process.exitCode=1
})
