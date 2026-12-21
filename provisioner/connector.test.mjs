import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createCipheriv,randomBytes,randomUUID} from 'node:crypto'
import {mkdtemp,readFile,rm,writeFile,readdir,stat} from 'node:fs/promises'
import path from 'node:path'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'

import {readConfig} from './config.mjs'
import {FleetAgentClient,FleetAgentError} from './fleet-agent.mjs'
import {PlatformApi,PlatformApiError} from './platform-api.mjs'
import {OpenMausCli,OpenMausCliError,parseTurn,sendKey} from './openmaus-cli.mjs'
import {TokenVault,decryptOmbEnvelope} from './secrets.mjs'
import {validatePlan,buildTeamConfig,plannerProfile,parseTaskReply,parseIntroduction} from './team-profile.mjs'
import {createConnector,provisionWorkspace,workspaceSlug} from './connector.mjs'

const domain='tenant.example.test'
const token=()=> 'omb_sess_'+randomBytes(32).toString('base64url')
const noop=async()=>{}
const plan={
  businesses:[{id:'dev',name:'园林设计咨询',region:'宁波',brand:'',mode:'咨询',memo:'验证需求'}],
  departments:[{id:'garden',name:'园林设计部',scope:'方案设计',purpose:'满足设计委托',business_ref:'dev'},
    {id:'ops',name:'项目管理部',scope:'协调排期',purpose:'跟进项目',business_ref:''}],
  agents:[{id:'yan',name:'小言',title:'景观规划',responsibilities:['出具草案'],style:'稳健',personality:'细心',habits:'先列依据',department_id:'garden',business_ref:'dev'},
    {id:'nan',name:'小南',title:'项目协调',responsibilities:['按进度汇报'],style:'善于协调',personality:'主动',habits:'每日整理',department_id:'ops',business_ref:''}]
}
async function temporary(t){
  const dir=await mkdtemp(path.join(import.meta.dirname,'.test-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  return dir
}
function envelope(plaintext,key,{spaceId,runId}){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from('jbr-omb-token:v1:'+spaceId+':'+runId))
  const data=Buffer.concat([cipher.update(plaintext,'utf8'),cipher.final()])
  return {version:1,iv_b64:iv.toString('base64'),ciphertext_b64:data.toString('base64'),tag_b64:cipher.getAuthTag().toString('base64')}
}
function setup(overrides={}){
  const spaceId=randomUUID(),runId=randomUUID(),secret=token(),kek=randomBytes(32)
  const slug=workspaceSlug(spaceId),url='https://'+slug+'.'+domain
  const events=[],completions=[],operations=[],bots=[]
  const api={
    event:async(job,e)=>events.push({event_key:e.eventKey,type:e.type,payload:e.payload}),
    heartbeat:noop,
    complete:async(job,result)=>completions.push(result),
  }
  const fleet={
    listWorkspaces:async()=>({domain,workspaces:operations.includes('create')?[{slug,live:'active'}]:[]}),
    createWorkspace:async()=>{operations.push('create');return {ok:true}},
  }
  const vault={get:async()=>secret,put:async()=>operations.push('persist')}
  const cli={
    identify:async()=>{operations.push('identity');return 'environment-a'},
    requireEngine:async()=>operations.push('engine'),
    listBots:async()=>bots,
    apply:async({bots:[b]})=>{
      const existing=bots.find(x=>x.name===b.name)
      if(existing)return existing
      operations.push('create:'+b.name)
      const row={...b,id:randomUUID(),section:b.team}
      bots.push(row)
      return row
    },
    turn:async({botId,sendId,title})=>{
      operations.push('call:'+sendId)
      const reply=title.includes('目标')?JSON.stringify(plan):'我是 '+bots.find(x=>x.id===botId).name
      return {state:'completed',reply,thread:randomUUID()}
    }
  }
  const config={fleetDomain:domain,workerId:'worker-a',kek,heartbeatMs:overrides.heartbeatMs??60000}
  const job=(kind,extra={})=>({id:randomUUID(),kind,space_id:spaceId,run_id:runId,lease_token:randomUUID(),attempts:1,
    payload:{
      owner_email:'owner@example.test',workspace_slug:slug,goal:'我要做园林设计业务',
      ...(kind==='provision'?{}:{omb_url:url,credential_ref:runId}),
      ...(kind==='configure_team'?{omb_token_envelope:envelope(secret,kek,{spaceId,runId})}:{}),
      ...(kind==='plan'?{action_confirmed_at:new Date().toISOString(),action_confirmed_by:randomUUID()}:{}),
      prior_events:structuredClone(events),...extra
    }})
  const connector=createConnector(config,{api,fleet,vault,clientFor:()=>cli,sleep:noop,...overrides})
  return {...connector,events,operations,completions,job,cli,secret,config,vault,bots,url,slug}
}

test('configuration accepts only an isolated platform origin, absolute host paths and server secrets',async t=>{
  const dir=await temporary(t)
  const env={JBR_PROVISIONER_URL:'https://example.test',JBR_PROVISIONER_TOKEN:randomBytes(32).toString('hex'),
    JBR_OMB_TOKEN_KEK:randomBytes(32).toString('base64'),JBR_PROVISIONER_DATA_DIR:dir,
    OMB_FLEET_DOMAIN:domain,OMB_FLEET_SOCKET:path.join(dir,'socket'),OMB_CLI_PATH:path.join(dir,'cli.js')}
  assert.equal(readConfig(env).fleetDomain,domain)
  assert.equal(readConfig({...env,OPENMAUSBOT_FLEET_DOMAIN:domain.toUpperCase(),OMB_FLEET_DOMAIN:undefined}).fleetDomain,domain)
  assert.throws(()=>readConfig({...env,OPENMAUSBOT_FLEET_DOMAIN:'another.example.test'}),/domains differ/)
  for(const field of [{JBR_PROVISIONER_URL:'http://example.test'},{JBR_PROVISIONER_URL:'https://a:b@example.test'},
     {OMB_FLEET_DOMAIN:'../bogus'},{JBR_PROVISIONER_WORKER_ID:'bad id'},{JBR_OMB_TOKEN_KEK:'short'}])
    assert.throws(()=>readConfig({...env,...field}))
})

test('slug is stable across runs and distinct per enterprise',()=>{
  const id=randomUUID()
  assert.match(workspaceSlug(id),/^jbr-[a-f0-9]{16}$/)
  assert.equal(workspaceSlug(id),workspaceSlug(id))
  assert.notEqual(workspaceSlug(id),workspaceSlug(randomUUID()))
  assert.throws(()=>workspaceSlug('..'))
})

test('real local HTTP-over-socket transport is allowlisted and only passes the one admin',async t=>{
  const dir=await temporary(t)
  const socketPath=process.platform==='win32'?'\\\\.\\pipe\\jbr-tests-'+randomUUID():path.join(dir,'fleet.sock')
  const history=[]
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req)body+=chunk
    history.push([req.method,req.url,body&&JSON.parse(body)])
    res.writeHead(200,{'content-type':'application/json'})
    res.end(JSON.stringify(req.url.includes('statusOnly')?{domain,workspaces:[]}:{ok:true}))
  })
  server.listen(socketPath)
  await once(server,'listening')
  t.after(()=>server.close())
  const fleet=new FleetAgentClient({socketPath})
  await fleet.health()
  const slug=workspaceSlug(randomUUID())
  await fleet.createWorkspace({slug,adminEmail:'a@test.invalid',anthropicKey:'unexpected',monthlyCapUsd:30})
  assert.deepEqual(await fleet.listWorkspaces(),{domain,workspaces:[]})
  await assert.rejects(fleet.request('DELETE','/workspaces/'+slug))
  await assert.rejects(fleet.request('GET','/workspaces'))
  assert.deepEqual(history,[['GET','/health',''],['POST','/workspaces',{slug,admins:['a@test.invalid'],members:[]}],['GET','/workspaces?statusOnly=true','']])
})

test('ambiguous create response reconciles by slug and never sends duplicate creation',async()=>{
  const slug=workspaceSlug(randomUUID())
  let tries=0,creates=0
  const options={slug,domain,email:'x@test.invalid',sleep:noop,check:()=>{},fleet:{
    createWorkspace:async()=>{creates++;throw new FleetAgentError('timeout')},
    listWorkspaces:async()=>({domain,workspaces:!tries++?[]:[{slug,live:tries===2?'provisioning':'active'}]})}}
  assert.equal(await provisionWorkspace(options),'https://'+slug+'.'+domain)
  await provisionWorkspace(options)
  assert.equal(creates,1)
  await assert.rejects(provisionWorkspace({...options,domain:'wrong.test'}))
  await assert.rejects(provisionWorkspace({...options,email:'@example.test'}))
})

test('control plane protects bearer, credential and lease, retries identical event/completion but not ambiguous claim',async()=>{
  const job=setup().job('provision'),count={},sent=[],secret=randomBytes(32).toString('hex')
  const api=new PlatformApi({baseUrl:'https://app.test',token:secret,sleep:noop,fetchImpl:async(url,request)=>{
    assert.equal(url.origin,'https://app.test')
    assert.equal(request.headers.authorization,'Bearer '+secret)
    assert.equal(request.redirect,'error')
    sent.push(request.body)
    const type=url.pathname.split('/').pop()
    count[type]=(count[type]||0)+1
    if(count[type]===1)return Response.json({error:secret},{status:503})
    if(type==='heartbeat')return Response.json({error:secret},{status:409})
    return Response.json(type==='claim'?{job}:{ok:true})
  }})
  await assert.rejects(api.claim('worker'),e=>!e.message.includes(secret))
  assert.equal(count.claim,1)
  assert.equal((await api.claim('worker')).job.id,job.id)
  await api.event(job,{eventKey:'workspace_start',type:'workspace_started',title:'创建工作区'})
  await api.complete(job,{status:'needs_user',gate:'pairing'})
  await assert.rejects(api.heartbeat(job),{status:409})
  assert.deepEqual(count,{claim:2,events:2,complete:2,heartbeat:2})
  assert.equal(sent[2],sent[3])
  assert.equal(sent[4],sent[5])
  assert.equal(JSON.parse(sent[5]).needs_user_gate,'pairing')
  assert.equal(JSON.parse(sent[5]).lease_token,job.lease_token)
  await assert.rejects(api.post('/api/provisioner/jobs/../evil',{}))
})

test('vault authenticates tenant/run, stores no plaintext, rejects tampered envelopes',async t=>{
  const dir=await temporary(t),key=randomBytes(32),secret=token()
  const scope={spaceId:randomUUID(),runId:randomUUID()}
  const data=envelope(secret,key,scope)
  assert.equal(decryptOmbEnvelope(data,{key,...scope}),secret)
  assert.throws(()=>decryptOmbEnvelope(data,{key,...scope,spaceId:randomUUID()}))
  assert.throws(()=>decryptOmbEnvelope({...data,tag_b64:randomBytes(16).toString('base64')},{key,...scope}))
  const store=new TokenVault({directory:dir,key})
  for(const invalid of [secret.slice(0,-1),secret.replace('sess','pair')]){
    assert.throws(()=>decryptOmbEnvelope(envelope(invalid,key,scope),{key,...scope}))
    await assert.rejects(store.put(invalid,scope))
  }
  const file=await store.put(secret,scope)
  assert.equal((await readFile(file,'utf8')).includes(secret),false)
  if(process.platform!=='win32')assert.equal((await stat(file)).mode&0o777,0o600)
  const other={...scope,runId:randomUUID()}
  await writeFile(store.file(other.spaceId,other.runId),await readFile(file))
  await assert.rejects(store.get(other))
  await store.put(secret,scope)
  assert.equal(await store.get(scope),secret)
})

test('plan is data only, graph is checked, each profile has bounded rights',()=>{
  assert.deepEqual(validatePlan(plan),plan)
  const config=buildTeamConfig(plan,randomUUID())
  for(const b of [...config.bots,...plannerProfile(randomUUID()).bots]){
    assert.equal(b.approval,'ask')
    assert.equal(b.computer,'off')
    assert.equal(b.browser,false)
    assert.deepEqual(b.tools,{allow:[]})
    assert.equal(Object.hasOwn(b,'model'),false)
  }
  assert.equal(config.teams.some(team=>team.prune),false)
  assert.match(config.bots[0].soul,/小言.*园林设计部/)
  for(const change of [p=>p.agents[0].approval='full',p=>p.agents[0].tools={allow:['native:*']},p=>p.engines={},
    p=>p.agents[1].name=p.agents[0].name,p=>p.agents[0].department_id='bad',p=>p.agents[0].responsibilities=[],
    p=>p.agents[0].style='',p=>p.departments[0].scope='bad\n'.repeat(101),p=>p.agents.pop()]){
    const invalid=structuredClone(plan)
    change(invalid)
    assert.throws(()=>validatePlan(invalid))
  }
})

test('provision and pairing never call the engine; planning starts only after explicit request',async()=>{
  const s=setup()
  assert.equal((await s.processJob(s.job('provision'))).gate,'pairing')
  assert.equal((await s.processJob(s.job('configure_team'))).gate,'plan_request')
  assert.deepEqual(s.operations,['create','identity','persist'])
  assert.equal((await s.processJob(s.job('plan',{action_confirmed_at:''}))).status,'failed')
  assert.equal(s.operations.includes('engine'),false)
  assert.equal((await s.processJob(s.job('plan'))).status,'ready')
  assert.deepEqual(s.events.map(e=>e.type),['workspace_started','workspace_ready','tenant_paired','step_failed',
    'planner_configured','plan_generated','department_added','agent_added','agent_greeting','department_added','agent_added','agent_greeting','team_ready'])
  assert.equal(s.operations.filter(x=>x.startsWith('call:')).length,3)
  assert.equal(JSON.stringify(s.events).includes(s.secret),false)
  const rows=s.events.filter(e=>e.type==='agent_greeting')
  assert.equal(rows[0].payload.greeting,'我是 小言')
  assert.equal(rows[1].payload.greeting,'我是 小南')
  const retry=await s.processJob(s.job('plan'))
  assert.equal(retry.status,'ready')
  assert.equal(s.operations.filter(x=>x.startsWith('call:')).length,3)
})

test('missing provider, invalid scope, wrong tenant or invalid plan leave no fake greetings',async()=>{
  const s=setup()
  s.cli.requireEngine=async()=>{throw new OpenMausCliError('ai_setup')}
  assert.equal((await s.processJob(s.job('plan'))).gate,'ai_setup')
  assert.deepEqual(s.operations,['identity'])
  assert.equal((await s.processJob(s.job('plan',{omb_url:'https://different.test'}))).status,'failed')
  assert.deepEqual(s.operations,['identity'])
  assert.equal((await s.processJob(s.job('plan',{credential_ref:randomUUID()}))).status,'failed')
  s.cli.requireEngine=noop
  s.cli.turn=async()=>({state:'completed',thread:'id',reply:'not a plan'})
  assert.equal((await s.processJob(s.job('plan'))).status,'failed')
  assert.equal(s.events.some(e=>['team_ready','agent_greeting'].includes(e.type)),false)
})

test('lease renewal failure stops further effects and does not complete stale job',async()=>{
  const s=setup({heartbeatMs:5})
  s.api.heartbeat=async()=>{throw new PlatformApiError('expired',{status:409})}
  s.cli.requireEngine=async()=>wait(25)
  await assert.rejects(s.processJob(s.job('plan')),{code:'lease_lost'})
  assert.deepEqual(s.operations,['identity'])
  assert.deepEqual(s.completions,[])
})

test('a cached credential is never used without a matching reference or to replace a bad envelope',async()=>{
  const s=setup()
  let lookups=0
  s.vault.get=async()=>{lookups++;return s.secret}
  for(const extra of [{credential_ref:undefined},{credential_ref:''},{omb_token_envelope:{version:5}}]){
    assert.equal((await s.processJob(s.job('plan',extra))).gate,'pairing')
  }
  assert.equal(lookups,0)
  assert.deepEqual(s.operations,[])
  assert.equal((await s.processJob(s.job('plan'))).status,'ready')
  assert.equal(lookups,1)
})

test('invalid receipts fail promptly while ambiguous platform errors preserve the lease for recovery',async()=>{
  for(const status of [400,413,422,409,503]){
    const s=setup()
    const save=s.api.event
    s.api.event=async(job,event)=>{
      if(event.type==='agent_greeting')throw new PlatformApiError('fixture',{status})
      return save(job,event)
    }
    if([409,503].includes(status)){
      await assert.rejects(s.processJob(s.job('plan')),{status})
      assert.equal(s.completions.length,0)
    }else{
      assert.equal((await s.processJob(s.job('plan'))).status,'failed')
      assert.equal(s.completions.length,1)
      assert.equal(s.events.at(-1).payload.code,'invalid_introduction')
    }
    assert.equal(s.events.some(e=>e.type==='team_ready'),false)
    assert.equal(s.bots.length,2)
  }
})

test('commands address only registered bot ids; owner approval pauses and records no invented answer',async()=>{
  const s=setup()
  await s.processJob(s.job('plan'))
  const payload={agent_id:s.bots[1].id,command_id:randomUUID(),send_id:randomUUID(),text:'整理本周工作'}
  const result=await s.processJob(s.job('command',payload))
  assert.equal(result.result.reply,'我是 小言')
  assert.equal((await s.processJob(s.job('command',{...payload,agent_id:s.bots[0].id}))).status,'failed')
  s.cli.turn=async()=>({state:'needs-input',thread:randomUUID(),reply:''})
  const paused=await s.processJob(s.job('command',{...payload,command_id:randomUUID()}))
  assert.equal(paused.gate,'owner_approval')
  assert.equal(paused.result.reply,undefined)
  const suggestion={reply:'请确认范围',approval:{kind:'budget',title:'报价',detail:'范围待定',proposed_action:'仅拟定草稿'}}
  assert.deepEqual(parseTaskReply(JSON.stringify(suggestion)),suggestion)
})

test('strict CLI report decoder only accepts the matching bot transcript and task',()=>{
  const id=sendKey('test',randomUUID())
  const report={state:'completed',threadId:randomUUID(),sendId:id,ok:true,exitCode:0,
    reply:{text:'本次答复'},messages:[{kind:'text',role:'bot',text:'本次答复'}]}
  assert.equal(parseTurn(report,id).reply,'本次答复')
  assert.throws(()=>parseTurn(report,sendKey('other')))
  assert.throws(()=>parseTurn({...report,reply:{text:'其他答复'}},id))
  assert.throws(()=>parseTurn({...report,reply:null},id))
  assert.throws(()=>parseTurn({...report,messages:undefined},id))
  assert.throws(()=>parseTurn({...report,messages:[{kind:'text',role:'user',text:'本次答复'}]},id))
})

test('default engine that cannot disable all tools stops before CLI apply or model invocation',async t=>{
  const workDir=await temporary(t)
  let driverKind='claudeAgent'
  const cli=new OpenMausCli({cliPath:import.meta.filename,workDir,url:'https://tenant.invalid',
    fetchImpl:async()=>Response.json({modelSelection:{instanceId:'owner',model:'test'}})})
  cli.run=async([action])=>{
    if(action==='doctor')return {ok:true,health:{app:'openmausbot'},availableEngineCount:1}
    if(action==='models')return {instances:[{instanceId:'owner',driverKind,snapshot:{state:'available'},models:{default:'test'}}]}
    assert.fail('Unexpected model invocation or change')
  }
  for(driverKind of ['claudeAgent','codex','unknown'])await assert.rejects(cli.requireEngine(token()),{code:'unsupported_engine'})
  driverKind='openai-compat'
  assert.deepEqual(await cli.requireEngine(token()),{instanceId:'owner',model:'test'})
  const s=setup()
  s.cli.requireEngine=async()=>{throw new OpenMausCliError('unsupported_engine')}
  assert.equal((await s.processJob(s.job('plan'))).gate,'ai_setup')
  assert.equal(s.events.at(-1).type,'provider_required')
  assert.equal(s.bots.length,0)
})

test('approval resume reuses the same planner send id and does not create a second planner',async()=>{
  const s=setup()
  const real=s.cli.turn
  let first=true
  const ids=[]
  s.cli.turn=async args=>{
    if(args.title.includes('目标'))ids.push(args.sendId)
    if(first){first=false;return {state:'needs-input',thread:randomUUID()}}
    return real(args)
  }
  assert.equal((await s.processJob(s.job('plan'))).gate,'owner_approval')
  assert.equal((await s.processJob(s.job('plan'))).status,'ready')
  assert.equal(ids.length,2)
  assert.equal(ids[0],ids[1])
  assert.equal(s.events.filter(e=>e.type==='planner_configured').length,1)
})

test('a changed goal before the first plan uses a fresh planner send id without recreating the planner',async()=>{
  const s=setup()
  const calls=[]
  s.cli.turn=async args=>{
    calls.push(args)
    return {state:'needs-input',thread:randomUUID()}
  }
  const goal='我要做园林设计业务，也做定制供货'
  for(const extra of [{},{goal},{goal}]){
    assert.equal((await s.processJob(s.job('plan',extra))).gate,'owner_approval')
  }
  assert.equal(calls.length,3)
  assert.match(calls[1].text,/也做定制供货/)
  assert.notEqual(calls[0].sendId,calls[1].sendId)
  assert.equal(calls[1].sendId,calls[2].sendId)
  assert.equal(s.bots.length,1)
})

test('unrelated same-name bot is never edited, even if it is in the expected department',async()=>{
  const s=setup()
  s.bots.push({id:'outside',name:plan.agents[1].name,section:plan.departments[1].name,description:'Another user profile'})
  const result=await s.processJob(s.job('plan'))
  assert.equal(result.status,'failed')
  assert.equal(s.bots[0].description,'Another user profile')
  assert.equal(s.events.some(e=>e.type==='agent_added'),false)
})

test('same-name bot with a changed title is not adopted by the planned Agent',async()=>{
  const s=setup()
  const run=s.job('plan')
  const desired=buildTeamConfig(plan,run.run_id).bots[1]
  s.bots.push({id:'outside-title',name:desired.name,section:desired.team,
    description:desired.description,title:'旧职位'})
  const result=await s.processJob({...run,payload:{...run.payload,prior_events:[]}})
  assert.equal(result.status,'failed')
  assert.equal(s.bots.find(b=>b.id==='outside-title').title,'旧职位')
  assert.equal(s.events.some(e=>e.type==='agent_added'),false)
})

test('a completed command is replayed without running again, including an approval proposal',async()=>{
  const s=setup()
  await s.processJob(s.job('plan'))
  const payload={agent_id:s.bots[1].id,command_id:randomUUID(),send_id:randomUUID(),text:'整理报价提案'}
  let calls=0
  s.cli.turn=async()=>{calls++;return {state:'completed',thread:randomUUID(),reply:JSON.stringify({
    reply:'请确认范围',approval:{kind:'quote',title:'报价',detail:'范围待定',proposed_action:'仅拟定草稿'}
  })}}
  const first=await s.processJob(s.job('command',payload))
  const second=await s.processJob(s.job('command',payload))
  assert.deepEqual(first,second)
  assert.equal(calls,1)
  assert.equal(s.events.filter(e=>e.type==='approval_requested').length,1)
})

test('one turn per new member yields an optional role-specific first result before the next join',async()=>{
  const s=setup()
  const fallback=s.cli.turn
  const result={title:'首轮图纸核对',items:['委托方是否提供地形图？','现场用水的位置是否确定？'],next_step:'由项目管理部确认测绘时间。'}
  let calls=0
  s.cli.turn=async args=>{
    calls++
    if(calls===2){
      assert.match(args.text,/园林设计部/)
      assert.match(args.text,/next_step/)
      assert.equal(s.bots.length,2)
      return {state:'completed',thread:'id1',reply:JSON.stringify({greeting:'我是小言，负责图纸核对。',result})}
    }
    if(calls===3)assert.deepEqual(s.events.find(e=>e.type==='agent_greeting')?.payload.result,result)
    return fallback(args)
  }
  assert.equal((await s.processJob(s.job('plan'))).status,'ready')
  assert.equal(calls,3)
  const greetings=s.events.filter(e=>e.type==='agent_greeting')
  assert.equal(greetings[0].payload.greeting,'我是小言，负责图纸核对。')
  assert.deepEqual(greetings[0].payload.result,result)
  assert.equal(Object.hasOwn(greetings[1].payload,'result'),false)
  assert.deepEqual(parseIntroduction('我是本业务负责人。'),{greeting:'我是本业务负责人。'})
  for(const sample of [null,{},[],{...result,items:[]},{...result,items:Array(7).fill('多')},
    {...result,items:['a'.repeat(301)]},{...result,next_step:'b'.repeat(301)},
    {...result,title:'c'.repeat(101)},{...result,autoExecute:true},{...result,items:['同','同']}]){
    assert.throws(()=>parseIntroduction(JSON.stringify({greeting:'收到',result:sample})))
  }
  assert.throws(()=>parseIntroduction('{"greeting":"残缺'))
})

test('a greeting from another bot is rejected before it becomes an onboarding receipt',async()=>{
  const s=setup()
  const original=s.cli.turn
  s.cli.turn=async args=>{
    if(args.title.includes('目标'))return original(args)
    return {state:'completed',reply:'你好，我是另一位机器人。',thread:randomUUID()}
  }
  const result=await s.processJob(s.job('plan'))
  assert.equal(result.status,'failed')
  assert.equal(s.events.some(e=>e.type==='agent_greeting'),false)
  assert.equal(s.events.at(-1)?.type,'step_failed')
  assert.equal(s.events.at(-1)?.payload.code,'invalid_introduction')
})

test('retry after invalid result preserves previous work and only requests the missing deliverable',async()=>{
  const s=setup()
  const original=s.cli.turn
  let broken=true
  const asks=[]
  s.cli.turn=async args=>{
    asks.push(args)
    if(asks.length===3&&broken){
      broken=false
      return {state:'completed',thread:'t',reply:'{"greeting":"你好","result":{}}'}
    }
    return original(args)
  }
  assert.equal((await s.processJob(s.job('plan'))).status,'failed')
  assert.equal(s.events.filter(e=>e.type==='agent_greeting').length,1)
  assert.equal((await s.processJob(s.job('plan'))).status,'ready')
  assert.equal(s.events.filter(e=>e.type==='agent_greeting').length,2)
  assert.equal(asks.length,4)
  assert.equal(asks[2].botId,asks[3].botId)
  assert.notEqual(asks[2].sendId,asks[3].sendId)
})

test('CLI adapter uses subprocess stdin and token-file; CLI errors and temporary files cannot leak materials',async t=>{
  const workDir=await temporary(t),cliPath=path.join(workDir,'cli-fixture.mjs')
  const secret=token(),goal='测试经营目标 '+randomUUID()
  await writeFile(cliPath,[
    "import {readFileSync} from 'node:fs'",
    "const args=process.argv.slice(2),field=x=>args[args.indexOf(x)+1]",
    "const token=readFileSync(field('--token-file'),'utf8'),input=readFileSync(0,'utf8')",
    "if(args[0]==='bots'&&args[1]==='get'){console.log(JSON.stringify({id:args[2],approvalMode:'ask',toolScope:{allow:[]},computer:'off',browser:false}));process.exit(0)}",
    "if(args[0]==='bots'){console.error(token);console.log(input);process.exit(1)}",
    "if(!token.startsWith('omb_sess_')||!input.startsWith('测试经营目标')||JSON.stringify([args,process.env]).includes(token)||JSON.stringify(args).includes(input)) process.exit(2)",
    "console.log(JSON.stringify({ok:true,exitCode:0,state:'completed',threadId:'test-thread',sendId:field('--send-id'),reply:{text:'ok'},messages:[{role:'bot',kind:'text',text:'ok'}]}))"
  ].join('\n'))
  const cli=new OpenMausCli({cliPath,url:'https://test.invalid',workDir})
  const response=await cli.turn({token:secret,botId:'bot',sendId:sendKey('test'),title:'task',text:goal})
  assert.equal(response.reply,'ok')
  await assert.rejects(cli.listBots(secret),e=>!e.message.includes(secret)&&e.code==='cli_refused')
  assert.deepEqual(await readdir(workDir),['cli-fixture.mjs'])
})
