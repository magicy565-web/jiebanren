#!/usr/bin/env node
// Read-only production preflight for the Fleet operator host. It validates the
// installed OpenMausBot CLI, Fleet socket, control-plane configuration and
// FastAIToken model without printing any secret or mutating a tenant.
import {access,lstat,readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {isAbsolute} from 'node:path'
import {readConfig} from './config.mjs'
import {FleetAgentClient} from './fleet-agent.mjs'
import {createFastAiClient,normalizeFastAiBaseUrl} from './fastai.mjs'

const modelCall=process.argv.includes('--model-call')
const jsonOutput=process.argv.includes('--json')
const errors=[]
const checks=[]
const pass=(name,detail='')=>checks.push({name,detail})
const fail=(name,detail)=>errors.push(name+(detail?': '+detail:''))

async function readSecret(env,name,pattern){
  const direct=env[name],file=env[name+'_FILE']
  if(direct!==undefined&&file!==undefined)throw Error('set only '+name+' or '+name+'_FILE')
  let value=direct
  if(value===undefined){
    if(!file)throw Error('missing '+name)
    if(!isAbsolute(file))throw Error(name+'_FILE must be an absolute path')
    const info=await lstat(file)
    if(!info.isFile()||info.isSymbolicLink()||info.nlink!==1||process.platform==='linux'&&(info.mode&0o077))
      throw Error(name+'_FILE must be a private regular file')
    value=await readFile(file,'ascii')
  }
  value=String(value).trim()
  if(!pattern.test(value))throw Error('invalid '+name)
  return value
}

async function commandVersion(cliPath){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[cliPath,'--version'],{stdio:['ignore','pipe','ignore'],windowsHide:true})
    let output=''
    child.stdout.on('data',chunk=>{output+=chunk.toString('utf8')})
    child.once('error',reject)
    child.once('exit',(code)=>code===0?resolve(output.trim()):reject(Error('CLI exited '+code)))
  })
}

async function checkProvider(){
  const base=normalizeFastAiBaseUrl(process.env.FASTAI_BASE_URL||undefined)
  const key=await readSecret(process.env,'FASTAI_API_KEY',/^[!-~]{12,4096}$/)
  const model=String(process.env.FASTAI_MODEL||'').trim()
  if(!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(model))throw Error('invalid FASTAI_MODEL')
  const response=await fetch(base+'/models',{headers:{authorization:'Bearer '+key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw Error('FastAIToken /models returned '+response.status)
  const data=await response.json()
  if(!Array.isArray(data?.data)||!data.data.some(row=>row?.id===model))throw Error('FASTAI_MODEL is not available to this key')
  pass('FastAIToken model',model)
  if(modelCall){
    const generate=createFastAiClient({apiKey:key,model,baseUrl:base})
    const answer=await generate([
      {role:'system',content:'Reply with exactly OK'},
      {role:'user',content:'production connection test'},
    ],{max:16,timeout:90000})
    pass('FastAIToken completion','response length '+answer.length)
  }
}

async function checkControlPlane(config){
  const response=await fetch(new URL('/api/session',config.baseUrl),{
    headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),
  })
  if(!response.ok)throw Error('control plane returned '+response.status)
  pass('Jiebanren control plane','HTTP '+response.status)
}

async function main(){
  let config
  const required=['JBR_PROVISIONER_URL','JBR_PROVISIONER_TOKEN','JBR_OMB_TOKEN_KEK',
    'OMB_FLEET_SOCKET','OMB_CLI_PATH','JBR_PROVISIONER_DATA_DIR','OPENMAUSBOT_FLEET_DOMAIN']
  const missing=required.filter(name=>{
    const value=process.env[name]||process.env[name+'_FILE']||''
    return !value||value.includes('__FILL_')
  })
  if(missing.length)fail('Provisioner configuration','missing '+missing.join(', '))
  else try{
    config=readConfig()
    await access(config.cliPath)
    await access(config.dataDir).catch(()=>{})
    pass('Provisioner configuration',config.baseUrl)
    try{await checkControlPlane(config)}catch(error){fail('Jiebanren control plane',error.message)}
  }catch(error){fail('Provisioner configuration',error.message)}

  if(config){
    try{
      const version=await commandVersion(config.cliPath)
      pass('OpenMausBot CLI',version)
    }catch(error){fail('OpenMausBot CLI',error.message)}
    if(process.platform!=='linux')fail('Fleet operator','provisioner/service.mjs requires a non-root Linux operator')
    else try{
      const fleet=new FleetAgentClient({socketPath:config.fleetSocket})
      const [health,list]=await Promise.all([fleet.health(),fleet.listWorkspaces()])
      if(health?.ok!==true||list?.domain!==config.fleetDomain||!Array.isArray(list.workspaces))throw Error('unexpected Fleet response')
      pass('Fleet Agent',list.workspaces.length+' workspaces')
    }catch(error){fail('Fleet Agent',error.message)}
  }

  try{await checkProvider()}catch(error){fail('FastAIToken',error.message)}
  const result={ok:errors.length===0,checks,errors,modelCall}
  if(jsonOutput)console.log(JSON.stringify(result))
  else{
    for(const check of checks)console.log('PASS',check.name,check.detail)
    for(const error of errors)console.error('FAIL',error)
    if(errors.length)console.error('Production preflight failed with '+errors.length+' issue(s).')
    else console.log('Production preflight passed.')
  }
  if(errors.length)process.exitCode=1
}

main().catch(error=>{console.error('Production preflight failed:',error.message);process.exitCode=1})
