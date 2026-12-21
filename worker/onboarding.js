// Inlined into index.js. All authorization checks use the dispatcher identity
// or a short-lived claim. Neither browser nor connector chooses a tenant ID.
class OnboardingError extends Error {
  constructor(message,status){ super(message); this.status=status }
}
const requireThat=(value,message='请求格式无效',status=400)=>{
  if(!value)throw new OnboardingError(message,status)
}
const encoder=new TextEncoder()
const uuid=()=>crypto.randomUUID()
const stamp=()=>new Date().toISOString()
const leaseEnd=()=>new Date(Date.now()+600000).toISOString()
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const DIALOGUE_FAILED='暂时无法取得经营顾问的回复，请稍后重试'
const DIALOGUE_UNAVAILABLE='经营顾问还没有连接到模型服务，请稍后再试'
const dialogueRateSalt=crypto.getRandomValues(new Uint8Array(16))
const dialogueRates=new Map()
function dialogueEndpoint(env){
  const token=env.JBR_DIALOGUE_SERVICE_TOKEN
  if(!/^[!-~]{32,512}$/.test(token||''))return null
  const raw=String(env.JBR_DIALOGUE_SERVICE_URL||'')
  if(raw.includes('\\'))return null
  let dest
  try{dest=new URL(env.JBR_DIALOGUE_SERVICE_URL)}catch{return null}
  if(dest.username||dest.password||dest.search||dest.hash||dest.port==='0')return null
  if(dest.protocol!=='https:'&&!(dest.protocol==='http:'&&['127.0.0.1','localhost'].includes(dest.hostname)))return null
  return dest
}
async function dialogueRetryAfter(req,env){
  const raw=String(env.JBR_DIALOGUE_IP_RPM??'12').trim()
  const rpm=/^(?:0|[1-9][0-9]{0,2})$/.test(raw)?Number(raw):12
  if(!rpm)return 0
  // Cloudflare replaces this edge header. Do not use arbitrary forwarded headers.
  const peer=req.headers.get('CF-Connecting-IP')||'unknown'
  const bytes=encoder.encode(peer), input=new Uint8Array(dialogueRateSalt.length+bytes.length)
  input.set(dialogueRateSalt);input.set(bytes,dialogueRateSalt.length)
  const digest=await crypto.subtle.digest('SHA-256',input)
  const key=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  const now=Date.now(), cutoff=now-60000
  for(const [candidate,calls] of dialogueRates){
    const fresh=calls.filter(value=>value>cutoff)
    if(fresh.length)dialogueRates.set(candidate,fresh)
    else dialogueRates.delete(candidate)
  }
  if(!dialogueRates.has(key)&&dialogueRates.size>=8192)return 60
  const calls=dialogueRates.get(key)||[]
  if(calls.length>=rpm)return Math.max(1,Math.ceil((calls[0]+60000-now)/1000))
  calls.push(now);dialogueRates.set(key,calls)
  return 0
}
function dialogueText(value,max,required=true){
  try{return field(value,max,required)}
  catch{throw new OnboardingError(DIALOGUE_FAILED,502)}
}
function field(x,max,required=false){
  if(x===undefined&&!required)return ''
  requireThat(typeof x==='string'&&!x.includes('\0')&&[...x.trim()].length<=max&&(!required||x.trim()),'请检查输入内容及长度')
  return x.trim()
}
function uuidField(x){
  const value=field(x,36,true).toLowerCase()
  requireThat(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value),'请求编号无效')
  return value
}
function emailField(x){
  const value=field(x,254,true).toLowerCase()
  requireThat(/^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(value),'请填写有效的邮箱地址')
  return value
}
const q=(db,sql,...params)=>db.prepare(sql).bind(...params)
const obStatement=(db,statement,args)=>{
  const [sql,keys]=statement
  return q(db,sql,...keys.map(k=>args[k]))
}
const one=(db,sql,...params)=>q(db,sql,...params).first()
const many=async(db,sql,...params)=>(await q(db,sql,...params).all()).results
const currentRun=(db,space,id)=>one(db,'SELECT * FROM jbr_onboarding_runs WHERE space_id=? AND id=?',space,id)
const runBySpace=(db,space)=>one(db,'SELECT * FROM jbr_onboarding_runs WHERE space_id=?',space)
function withOnboarding(data,env){
  // LOCAL_RUNTIME is only injected by worker/local-ai.mjs for isolated
  // workstation tests. Production deployments use the private dialogue URL.
  const local=env?.JBR_ENABLE_LOCAL_RUNTIME==='1'&&typeof env?.LOCAL_RUNTIME?.ask==='function'
  data.dialogue_configured=local||!!dialogueEndpoint(env)
  data.provisioner_configured=isConfigured(env)
  const r=data.onboarding=data.onboarding[0]||null
  if(r){
    r.plan_json=JSON.parse(r.plan_json)
    if(r.workspace_url){
      try{checkWorkspace(env,r,r.workspace_url)}catch{r.workspace_url=''}
    }
  }
  for(const a of [...data.departments,...data.agents]){
    a.business_ids=JSON.parse(a.business_ids_json)
    delete a.business_ids_json
    if(a.openmaus_bot_id)a.approval_policy='ask'
  }
  for(const e of data.onboarding_events){
    e.payload=JSON.parse(e.payload_json)
    delete e.payload_json
  }
  for(const task of data.native_tasks||[]){
    task.context_refs=JSON.parse(task.context_refs_json||'[]')
    task.plan=JSON.parse(task.plan_json||'{}')
    task.result=JSON.parse(task.result_json||'{}')
    delete task.context_refs_json;delete task.plan_json;delete task.result_json
  }
  for(const receipt of data.native_receipts||[]){
    receipt.input=JSON.parse(receipt.input_json||'{}')
    receipt.result=JSON.parse(receipt.result_json||'{}')
    delete receipt.input_json;delete receipt.result_json
  }
  return data
}
function isDialogueConfigured(env){
  return env?.JBR_ENABLE_LOCAL_RUNTIME==='1'&&typeof env?.LOCAL_RUNTIME?.ask==='function'
    ||!!dialogueEndpoint(env)
}
function checkWorkspace(env,run,url){
  const domain=(env.OPENMAUSBOT_FLEET_DOMAIN||'').trim().replace(/\.$/,'').toLowerCase()
  requireThat(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain),'平台尚未接入 OpenMausBot 域名',503)
  requireThat(/^jbr-[a-f0-9]{16}$/.test(run.workspace_slug)&&url==='https://'+run.workspace_slug+'.'+domain,'工作区地址与本企业不符',403)
  return url
}
function dialogueCards(rows,label,detail,token){
  const link=/\[[^\]]*\]\s*(?:\(|\[)|^\s*\[[^\]]+\]:\s*\S|<(?:[a-z][a-z0-9+.-]*:|a\s|[^<>\s]+@)/i
  requireThat(Array.isArray(rows)&&rows.length<=3,'经营顾问返回的数据无效',502)
  return rows.map(row=>{
    requireThat(obj(row)&&Object.keys(row).length===2&&Object.hasOwn(row,label)&&Object.hasOwn(row,detail),
      '经营顾问返回的数据无效',502)
    const card={[label]:field(row[label],36,true),[detail]:field(row[detail],200,true)}
    requireThat(!link.test(card[label])&&!link.test(card[detail])&&
      (!token||!Object.values(card).some(value=>value.includes(token))),'经营顾问返回的数据无效',502)
    return card
  })
}
function fundingProject(value,token){
  requireThat(obj(value),'经营顾问返回的数据无效',502)
  const keys=['title','pitch','product','audience','market','currency','target_units','target_amount_cents','tiers','milestones','fulfillment','risks','next_step']
  requireThat(Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key)),'经营顾问返回的数据无效',502)
  const text=(v,max)=>{const out=field(v,max,true);requireThat(!/[<>\[\]]/.test(out)&&(!token||!out.includes(token)),'经营顾问返回的数据无效',502);return out}
  const integer=(v,positive=false)=>{requireThat(v===null||(Number.isInteger(v)&&v>=(positive?1:0)),'经营顾问返回的数据无效',502);return v}
  const tiers=value.tiers.map(row=>{
    requireThat(obj(row)&&Object.keys(row).length===5&&['name','price_cents','units','limit','reward'].every(key=>Object.hasOwn(row,key)),'经营顾问返回的数据无效',502)
    return {name:text(row.name,80),price_cents:integer(row.price_cents),units:integer(row.units,true),limit:integer(row.limit),reward:text(row.reward,300)}
  })
  const milestones=value.milestones.map(row=>{
    requireThat(obj(row)&&Object.keys(row).length===3&&['name','unlock_units','detail'].every(key=>Object.hasOwn(row,key)),'经营顾问返回的数据无效',502)
    return {name:text(row.name,120),unlock_units:integer(row.unlock_units,true),detail:text(row.detail,300)}
  })
  requireThat(Array.isArray(value.tiers)&&tiers.length>=1&&tiers.length<=4&&Array.isArray(value.milestones)&&
    milestones.length>=1&&milestones.length<=5&&Array.isArray(value.risks)&&value.risks.length>=1&&value.risks.length<=6,
    '经营顾问返回的数据无效',502)
  requireThat(value.currency===null||/^[A-Z]{3}$/.test(value.currency),'经营顾问返回的数据无效',502)
  return {title:text(value.title,120),pitch:text(value.pitch,500),product:text(value.product,240),
    audience:text(value.audience,240),market:text(value.market,120),currency:value.currency,
    target_units:integer(value.target_units,true),target_amount_cents:integer(value.target_amount_cents),
    tiers,milestones,fulfillment:text(value.fulfillment,500),
    risks:value.risks.map(v=>text(v,240)),next_step:text(value.next_step,300)}
}
async function requestObject(req,limit,digest){
  requireThat(/^application\/json\b/i.test(req.headers.get('content-type')||''),'仅接受 JSON 请求',415)
  requireThat(Number(req.headers.get('content-length')||0)<=limit,'请求过大',413)
  let length=0,raw=''
  const reader=req.body?.getReader(),decoder=new TextDecoder()
  requireThat(reader)
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    length+=value.byteLength
    if(length>limit){await reader.cancel();throw new OnboardingError('请求过大',413)}
    raw+=decoder.decode(value,{stream:true})
  }
  let data
  raw+=decoder.decode()
  try{data=JSON.parse(raw)}catch{}
  requireThat(obj(data))
  if(digest)digest.completion_hash=await sha(raw)
  return data
}
const ownerKey="SELECT space_id FROM jbr_members WHERE actor=? AND id=? AND role='owner' AND space_id=?"
function ownerArgs(me){return [me.actor,me.id,me.space_id]}
function historyRow(db,run,key,type,title,detail,body,now){
  return q(db,`INSERT INTO jbr_onboarding_events(id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`,uuid(),run.space_id,run.id,key,type,title,detail,JSON.stringify(body),now)
}
// D1 commits batches even when an UPDATE affects zero rows. The checked
// non-null FK on the first insert fences every following write in the batch.
function enqueue(db,me,run,kind,key,payload,now,condition,args=[]){
  return q(db,`INSERT INTO jbr_provisioning_jobs(id,space_id,run_id,kind,idempotency_key,status,payload_json,created_at,updated_at)
    VALUES(?,(SELECT space_id FROM jbr_onboarding_runs WHERE id=? AND space_id=(${ownerKey}) AND (${condition})),?,?,?,'queued',?,?,?)`,
    uuid(),run.id,...ownerArgs(me),...args,run.id,kind,key,JSON.stringify(payload),now,now)
}
function conversationMessages(value,inference){
  requireThat(Array.isArray(value)&&value.length>0&&value.length<=16&&(!inference||value.at(-1)?.role==='user'),'请发送有效的对话内容')
  let length=0
  const messages=value.map(row=>{
    schemaObject(row,['role','content'])
    requireThat(['user','assistant'].includes(row.role),'只接受对话消息')
    const content=field(row.content,4000,true)
    requireThat(!/(?:api[_-]?key|token|password|authorization|密钥|密码)\s*[:=：]\s*\S+/i.test(content),'请勿在对话中填写凭据')
    length+=[...content].length
    return {role:row.role,content}
  })
  requireThat(length<=12000,'对话太长，请缩短后重试')
  assertClean(messages)
  return messages
}
async function dialogueAPI(req,env,url){
  requireThat(req.method==='POST'&&req.headers.get('origin')===url.origin&&req.headers.get('x-jbr-space')==='1'&&
    ['same-origin',null].includes(req.headers.get('sec-fetch-site')),'请在当前业务空间继续对话',403)
  const body=await requestObject(req,80*1024),request_id=uuidField(body.request_id)
  const messages=conversationMessages(body.messages,true)
  const local=env.JBR_ENABLE_LOCAL_RUNTIME==='1'&&typeof env.LOCAL_RUNTIME?.ask==='function'
  const token=env.JBR_DIALOGUE_SERVICE_TOKEN
  const dest=local?null:dialogueEndpoint(env)
  requireThat(local||dest,DIALOGUE_UNAVAILABLE,503)
  const retry=await dialogueRetryAfter(req,env)
  if(retry){
    const response=err('对话请求较多，请稍后再试',429)
    response.headers.set('Retry-After',String(retry))
    return response
  }
  let result
  if(local){
    try{result=await env.LOCAL_RUNTIME.ask(messages,request_id)}
    catch{throw new OnboardingError('本机模型暂时没有返回有效回复，请重试。',502)}
  }else{
    try{
      const response=await fetch(dest.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(100000),
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({request_id,messages})})
      requireThat(response.ok,'经营顾问正在处理其他对话，请稍后再试',response.status===429?429:502)
      result=await requestObject(response,96*1024)
      requireThat(result.local===false&&!JSON.stringify(result).includes(token),'经营顾问返回的数据无效',502)
    }catch(error){
      if(error instanceof OnboardingError)throw error
      throw new OnboardingError(DIALOGUE_FAILED,502)
    }
  }
  try{
    requireThat(obj(result)&&typeof result.ready==='boolean'&&
      (local||result.local===false),DIALOGUE_FAILED,502)
    const reply={reply:dialogueText(result.reply,4000),goal:dialogueText(result.goal,12000,result.ready),
      enterprise:dialogueText(result.enterprise,90,false),alias:dialogueText(result.alias,48,false),
      ready:result.ready,model:dialogueText(result.model,200),local}
    if(result.suggestions!==undefined)reply.suggestions=dialogueCards(result.suggestions,'title','prompt',token||'')
    if(result.preview!==undefined){
      const preview=dialogueCards(result.preview,'name','task',token||'')
      requireThat(result.ready||!preview.length,DIALOGUE_FAILED,502)
      if(result.ready)reply.preview=preview
    }
    assertClean(reply)
    return ok(reply)
  }catch(error){
    if(error instanceof OnboardingError&&error.status===502)throw error
    throw new OnboardingError(DIALOGUE_FAILED,502)
  }
}
async function beginOnboarding(env,actor,me,data){
  const db=env.DB, request_id=uuidField(data.request_id)
  const owner_email=emailField(data.owner_email), goal=field(data.goal,12000,true)
  const dialogue=data.dialogue===undefined?undefined:conversationMessages(data.dialogue,false)
  const enterprise=field(data.enterprise,90,true),alias=field(data.alias,48,true)
  assertClean({goal,enterprise,alias,owner_email})
  const same=async run=>{
    const original=await hasEvent(db,run,'goal_received')
    return run.request_id===request_id&&(original?.goal||run.goal)===goal&&run.owner_email===owner_email&&
      run.enterprise===enterprise&&run.alias===alias&&JSON.stringify(dialogue)===JSON.stringify(original?.dialogue)
  }
  if(data.owner_email_again!==undefined)requireThat(emailField(data.owner_email_again)===owner_email,'两次输入的邮箱不一致')
  if(me){
    const run=await runBySpace(db,me.space_id)
    if(run){
      requireThat(run.actor===actor&&await same(run),'本企业已有开通记录，请刷新查看进度',409)
      return ok({ok:true,run_id:run.id,space_id:run.space_id,status:run.status,reused:true})
    }
    requireThat(me.id===data.member,'请重新加载企业空间',403)
    requireThat(me.enterprise===enterprise&&me.alias===alias,'请使用当前企业名称和负责人称呼',409)
  }
  const space_id=me?.space_id||uuid(), run_id=uuid()
  const workspace_slug='jbr-'+(await sha(space_id)).slice(0,16)
  const args={actor,space_id,run_id,workspace_slug,enterprise,alias,goal,owner_email,request_id,
    member_id:me?.id||uuid(),job_id:uuid(),event_id:uuid(),now:stamp(),payload_json:'{}',event_payload:JSON.stringify({goal,dialogue})}
  const start=contract.onboarding.start.slice(me?2:0).map(stmt=>obStatement(db,stmt,args))
  try{await db.batch(start)}
  catch(e){
    if(!/constraint|unique/i.test(String(e)))throw e
    const saved=await obStatement(db,contract.onboarding.find_request,args).first()
    if(!saved||!await same(saved))throw e
    return ok({ok:true,run_id:saved.id,space_id:saved.space_id,status:saved.status,reused:true})
  }
  return ok({ok:true,run_id,space_id,status:'queued'})
}
const b64=bytes=>btoa(String.fromCharCode(...bytes))
async function sealKey(value){
  requireThat(typeof value==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(value),'平台尚未配置加密连接',503)
  return crypto.subtle.importKey('raw',Uint8Array.from(atob(value),v=>v.charCodeAt(0)),{name:'AES-GCM'},false,['encrypt'])
}
async function pairSession(origin,run,code,key,attemptId,local){
  let grant
  try{
    const options={method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify({code,attemptId,label:'接班人 · 经营团队'})}
    const reply=local?.pair?await local.pair(run.workspace_slug,options):await fetch(origin+'/api/auth/pair',options)
    if(reply.ok)grant=await requestObject(reply,16384)
  }catch{throw new OnboardingError('无法连接当前 OpenMausBot 空间，请检查后再试',502)}
  requireThat(/^omb_sess_[A-Za-z0-9_-]{43}$/.test(grant?.token)&&Array.isArray(grant?.session?.scopes)&&grant.session.scopes.includes('admin'),
    '请使用此工作区的有效管理员配对码，邮箱验证码不能用于配对',400)
  if(grant.session.email)requireThat(emailField(grant.session.email)===run.owner_email,'配对邮箱与登记邮箱不一致',403)
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const additionalData=encoder.encode(`jbr-omb-token:v1:${run.space_id}:${run.id}`)
  const box=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(grant.token)))
  return {version:1,iv_b64:b64(iv),ciphertext_b64:b64(box.slice(0,-16)),tag_b64:b64(box.slice(-16))}
}
async function pairWorkspace(env,me,run,data,requestId){
  const db=env.DB
  const old=await one(db,'SELECT status FROM jbr_pairing_attempts WHERE space_id=? AND run_id=? AND request_id=?',me.space_id,run.id,requestId)
  if(old?.status==='saved')return ok({ok:true,run_id:run.id,status:run.status,reused:true})
  requireThat(!old,'配对请求已使用，请刷新后重试',409)
  requireThat(['needs_user','ready'].includes(run.status)&&run.needs_user_gate==='pairing','当前无需配对',409)
  requireThat(isConfigured(env),'平台尚未配置 OpenMausBot',503)
  const code=field(data.pairing_code,40,true).replace(/[\s-]/g,'').toUpperCase()
  requireThat(/^[A-HJ-NP-Z2-9]{12}$/.test(code),'请填写 12 位 OpenMausBot 设备配对码')
  const origin=checkWorkspace(env,run,run.workspace_url)
  const key=await sealKey(env.JBR_OMB_TOKEN_KEK)
  const id=uuid(),now=stamp(),cutoff=new Date(Date.now()-3600000).toISOString()
  const attempts=await q(db,`INSERT INTO jbr_pairing_attempts(id,space_id,run_id,actor,request_id,status,attempted_at)
      SELECT ?,?,?,?,?,'pending',? WHERE (SELECT COUNT(*) FROM jbr_pairing_attempts
        WHERE space_id=? AND run_id=? AND attempted_at>?)<5 AND NOT EXISTS
        (SELECT 1 FROM jbr_pairing_attempts WHERE run_id=? AND status='pending' AND attempted_at>?)
      AND EXISTS(SELECT 1 FROM jbr_onboarding_runs WHERE id=? AND space_id=(${ownerKey}) AND status=? AND needs_user_gate='pairing')`,
    id,me.space_id,run.id,me.actor,requestId,now,me.space_id,run.id,cutoff,run.id,new Date(Date.now()-60000).toISOString(),run.id,...ownerArgs(me),run.status).run()
  requireThat(attempts.meta.changes===1,'配对正在进行或尝试过于频繁，请稍后重试',429)
  try{
    const envelope=await pairSession(origin,run,code,key,requestId)
    const at=stamp()
    await db.batch([
      enqueue(db,me,run,'configure_team','pair:'+requestId,{},at,"status=? AND needs_user_gate='pairing'",[run.status]),
      q(db,`UPDATE jbr_onboarding_runs SET omb_token_envelope_json=?,owner_email_status='pairing_completed',
        status='configuring',needs_user_gate='',error='',updated_at=? WHERE space_id=? AND id=?`,JSON.stringify(envelope),at,me.space_id,run.id),
      q(db,"UPDATE jbr_pairing_attempts SET status='saved' WHERE id=?",id)
    ])
  }catch(error){
    await q(db,"UPDATE jbr_pairing_attempts SET status='failed' WHERE id=? AND status='pending'",id).run()
    throw error
  }
  return ok({ok:true,run_id:run.id,status:'configuring'})
}
async function startWork(env,me,run,requestId,action){
  const db=env.DB,when=stamp(),key=action+':'+requestId
  const existing=await one(db,'SELECT id FROM jbr_provisioning_jobs WHERE space_id=? AND run_id=? AND idempotency_key=?',me.space_id,run.id,key)
  if(existing)return ok({ok:true,run_id:run.id,status:run.status,reused:true})
  const retry=action==='retry'
  let kind='plan'
  if(retry){
    requireThat(run.status==='failed','当前任务无需重试',409)
    const last=await one(db,`SELECT kind FROM jbr_provisioning_jobs WHERE run_id=? AND space_id=? AND kind IN ('provision','configure_team','plan')
        AND status='failed' ORDER BY updated_at DESC,rowid DESC LIMIT 1`,run.id,me.space_id)
    requireThat(last,'没有可恢复的开通任务',409)
    kind=last.kind
  }else requireThat(run.status==='needs_user'&&['plan_request','ai_setup','owner_approval'].includes(run.needs_user_gate),'当前不能开始组建',409)
  requireThat(isConfigured(env),'平台尚未配置 OpenMausBot',503)
  if(kind!=='provision'){
    checkWorkspace(env,run,run.workspace_url)
    requireThat(run.owner_email_status==='pairing_completed'&&run.omb_token_envelope_json!=='{}','请先完成管理员配对',409)
  }
  const status=kind==='plan'?'planning':kind==='provision'?'queued':'configuring'
  const payload=kind==='plan'?{action_confirmed_at:when,action_confirmed_by:me.id}:{}
  await db.batch([
    enqueue(db,me,run,kind,key,payload,when,'status=? AND needs_user_gate=?',[run.status,run.needs_user_gate]),
    q(db,`UPDATE jbr_onboarding_runs SET status=?,error='',needs_user_gate='',updated_at=? WHERE space_id=? AND id=?`,
      status,when,me.space_id,run.id),
    historyRow(db,run,key,retry?'retry_requested':'plan_requested',retry?'继续原有任务':'开始 AI 组建',
      kind==='plan'?'已授权使用本空间的模型规划业务并配置团队。':'继续当前工作区的开通流程。',{},when)
  ])
  return ok({ok:true,run_id:run.id,status})
}
async function extendGoal(db,me,run,data,id){
  const text=field(data.text,2000,true),key='message:'+id,now=stamp()
  assertClean(text)
  const find=()=>one(db,'SELECT detail FROM jbr_onboarding_events WHERE space_id=? AND run_id=? AND event_key=?',me.space_id,run.id,key)
  const ack=()=>ok({ok:true,run_id:run.id,status:run.status,reused:true})
  const earlier=await find()
  if(earlier){
    requireThat(earlier.detail===text,'同一消息编号不可改写内容',409)
    return ack()
  }
  requireThat(!run.plan_revision&&['queued','provisioning','configuring','needs_user','failed'].includes(run.status),
    '团队已开始按当前目标组建，请在经营空间里继续安排',409)
  const add='\n\n'+text
  requireThat([...run.goal+add].length<=12000,'经营目标和补充内容合计不能超过 12000 字')
  try{
    await db.batch([
      q(db,`INSERT INTO jbr_onboarding_events(id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at)
        VALUES(?,(SELECT space_id FROM jbr_onboarding_runs WHERE id=? AND space_id=(${ownerKey}) AND plan_revision=0
          AND status IN ('queued','provisioning','configuring','needs_user','failed') AND length(goal||?)<=12000
          AND (SELECT COUNT(*) FROM jbr_onboarding_events WHERE run_id=? AND event_type='goal_supplement')<20),
          ?,?,'goal_supplement','补充经营目标',?,'{}',?)`,uuid(),run.id,...ownerArgs(me),add,run.id,run.id,key,text,now),
      q(db,'UPDATE jbr_onboarding_runs SET goal=goal||?,updated_at=? WHERE space_id=? AND id=?',add,now,me.space_id,run.id)
    ])
  }catch(error){
    if(!/constraint|unique|null/i.test(String(error)))throw error
    if((await find())?.detail===text)return ack()
    throw new OnboardingError('已开始组建或补充内容超过 20 条，请刷新查看',409)
  }
  return ok({ok:true,run_id:run.id,status:run.status})
}
async function ownerCommand(db,me,data,decisionId){
  const requestId=uuidField(data.request_id), now=stamp()
  const run=await runBySpace(db,me.space_id)
  requireThat(run?.status==='ready'&&!run.needs_user_gate,'团队尚未就绪或需要重新连接',409)
  const prior=await one(db,'SELECT * FROM jbr_agent_commands WHERE space_id=? AND request_id=?',me.space_id,requestId)
  const decision=decisionId?field(data.decision,12,true):''
  let message,agentId,businessId,approval,note
  if(decisionId){
    requireThat(['approved','rejected'].includes(decision),'审批决定无效')
    note=field(data.note,1000)
    approval=await one(db,'SELECT * FROM jbr_approvals WHERE space_id=? AND run_id=? AND id=?',me.space_id,run.id,decisionId)
    requireThat(approval,'没有可用的审批记录',409)
    agentId=approval.agent_id;businessId=approval.business_id||''
    message=(decision==='approved'?'负责人已同意内部方案，请整理后续步骤，外部操作仍需另行确认。':'负责人已拒绝此方案，请停止执行，仅记录决定。')+
      '\n'+approval.title+'\n'+approval.proposed_action+(note?'\n'+note:'')
    if(approval.kind==='quote'&&approval.external_key.startsWith('native:')){
      const nativeMatch=approval.external_key.match(/^native:([a-f0-9-]{36}):0$/i)
      requireThat(nativeMatch,'原生 Agent 审批任务编号无效',409)
      return nativeDecision(db,me,nativeMatch[1],data)
    }
    if(approval.kind==='quote'&&approval.external_key.startsWith('quote:')){
      try{
        const result=await commerceApplyQuoteApproval(db,{
          spaceId:me.space_id,approvalId:approval.id,decision,note,
          actorAlias:me.alias,actorId:me.id,
        })
        requireThat(result,'报价审批不存在',404)
        return ok(result)
      }catch(error){
        if(error instanceof CommerceApprovalError)throw new OnboardingError(error.message,error.status)
        throw error
      }
    }
  }else{
    message=field(data.text,5000,true)
    agentId=uuidField(data.agent_id)
    businessId=data.business_id?uuidField(data.business_id):''
  }
  requireOwnerReceipt(run)
  const kind=approval?'approval_decision':'command'
  assertClean(message)
  const key=kind+':'+(decisionId?decisionId+':':'')+requestId
  if(prior){
    requireThat(prior.text===message&&prior.agent_id===agentId&&(prior.business_id||'')===businessId&&
      await one(db,'SELECT id FROM jbr_provisioning_jobs WHERE space_id=? AND idempotency_key=?',me.space_id,key),'请求编号已用于其他指令',409)
    return ok({ok:true,id:prior.id,status:prior.status,reused:true})
  }
  requireThat(!approval||approval.status==='pending','审批已经处理',409)
  const agent=await one(db,`SELECT openmaus_bot_id FROM jbr_agents WHERE space_id=? AND id=? AND run_id=? AND status='active' AND greeting<>''`,
    me.space_id,agentId,run.id)
  requireThat(agent,'请选择本企业的在用智能体',403)
  const activeBusiness=`EXISTS (SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses a
    ON a.space_id=b.space_id AND a.business_id=b.id WHERE b.space_id=? AND b.id=? AND b.archived=0 AND a.agent_id=?)`
  if(businessId)requireThat(await one(db,'SELECT 1 WHERE '+activeBusiness,me.space_id,businessId,agentId),'业务已归档或不在该成员负责范围',403)
  const id=uuid(),sendId=uuid()
  const body={command_id:id,text:message,agent_id:agent.openmaus_bot_id,business_id:businessId,request_id:requestId,send_id:sendId}
  let condition="status='ready' AND needs_user_gate='' AND omb_token_envelope_json<>'{}'",args=[]
  if(approval){
    condition+=" AND EXISTS(SELECT 1 FROM jbr_approvals WHERE space_id=? AND id=? AND status='pending')"
    args.push(me.space_id,decisionId)
    Object.assign(body,{approval_id:decisionId,decision})
  }
  if(businessId){condition+=' AND '+activeBusiness;args.push(me.space_id,businessId,agentId)}
  const writes=[enqueue(db,me,run,kind,key,body,now,condition,args)]
  if(approval)writes.push(q(db,'UPDATE jbr_approvals SET status=?,decision_note=?,updated_at=? WHERE space_id=? AND id=?',
    decision,note,now,me.space_id,decisionId),
    q(db,`UPDATE jbr_agent_commands SET status='completed',updated_at=? WHERE space_id=? AND run_id=? AND id=? AND status='needs_owner'`,
      now,me.space_id,run.id,approval.external_key))
  writes.push(q(db,`INSERT INTO jbr_agent_commands(id,space_id,run_id,agent_id,business_id,request_id,text,status,send_id,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,'queued',?,?,?)`,id,me.space_id,run.id,agentId,businessId||null,requestId,message,sendId,now,now),
    historyRow(db,run,key,'command_sent',approval?'已记录审批决定':'已收到团队指令',message.slice(0,1000),{command_id:id},now))
  await db.batch(writes)
  return ok({ok:true,id,status:'queued'})
}
const nativeRef=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/
const nativeSecret=/(?:api[_-]?key|token|password|authorization|secret|credential|密钥|密码)\s*[:=：]\s*\S+/i
function nativeRefs(value){
  requireThat(Array.isArray(value)&&value.length<=32,'业务记录引用格式无效')
  return value.map(item=>{
    const ref=field(item,160,true)
    requireThat(nativeRef.test(ref)&&!nativeSecret.test(ref),'业务记录引用格式无效')
    return ref
  })
}
function nativeJson(value,max=64*1024){
  requireThat(obj(value)||Array.isArray(value),'原生 Agent 回执格式无效',502)
  assertClean(value)
  const raw=JSON.stringify(value)
  requireThat(typeof raw==='string'&&raw.length<=max&&!nativeSecret.test(raw),'原生 Agent 回执过大或包含凭据',502)
  return raw
}
async function nativeCommand(db,me,data){
  const requestId=uuidField(data.request_id),objective=field(data.text??data.objective,12000,true)
  const doneWhen=field(data.done_when??'给出可审阅的内部结果',2000,true)
  const agentId=uuidField(data.agent_id),businessId=data.business_id?uuidField(data.business_id):''
  const refs=nativeRefs(data.context_refs||[])
  requireThat(!nativeSecret.test(objective)&&!nativeSecret.test(doneWhen),'请勿在 Agent 指令中填写凭据')
  assertClean({objective,doneWhen,refs})
  const run=await runBySpace(db,me.space_id)
  requireThat(run?.status==='ready'&&!run.needs_user_gate,'团队尚未就绪或需要重新连接',409)
  const agent=await one(db,`SELECT id FROM jbr_agents WHERE space_id=? AND run_id=? AND id=?
    AND status='active' AND greeting<>''`,me.space_id,run.id,agentId)
  requireThat(agent,'请选择本企业已完成配置的 Agent',403)
  if(businessId)requireThat(await one(db,`SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses ab
    ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
    WHERE b.space_id=? AND b.id=? AND b.archived=0`,agentId,me.space_id,businessId),
    '业务已归档或该 Agent 未获分配',403)
  const prior=await one(db,'SELECT * FROM jbr_native_tasks WHERE space_id=? AND request_id=?',me.space_id,requestId)
  if(prior){
    requireThat(prior.agent_id===agentId&&(prior.business_id||'')===businessId&&prior.objective===objective&&
      prior.done_when===doneWhen&&prior.context_refs_json===JSON.stringify(refs),'请求编号已用于其他原生 Agent 任务',409)
    return ok({ok:true,id:prior.id,status:prior.status,runtime:'native',reused:true})
  }
  const taskId=uuid(),now=stamp()
  await db.batch([q(db,`INSERT INTO jbr_native_tasks
    (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
     runtime,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,'queued',?,?)`,taskId,me.space_id,run.id,agentId,businessId||null,requestId,
    requestId,objective,doneWhen,JSON.stringify(refs),'native',now,now)])
  return ok({ok:true,id:taskId,status:'queued',runtime:'native',reused:false})
}
async function nativeDecision(db,me,taskId,data){
  const id=uuidField(taskId),requestId=uuidField(data.request_id),decision=field(data.decision,12,true)
  requireThat(['approved','rejected'].includes(decision),'审批决定无效')
  const note=field(data.note,1000)
  assertClean({note})
  const task=await one(db,'SELECT * FROM jbr_native_tasks WHERE space_id=? AND id=?',me.space_id,id)
  requireThat(task,'原生 Agent 任务不存在',404)
  if(task.decision_json&&task.decision_json!=='{}'){
    let saved={};try{saved=JSON.parse(task.decision_json)}catch{}
    if(saved.request_id===requestId){
      requireThat(saved.decision===decision&&saved.note===note,'同一审批请求不可改写决定',409)
      return ok({ok:true,id,status:task.status,runtime:'native',reused:true})
    }
  }
  requireThat(task.status==='needs_approval'&&task.approval_id,'当前任务没有等待中的审批',409)
  const approval=await one(db,`SELECT * FROM jbr_approvals WHERE space_id=? AND id=? AND status='pending'`,
    me.space_id,task.approval_id)
  requireThat(approval,'审批已经处理',409)
  const now=stamp(),saved=JSON.stringify({request_id:requestId,decision,note,decided_by:me.id,decided_at:now})
  await db.batch([q(db,`UPDATE jbr_native_tasks SET decision_json=?,status='queued',lease_token_hash='',
    leased_by='',lease_until='',updated_at=? WHERE space_id=? AND id=? AND status='needs_approval'`,
    saved,now,me.space_id,id)])
  return ok({ok:true,id,status:'queued',runtime:'native',reused:false})
}
async function nativeRetry(db,me,taskId,data){
  const id=uuidField(taskId),requestId=uuidField(data.request_id),note=field(data.note,1000)
  assertClean({note})
  const task=await one(db,'SELECT * FROM jbr_native_tasks WHERE space_id=? AND id=?',me.space_id,id)
  requireThat(task,'原生 Agent 任务不存在',404)
  let saved={};try{saved=JSON.parse(task.decision_json||'{}')}catch{}
  if(saved.retry_request_id===requestId)return ok({ok:true,id,status:task.status,runtime:'native',reused:true})
  requireThat(task.status==='failed'&&task.approval_id&&saved.decision==='approved','当前任务没有可恢复的已批准动作',409)
  const approval=await one(db,`SELECT id FROM jbr_approvals WHERE space_id=? AND id=? AND status='approved'`,
    me.space_id,task.approval_id)
  requireThat(approval,'审批状态不允许重试',409)
  const count=Number.isInteger(saved.retry_count)?saved.retry_count:0
  requireThat(count<5,'该动作的重试次数已达上限',409)
  const now=stamp(),decision=JSON.stringify({...saved,retry_request_id:requestId,retry_count:count+1,retry_note:note,retried_at:now})
  const updated=await q(db,`UPDATE jbr_native_tasks SET decision_json=?,status='queued',error='',lease_token_hash='',
    leased_by='',lease_until='',updated_at=? WHERE space_id=? AND id=? AND status='failed'`,decision,now,me.space_id,id).run()
  requireThat(updated.meta.changes===1,'任务状态已变化，请刷新后重试',409)
  return ok({ok:true,id,status:'queued',runtime:'native',reused:false})
}
async function ownerAPI(env,actor,path,data){
  const db=env.DB
  const me=await one(db,`SELECT m.actor,m.id,m.space_id,m.alias,m.role,s.name AS enterprise
    FROM jbr_members m JOIN jbr_spaces s ON m.space_id=s.id WHERE m.actor=?`,actor)
  requireThat(!me||me.role==='owner','仅企业负责人可操作',403)
  if(path==='/api/space/onboarding')return beginOnboarding(env,actor,me,data)
  requireThat(me&&data.member===me.id,'请重新加载企业空间',403)
  const parts=path.split('/')
  if(path==='/api/space/native-command')return nativeCommand(db,me,data)
  const nativeApproval=path.match(/^\/api\/space\/native-tasks\/([a-f0-9-]{36})\/decision$/)
  if(nativeApproval)return nativeDecision(db,me,nativeApproval[1],data)
  const nativeRetryPath=path.match(/^\/api\/space\/native-tasks\/([a-f0-9-]{36})\/retry$/)
  if(nativeRetryPath)return nativeRetry(db,me,nativeRetryPath[1],data)
  if(parts[3]==='approvals'){
    const approval=await one(db,'SELECT kind,external_key FROM jbr_approvals WHERE space_id=? AND id=?',me.space_id,uuidField(parts[4]))
    if(!(approval?.kind==='quote'&&['quote:','native:'].some(prefix=>approval.external_key?.startsWith(prefix))))
      requireThat(isConfigured(env),'平台尚未配置 OpenMausBot',503)
    return ownerCommand(db,me,data,uuidField(parts[4]))
  }
  if(parts[3]==='command'){
    requireThat(isConfigured(env),'平台尚未配置 OpenMausBot',503)
    return ownerCommand(db,me,data,'')
  }
  const run=await currentRun(db,me.space_id,uuidField(parts[4]))
  requireThat(run,'初始化记录不存在',404)
  const id=uuidField(data.request_id)
  if(parts[5]==='message')return extendGoal(db,me,run,data,id)
  return parts[5]==='pair'?pairWorkspace(env,me,run,data,id):startWork(env,me,run,id,parts[5])
}
function schemaObject(x,fields){
  requireThat(obj(x)&&Object.keys(x).every(k=>fields.includes(k)),'不支持的业务字段')
}
function planRef(x){
  const ref=field(x,80,true)
  requireThat(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}$/.test(ref),'组织编号无效')
  return ref
}
// Build from the connector's platform-independent schema, including canonical key order.
const normalizedPlan=(()=>{
  /*PLAN_SCHEMA*/
  return validatePlan
})()
function checkedPlan(plan){
  try{return normalizedPlan(plan)}
  catch{throw new OnboardingError('组织方案格式、职责或业务归属无效',400)}
}
const commandKind=kind=>kind==='command'||kind==='approval_decision'
function eventScope(kind){
  const open=['workspace_started','workspace_ready']
  const paired=['tenant_paired']
  const plan=['planner_configured','plan_generated','department_added','agent_added','agent_greeting','team_ready','provider_required']
  const command=['command_started','command_reply','approval_requested','provider_required']
  return new Set([...(kind==='provision'?open:kind==='configure_team'?paired:kind==='plan'?plan:command),'step_failed'])
}
function assertClean(x){
  const privateValue=/omb_(?:sess|pair|install|token)_|bearer\s+\S+|(?:^|[^\w-])(?:[A-HJ-NP-Z2-9]{4}-){2}[A-HJ-NP-Z2-9]{4}(?![\w-])|\bsk-[a-zA-Z0-9_-]{16,}/i
  const privateKey=/token|secret|password|authorization|credential|pairing_?code|api_?key|private_?key|ciphertext_b64/i
  const allowed=(v,d)=>d<12&&(typeof v==='string'?!privateValue.test(v):
    !v||typeof v!=='object'||Object.entries(v).every(([k,a])=>!privateKey.test(k)&&allowed(a,d+1)))
  requireThat(allowed(x,0),'请不要在经营对话中发送密钥或配对码')
}
function requireOwnerReceipt(run){
  requireThat(run.owner_email_status==='pairing_completed'&&run.workspace_url&&run.omb_token_envelope_json!=='{}','请先完成工作区授权',409)
}
async function claimJob(env,data){
  const db=env.DB,worker_id=field(data.worker_id,100,true),now=stamp()
  requireThat(/^[\w.:-]+$/.test(worker_id),'工作进程标识无效')
  const abandoned=await one(db,`SELECT id,space_id,run_id,kind FROM jbr_provisioning_jobs
    WHERE status='leased' AND attempts>=20 AND lease_until<=? ORDER BY lease_until LIMIT 1`,now)
  if(abandoned){
    const error='连接器反复中断，请检查服务后重试'
    const expired=`SELECT id FROM jbr_provisioning_jobs WHERE id=? AND status='leased' AND attempts>=20 AND lease_until<=?`
    const expire=commandKind(abandoned.kind)?
      [q(db,`UPDATE jbr_agent_commands SET status='failed',error=?,updated_at=? WHERE space_id=? AND run_id=?
        AND id=(SELECT json_extract(payload_json,'$.command_id') FROM jbr_provisioning_jobs WHERE id=(${expired}))`,
        error,now,abandoned.space_id,abandoned.run_id,abandoned.id,now)]:
      [q(db,`UPDATE jbr_onboarding_runs SET status='failed',needs_user_gate='',error=?,updated_at=?
        WHERE id=? AND space_id=? AND EXISTS(${expired})`,error,now,abandoned.run_id,abandoned.space_id,abandoned.id,now),
       q(db,`INSERT INTO jbr_onboarding_events(id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at)
        SELECT ?,?,?,?,'failed','组建暂时停止',?,'{}',? WHERE EXISTS(${expired})`,
        uuid(),abandoned.space_id,abandoned.run_id,'complete:'+abandoned.id,error,now,abandoned.id,now)]
    await db.batch([...expire,q(db,`UPDATE jbr_provisioning_jobs SET status='failed',error=?,lease_until='',lease_token_hash=NULL,
      leased_by='',updated_at=?,payload_json='{}' WHERE id=(${expired})`,error,now,abandoned.id,now)])
  }
  const lease_token=uuid()+uuid()
  const row=await obStatement(db,contract.onboarding.claim,{
    now,worker_id,lease_hash:await sha(lease_token),lease_until:leaseEnd(),max_attempts:20
  }).first()
  if(!row)return ok({job:null})
  if(row.kind==='provision')await q(db,`UPDATE jbr_onboarding_runs SET status='provisioning',updated_at=?
    WHERE id=? AND space_id=? AND status='queued'`,now,row.run_id,row.space_id).run()
  const run=await currentRun(db,row.space_id,row.run_id)
  requireThat(run,'开通记录不存在',409)
  const prior=await many(db,`SELECT event_key,event_type AS type,title,detail,payload_json,created_at FROM jbr_onboarding_events
    WHERE space_id=? AND run_id=? AND (event_type NOT IN ('command_sent','command_started','command_reply','approval_requested') OR event_key LIKE ?)
    ORDER BY created_at,rowid`,row.space_id,row.run_id,'%:'+(JSON.parse(row.payload_json).command_id||'none'))
  const payload={...JSON.parse(row.payload_json),enterprise:run.enterprise,goal:run.goal,owner_email:run.owner_email,
    workspace_slug:run.workspace_slug,workspace_url:run.workspace_url,omb_url:run.workspace_url,plan_json:JSON.parse(run.plan_json),
    prior_events:prior.map(({payload_json,...ev})=>({...ev,payload:ev.type==='goal_received'?{}:JSON.parse(payload_json)}))}
  if(row.kind!=='provision'){
    requireOwnerReceipt(run)
    checkWorkspace(env,run,run.workspace_url)
    payload.omb_token_envelope=JSON.parse(run.omb_token_envelope_json)
  }
  delete row.payload_json
  return ok({job:{...row,payload,lease_token}})
}
function isConfigured(env){
  return typeof env.JBR_PROVISIONER_TOKEN==='string'&&/^[!-~]{32,512}$/.test(env.JBR_PROVISIONER_TOKEN)&&
    /^[A-Za-z0-9+/]{43}=$/.test(env.JBR_OMB_TOKEN_KEK||'')&&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\.?$/i.test((env.OPENMAUSBOT_FLEET_DOMAIN||'').trim())
}
function externalId(v){
  requireThat(typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(v),'OpenMausBot 回执编号无效')
  return v
}
async function hasEvent(db,run,type){
  const row=await one(db,`SELECT payload_json FROM jbr_onboarding_events WHERE space_id=? AND run_id=? AND event_type=? ORDER BY rowid DESC LIMIT 1`,
    run.space_id,run.id,type)
  return row&&JSON.parse(row.payload_json)
}
async function verifyTeam(db,run){
  const plan=checkedPlan(JSON.parse(run.plan_json))
  const [businesses,departments,agents]=await db.batch([
    q(db,'SELECT ref FROM jbr_onboarding_business_refs WHERE space_id=? AND run_id=?',run.space_id,run.id),
    q(db,`SELECT ref FROM jbr_departments WHERE space_id=? AND run_id=? AND status='active'`,run.space_id,run.id),
    q(db,`SELECT ref,openmaus_bot_id,greeting,thread_id FROM jbr_agents WHERE space_id=? AND run_id=? AND status='active'`,run.space_id,run.id)
  ])
  const full=(expected,rows)=>expected.length===rows.results.length&&expected.every(item=>rows.results.some(r=>r.ref===item.id))
  requireThat(full(plan.businesses,businesses)&&full(plan.departments,departments)&&full(plan.agents,agents)&&
    agents.results.every(row=>row.greeting.trim()&&row.openmaus_bot_id&&row.thread_id),'还有部门或智能体未返回完整回执',409)
}
function leasedEvent(db,args){
  return q(db,`INSERT INTO jbr_onboarding_events(id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at)
    VALUES(?,(SELECT space_id FROM jbr_provisioning_jobs WHERE id=? AND run_id=? AND space_id=? AND status='leased'
      AND lease_token_hash=? AND lease_until>?),?,?,?,?,?,?,?)`,
    uuid(),args.job_id,args.run_id,args.space_id,args.lease_hash,args.now,
    args.run_id,args.event_key,args.event_type,args.title,args.detail,args.payload_json,args.now)
}
async function linkedCommand(db,job){
  const p=JSON.parse(job.payload_json)
  const c=await one(db,`SELECT * FROM jbr_agent_commands WHERE space_id=? AND run_id=? AND id=?`,job.space_id,job.run_id,p.command_id)
  requireThat(c,'指令已失效',409)
  return c
}
function validEventData(job,p,run,type){
  if(type==='workspace_started'||type==='team_ready')schemaObject(p,[])
  if(type==='tenant_paired'){schemaObject(p,['environment_id']);externalId(p.environment_id)}
  if(['step_failed','provider_required'].includes(type)){schemaObject(p,['code']);externalId(p.code)}
  if(type==='planner_configured'){
    schemaObject(p,['bot_id','name','department'])
    externalId(p.bot_id);field(p.name,100,true);field(p.department,60,true)
  }
  if(type==='workspace_ready'){
    schemaObject(p,['workspace_slug','workspace_url'])
    requireThat(p.workspace_slug===run.workspace_slug,'工作区标识不符',403)
  }
  if(commandKind(job.kind)&&p.command_id)requireThat(p.command_id===JSON.parse(job.payload_json).command_id,'指令引用不符',409)
}
async function recordEvent(env,job,run,lease,data){
  const db=env.DB,type=field(data.type,60,true)
  requireThat(eventScope(job.kind).has(type),'该任务不能提交此事件')
  const event_key=field(data.event_key,160,true),title=field(data.title,200,true),detail=field(data.detail,5000)
  requireThat(/^[a-zA-Z0-9._:-]+$/.test(event_key)&&!/^(?:complete|requested|message):/.test(event_key),'事件编号无效')
  const p=data.payload??{}
  requireThat(obj(p))
  assertClean({event_key,title,detail,p})
  const base={...lease,space_id:run.space_id,run_id:run.id}
  const args={...base,event_key,event_type:type,title,detail,payload_json:JSON.stringify(p),workspace_url:'',gate:'',plan_json:'{}',plan_hash:''}
  const stmt=(key,values={})=>obStatement(db,contract.onboarding[key],{...args,...values})
  const existing=await stmt('existing_event').first()
  if(existing){
    requireThat(existing.type===type&&existing.title===title&&existing.detail===detail&&existing.payload_json===args.payload_json,
      '事件编号已用于其他内容',409)
    const refreshed=await stmt('renew_lease',{lease_until:leaseEnd()}).run()
    requireThat(refreshed.meta.changes===1,'任务租约已失效',409)
    return ok({ok:true,duplicate:true})
  }
  validEventData(job,p,run,type)
  const writes=[leasedEvent(db,args)]
  if(type==='workspace_ready'){
    args.workspace_url=checkWorkspace(env,run,p.workspace_url)
    requireThat(await hasEvent(db,run,'workspace_started'),'尚未收到创建请求',409)
  }
  if(type==='tenant_paired'){
    const former=await hasEvent(db,run,'tenant_paired')
    requireThat(!former||former.environment_id===p.environment_id,'工作区身份改变',409)
  }
  if(type==='plan_generated'){
    schemaObject(p,['plan','plan_hash','bot_id','thread_id'])
    const planner=await hasEvent(db,run,'planner_configured')
    requireThat(planner?.bot_id===externalId(p.bot_id)&&!run.plan_revision,'规划师或计划版本不匹配',409)
    externalId(p.thread_id)
    const plan=checkedPlan(p.plan)
    args.plan_json=JSON.stringify(plan)
    args.plan_hash=await sha(args.plan_json)
    requireThat(p.plan_hash===args.plan_hash,'计划内容与回执不一致',409)
    for(const b of plan.businesses){
      const business_id=uuid()
      writes.push(stmt('insert_business',{name:b.name,region:b.region||'',brand:b.brand||'',mode:b.mode||'',memo:b.memo||'',business_id}),
        stmt('insert_business_ref',{ref:b.id,business_id}))
    }
  }
  if(['department_added','agent_added','agent_greeting','team_ready'].includes(type)){
    const plan=checkedPlan(JSON.parse(run.plan_json))
    const links=await many(db,'SELECT ref,business_id FROM jbr_onboarding_business_refs WHERE space_id=? AND run_id=?',run.space_id,run.id)
    const byBusiness=ref=>{
      const list=links.filter(link=>!ref||link.ref===ref)
      requireThat(list.length>0,'业务尚未配置',409)
      return list
    }
    if(type==='department_added'){
      schemaObject(p,['department_id'])
      const d=plan.departments.find(row=>row.id===p.department_id)
      requireThat(d,'计划中没有此部门',409)
      const department_id=uuid()
      writes.push(stmt('insert_department',{department_id,ref:d.id,name:d.name,scope:d.scope,purpose:d.purpose||''}))
      for(const {business_id} of byBusiness(d.business_ref))writes.push(stmt('insert_department_business',{department_id,business_id}))
    }else if(type==='agent_added'){
      schemaObject(p,['agent_id','bot_id'])
      const a=plan.agents.find(row=>row.id===p.agent_id)
      requireThat(a,'计划中没有此智能体',409)
      const d=await one(db,'SELECT id FROM jbr_departments WHERE space_id=? AND run_id=? AND ref=?',run.space_id,run.id,a.department_id)
      requireThat(d,'请先配置部门',409)
      const agent_id=uuid()
      writes.push(stmt('insert_agent',{agent_id,department_id:d.id,ref:a.id,bot_id:externalId(p.bot_id),
        name:a.name,title:a.title,responsibilities:a.responsibilities.join('\n'),work_style:a.style,
        personality:a.personality,habits:a.habits,approval_policy:'ask',greeting:'',thread_id:''}))
      for(const {business_id} of byBusiness(a.business_ref))writes.push(stmt('insert_agent_business',{agent_id,business_id}))
    }else if(type==='agent_greeting'){
      schemaObject(p,['agent_id','bot_id','thread_id','greeting','result'])
      if(p.result!==undefined){
        schemaObject(p.result,['title','items','next_step','kind'])
        requireThat([undefined,'checklist','steps','draft'].includes(p.result.kind),'工作草案类型无效')
        field(p.result.title,100,true);field(p.result.next_step,300,true)
        requireThat(Array.isArray(p.result.items)&&p.result.items.length>=1&&p.result.items.length<=6,'请提供有效工作草案')
        const distinct=new Set(p.result.items.map(line=>field(line,300,true)))
        requireThat(!/[\r\n]/.test(p.result.title)&&distinct.size===p.result.items.length,'草案标题或条目无效')
      }
      const a=await one(db,'SELECT id,greeting FROM jbr_agents WHERE space_id=? AND run_id=? AND ref=? AND openmaus_bot_id=?',
        run.space_id,run.id,planRef(p.agent_id),externalId(p.bot_id))
      requireThat(a&&!a.greeting,'智能体不匹配或已有自我介绍',409)
      writes.push(q(db,'UPDATE jbr_agents SET greeting=?,thread_id=?,updated_at=? WHERE space_id=? AND id=?',
        field(p.greeting,2000,true),externalId(p.thread_id),base.now,run.space_id,a.id))
    }else await verifyTeam(db,run)
  }
  if(commandKind(job.kind)){
    const cmd=await linkedCommand(db,job)
    if(type==='command_started'){
      schemaObject(p,['command_id'])
      requireThat(cmd.id===p.command_id,'指令编号不符',409)
      writes.push(q(db,`UPDATE jbr_agent_commands SET status='working',updated_at=? WHERE id=? AND space_id=?`,args.now,cmd.id,run.space_id))
    }
    if(type==='command_reply'){
      schemaObject(p,['reply','thread_id','command_id'])
      requireThat(cmd.status==='working','指令尚未执行',409)
      writes.push(q(db,'UPDATE jbr_agent_commands SET result=?,thread_id=?,updated_at=? WHERE id=? AND space_id=?',
        field(p.reply,5000,true),externalId(p.thread_id),base.now,cmd.id,run.space_id))
    }
    if(type==='approval_requested'){
      schemaObject(p,['title','detail','kind','proposed_action'])
      requireThat(cmd.status==='working'&&['quote','budget','authorization','external_message','other'].includes(p.kind),'审批类型或指令状态无效',409)
      writes.push(q(db,`INSERT INTO jbr_approvals(id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,
        proposed_action,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?,?)`,uuid(),run.space_id,run.id,
        cmd.agent_id,cmd.business_id,cmd.id,p.kind,field(p.title,200,true),field(p.detail,1000,true),field(p.proposed_action,1000,true),args.now,args.now))
    }
  }else if(!['step_failed','provider_required'].includes(type))writes.push(stmt('update_run_event'))
  writes.push(stmt('renew_lease',{lease_until:leaseEnd()}))
  await db.batch(writes)
  return ok({ok:true,duplicate:false})
}
async function finishJob(env,job,run,lease,data){
  const db=env.DB,status=data.status,gate=field(data.needs_user_gate??data.gate,40),error=field(data.error,2000),result=data.result??{}
  requireThat(obj(result)&&['ready','failed','needs_user'].includes(status),'任务状态不合法')
  requireThat(status==='needs_user'?['pairing','plan_request','ai_setup','owner_approval'].includes(gate):!gate,'请选择正确的下一步')
  assertClean({result,error})
  if(data.workspace_slug)requireThat(data.workspace_slug===run.workspace_slug,'工作区标识不符',403)
  const url=(data.workspace_url||run.workspace_url)?checkWorkspace(env,run,data.workspace_url||run.workspace_url):''
  if(url)requireThat(url===run.workspace_url,'工作区缺少创建回执',409)
  const isCommand=commandKind(job.kind)
  const args={...lease,space_id:run.space_id,run_id:run.id,run_status:status,gate,
    workspace_url:url,error,status,job_status:status==='ready'?'done':status==='failed'?'failed':'waiting_user',
    result_json:JSON.stringify(result),event_key:'complete:'+job.id,event_type:status,
    title:status==='ready'?'团队已就绪':status==='needs_user'?'需要你继续设置':'组建暂时停止',
    detail:error,payload_json:JSON.stringify(gate?{gate}:{})}
  const writes=[]
  if(isCommand){
    requireThat(['','ai_setup','owner_approval','pairing'].includes(gate),'指令等待状态无效')
    const c=await linkedCommand(db,job)
    if(status==='ready'){
      requireThat(c.result&&c.thread_id&&result.reply===c.result&&result.thread_id===c.thread_id,'缺少对应指令的答复',409)
    }
    const waitingOnApproval=await one(db,"SELECT id FROM jbr_approvals WHERE space_id=? AND run_id=? AND external_key=? AND status='pending'",
      run.space_id,run.id,c.id)
    const next=status==='failed'?'failed':waitingOnApproval||status!=='ready'?'needs_owner':'completed'
    const thread=result.thread_id?externalId(result.thread_id):c.thread_id
    requireThat(!c.thread_id||c.thread_id===thread,'指令会话前后不一致',409)
    // A guarded NOT NULL assignment fences the batch without emitting a second reply.
    writes.push(q(db,`UPDATE jbr_agent_commands SET status=(SELECT ? FROM jbr_provisioning_jobs
      WHERE id=? AND space_id=? AND run_id=? AND status='leased' AND lease_token_hash=? AND lease_until>?),
      error=?,thread_id=?,updated_at=? WHERE space_id=? AND id=?`,
      next,args.job_id,run.space_id,run.id,args.lease_hash,args.now,error,thread,args.now,run.space_id,c.id))
    if(gate==='pairing')writes.push(q(db,`UPDATE jbr_onboarding_runs SET needs_user_gate='pairing',
      owner_email_status='submitted',omb_token_envelope_json='{}',updated_at=? WHERE space_id=? AND id=? AND status='ready'`,
      args.now,run.space_id,run.id))
  }else{
    if(status==='ready'){
      requireThat(job.kind==='plan'&&url&&run.plan_revision>0&&await hasEvent(db,run,'team_ready'),'缺少组建回执',409)
      requireOwnerReceipt(run)
      await verifyTeam(db,run)
    }
    if(status==='needs_user'){
      const allowed={provision:['pairing'],configure_team:['plan_request','pairing'],plan:['ai_setup','pairing','owner_approval']}
      requireThat(url&&allowed[job.kind]?.includes(gate),'工作区未就绪或后续步骤不匹配',409)
      if(gate==='plan_request')requireThat(await hasEvent(db,run,'tenant_paired'),'没有工作区授权回执',409)
      if(gate==='plan_request'&&run.plan_status==='ready'&&await hasEvent(db,run,'team_ready')){
        await verifyTeam(db,run)
        Object.assign(args,{run_status:'ready',gate:'',error:'',status:'ready',job_status:'done',
          event_type:'ready',title:'已重新连接原团队',detail:'已保留现有成员和工作记录。',payload_json:'{}'})
      }
    }
    writes.push(leasedEvent(db,args),obStatement(db,contract.onboarding.complete_run,args))
    if(gate==='pairing'&&job.kind!=='provision')writes.push(q(db,`UPDATE jbr_onboarding_runs
      SET omb_token_envelope_json='{}',owner_email_status='submitted' WHERE id=? AND space_id=?`,run.id,run.space_id))
  }
  writes.push(obStatement(db,contract.onboarding.complete_job,args))
  await db.batch(writes)
  return ok({ok:true,status:args.status})
}
async function nativeClaim(env,data){
  const db=env.DB,workerId=field(data.worker_id,100,true),now=stamp()
  requireThat(/^[\w.:-]+$/.test(workerId),'工作进程标识无效')
  const abandoned=await one(db,`SELECT id FROM jbr_native_tasks
    WHERE status='leased' AND attempts>=20 AND lease_until<=? ORDER BY lease_until LIMIT 1`,now)
  if(abandoned)await q(db,`UPDATE jbr_native_tasks SET status='failed',error=?,lease_token_hash='',
    leased_by='',lease_until='',updated_at=? WHERE id=? AND status='leased' AND attempts>=20 AND lease_until<=?`,
    '原生 Agent 运行器反复中断，请检查本地服务后重新提交任务',now,abandoned.id,now).run()
  const leaseToken=uuid()+uuid(),leaseHash=await sha(leaseToken),leaseUntil=leaseEnd()
  const row=await q(db,`UPDATE jbr_native_tasks SET status='leased',attempts=attempts+1,
    lease_token_hash=?,leased_by=?,lease_until=?,updated_at=?
    WHERE id=(SELECT id FROM jbr_native_tasks WHERE attempts<20 AND
      (status='queued' OR (status='leased' AND lease_until<=?))
      ORDER BY created_at,rowid LIMIT 1)
      AND (status='queued' OR (status='leased' AND lease_until<=?))
    RETURNING id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,
      context_refs_json,runtime,status,plan_json,result_json,approval_id,decision_json,attempts,created_at,updated_at`,
    leaseHash,workerId,leaseUntil,now,now,now).first()
  if(!row)return ok({task:null})
  const profile=await one(db,`SELECT id,name,title,responsibilities,work_style,personality,habits
    FROM jbr_agents WHERE space_id=? AND id=? AND status='active' AND greeting<>''`,row.space_id,row.agent_id)
  requireThat(profile,'原生 Agent 配置不存在',409)
  const agent={...profile,responsibilities:profile.responsibilities.split(/\n+/).map(x=>x.trim()).filter(Boolean)}
  const business=row.business_id?await one(db,`SELECT id,name,region,brand,mode,memo,revision,updated
    FROM jbr_businesses WHERE space_id=? AND id=? AND archived=0`,row.space_id,row.business_id):null
  const task={...row,context_refs:JSON.parse(row.context_refs_json),plan:JSON.parse(row.plan_json),result:JSON.parse(row.result_json),
    decision:JSON.parse(row.decision_json),lease_token:leaseToken}
  delete task.context_refs_json;delete task.plan_json;delete task.result_json;delete task.decision_json
  return ok({task,agent,business})
}
async function nativeHeartbeat(env,taskId,data){
  const db=env.DB,id=uuidField(taskId),now=stamp(),leaseHash=await sha(field(data.lease_token,200,true)),leaseUntil=leaseEnd()
  const result=await q(db,`UPDATE jbr_native_tasks SET lease_until=?,updated_at=?
    WHERE id=? AND status IN ('leased','running') AND lease_token_hash=? AND lease_until>?`,
    leaseUntil,now,id,leaseHash,now).run()
  requireThat(result.meta.changes===1,'任务租约已失效',409)
  return ok({ok:true,lease_until:leaseUntil})
}
async function nativeComplete(env,taskId,data){
  const db=env.DB,id=uuidField(taskId),now=stamp(),leaseHash=await sha(field(data.lease_token,200,true))
  const task=await one(db,'SELECT * FROM jbr_native_tasks WHERE id=?',id)
  requireThat(task?.status==='leased'&&task.lease_token_hash===leaseHash&&task.lease_until>now,'任务租约已失效',409)
  const status=field(data.status,20,true)
  requireThat(['completed','needs_approval','rejected','failed'].includes(status),'原生 Agent 任务状态无效')
  const result=obj(data.result)?data.result:{}
  const plan=obj(data.plan)?data.plan:(obj(result.plan)?result.plan:{})
  const receipts=Array.isArray(data.receipts)?data.receipts:(Array.isArray(result.receipts)?result.receipts:[])
  requireThat(receipts.length<=100,'原生 Agent 回执过多',502)
  assertClean({result,plan,receipts,error:data.error||''})
  const planJson=nativeJson(plan),resultJson=nativeJson(result),error=field(data.error,2000)
  const receiptRows=receipts.map((receipt,index)=>{
    requireThat(obj(receipt)&&Number.isInteger(receipt.step)&&receipt.step>=0&&receipt.step<=100&&
      typeof receipt.tool==='string'&&/^[a-z][a-z0-9_.-]{1,63}$/.test(receipt.tool)&&
      ['read','draft','external'].includes(receipt.effect),'原生 Agent 工具回执无效',502)
    const input=obj(receipt.input)?receipt.input:{},value=Object.hasOwn(receipt,'result')?receipt.result:{}
    return [uuid(),task.space_id,id,receipt.step,receipt.tool,receipt.effect,nativeJson(input),nativeJson(value),
      receipt.status==='failed'?'failed':'completed',now]
  })
  let approvalId=task.approval_id||''
  let approvalData=null
  if(status==='needs_approval'){
    const approval=obj(data.approval)||obj(result.approval)?(data.approval||result.approval):null
    requireThat(approval,'缺少待审批的原生 Agent 动作',502)
    requireThat(!approval.taskId||approval.taskId===id,'审批任务编号不符',409)
    requireThat(typeof approval.tool==='string'&&/^[a-z][a-z0-9_.-]{1,63}$/.test(approval.tool)&&
      Number.isInteger(approval.step)&&approval.step>=0&&approval.step<=100,'原生 Agent 审批动作无效',502)
    const input=obj(approval.input)?approval.input:{},kind=['quote','budget','authorization','external_message','other'].includes(approval.kind)?approval.kind:'other'
    approvalId=uuid()
    const title=field(approval.title||'原生 Agent 请求审批',200,true),detail=field(approval.reason||approval.detail||'请确认原生 Agent 的外部动作',1000,true)
    const proposed=field(approval.proposed_action||(`${approval.tool} `+JSON.stringify(input)),1000,true)
    assertClean({title,detail,proposed,input})
    approvalData={id:approvalId,kind,title,detail,proposed,step:approval.step,tool:approval.tool,input}
  }
  let savedDecision={}
  if(task.approval_id){
    try{savedDecision=JSON.parse(task.decision_json||'{}')}catch{savedDecision={}}
    requireThat(['approved','rejected'].includes(savedDecision.decision),'审批后的任务缺少决定',409)
    if(status==='completed')requireThat(savedDecision.decision==='approved','未批准的任务不能完成外部动作',409)
    if(status==='rejected')requireThat(savedDecision.decision==='rejected','任务决定与完成状态不一致',409)
  }
  const finalStatus=status==='failed'?'failed':status
  const writes=[q(db,`UPDATE jbr_native_tasks SET status=?,plan_json=?,result_json=?,approval_id=?,error=?,
    lease_token_hash='',leased_by='',lease_until='',updated_at=? WHERE id=? AND status='leased' AND lease_token_hash=?`,
    finalStatus,planJson,resultJson,approvalId,error,now,id,leaseHash)]
  for(const row of receiptRows)writes.push(q(db,`INSERT INTO jbr_native_tool_receipts
    (id,space_id,task_id,step,tool,effect,input_json,result_json,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)`,...row))
  if(approvalData)writes.push(q(db,`INSERT INTO jbr_approvals(id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,
    proposed_action,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?,?)`,approvalData.id,task.space_id,task.run_id,
    task.agent_id,task.business_id||null,'native:'+id+':'+approvalData.step,approvalData.kind,approvalData.title,approvalData.detail,
    approvalData.proposed,now,now))
  const nativeApproval=task.approval_id?await one(db,`SELECT id,kind,external_key FROM jbr_approvals
    WHERE space_id=? AND id=?`,task.space_id,task.approval_id):null
  if(nativeApproval?.kind==='quote'&&nativeApproval.external_key.startsWith('native:')&&status==='rejected'){
    const quoteRequest=await one(db,`SELECT r.id,r.quote_id,r.created_by,m.alias FROM jbr_quote_requests r
      LEFT JOIN jbr_members m ON m.space_id=r.space_id AND m.id=r.created_by
      WHERE r.space_id=? AND r.approval_id=?`,task.space_id,task.approval_id)
    if(quoteRequest)writes.push(
      q(db,`UPDATE jbr_quote_requests SET status='rejected',updated_at=? WHERE space_id=? AND id=? AND status='pending_approval'`,now,task.space_id,quoteRequest.id),
      q(db,`UPDATE jbr_quote_tickets SET status='rejected',updated_at=? WHERE id=? AND status='submitted'`,now,quoteRequest.quote_id),
      q(db,`INSERT INTO jbr_business_audit
        (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
        VALUES(?,?,?,?,?,?,?,?,?)`,uuid(),task.space_id,quoteRequest.created_by,quoteRequest.alias||'原生 Agent',
        'quote_rejected','quote_request',quoteRequest.id,JSON.stringify({quote_id:quoteRequest.quote_id,source:'native_agent'}),now),
    )
  }
  if(task.approval_id&&['completed','rejected','failed'].includes(status)){
    const approvalStatus=status==='rejected'?'rejected':status==='completed'?'completed':'approved'
    const decisionNote=status==='failed'
      ?field(('执行失败：'+error).slice(0,1000),1000,true):field(savedDecision.note,1000)
    writes.push(q(db,`UPDATE jbr_approvals SET status=?,decision_note=?,updated_at=? WHERE space_id=? AND id=? AND status='pending'`,
      approvalStatus,decisionNote,now,task.space_id,task.approval_id))
  }
  const results=await db.batch(writes)
  requireThat(results[0].meta.changes===1,'任务租约已失效',409)
  return ok({ok:true,status:finalStatus,id})
}
async function provisionAPI(req,env,url){
  const auth=req.headers.get('authorization')||''
  const token=env.JBR_PROVISIONER_TOKEN
  requireThat(typeof token==='string'&&token.length>=32&&auth.startsWith('Bearer ')&&
    await sha(auth)===await sha('Bearer '+token),'连接器未授权',401)
  const nativePath=url.pathname==='/api/provisioner/native/claim'||
    /^\/api\/provisioner\/native-tasks\/[a-f0-9-]{36}\/(?:heartbeat|complete)$/.test(url.pathname)
  requireThat(nativePath||isConfigured(env),'平台尚未配置 OpenMausBot',503)
  requireThat(req.method==='POST'&&!req.headers.has('sec-fetch-site')&&!req.headers.has('origin'),'仅限服务端连接',403)
  const digest={}
  const data=await requestObject(req,96*1024,url.pathname.endsWith('/complete')?digest:null)
  if(url.pathname==='/api/provisioner/native/claim')return nativeClaim(env,data)
  const nativeTask=url.pathname.match(/^\/api\/provisioner\/native-tasks\/([a-f0-9-]{36})\/(heartbeat|complete)$/)
  if(nativeTask)return nativeTask[2]==='heartbeat'?nativeHeartbeat(env,nativeTask[1],data):nativeComplete(env,nativeTask[1],data)
  if(url.pathname==='/api/provisioner/claim')return claimJob(env,data)
  const m=url.pathname.match(/^\/api\/provisioner\/jobs\/([a-f0-9-]+)\/(heartbeat|events|complete)$/)
  requireThat(m,'操作不存在',404)
  const db=env.DB,lease={job_id:uuidField(m[1]),lease_hash:await sha(field(data.lease_token,200,true)),now:stamp(),...digest}
  const job=await obStatement(db,contract.onboarding.job,lease).first()
  if(m[2]==='complete'&&job?.completion_hash&&job.completion_hash===lease.completion_hash)
    return ok({ok:true,duplicate:true,status:data.status})
  requireThat(job?.status==='leased'&&job.lease_token_hash===lease.lease_hash&&job.lease_until>lease.now,'任务租约已失效',409)
  if(m[2]==='heartbeat'){
    const lease_until=leaseEnd()
    const result=await obStatement(db,contract.onboarding.renew_lease,{...lease,lease_until}).run()
    requireThat(result.meta.changes===1,'任务租约已失效',409)
    return ok({ok:true,lease_until})
  }
  const run=await currentRun(db,job.space_id,job.run_id)
  requireThat(run,'开通记录不存在',404)
  return m[2]==='events'?recordEvent(env,job,run,lease,data):finishJob(env,job,run,lease,data)
}
