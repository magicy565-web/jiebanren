import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setup} from '../worker/test-support/platform.mjs'
import {createOpenMausBotExternalAdapter} from './native-external.mjs'

test('OpenMausBot external adapter reuses the existing restricted CLI contract and deterministic send id',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const run=h.sql('SELECT id,workspace_slug FROM jbr_onboarding_runs WHERE space_id=? ORDER BY created_at DESC LIMIT 1',space).first()
  const taskId=randomUUID(),requestId=randomUUID(),now=new Date().toISOString()
  h.sql(`INSERT INTO jbr_native_tasks
    (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
     runtime,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'leased',?,?)`,taskId,space,run.id,agent.id,business,
    requestId,requestId,'Approved follow-up','Return an internal reply','[]','native',now,now).run()
  let profileArgs,turnArgs
  const cli={
    async requireRestrictedProfile(...args){profileArgs=args},
    async turn(args){turnArgs=args;return {state:'completed',thread:'thread-1',reply:'已完成内部转交。'}},
  }
  const adapter=createOpenMausBotExternalAdapter({
    db:h.env.DB,domain:'fleet.example.invalid',clientFor:url=>{assert.equal(url,'https://'+run.workspace_slug+'.fleet.example.invalid');return cli},
    vault:{get:async scope=>{assert.deepEqual(scope,{spaceId:space,runId:run.id});return 'omb_sess_'+'a'.repeat(43)}},
  })
  const task={id:taskId,idempotencyKey:requestId}
  const result=await adapter.dispatch({input:{title:'内部转交',text:'请整理已批准的复盘。'},scope:{space_id:space},task})
  assert.equal(result.status,'completed')
  assert.equal(result.provider,'openmausbot')
  assert.equal(profileArgs[0],agent.openmaus_bot_id)
  assert.equal(turnArgs.botId,agent.openmaus_bot_id)
  assert.equal(turnArgs.text,'请整理已批准的复盘。')
  assert.match(turnArgs.sendId,/^jbr_[a-f0-9]{64}$/)
  const firstSendId=turnArgs.sendId
  await adapter.dispatch({input:{title:'内部转交',text:'请整理已批准的复盘。'},scope:{space_id:space},task})
  assert.equal(turnArgs.sendId,firstSendId)
})
