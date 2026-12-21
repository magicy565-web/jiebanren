// SendGrid's official HTTPS mail API adapter.
// The provider key stays in this private process. The native Agent only sees a
// bounded email input and a non-sensitive provider receipt.
import {createHash,randomUUID} from 'node:crypto'
import {sendKey} from './openmaus-cli.mjs'

export const SENDGRID_EMAIL_ENDPOINT='https://api.sendgrid.com/v3/mail/send'
const EMAIL=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const SECRET=/(?:api[_-]?key|token|password|authorization|secret|credential|密钥|密码)\s*[:=：]\s*\S+/i

const cleanText=(value,max,required=true)=>{
  if(typeof value!=='string'||value.includes('\0')||[...value.trim()].length>max||
     (required&&!value.trim())||SECRET.test(value))throw Error('invalid_email_input')
  return value.trim()
}
const email=(value,required=true)=>{
  const result=cleanText(value,320,required).toLowerCase()
  if(result&&(!EMAIL.test(result)||/[\r\n]/.test(result)))throw Error('invalid_email_input')
  return result
}
const parseProviderBody=async response=>{
  try{
    const raw=await response.text()
    if(!raw||raw.length>8192)return {}
    const value=JSON.parse(raw)
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{}
  }catch{return {}}
}
const responseHeader=(response,name)=>typeof response?.headers?.get==='function'?response.headers.get(name)||'':''
const json=async(db,sql,...args)=>db.prepare(sql).bind(...args).first()
const run=async(db,sql,...args)=>db.prepare(sql).bind(...args).run()
const errorWithCode=(message,code)=>Object.assign(Error(message),{code})

function normalizeInput(input,from){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_email_input')
  const recipient=email(input.recipient)
  const replyTo=email(input.reply_to||'',false)
  const subject=cleanText(input.subject,180)
  const body=cleanText(input.body,12000)
  return Object.freeze({recipient,reply_to:replyTo,subject,body,from})
}

export function createSendGridEmailAdapter({db,apiKey,from,fetchImpl=globalThis.fetch,
  endpoint=SENDGRID_EMAIL_ENDPOINT,now=()=>new Date().toISOString()}={}){
  if(!db||typeof fetchImpl!=='function'||typeof apiKey!=='string'||!/^[!-~]{20,4096}$/.test(apiKey)||
     typeof from!=='string'||!EMAIL.test(from)||endpoint!==SENDGRID_EMAIL_ENDPOINT)throw Error('invalid_sendgrid_config')

  async function dispatch({input,scope,task}){
    const normalized=normalizeInput(input,from)
    const spaceId=cleanText(scope?.space_id,120)
    const taskId=cleanText(task?.id,120)
    const key=sendKey('native-email','sendgrid',cleanText(task?.idempotencyKey,160))
    const inputHash=createHash('sha256').update(JSON.stringify(normalized)).digest('hex')
    let receipt=await json(db,`SELECT * FROM jbr_native_external_receipts
      WHERE space_id=? AND tool='email.send' AND idempotency_key=?`,spaceId,key)
    let receiptId=receipt?.id||''
    if(receipt){
      if(receipt.input_hash!==inputHash)throw errorWithCode('email_idempotency_conflict','external_conflict')
      if(receipt.status==='sent'){
        try{return {...JSON.parse(receipt.provider_receipt_json),replayed:true}}catch{throw errorWithCode('email_receipt_corrupt','external_conflict')}
      }
      if(receipt.status==='sending'||receipt.status==='unknown')throw errorWithCode('email_send_requires_reconciliation','external_unknown')
      // A provider rejection is known to be unsent. An explicit task retry may
      // safely create a new attempt under the same idempotency key.
      await run(db,`UPDATE jbr_native_external_receipts SET status='sending',error='',updated_at=?
        WHERE id=? AND status='failed'`,now(),receipt.id)
    }else{
      const id=randomUUID(),at=now()
      receiptId=id
      try{
        await run(db,`INSERT INTO jbr_native_external_receipts
          (id,space_id,task_id,tool,idempotency_key,input_hash,status,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?, ?,?)`,id,spaceId,taskId,'email.send',key,inputHash,'sending',at,at)
      }catch{
        receipt=await json(db,`SELECT * FROM jbr_native_external_receipts
          WHERE space_id=? AND tool='email.send' AND idempotency_key=?`,spaceId,key)
        if(!receipt||receipt.input_hash!==inputHash)throw errorWithCode('email_idempotency_conflict','external_conflict')
        if(receipt.status!=='failed')throw errorWithCode('email_send_requires_reconciliation','external_unknown')
        receiptId=receipt.id
        await run(db,`UPDATE jbr_native_external_receipts SET status='sending',error='',updated_at=?
          WHERE id=? AND status='failed'`,at,receipt.id)
      }
    }
    const payload={
      personalizations:[{to:[{email:normalized.recipient}]}],
      from:{email:normalized.from},subject:normalized.subject,
      content:[{type:'text/plain',value:normalized.body}],
      ...(normalized.reply_to?{reply_to:{email:normalized.reply_to}}:{}),
    }
    let response
    try{
      response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
        headers:{authorization:'Bearer '+apiKey,'content-type':'application/json','x-jbr-idempotency-key':key},
        body:JSON.stringify(payload)})
    }catch{
      await run(db,`UPDATE jbr_native_external_receipts SET status='unknown',error=?,updated_at=? WHERE space_id=? AND id=?`,
        'provider_request_unknown',now(),spaceId,receiptId)
      throw errorWithCode('email_transport_unknown','external_unknown')
    }
    const provider=await parseProviderBody(response)
    if(!response?.ok||response.status!==202){
      await run(db,`UPDATE jbr_native_external_receipts SET status='failed',provider_receipt_json=?,error=?,updated_at=?
        WHERE space_id=? AND id=?`,JSON.stringify({status:response?.status||0}),`provider_status_${response?.status||0}`,
        now(),spaceId,receiptId)
      throw errorWithCode('email_provider_rejected','external_failed')
    }
    const result={kind:'email',status:'sent',provider:'sendgrid',
      message_id:responseHeader(response,'x-message-id')||provider.message_id||provider.id||key,
      idempotency_key:key}
    await run(db,`UPDATE jbr_native_external_receipts SET status='sent',provider_receipt_json=?,error='',updated_at=?
      WHERE space_id=? AND id=?`,JSON.stringify(result),now(),spaceId,receiptId)
    return result
  }
  return Object.freeze({dispatch})
}

export function createSendGridEmailAdapterFromEnv({db,env=process.env,fetchImpl=globalThis.fetch}={}){
  if(env.JBR_NATIVE_EXTERNAL_ENABLED!=='1'||env.JBR_NATIVE_EMAIL_PROVIDER!=='sendgrid')return null
  const apiKey=String(env.JBR_NATIVE_SENDGRID_API_KEY||'').trim()
  const from=String(env.JBR_NATIVE_EMAIL_FROM||'').trim().toLowerCase()
  if(!/^SG\.[A-Za-z0-9._-]{20,4096}$/.test(apiKey)||!EMAIL.test(from))throw Error('invalid_sendgrid_config')
  return createSendGridEmailAdapter({db,apiKey,from,fetchImpl})
}
