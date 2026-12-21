// Built by build.py with the same prepared statements as market/space.py.
// Identity headers come from the Sites dispatcher, never from a form or URL.
const contract = /*SPACE_CONTRACT*/null
const files = /*SITE_FILES*/null
const err = (error,status=400) => Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}})
const ok = data => Response.json(data,{headers:{'Cache-Control':'private, no-store'}})
const conflict = '记录有变化、来源已关联或当前无权操作。请刷新后重试。'
const sha = async code => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(code))), v => v.toString(16).padStart(2,'0')).join('')
const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$/
const canonical = value => Array.isArray(value) ? value.map(canonical) :
  value && typeof value==='object' ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])) : value
const mutationHash = (action,data) => {
  const payload={...data}; delete payload.request_id
  if(action==='start'||action==='join')delete payload.member
  return sha(JSON.stringify(canonical({action,payload})))
}

/*NATIVE_AGENT*/
/*NATIVE_GATEWAY*/
/*ONBOARDING_API*/
/*BUSINESS_API*/

async function spaceAPI(req, db, url, env) {
  if(url.pathname.startsWith('/api/provisioner/')) return provisionAPI(req,env,url)
  if(url.pathname==='/api/space/dialogue/status'&&req.method==='GET')
    return ok({configured:isDialogueConfigured(env)})
  if(url.pathname==='/api/space/dialogue')return dialogueAPI(req,env,url)
  const actor = req.headers.get('oai-authenticated-user-id')
  if (!actor) return err('请先登录企业空间',401)
  const prepare = ([sql, keys], args) => db.prepare(sql).bind(...keys.map(k=>args[k]))
  const path = url.pathname
  const commercePath=path.match(/^\/api\/space\/([^/]+)(?:\/(inventory|supply|quote-ticket|checkout|quote-requests\/[^/]+|imports\/(?:products|inventory)))?$/)
  // The legacy Space API also uses one-segment paths such as /start and
  // /onboarding. A catalog request without a commerce suffix is recognized by
  // its UUID space id or an explicit business scope, so those mutations keep
  // reaching the existing Space handlers.
  if(commercePath && (commercePath[2]||url.searchParams.has('business_id')||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(commercePath[1])))
    return businessAPI(req,db,url,actor)
  if (req.method==='GET' && path==='/api/space') {
    const entries=Object.entries(contract.reads)
    const result=await db.batch(entries.map(([,statement])=>prepare(statement,{actor})))
    const snapshot=Object.fromEntries(entries.map(([name],i)=>[name,result[i].results]))
    snapshot.team=snapshot.team[0]||null
    return ok(withOnboarding(snapshot, env))
  }
  const history=path.match(/^\/api\/space\/history\/([0-9a-f-]{36})$/)
  if(req.method==='GET' && history){
    const before=Number(url.searchParams.get('before')||2147483647)
    if(!Number.isInteger(before)||before<1||before>2147483647)return err('分页参数无效')
    const rows=await prepare(contract.history,{actor,id:history[1],before}).all()
    return ok({items:rows.results})
  }
  if(req.method==='GET' && path==='/api/space/audit'){
    const limit=Number(url.searchParams.get('limit')||50)
    if(!Number.isInteger(limit)||limit<1||limit>100)return err('分页参数无效')
    const rows=await prepare(contract.audit,{actor,limit}).all()
    const items=rows.results.map(({metadata_json,...item})=>{
      let metadata={}
      try{const value=JSON.parse(metadata_json||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))metadata=value}catch{}
      return {...item,metadata}
    })
    return ok({items})
  }
  const action=path.match(/^\/api\/space\/([a-z_]+)$/)?.[1]
  const onboardingPath=/^\/api\/space\/(?:onboarding(?:\/[^/]+\/(?:pair|plan|retry|message))?|command|approvals\/[^/]+\/decision|native-command|native-tasks\/[a-f0-9-]{36}\/(?:decision|retry))$/.test(path)
  if(req.method!=='POST'||(!onboardingPath&&!Object.hasOwn(contract.writes,action)))return err('操作不存在',404)
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json') ||
     req.headers.get('x-jbr-space')!=='1' ||
     (req.headers.get('origin') && req.headers.get('origin')!==url.origin) ||
     ['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')))return err('请从本站操作',403)
  const data=await requestObject(req,onboardingPath?48*1024:32768)
  if(onboardingPath)return ownerAPI(env, actor, path, data)
  const idempotent=contract.idempotent?.includes(action)
  let requestId='',payloadHash=''
  if(idempotent){
    requestId=data.request_id||crypto.randomUUID()
    if(typeof requestId!=='string'||!REQUEST_ID.test(requestId))return err('请求编号无效')
    payloadHash=await mutationHash(action,data)
  }
  const args={actor, now:new Date().toISOString(), new_id:crypto.randomUUID(),
              space_id:crypto.randomUUID(),member_id:crypto.randomUUID()}
  for(const [key,max] of Object.entries(contract.fields[action])){
    const value=Object.hasOwn(data,key)?data[key]:''
    if(typeof value!=='string'||[...value.trim()].length>max||value.includes('\0'))
      return err('请检查输入内容和长度')
    args[key]=value.trim()
    if(!args[key]&&contract.required.includes(key))return err('请填写必填项目')
  }
  if(contract.versioned.includes(action)){
    if(!Number.isInteger(data.revision)||data.revision<1||data.revision>=2147483647)return err('记录版本无效')
    args.revision=data.revision
  }
  if(['deal','follow'].includes(action)){
    if(!contract.stages.includes(args.stage))return err('跟进阶段无效')
    if(!args.note&&!args.next_step)return err('请填写进展或下一步')
    if(args.due){
      const date=new Date(args.due)
      if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(args.due)||isNaN(+date)||date.toISOString().slice(0,10)!==args.due)
        return err('日期无效')
    }
    if(args.stage==='closed'){
      if(!args.note)return err('请记录结束原因')
      args.next_step=args.due=''
    }
    if(args.source&&!/^local:[1-9]\d{10,16}$/.test(args.source))return err('仅可关联自行录入的询盘',403)
  }
  const auditMetadata={}
  if(action==='deal'&&args.source)auditMetadata.source=args.source
  if(contract.versioned.includes(action))auditMetadata.revision=args.revision
  args.audit_id=crypto.randomUUID()
  args.audit_metadata=JSON.stringify(auditMetadata)
  let member=null
  if(!['start','join'].includes(action)){
    member=await prepare(contract.reads.team,{actor}).first()
    if(!member||data.member!==member.me)return err('请重新加载企业空间',403)
    args.member=member.me
    if(['invite','cancel','rename','remove'].includes(action)&&member.role!=='owner')
      return err('仅企业负责人可操作',403)
  }
  if(idempotent){
    const prior=await db.prepare('SELECT action,payload_hash,result_json FROM jbr_space_mutations WHERE actor=? AND request_id=?')
      .bind(actor,requestId).first()
    if(prior){
      if(prior.action!==action||prior.payload_hash!==payloadHash)return err(conflict,409)
      let replay
      try{replay=JSON.parse(prior.result_json)}catch{return err('业务请求回执损坏，请稍后重试',503)}
      return ok({...replay,replayed:true})
    }
    args.request_id=requestId
    args.action=action
    args.payload_hash=payloadHash
    args.mutation_space_id=action==='start'?args.space_id:member?.space_id||''
  }
  const result={ok:true}
  if(['start','business','buyer','deal'].includes(action))result.id=args.new_id
  if(action==='invite'||action==='join'){
    const code=action==='invite'?crypto.randomUUID().replaceAll('-',''):args.code
    args.digest=await sha(code)
    args.until=new Date(Date.now()+86400000).toISOString()
    if(action==='invite')Object.assign(result,{code,until:args.until})
  }
  try{
    const statements=contract.writes[action].map(s=>prepare(s,args))
    if(idempotent)statements.push(prepare(contract.mutation_insert,{...args,
      result_json:JSON.stringify(result)}))
    const rows=await db.batch(statements)
    if(rows.some(row=>row.meta.changes!==1))return err(conflict,409)
  }catch(e){
    if(!/constraint|unique|foreign key|not null/i.test(String(e)))throw e
    return err(action==='join'?'邀请码无效、已使用、已过期，或此账号已有企业。':conflict,409)
  }
  return ok(result)
}

export default {
  async fetch(request, env){
    const url=new URL(request.url)
    if(url.pathname.startsWith('/api/')){
      try{return await spaceAPI(request,env.DB,url,env)}
      catch(error){
        if(error instanceof OnboardingError)return err(error.message,error.status)
        if(/constraint|unique|foreign key|not null/i.test(String(error)))return err(conflict,409)
        return err('暂时无法访问企业服务，请稍后重试',503)
      }
    }
    const path=['/','/factory','/space'].includes(url.pathname)?'/index.html':url.pathname
    if(!Object.hasOwn(files,path)||!['GET','HEAD'].includes(request.method))
      return new Response('页面不存在',{status:404})
    const [type,data]=files[path]
    const headers={'Content-Type':type,'X-Content-Type-Options':'nosniff',
      'Cache-Control':'no-cache','Referrer-Policy':'same-origin'}
    if(path==='/index.html'){
      headers['Content-Security-Policy']="default-src 'self'; form-action 'self'; object-src 'none'; base-uri 'self'; img-src 'self' data: blob:"
    }
    const compressed=Uint8Array.from(atob(data),x=>x.charCodeAt(0))
    const stream=new Response(compressed).body.pipeThrough(new DecompressionStream('gzip'))
    return new Response(request.method==='HEAD'?null:stream,{headers})
  }
}
