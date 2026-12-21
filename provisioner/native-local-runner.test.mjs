import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import worker from '../dist/server/index.js'
import {localDB} from '../worker/sqlite.mjs'
import {createLocalRunner} from './local-runner.mjs'
import {workspaceSlug} from './connector.mjs'

test('local runner wakes and completes a persisted native task without an OMB job',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'jbr-native-runner-'))
  const db=localDB(':memory:')
  let runner
  t.after(async()=>{await runner?.close();db.close();await rm(directory,{recursive:true,force:true})})
  const now=new Date().toISOString(),space=randomUUID(),actor='native-local-owner',member=randomUUID()
  const run=randomUUID(),department=randomUUID(),agent=randomUUID(),business=randomUUID(),task=randomUUID(),request=randomUUID()
  const sql=(statement,...values)=>db.prepare(statement).bind(...values).run()
  sql('INSERT INTO jbr_spaces(id,name,created) VALUES(?,?,?)',space,'Local',now)
  sql('INSERT INTO jbr_members(actor,space_id,id,alias,role,joined) VALUES(?,?,?,?,?,?)',actor,space,member,'Owner','owner',now)
  sql(`INSERT INTO jbr_onboarding_runs
    (id,space_id,actor,request_id,enterprise,alias,goal,owner_email,owner_email_status,status,needs_user_gate,
     workspace_slug,workspace_url,plan_json,plan_hash,plan_revision,plan_status,omb_token_envelope_json,error,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,run,space,actor,randomUUID(),'Local','Owner','Goal',
    'owner@example.invalid','pairing_completed','ready','',workspaceSlug(space),'','{}','',0,'none','{}','',now,now)
  sql('INSERT INTO jbr_businesses(space_id,id,name,region,brand,mode,memo,updated) VALUES(?,?,?,?,?,?,?,?)',
    space,business,'Supply','','','B2B','',now)
  sql(`INSERT INTO jbr_departments(space_id,id,run_id,ref,name,scope,purpose,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,space,department,run,'sales','Sales','Scope','','active',now,now)
  sql(`INSERT INTO jbr_agents(space_id,id,run_id,department_id,ref,openmaus_bot_id,name,title,responsibilities,
    work_style,personality,habits,approval_policy,status,greeting,thread_id,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,space,agent,run,department,'sales','bot','Lin','Lead','Read records',
    'careful','calm','daily','ask','active','Hello','thread',now,now)
  sql('INSERT INTO jbr_agent_businesses(space_id,agent_id,business_id) VALUES(?,?,?)',space,agent,business)
  sql(`INSERT INTO jbr_native_tasks
    (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
     runtime,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'queued',?,?)`,task,space,run,agent,business,
    request,request,'Read the current business','Reply with a concise internal summary','[]','native',now,now)
  const env={DB:db,JBR_PROVISIONER_TOKEN:'x'.repeat(32),JBR_OMB_TOKEN_KEK:Buffer.alloc(32).toString('base64'),
    OPENMAUSBOT_FLEET_DOMAIN:'fleet.example.invalid'}
  const generate=async()=>JSON.stringify({reply:'核实完成',steps:[]})
  runner=await createLocalRunner({worker,env,entities:new Map(),cliPath:process.execPath,generate,model:'local',directory})
  for(let i=0;i<30;i++){
    const row=db.prepare('SELECT status,result_json FROM jbr_native_tasks WHERE id=?').bind(task).first()
    if(row.status==='completed'){
      const result=JSON.parse(row.result_json)
      assert.equal(result.runtime,'native')
      assert.equal(result.reply,'核实完成')
      return
    }
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  assert.fail('native task was not completed by the local runner')
})

test('local runner executes an approved QuoteBuilder task through quote.submit',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'jbr-native-quote-runner-'))
  const db=localDB(':memory:')
  let runner
  t.after(async()=>{await runner?.close();db.close();await rm(directory,{recursive:true,force:true})})
  const now=new Date().toISOString(),space=randomUUID(),actor='native-quote-owner',member=randomUUID()
  const run=randomUUID(),department=randomUUID(),agent=randomUUID(),business=randomUUID(),product=randomUUID()
  const task=randomUUID(),request=randomUUID(),quote=randomUUID(),quoteRequest=randomUUID(),approval=randomUUID()
  const sql=(statement,...values)=>db.prepare(statement).bind(...values).run()
  sql('INSERT INTO jbr_spaces(id,name,created) VALUES(?,?,?)',space,'Local quote space',now)
  sql('INSERT INTO jbr_members(actor,space_id,id,alias,role,joined) VALUES(?,?,?,?,?,?)',actor,space,member,'Owner','owner',now)
  sql(`INSERT INTO jbr_onboarding_runs
    (id,space_id,actor,request_id,enterprise,alias,goal,owner_email,owner_email_status,status,needs_user_gate,
     workspace_slug,workspace_url,plan_json,plan_hash,plan_revision,plan_status,omb_token_envelope_json,error,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,run,space,actor,randomUUID(),'Local quote space','Owner','Goal',
    'owner@example.invalid','pairing_completed','ready','',workspaceSlug(space),'','{}','',0,'none','{}','',now,now)
  sql(`INSERT INTO jbr_businesses(space_id,id,name,region,brand,mode,memo,updated)
    VALUES(?,?,?,?,?,?,?,?)`,space,business,'Supply','','','B2B','',now)
  sql(`INSERT INTO jbr_departments(space_id,id,run_id,ref,name,scope,purpose,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,space,department,run,'sales','Sales','Scope','','active',now,now)
  sql(`INSERT INTO jbr_agents(space_id,id,run_id,department_id,ref,openmaus_bot_id,name,title,responsibilities,
    work_style,personality,habits,approval_policy,status,greeting,thread_id,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,space,agent,run,department,'sales','bot','Lin','Lead','Read records',
    'careful','calm','daily','ask','active','Hello','thread',now,now)
  sql('INSERT INTO jbr_agent_businesses(space_id,agent_id,business_id) VALUES(?,?,?)',space,agent,business)
  sql(`INSERT INTO jbr_commerce_products
    (space_id,business_id,id,sku,name,description,unit,unit_price_cents,shipping_per_unit_cents,currency,moq,lead_days,asset_url,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,space,business,product,'QUOTE-SKU','Quote product','',
    'case',6500,800,'USD',1,7,'',now,now)
  sql(`INSERT INTO jbr_quote_tickets
    (id,space_id,business_id,product_id,sku,quantity,retail_price_cents,zip,goods_cents,freight_cents,total_cents,
     margin_cents,expires_at,status,created_by,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'submitted',?,?,?)`,quote,space,business,product,'QUOTE-SKU',1,8000,'33602',6500,1300,7800,200,Math.floor(Date.now()/1000)+900,member,now,now)
  sql(`INSERT INTO jbr_quote_requests
    (id,space_id,business_id,quote_id,request_id,payload_hash,reference,neutral,consent,approval_id,status,created_by,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,'pending_approval',?,?,?)`,quoteRequest,space,business,quote,request,'a'.repeat(64),'PO-LOCAL',1,1,approval,member,now,now)
  sql(`INSERT INTO jbr_approvals
    (id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,proposed_action,status,decision_note,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,'',?,?)`,approval,space,run,agent,business,'native:'+task+':0','quote','确认报价提交',
    '执行已经核验的报价申请','quote.submit quote_request_id='+quoteRequest,'pending',now,now)
  const plan={reply:'报价申请已准备。',steps:[{kind:'tool',tool:'quote.submit',reason:'提交已核验报价',input:{quote_request_id:quoteRequest}}]}
  const approvalData={id:approval,taskId:task,spaceId:space,agentId:agent,businessId:business,tool:'quote.submit',
    input:{quote_request_id:quoteRequest},kind:'quote',title:'确认报价提交',detail:'执行已经核验的报价申请',
    reason:'执行已经核验的报价申请',proposed_action:'quote.submit quote_request_id='+quoteRequest,status:'pending',createdAt:now,step:0}
  const result={version:1,runtime:'native',taskId:task,idempotencyKey:request,status:'needs_approval',reply:plan.reply,
    plan,receipts:[],approval:approvalData,createdAt:now,replayed:false}
  sql(`INSERT INTO jbr_native_tasks
    (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
     runtime,status,plan_json,result_json,approval_id,decision_json,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,task,space,run,agent,business,request,request,'提交报价申请','报价申请完成',
    JSON.stringify(['quote_request:'+quoteRequest,'quote:'+quote]),'native','queued',JSON.stringify(plan),JSON.stringify(result),
    approval,JSON.stringify({request_id:request,decision:'approved',note:'',decided_by:member,decided_at:now}),now,now)
  const env={DB:db,JBR_PROVISIONER_TOKEN:'x'.repeat(32),JBR_OMB_TOKEN_KEK:Buffer.alloc(32).toString('base64'),
    OPENMAUSBOT_FLEET_DOMAIN:'fleet.example.invalid'}
  runner=await createLocalRunner({worker,env,entities:new Map(),cliPath:process.execPath,
    generate:async()=>JSON.stringify({reply:'报价已提交'}),model:'local',directory})
  for(let i=0;i<40;i++){
    const row=db.prepare(`SELECT t.status,r.status AS request_status,q.status AS quote_status,a.status AS approval_status
      FROM jbr_native_tasks t JOIN jbr_quote_requests r ON r.approval_id=t.approval_id
      JOIN jbr_quote_tickets q ON q.id=r.quote_id JOIN jbr_approvals a ON a.id=t.approval_id WHERE t.id=?`).bind(task).first()
    if(row.status==='completed'){
      assert.equal(row.request_status,'approved')
      assert.equal(row.quote_status,'approved')
      assert.equal(row.approval_status,'completed')
      return
    }
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  assert.fail('local runner did not execute the approved QuoteBuilder task')
})
