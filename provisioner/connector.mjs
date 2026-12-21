import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {FleetAgentClient,findWorkspace,FleetAgentError} from './fleet-agent.mjs'
import {PlatformApi,PlatformApiError} from './platform-api.mjs'
import {OpenMausCli,OpenMausCliError,validId,sendKey} from './openmaus-cli.mjs'
import {TokenVault,decryptOmbEnvelope} from './secrets.mjs'
import {validatePlan,hashPlan,buildTeamConfig,plannerProfile,planningPrompt,parsePlannerReply,introductionPrompt,parseIntroduction,taskPrompt,parseTaskReply} from './team-profile.mjs'

const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value)
const fail=code=>{throw new OpenMausCliError(code)}
const clean=value=>typeof value==='string'&&value.trim()&&!value.includes('\0')&&!/omb_(?:sess|install|token)_/i.test(value)
export function workspaceSlug(spaceId) {
  if(!uuid(spaceId))fail('invalid_job')
  return 'jbr-'+createHash('sha256').update(spaceId).digest('hex').slice(0,16)
}
const failures = {
  ai_setup:['ai_setup','请在 OpenMausBot 连接自己的 AI 账号并选择可用的默认模型，然后重新开始。'],
  unsupported_engine:['ai_setup','当前默认引擎无法关闭全部工具。请在 OpenMausBot 改用支持关闭原生工具的引擎，例如 OpenAI 兼容接口。'],
  pairing:['pairing','该工作区未授权、授权已失效或无法验证，请重新配对本企业的 OpenMausBot。'],
  owner_approval:['owner_approval','OpenMausBot 正在等待你确认，请打开原对话处理。'],
  identity_conflict:['','发现同名或配置已改变的部门或机器人，已停止以保留原数据。请核对工作区。'],
  profile_scope:['','当前机器人权限与初始化范围不同。请在 OpenMausBot 核对审批模式、工具、浏览器和电脑访问。'],
  cli_refused:['','OpenMausBot 未接受操作。请核对租户模型是否支持关闭工具、电脑和浏览器，并查看工作区内的错误。'],
  cli_spawn:['','未能运行 OpenMausBot CLI，请检查连接器主机的安装。'],
  invalid_plan:['','组织方案没有通过结构和职责校验，未应用该方案。请补充目标后重试。'],
  invalid_introduction:['','智能体的自我介绍或首份工作草案格式不完整。已保留前面的成果，重试将重新请求这位成员的介绍。'],
  turn_timeout:['','本次任务尚无完成回执。请在 OpenMausBot 确认原对话进度。'],
  fleet:['','独立工作区没有返回可用状态，请检查 Fleet 服务、域名和实例状态。'],
  invalid_job:['','任务标识、授权记录或工作区归属校验失败。'],
  missing_reply:['','OpenMausBot 尚未返回有效的对话内容。'],
  apply_incomplete:['','部门或智能体的实际配置与预期不一致，请检查工作区。'],
  invalid_receipt:['','回执缺失或与当前任务不符。请核对 OpenMausBot 原对话。'],
  receipt_refused:['','平台无法保存本次回执。请核对原对话的内容格式和连接器版本后再试。'],
  tenant_offline:['','暂时无法访问已记录的租户空间。'],
  unknown:['','未能核实这一步的结果，已停止执行。请检查连接器部署。']
}

export async function provisionWorkspace({fleet,slug,domain,email,check,sleep=wait}) {
  if(!/^jbr-[a-f0-9]{16}$/.test(slug)||!email||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))fail('invalid_job')
  const listing=async()=>{
    check()
    const result=await fleet.listWorkspaces()
    if(result?.domain!==domain)fail('fleet')
    return findWorkspace(result,slug)
  }
  let workspace=await listing()
  if(!workspace){
    check()
    try {
      const answer=await fleet.createWorkspace({slug,adminEmail:email})
      if(answer?.ok!==true)fail('fleet')
    } catch (error) {
      // A timeout or duplicate may mean Fleet already reserved this slug.
      // Re-read the registry. Never retry a mutating POST here.
      if(!(error instanceof FleetAgentError))throw error
    }
    workspace=await listing()
  }
  for(let i=0;i<8&&(!workspace||['provisioning','activating'].includes(workspace.live));i++){
    await sleep(Math.min(500*2**i,5000))
    workspace=await listing()
  }
  if(!workspace||workspace.live!=='active')fail('fleet')
  return 'https://'+slug+'.'+domain
}

export function createConnector(config, overrides={}) {
  const api=overrides.api??new PlatformApi({baseUrl:config.baseUrl,token:config.apiToken})
  const fleet=overrides.fleet??new FleetAgentClient({socketPath:config.fleetSocket,timeoutMs:config.fleetTimeoutMs})
  const vault=overrides.vault??new TokenVault({directory:config.vaultDir,key:config.kek})
  const clientFor=overrides.clientFor??((url,signal)=>new OpenMausCli({cliPath:config.cliPath,workDir:config.workDir,url,signal}))
  const sleep=overrides.sleep??wait

  async function processJob(job) {
    if(!uuid(job?.id)||!uuid(job.run_id)||!uuid(job.space_id)||!clean(job.lease_token)||!job.payload)fail('invalid_job')
    const p=job.payload
    const slug=workspaceSlug(job.space_id)
    const url='https://'+slug+'.'+config.fleetDomain
    const scope={spaceId:job.space_id,runId:job.run_id}
    const controller=new AbortController()
    const check=()=>controller.signal.throwIfAborted()
    const lost=()=>controller.abort(new PlatformApiError('Lease renewal failed.',{code:'lease_lost'}))
    let renewal=null
    const timer=setInterval(()=>{
      if(!renewal)renewal=api.heartbeat(job).catch(lost).finally(()=>{renewal=null})
    },config.heartbeatMs??60000)
    timer.unref()
    const events=new Map((p.prior_events??[]).map(e=>[e.event_key,e]))
    const event=async(type,title,detail,payload={},ref='')=>{
      check()
      const eventKey=[type,job.run_id,ref].filter(Boolean).join(':')
      const previous=events.get(eventKey)
      if(previous){
        if(previous.type!==type)fail('invalid_receipt')
        return previous.payload
      }
      try{
        await api.event(job,{eventKey,type,title,detail,payload})
      }catch(error){
        // Deterministic validation failures must not occupy a lease for hours.
        // Preserve ambiguous replies and expired leases for normal recovery.
        if(error instanceof PlatformApiError&&[400,413,422].includes(error.status)){
          if(type==='plan_generated')fail('invalid_plan')
          if(type==='agent_greeting')fail('invalid_introduction')
          fail('receipt_refused')
        }
        throw error
      }
      events.set(eventKey,{event_key:eventKey,type,payload})
      return payload
    }
    const byType=type=>[...events.values()].filter(e=>e.type===type)
    const byAgent=(type,id)=>byType(type).find(e=>e.payload?.agent_id===id)?.payload
    const need=(gate,error,result)=>({status:'needs_user',gate,error,result})
    let verifiedWorkspace=false
    async function run(){
      if(!['provision','configure_team','plan','command','approval_decision'].includes(job.kind)||
          p.workspace_slug!==slug||[p.omb_url,p.workspace_url].some(origin=>origin&&origin!==url)) fail('invalid_job')
      if(job.kind==='provision'){
        await event('workspace_started','正在创建独立工作区','平台正在为这家企业分配独立的 OpenMausBot 服务。')
        await provisionWorkspace({fleet,slug,domain:config.fleetDomain,email:p.owner_email,check,sleep})
        await event('workspace_ready','独立工作区已启动','请用指定邮箱在 OpenMausBot 登录，然后授权接班人配置团队。',
          {workspace_slug:slug,workspace_url:url})
        verifiedWorkspace=true
        return need('pairing','请登录新建的 OpenMausBot 空间，生成一次性完整访问配对码。')
      }
      if(!(p.omb_url===url||p.workspace_url===url))fail('invalid_job')
      verifiedWorkspace=true
      const cli=clientFor(url,controller.signal)
      let token
      if(p.credential_ref&&p.credential_ref!==job.run_id)fail('invalid_job')
      if(!p.omb_token_envelope&&p.credential_ref!==job.run_id)fail('pairing')
      try{
        token=p.omb_token_envelope
          ?decryptOmbEnvelope(p.omb_token_envelope,{key:config.kek,...scope})
          :await vault.get(scope)
      }catch{fail('pairing')}
      check()
      const environment=await cli.identify(token)
      const pinned=byType('tenant_paired').find(e=>e.payload?.environment_id)?.payload.environment_id
      if(pinned&&pinned!==environment)fail('identity_conflict')
      if(p.omb_token_envelope)await vault.put(token,scope)
      if(job.kind==='configure_team'){
        await event('tenant_paired','OpenMausBot 已授权','已核对本工作区的管理权限。尚未调用模型。',{environment_id:environment},job.id)
        return need('plan_request','请在 OpenMausBot 连接自己的模型，确认后开始组建。')
      }
      if(job.kind==='plan'){
        if(!clean(p.action_confirmed_at)||!Number.isFinite(Date.parse(p.action_confirmed_at))||!clean(p.action_confirmed_by)
           ||!clean(p.goal)||p.goal.length>12000)fail('invalid_job')
        await cli.requireEngine(token)
        check()
        const planner=plannerProfile(job.run_id)
        const former=byType('planner_configured')[0]?.payload
        const planBot=await cli.apply(planner,token,{existingId:former?.bot_id})
        await event('planner_configured','组织规划师已就位','将根据经营目标拆分业务和职责。',{
          bot_id:planBot.id,name:planBot.name,department:planner.teams[0].name
        })
        let plan
        const previous=byType('plan_generated')[0]?.payload
        if(previous||p.plan_json?.agents){
          plan=validatePlan(previous?.plan??p.plan_json)
          if(previous?.plan_hash&&previous.plan_hash!==hashPlan(plan))fail('invalid_plan')
        }else{
          check()
          const turn=await cli.turn({token,botId:planBot.id,text:planningPrompt(p.goal),
            sendId:sendKey('plan',job.run_id,p.goal,byType('step_failed').filter(x=>x.payload?.code==='invalid_plan').length),
            title:'拆解经营目标与组织职责'})
          if(turn.state==='needs-input')return need('owner_approval',failures.owner_approval[1],{thread_id:turn.thread})
          try{plan=parsePlannerReply(turn.reply)}catch{fail('invalid_plan')}
          await event('plan_generated','组织分工已生成','按目标规划了 '+plan.businesses.length+' 门业务、'+
            plan.departments.length+' 个部门和 '+plan.agents.length+' 位负责人。',{
            plan,plan_hash:hashPlan(plan),bot_id:planBot.id,thread_id:turn.thread
          })
        }
        const desired=buildTeamConfig(plan,job.run_id)
        const existing=await cli.listBots(token)
        // Reject collisions across the whole plan before making its first change.
        for(const agent of plan.agents){
          const known=byAgent('agent_added',agent.id)
          const matches=existing.filter(b=>b.name.trim().toLowerCase()===agent.name.toLowerCase())
          const wanted=desired.bots.find(b=>b.name===agent.name)
          if(matches.length>1||known&&(matches.length!==1||known.bot_id!==matches[0].id)||
             matches.length&&(matches[0].section!==wanted.team||matches[0].description!==wanted.description||
               matches[0].title!==wanted.title))fail('identity_conflict')
        }
        for(const [index,agent] of plan.agents.entries()){
          const department=plan.departments.find(d=>d.id===agent.department_id)
          const bot=desired.bots[index]
          const team=desired.teams.find(t=>t.name===bot.team)
          const known=byAgent('agent_added',agent.id)
          check()
          const real=await cli.apply({version:1,teams:[team],bots:[bot]},token,{existingId:known?.bot_id})
          await event('department_added',department.name+' 已建立',department.purpose,{department_id:department.id},department.id)
          await event('agent_added',agent.name+' 已就位',agent.title+' · '+department.name,
            {agent_id:agent.id,bot_id:real.id},agent.id)
          const introduction=byAgent('agent_greeting',agent.id)
          if(introduction) {
            if(introduction.bot_id!==real.id||!validId(introduction.thread_id)||!clean(introduction.greeting))fail('invalid_receipt')
            continue
          }
          check()
          const attempt=byType('step_failed').filter(x=>x.payload?.code==='invalid_introduction').length
          const turn=await cli.turn({token,botId:real.id,text:introductionPrompt(agent,department,p.goal),
            sendId:sendKey('greeting',job.run_id,agent.id,attempt),title:'自我介绍和第一份工作草案'})
          if(turn.state==='needs-input')return need('owner_approval',failures.owner_approval[1],{thread_id:turn.thread})
          let output
          try{output=parseIntroduction(turn.reply)}catch{fail('invalid_introduction')}
          // The first turn is the only receipt that binds the remote bot to
          // the planned Agent. A generic or cross-bot answer must never be
          // presented as this member's greeting and work product.
          if(!output.greeting.includes(agent.name))fail('invalid_introduction')
          await event('agent_greeting',agent.name+' · '+agent.title,output.greeting,
            {agent_id:agent.id,bot_id:real.id,thread_id:turn.thread,...output},agent.id)
        }
        await event('team_ready','团队初始化完成','已核对全部部门、机器人和自我介绍回执。')
        return {status:'ready'}
      }
      if(!uuid(p.command_id)||!validId(p.agent_id)||!clean(p.text)||p.text.length>12000||
          !/^[a-zA-Z0-9_-]{16,80}$/.test(p.send_id??''))fail('invalid_job')
      if(job.kind==='approval_decision'&&!['approved','rejected'].includes(p.decision))fail('invalid_job')
      const known=byType('agent_added').find(e=>e.payload.bot_id===p.agent_id)
      if(!known)fail('invalid_job')
      if(!(await cli.listBots(token)).some(b=>b.id===p.agent_id))fail('identity_conflict')
      const cached=events.get('command_reply:'+job.run_id+':'+p.command_id)?.payload
      if(cached?.reply&&cached.thread_id)return {status:'ready',result:cached}
      check()
      await cli.requireEngine(token)
      await event('command_started','正在转交指令','已核实指定智能体和模型。',{command_id:p.command_id},p.command_id)
      const turn=await cli.turn({token,botId:p.agent_id,sendId:p.send_id,text:taskPrompt(p),title:'接班人经营指令'})
      if(turn.state==='needs-input')return need('owner_approval',failures.owner_approval[1],{thread_id:turn.thread})
      const {reply,approval}=parseTaskReply(turn.reply)
      if(approval)await event('approval_requested',approval.title,approval.detail,approval,p.command_id)
      const result={reply,thread_id:turn.thread}
      await event('command_reply','已收到智能体答复',reply,result,p.command_id)
      return {status:'ready',result}
    }
    try{
      let outcome
      try{outcome=await run()}
      catch(error){
        check()
        // Lost control-plane replies are retried by lease recovery, not recast as execution failures.
        if(error instanceof PlatformApiError)throw error
        const code=error instanceof FleetAgentError?'fleet':error instanceof OpenMausCliError?error.code:
          error?.message==='invalid_plan'?'invalid_plan':'unknown'
        const [gate,message]=failures[code]??failures.unknown
        await event(gate==='ai_setup'?'provider_required':'step_failed',gate?'需要继续设置':'任务已停止',
          message,{code},job.id)
        outcome=gate?need(gate,message):{status:'failed',error:message}
      }
      clearInterval(timer)
      await renewal
      check()
      if(verifiedWorkspace)Object.assign(outcome,{workspaceSlug:slug,workspaceUrl:url})
      await api.complete(job,outcome)
      return outcome
    }finally{
      clearInterval(timer)
    }
  }
  async function once(){
    const {job}=await api.claim(config.workerId)
    return job?processJob(job):null
  }
  return {once,processJob,api,fleet}
}
