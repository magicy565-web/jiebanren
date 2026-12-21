import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setup} from '../worker/test-support/platform.mjs'
import {createSendGridEmailAdapter} from './email-adapter.mjs'

function insertTask(h,{space,run,agent,business,idempotencyKey}){
  const taskId=randomUUID(),now=new Date().toISOString()
  h.sql(`INSERT INTO jbr_native_tasks
    (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
     runtime,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'leased',?,?)`,taskId,space,run,agent,business,
    randomUUID(),idempotencyKey,'Send an approved email','Record a receipt','[]','native',now,now).run()
  return {id:taskId,idempotencyKey}
}

test('SendGrid email adapter sends once, stores a non-sensitive receipt and replays idempotently',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const run=h.sql('SELECT id FROM jbr_onboarding_runs WHERE space_id=? ORDER BY created_at DESC LIMIT 1',space).first().id
  let calls=0,request
  const adapter=createSendGridEmailAdapter({db:h.env.DB,apiKey:'SG.'+'a'.repeat(32),from:'ops@example.com',
    fetchImpl:async(url,options)=>{calls++;request={url,options};return new Response(JSON.stringify({id:'provider-1'}),{
      status:202,headers:{'x-message-id':'message-1','content-type':'application/json'}})}})
  const task=insertTask(h,{space,run,agent:agent.id,business,idempotencyKey:'email-request-1'})
  const input={recipient:'Buyer@Example.com',subject:'试样确认',body:'请确认规格。',reply_to:'ops@example.com'}
  const first=await adapter.dispatch({input,scope:{space_id:space},task})
  assert.equal(first.status,'sent')
  assert.equal(first.provider,'sendgrid')
  assert.equal(first.message_id,'message-1')
  assert.equal(calls,1)
  const sent=JSON.parse(request.options.body)
  assert.equal(request.url,'https://api.sendgrid.com/v3/mail/send')
  assert.equal(request.options.headers.authorization,'Bearer SG.'+'a'.repeat(32))
  assert.equal(sent.personalizations[0].to[0].email,'buyer@example.com')
  assert.equal(sent.reply_to.email,'ops@example.com')
  assert.equal(sent.content[0].value,'请确认规格。')
  assert.equal(request.options.headers['x-jbr-idempotency-key'],first.idempotency_key)
  const replay=await adapter.dispatch({input,scope:{space_id:space},task})
  assert.equal(replay.replayed,true)
  assert.equal(calls,1)
  const receipt=h.sql(`SELECT status,error FROM jbr_native_external_receipts WHERE space_id=? AND task_id=?`,space,task.id).first()
  assert.equal(receipt.status,'sent')
  assert.equal(receipt.error,'')
  await assert.rejects(adapter.dispatch({input:{...input,subject:'改写主题'},scope:{space_id:space},task}),error=>error.code==='external_conflict')
})

test('SendGrid adapter fences unknown transport results and retries known provider failures',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const run=h.sql('SELECT id FROM jbr_onboarding_runs WHERE space_id=? ORDER BY created_at DESC LIMIT 1',space).first().id
  let mode='unknown',calls=0
  const adapter=createSendGridEmailAdapter({db:h.env.DB,apiKey:'SG.'+'b'.repeat(32),from:'ops@example.com',
    fetchImpl:async()=>{calls++;if(mode==='unknown')throw Error('socket closed');return new Response('',{status:202})}})
  const unknownTask=insertTask(h,{space,run,agent:agent.id,business,idempotencyKey:'email-unknown'})
  const input={recipient:'buyer@example.com',subject:'未知状态',body:'请人工核对。'}
  await assert.rejects(adapter.dispatch({input,scope:{space_id:space},task:unknownTask}),error=>error.code==='external_unknown')
  await assert.rejects(adapter.dispatch({input,scope:{space_id:space},task:unknownTask}),error=>error.code==='external_unknown')
  assert.equal(calls,1)
  assert.equal(h.sql('SELECT status FROM jbr_native_external_receipts WHERE task_id=?',unknownTask.id).first().status,'unknown')

  mode='failed'
  const failedTask=insertTask(h,{space,run,agent:agent.id,business,idempotencyKey:'email-failed'})
  const failedAdapter=createSendGridEmailAdapter({db:h.env.DB,apiKey:'SG.'+'c'.repeat(32),from:'ops@example.com',
    fetchImpl:async()=>new Response(JSON.stringify({errors:['invalid recipient']}),{status:400})})
  await assert.rejects(failedAdapter.dispatch({input,scope:{space_id:space},task:failedTask}),error=>error.code==='external_failed')
  assert.equal(h.sql('SELECT status FROM jbr_native_external_receipts WHERE task_id=?',failedTask.id).first().status,'failed')
  const recovered=createSendGridEmailAdapter({db:h.env.DB,apiKey:'SG.'+'c'.repeat(32),from:'ops@example.com',
    fetchImpl:async()=>new Response('',{status:202})})
  const result=await recovered.dispatch({input,scope:{space_id:space},task:failedTask})
  assert.equal(result.status,'sent')
})
