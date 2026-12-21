#!/usr/bin/env node
// Production dialogue entry point. The provider key and service token are
// loaded only inside this private process and are never returned to callers.
import {readFile} from 'node:fs/promises'
import {isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
import {modelClient,startDialogueService} from './dialogue.mjs'

// Keep the provider on an allowlisted FastAIToken origin. Tenant configuration
// only chooses a model. `FASTAI_BASE_URL` is an operator setting, never a
// browser-controlled value.
export const FASTAI_BASE_URL='https://api.fastaitoken.com/v1'
const serviceTokenPattern=/^[!-~]{32,512}$/
const apiKeyPattern=/^[!-~]{12,4096}$/
const modelPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/
const fastAiHosts=new Set(['fastaitoken.com','www.fastaitoken.com','api.fastaitoken.com'])
const fastAiPaths=new Set(['/v1','/api/v1'])

export function normalizeFastAiBaseUrl(value=FASTAI_BASE_URL){
  if(typeof value!=='string'||!value.trim())throw Error('Configure a valid FASTAI_BASE_URL')
  let url
  try{url=new URL(value.trim())}catch{throw Error('Invalid FASTAI_BASE_URL')}
  const path=url.pathname.replace(/\/+$/,'')||'/'
  if(url.protocol!=='https:'||!fastAiHosts.has(url.hostname.toLowerCase())||
     !fastAiPaths.has(path)||url.port||url.username||url.password||url.search||url.hash)
    throw Error('FASTAI_BASE_URL must be an HTTPS FastAIToken v1 endpoint')
  return url.origin+path
}

async function readSecret(env,name){
  const direct=env[name],filename=env[name+'_FILE']
  if(direct!==undefined&&filename)throw Error('Set only '+name+' or '+name+'_FILE')
  let value=direct
  if(value===undefined){
    if(typeof filename!=='string'||!isAbsolute(filename))throw Error('Configure '+name+' or '+name+'_FILE')
    try{value=await readFile(filename,'ascii')}catch{throw Error('Cannot read '+name+' from its private file')}
  }
  value=String(value).trim()
  const pattern=name==='FASTAI_API_KEY'?apiKeyPattern:serviceTokenPattern
  if(!pattern.test(value))throw Error('Invalid '+name)
  return value
}

export function createFastAiClient({apiKey,model,baseUrl=FASTAI_BASE_URL,fetchImpl=globalThis.fetch}={}){
  if(typeof apiKey!=='string'||!apiKeyPattern.test(apiKey)||!modelPattern.test(model||''))
    throw Error('Configure a valid FASTAI_API_KEY and FASTAI_MODEL')
  // FastAIToken's Claude-compatible models reject a non-default temperature.
  // Leave sampling at the provider default while keeping the generic local
  // model client configurable for other providers.
  return modelClient({baseUrl:normalizeFastAiBaseUrl(baseUrl),model,apiKey,loopbackOnly:false,fetchImpl,jsonSchema:false,omitTemperature:true})
}

export async function loadDialogueConfig(env=process.env,{fetchImpl=globalThis.fetch}={}){
  const token=await readSecret(env,'JBR_DIALOGUE_SERVICE_TOKEN')
  const apiKey=await readSecret(env,'FASTAI_API_KEY')
  const model=String(env.FASTAI_MODEL||'').trim()
  if(!modelPattern.test(model))throw Error('Set FASTAI_MODEL to an identifier available to this API key')
  const baseUrl=normalizeFastAiBaseUrl(env.FASTAI_BASE_URL||FASTAI_BASE_URL)
  const host=env.JBR_DIALOGUE_HOST||'127.0.0.1'
  if(host!=='127.0.0.1')throw Error('JBR_DIALOGUE_HOST must be 127.0.0.1')
  const port=Number(env.JBR_DIALOGUE_PORT||8071)
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid JBR_DIALOGUE_PORT')
  return Object.freeze({token,model,baseUrl,host,port,
    generate:createFastAiClient({apiKey,model,baseUrl,fetchImpl})})
}

export async function startFastAiDialogueService(env=process.env,dependencies){
  const config=await loadDialogueConfig(env,dependencies)
  return startDialogueService(config)
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  startFastAiDialogueService().catch(error=>{
    console.error(error.message||'Dialogue service startup failed')
    process.exitCode=1
  })
}
