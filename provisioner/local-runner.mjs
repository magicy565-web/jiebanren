// Explicit Windows-only loopback adapter. No network-facing admin routes.
// The live connector, validation, encrypted receipts, CLI and queue are shared
// with Fleet. Only the machine owner may use this single-workstation service.
import {randomUUID} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createConnector,workspaceSlug} from './connector.mjs'
import {PlatformApi} from './platform-api.mjs'
import {startLocalInstance} from './local-instance.mjs'
import {localModelGateway} from './local-model.mjs'
import {createNativeAgentRuntime} from '../worker/native-agent.js'
import {createNativeGateway} from '../worker/native-gateway.js'
import {TokenVault} from './secrets.mjs'
import {createOpenMausBotExternalAdapter} from './native-external.mjs'
import {createSendGridEmailAdapterFromEnv} from './email-adapter.mjs'
export async function createLocalRunner({worker,env,entities,cliPath,generate,model,directory,externalAdapters}={}){
  const DB=env.DB,domain=env.OPENMAUSBOT_FLEET_DOMAIN,root=join(directory,'instances')
  await mkdir(root,{recursive:true,mode:0o700})
  const baseUrl='https://controller.local.invalid'
  const api=new PlatformApi({baseUrl,token:env.JBR_PROVISIONER_TOKEN,
    fetchImpl:(url,options)=>worker.fetch(new Request(url,options),env)})
  const gateways=new Map()
  const ensure=async slug=>{
    if(entities.has(slug))return entities.get(slug)
    const gateway=await localModelGateway({generate,model})
    try{
      const instance=await startLocalInstance({cliPath,directory:root,modelUrl:gateway.url,model,slug})
      gateways.set(slug,gateway)
      entities.set(slug,instance)
      return instance
    }catch(error){gateway.close();throw error}
  }
  const fleet={
    async listWorkspaces(){return {domain,workspaces:Array.from(entities.keys(),slug=>({slug,live:'active'}))}},
    async createWorkspace({slug}){await ensure(slug);return {ok:true}}
  }
  const clientFor=(url,signal)=>{
    const slug=new URL(url).hostname.split('.')[0]
    if(url!=='https://'+slug+'.'+domain||!entities.has(slug))throw Error('Unknown local workspace')
    return gateways.get(slug).wrap(entities.get(slug).clientFor(url,signal))
  }
  const nativeVault=env.JBR_OMB_TOKEN_KEK
    ?new TokenVault({directory:join(directory,'vault'),key:Buffer.from(env.JBR_OMB_TOKEN_KEK,'base64')}) : null
  const emailAdapter=createSendGridEmailAdapterFromEnv({db:DB,env})
  const quoteAdapter={
    async submit({input}){
      const requestId=input.quote_request_id
      const row=DB.prepare(`SELECT r.id,r.space_id,r.business_id,r.quote_id,r.status,r.created_by,
          q.status AS quote_status
        FROM jbr_quote_requests r JOIN jbr_quote_tickets q ON q.id=r.quote_id
        WHERE r.id=?`).bind(requestId).first()
      if(!row)throw Error('quote_request_not_found')
      if(row.status==='approved'&&row.quote_status==='approved')return {status:'approved',quote_request_id:row.id,replayed:true}
      if(row.status!=='pending_approval'||row.quote_status!=='submitted')throw Error('quote_request_not_pending')
      const now=new Date().toISOString()
      const member=DB.prepare('SELECT alias FROM jbr_members WHERE space_id=? AND id=?').bind(row.space_id,row.created_by).first()
      const auditId=randomUUID()
      DB.batch([
        DB.prepare(`UPDATE jbr_quote_requests SET status='approved',updated_at=? WHERE space_id=? AND id=? AND status='pending_approval'`)
          .bind(now,row.space_id,row.id),
        DB.prepare(`UPDATE jbr_quote_tickets SET status='approved',updated_at=? WHERE id=? AND status='submitted'`)
          .bind(now,row.quote_id),
        DB.prepare(`INSERT INTO jbr_business_audit
          (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
          VALUES(?,?,?,?,?,?,?,?,?)`).bind(auditId,row.space_id,row.created_by,member?.alias||'原生 Agent',
          'quote_execute','quote_request',row.id,JSON.stringify({quote_id:row.quote_id,source:'native_agent'}),now),
      ])
      return {status:'approved',quote_request_id:row.id,quote_id:row.quote_id,replayed:false}
    },
  }
  const defaultNativeExternal={
    ...(nativeVault?{openmausbot:createOpenMausBotExternalAdapter({db:DB,domain,clientFor,vault:nativeVault})}:{}),
    ...(emailAdapter?{email:emailAdapter}:{}),
    quote:quoteAdapter,
  }
  const nativeExternal=externalAdapters?{...defaultNativeExternal,...externalAdapters}:defaultNativeExternal
  const workerId='local-'+process.pid
  const connector=createConnector({fleetDomain:domain,workerId,kek:Buffer.from(env.JBR_OMB_TOKEN_KEK,'base64'),
    vaultDir:join(directory,'vault')},{api,fleet,clientFor})
  const nativeWorkerId=workerId+'-native'
  const nativeControl=async(path,body)=>{
    const response=await worker.fetch(new Request(baseUrl+path,{method:'POST',headers:{
      authorization:'Bearer '+env.JBR_PROVISIONER_TOKEN,'content-type':'application/json'},body:JSON.stringify(body)}),env)
    if(!response.ok){const error=new Error('Native control rejected');error.status=response.status;throw error}
    return response.json()
  }
  async function runNativeTask(claim){
    const {task,agent}=claim
    const gateway=await createNativeGateway({db:DB,spaceId:task.space_id,agentId:task.agent_id,businessId:task.business_id||'',externalAdapters:nativeExternal})
    const profile={...agent,responsibilities:agent.responsibilities}
    const rawTask={id:task.id,idempotencyKey:task.idempotency_key,spaceId:task.space_id,agentId:task.agent_id,
      businessId:task.business_id||'',objective:task.objective,doneWhen:task.done_when,contextRefs:task.context_refs}
    const store={
      async get(key){
        const row=await DB.prepare('SELECT result_json FROM jbr_native_tasks WHERE space_id=? AND idempotency_key=?').bind(
          task.space_id,task.idempotency_key).first()
        if(!row||!row.result_json||row.result_json==='{}')return undefined
        try{const value=JSON.parse(row.result_json);return value?.runtime==='native'?value:undefined}catch{return undefined}
      },
      async put(key,value){
        await DB.prepare('UPDATE jbr_native_tasks SET result_json=?,updated_at=? WHERE id=?').bind(
          JSON.stringify(value),new Date().toISOString(),task.id).run()
      }
    }
    const runtime=createNativeAgentRuntime({generate,tools:gateway.tools,store})
    const previous=task.result?.approval&&task.decision?.decision?task.result:null
    const result=previous?await runtime.decide(rawTask,{profile,approvalId:previous.approval.id,
      decision:task.decision.decision,note:task.decision.note||'',decidedBy:task.decision.decided_by||''}):
      await runtime.run(rawTask,{profile})
    await nativeControl('/api/provisioner/native-tasks/'+task.id+'/complete',{lease_token:task.lease_token,
      status:result.status,plan:result.plan,result,receipts:result.receipts,approval:result.approval})
    return result.status
  }
  async function nativeWork(){
    for(let i=0;i<8&&!stopped;i++){
      const claim=await nativeControl('/api/provisioner/native/claim',{worker_id:nativeWorkerId})
      if(!claim.task)return
      try{console.log('Local native Agent',claim.task.id,await runNativeTask(claim))}
      catch(error){
        try{await nativeControl('/api/provisioner/native-tasks/'+claim.task.id+'/complete',{lease_token:claim.task.lease_token,
          status:'failed',error:'本地原生 Agent 暂时无法完成任务'})}catch{}
        throw error
      }
    }
  }
  // These are only runs explicitly requested through this local app. Neither
  // enterprise data nor an email is ever forwarded to the real Fleet service.
  const sql=(query,...args)=>DB.prepare(query).bind(...args)
  const pending=()=>sql(`SELECT r.id,r.space_id,r.actor,r.workspace_slug,r.needs_user_gate,m.id AS member
    FROM jbr_onboarding_runs r JOIN jbr_members m ON m.space_id=r.space_id AND m.actor=r.actor AND m.role='owner'
    WHERE r.status='needs_user' AND r.needs_user_gate IN ('pairing','plan_request')
      AND r.owner_email='owner@local.invalid' ORDER BY r.updated_at LIMIT 1`).first()
  async function advance(run){
    if(workspaceSlug(run.space_id)!==run.workspace_slug)throw Error('Invalid local identity')
    const instance=await ensure(run.workspace_slug)
    const pair=run.needs_user_gate==='pairing'
    const body={member:run.member,request_id:randomUUID()}
    if(pair)body.pairing_code=await instance.grant()
    const path='/api/space/onboarding/'+run.id+(pair?'/pair':'/plan')
    const res=await worker.fetch(new Request(baseUrl+path,{method:'POST',
      headers:{'oai-authenticated-user-id':run.actor,origin:baseUrl,'content-type':'application/json','x-jbr-space':'1'},
      body:JSON.stringify(body)}),env)
    if(!res.ok)throw Object.assign(Error('Local authorization failed'),{status:res.status})
  }
  let stopped=false,processing=null,backoff=0
  async function work(){
    for(let i=0;i<24&&!stopped;i++){
      const run=pending()
      if(run){await advance(run);continue}
      const {job}=await api.claim(workerId)
      if(!job)break
      if(job.kind!=='provision')await ensure(workspaceSlug(job.space_id))
      const result=await connector.processJob(job)
      console.log('Local operation',job.kind,result.gate||result.status)
    }
    await nativeWork()
  }
  function wake(){
    if(stopped||processing||Date.now()<backoff)return
    processing=work().catch(error=>{
      backoff=Date.now()+15000
      console.warn('Local runner retry',error.status||error.code||error.name)
    }).finally(()=>{processing=null})
  }
  const timer=setInterval(wake,1500)
  async function close(){
    stopped=true;clearInterval(timer)
    await processing
    await Promise.allSettled(Array.from(entities.values(),instance=>instance.stop()))
    for(const gateway of gateways.values())gateway.close()
    entities.clear()
  }
  for(const row of sql(`SELECT workspace_slug FROM jbr_onboarding_runs WHERE status='ready' AND owner_email='owner@local.invalid'`).all().results){
    try{await ensure(row.workspace_slug)}catch{console.error('Could not reopen a local space')}
  }
  wake()
  return {wake,close}
}
