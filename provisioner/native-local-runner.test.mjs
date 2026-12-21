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
