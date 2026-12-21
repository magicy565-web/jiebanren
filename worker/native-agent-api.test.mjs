import {test} from 'node:test'
import assert from 'node:assert/strict'
import {id,setup} from './test-support/platform.mjs'

test('native command and task lease work without OpenMausBot configuration',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  delete h.env.JBR_OMB_TOKEN_KEK
  delete h.env.OPENMAUSBOT_FLEET_DOMAIN
  const input={request_id:id(),agent_id:agent.id,business_id:business,text:'读取业务记录并整理内部摘要。'}
  const task=await h.owner.call('native-command',input)
  assert.equal(task.status,'queued')
  assert.equal((await h.owner.call('native-command',input)).reused,true)
  await h.owner.call('native-command',{...input,request_id:id(),text:'token: leaked'},400)
  const claim=await (await h.control('native/claim',{worker_id:'native-test'})).json()
  assert.equal(claim.task.id,task.id)
  const result={runtime:'native',status:'completed',reply:'已整理内部摘要。',plan:{reply:'已整理内部摘要。',steps:[]},
    receipts:[{step:0,tool:'business.list',effect:'read',input:{},result:{items:1}}]}
  const completed=await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:claim.task.lease_token,status:'completed',plan:result.plan,result,receipts:result.receipts})
  assert.equal(completed.status,200)
  assert.equal((await h.owner.get()).native_tasks[0].status,'completed')
  assert.equal((await h.owner.get()).native_receipts[0].tool,'business.list')
})

test('native approval is persisted, can be rejected independently of OpenMausBot, and replays idempotently',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  delete h.env.JBR_OMB_TOKEN_KEK
  delete h.env.OPENMAUSBOT_FLEET_DOMAIN
  const input={request_id:id(),agent_id:agent.id,business_id:business,text:'准备一份需要负责人确认的报价发送动作。'}
  const task=await h.owner.call('native-command',input)
  const claim=await (await h.control('native/claim',{worker_id:'native-approval-test'})).json()
  const plan={reply:'发送前需要负责人确认。',steps:[{kind:'tool',tool:'quote.send',reason:'发送报价',input:{quote_id:'quote-1'}}]}
  const pending=await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:claim.task.lease_token,status:'needs_approval',plan,
    result:{runtime:'native',status:'needs_approval',reply:plan.reply,plan,receipts:[],
      approval:{tool:'quote.send',step:0,reason:'发送报价前请负责人确认',input:{quote_id:'quote-1'}}},
    receipts:[],approval:{tool:'quote.send',step:0,reason:'发送报价前请负责人确认',input:{quote_id:'quote-1'}}})
  assert.equal(pending.status,200)
  const snapshot=await h.owner.get()
  const approval=snapshot.approvals.find(row=>row.external_key.startsWith('native:'+task.id+':'))
  assert.equal(approval.source,'native')
  assert.equal(approval.native_task_id,task.id)
  const decisionInput={request_id:id(),decision:'rejected',note:'先补充价格有效期'}
  const decided=await h.owner.call('native-tasks/'+task.id+'/decision',decisionInput)
  assert.equal(decided.status,'queued')
  const replay=await h.owner.call('native-tasks/'+task.id+'/decision',decisionInput)
  assert.equal(replay.reused,true)
  const next=await (await h.control('native/claim',{worker_id:'native-approval-test'})).json()
  assert.equal(next.task.id,task.id)
  const rejected=await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:next.task.lease_token,status:'rejected',plan,result:{runtime:'native',status:'rejected',
      reply:'已记录驳回决定。',plan,receipts:[],approval:{...approval,status:'rejected'}},receipts:[]})
  assert.equal(rejected.status,200)
  const final=await h.owner.get()
  assert.equal(final.native_tasks.find(row=>row.id===task.id).status,'rejected')
  assert.equal(final.approvals.find(row=>row.id===approval.id).status,'rejected')
})

test('approved native action is requeued, executed once, and closes its approval',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  delete h.env.JBR_OMB_TOKEN_KEK
  delete h.env.OPENMAUSBOT_FLEET_DOMAIN
  const input={request_id:id(),agent_id:agent.id,business_id:business,text:'准备转交一条已批准的内部指令。'}
  const task=await h.owner.call('native-command',input)
  const firstClaim=await (await h.control('native/claim',{worker_id:'native-approval-complete'})).json()
  const plan={reply:'发送前需要负责人确认。',steps:[{kind:'tool',tool:'openmausbot.dispatch',reason:'转交内部复盘',input:{title:'复盘',text:'请整理本周复盘。'}}]}
  await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:firstClaim.task.lease_token,status:'needs_approval',plan,
    result:{runtime:'native',status:'needs_approval',reply:plan.reply,plan,receipts:[],
      approval:{kind:'external_message',tool:'openmausbot.dispatch',step:0,title:'转交前确认',reason:'请确认内部转交',
        proposed_action:'openmausbot.dispatch',input:{title:'复盘',text:'请整理本周复盘。'}}},receipts:[],
    approval:{kind:'external_message',tool:'openmausbot.dispatch',step:0,title:'转交前确认',reason:'请确认内部转交',
      proposed_action:'openmausbot.dispatch',input:{title:'复盘',text:'请整理本周复盘。'}}})
  const approval=(await h.owner.get()).approvals.find(row=>row.external_key.startsWith('native:'+task.id+':'))
  const decision=await h.owner.call('native-tasks/'+task.id+'/decision',{
    request_id:id(),decision:'approved',note:'可以转交'})
  assert.equal(decision.status,'queued')
  const secondClaim=await (await h.control('native/claim',{worker_id:'native-approval-complete'})).json()
  assert.equal(secondClaim.task.decision.decision,'approved')
  const completed=await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:secondClaim.task.lease_token,status:'completed',plan,
    result:{runtime:'native',status:'completed',reply:'已转交。',plan,receipts:[
      {step:0,tool:'openmausbot.dispatch',effect:'external',input:{title:'复盘',text:'请整理本周复盘。'},
        result:{status:'completed',provider:'openmausbot',thread_id:'thread-1'}}]},
    receipts:[{step:0,tool:'openmausbot.dispatch',effect:'external',input:{title:'复盘',text:'请整理本周复盘。'},
      result:{status:'completed',provider:'openmausbot',thread_id:'thread-1'}}]})
  assert.equal(completed.status,200)
  const final=await h.owner.get()
  assert.equal(final.native_tasks.find(row=>row.id===task.id).status,'completed')
  assert.equal(final.approvals.find(row=>row.id===approval.id).status,'completed')
  assert.equal(final.native_receipts.find(row=>row.task_id===task.id).effect,'external')
})

test('approved native execution failure closes the decision without claiming success',async t=>{
  const h=setup(t),page=await h.ready(),agent=page.agents[0],business=agent.business_ids[0]
  delete h.env.JBR_OMB_TOKEN_KEK
  delete h.env.OPENMAUSBOT_FLEET_DOMAIN
  const input={request_id:id(),agent_id:agent.id,business_id:business,text:'执行一条会失败的已批准动作。'}
  const task=await h.owner.call('native-command',input)
  const claim=await (await h.control('native/claim',{worker_id:'native-approval-failure'})).json()
  const plan={reply:'等待负责人确认。',steps:[{kind:'tool',tool:'openmausbot.dispatch',reason:'转交内部动作',input:{text:'请转交。'}}]}
  const approvalInput={kind:'external_message',tool:'openmausbot.dispatch',step:0,title:'转交前确认',reason:'请确认',
    proposed_action:'openmausbot.dispatch',input:{text:'请转交。'}}
  await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:claim.task.lease_token,status:'needs_approval',plan,
    result:{runtime:'native',status:'needs_approval',reply:plan.reply,plan,receipts:[],approval:approvalInput},
    receipts:[],approval:approvalInput})
  const approval=(await h.owner.get()).approvals.find(row=>row.external_key.startsWith('native:'+task.id+':'))
  await h.owner.call('native-tasks/'+task.id+'/decision',{request_id:id(),decision:'approved',note:'允许执行'})
  const next=await (await h.control('native/claim',{worker_id:'native-approval-failure'})).json()
  await h.control('native-tasks/'+task.id+'/complete',{
    lease_token:next.task.lease_token,status:'failed',error:'OpenMausBot 暂时不可达',plan,result:{runtime:'native',status:'failed',plan},receipts:[]})
  const final=await h.owner.get()
  assert.equal(final.native_tasks.find(row=>row.id===task.id).status,'failed')
  const saved=final.approvals.find(row=>row.id===approval.id)
  assert.equal(saved.status,'approved')
  assert.match(saved.decision_note,/执行失败/)
  const retryInput={request_id:id(),note:'已修复连接器配置，请重新发送'}
  const retry=await h.owner.call('native-tasks/'+task.id+'/retry',retryInput)
  assert.equal(retry.status,'queued')
  const replay=await h.owner.call('native-tasks/'+task.id+'/retry',retryInput)
  assert.equal(replay.reused,true)
})
