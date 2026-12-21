import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setup} from './test-support/platform.mjs'
import {createNativeGateway} from './native-gateway.js'

test('native gateway exposes only mapped business records',async t=>{
  const h=setup(t),page=await h.ready()
  const agent=page.agents.find(row=>row.ref==='lin')
  const other=page.agents.find(row=>row.ref==='yu')
  const business=agent.business_ids[0],otherBusiness=other.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  h.sql('INSERT INTO jbr_agent_businesses(space_id,agent_id,business_id) VALUES(?,?,?)',space,agent.id,otherBusiness).run()
  const buyerId=randomUUID(),dealId=randomUUID(),now=new Date().toISOString()
  h.sql(`INSERT INTO jbr_buyers(space_id,id,name,region,contact,channel,memo,updated)
    VALUES(?,?,?,?,?,?,?,?)`,space,buyerId,'测试采购商','EU','','展会','',now).run()
  h.sql(`INSERT INTO jbr_deals(space_id,id,business_id,buyer_id,subject,source,created)
    VALUES(?,?,?,?,?,?,?)`,space,dealId,business,buyerId,'样品需求',null,now).run()
  h.sql(`INSERT INTO jbr_events(space_id,deal_id,revision,stage,note,next_step,due,assignee,author,created)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,space,dealId,1,'clarify','确认规格','准备内部清单','',h.sql('SELECT id FROM jbr_members LIMIT 1').first().id,'负责人',now).run()
  const gateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business})
  const tool=name=>gateway.tools.find(row=>row.name===name)
  const businesses=await tool('business.list').run({input:{}})
  assert.deepEqual(businesses.map(row=>row.id),[business])
  assert.deepEqual(Object.keys(businesses[0]).sort(),['brand','id','memo','mode','name','region','revision','updated'])
  const buyer=await tool('buyer.get').run({input:{buyer_id:buyerId}})
  assert.equal(buyer.id,buyerId)
  assert.deepEqual(Object.keys(buyer).sort(),['channel','contact','id','memo','name','region','revision','updated'])
  const deal=await tool('deal.get').run({input:{deal_id:dealId}})
  assert.equal(deal.id,dealId)
  assert.deepEqual(Object.keys(deal).sort(),['assignee','author','business_id','buyer_id','created','due','id','next_step','note','revision','source','stage','subject','updated'])
  const history=await tool('deal.history').run({input:{deal_id:dealId}})
  assert.equal(history.length,1)
  assert.deepEqual(Object.keys(history[0]).sort(),['assignee','author','created','due','next_step','note','revision','stage'])
  await assert.rejects(tool('business.get').run({input:{business_id:otherBusiness}}),/business_scope/)
  await assert.rejects(tool('deal.get').run({input:{deal_id:randomUUID()}}),/deal_scope/)
})

test('native gateway creates bounded drafts without sending or mutating business data',async t=>{
  const h=setup(t),page=await h.ready()
  const agent=page.agents.find(row=>row.ref==='lin')
  const business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const gateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business})
  const tool=name=>gateway.tools.find(row=>row.name===name)
  assert.deepEqual(gateway.tools.filter(row=>row.effect==='draft').map(row=>row.name),[
    'draft.email','draft.quote','draft.plan',
  ])
  const email=await tool('draft.email').run({input:{recipient:'buyer@example.invalid',subject:'试样确认',
    body:'请内部核对规格后再发送。',purpose:'试样跟进'}})
  assert.equal(email.kind,'email')
  assert.equal(email.status,'draft')
  assert.equal(email.requires_approval,true)
  assert.equal(email.scope.business_id,business)
  const quote=await tool('draft.quote').run({input:{buyer_name:'测试采购商',currency:'USD',valid_until:'7 days',
    terms:'待负责人复核',lines:[{name:'随行杯',quantity:10,unit:'件',unit_price_cents:1250,note:''}],note:'内部报价草稿'}})
  assert.equal(quote.kind,'quote')
  assert.equal(quote.total_cents,12500)
  const plan=await tool('draft.plan').run({input:{title:'试样跟进',steps:['核对规格','整理条款'],assumptions:['库存待核'],owner_note:''}})
  assert.deepEqual(plan.steps,['核对规格','整理条款'])
  assert.equal(plan.requires_approval,false)
  await assert.rejects(tool('draft.email').run({input:{subject:'secret: leaked',body:'x'}}),/draft_input/)
})

test('native gateway registers the approved OpenMausBot adapter without exposing it by default',async t=>{
  const h=setup(t),page=await h.ready()
  const agent=page.agents.find(row=>row.ref==='lin')
  const business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const defaultGateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business})
  assert.equal(defaultGateway.tools.some(row=>row.name==='openmausbot.dispatch'),false)
  let seen
  const gateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business,
    externalAdapters:{openmausbot:{dispatch:async value=>{seen=value;return {status:'completed'}}}}})
  const tool=gateway.tools.find(row=>row.name==='openmausbot.dispatch')
  assert.equal(tool.effect,'external')
  const result=await tool.run({input:{title:'已批准跟进',text:'请整理内部复盘。'},task:{id:'task-1'}})
  assert.equal(result.status,'completed')
  assert.equal(seen.input.text,'请整理内部复盘。')
  assert.equal(seen.scope.agent_id,agent.id)
  await assert.rejects(tool.run({input:{text:'token: leaked'},task:{id:'task-1'}}),/external_input/)
})

test('native gateway exposes email.send only when a provider adapter is injected',async t=>{
  const h=setup(t),page=await h.ready()
  const agent=page.agents.find(row=>row.ref==='lin')
  const business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  let seen
  const gateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business,
    externalAdapters:{email:{dispatch:async value=>{seen=value;return {status:'sent',provider:'sendgrid'}}}}})
  const tool=gateway.tools.find(row=>row.name==='email.send')
  assert.equal(tool.effect,'external')
  const result=await tool.run({input:{recipient:'buyer@example.com',subject:'试样确认',body:'请确认规格。',reply_to:''},
    task:{id:'task-1',idempotencyKey:'request-1'}})
  assert.equal(result.status,'sent')
  assert.equal(seen.input.recipient,'buyer@example.com')
  assert.equal(seen.scope.business_id,business)
  await assert.rejects(tool.run({input:{recipient:'buyer@example.com',subject:'x',body:'authorization: leaked'},
    task:{id:'task-1',idempotencyKey:'request-1'}}),/external_input/)
})

test('native gateway exposes quote.submit only when a commerce adapter is injected',async t=>{
  const h=setup(t),page=await h.ready()
  const agent=page.agents.find(row=>row.ref==='lin')
  const business=agent.business_ids[0]
  const space=h.sql('SELECT space_id FROM jbr_members LIMIT 1').first().space_id
  const defaultGateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business})
  assert.equal(defaultGateway.tools.some(row=>row.name==='quote.submit'),false)
  let seen
  const gateway=await createNativeGateway({db:h.env.DB,spaceId:space,agentId:agent.id,businessId:business,
    externalAdapters:{quote:{submit:async value=>{seen=value;return {status:'approved',quote_request_id:value.input.quote_request_id}}}}})
  const tool=gateway.tools.find(row=>row.name==='quote.submit')
  assert.equal(tool.effect,'external')
  const requestId=randomUUID()
  const result=await tool.run({input:{quote_request_id:requestId},task:{id:'task-1'}})
  assert.equal(result.status,'approved')
  assert.equal(result.quote_request_id,requestId)
  assert.equal(seen.input.quote_request_id,requestId)
  assert.equal(seen.scope.business_id,business)
  await assert.rejects(tool.run({input:{quote_request_id:requestId,extra:'x'},task:{id:'task-1'}}),/draft_input/)
})
