// Built by build.py with the same prepared statements as market/space.py.
// Identity headers come from the Sites dispatcher, never from a form or URL.
const contract = /*SPACE_CONTRACT*/null
const files = /*SITE_FILES*/null
const err = (error,status=400) => Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}})
const ok = data => Response.json(data,{headers:{'Cache-Control':'private, no-store'}})
const conflict = '记录有变化、来源已关联或当前无权操作。请刷新后重试。'
const sha = async code => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(code))), v => v.toString(16).padStart(2,'0')).join('')

async function spaceAPI(req, db, url) {
  const actor = req.headers.get('oai-authenticated-user-id')
  if (!actor) return err('请先登录企业空间',401)
  const prepare = ([sql, keys], args) => db.prepare(sql).bind(...keys.map(k=>args[k]))
  const path = url.pathname
  if (req.method==='GET' && path==='/api/space') {
    const entries=Object.entries(contract.reads)
    const result=await db.batch(entries.map(([,statement])=>prepare(statement,{actor})))
    const snapshot=Object.fromEntries(entries.map(([name],i)=>[name,result[i].results]))
    snapshot.team=snapshot.team[0]||null
    return ok(snapshot)
  }
  const history=path.match(/^\/api\/space\/history\/([0-9a-f-]{36})$/)
  if(req.method==='GET' && history){
    const before=Number(url.searchParams.get('before')||2147483647)
    if(!Number.isInteger(before)||before<1||before>2147483647)return err('分页参数无效')
    const rows=await prepare(contract.history,{actor,id:history[1],before}).all()
    return ok({items:rows.results})
  }
  const action=path.match(/^\/api\/space\/([a-z_]+)$/)?.[1]
  if(req.method!=='POST'||!Object.hasOwn(contract.writes,action))return err('操作不存在',404)
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json') ||
     req.headers.get('x-jbr-space')!=='1' ||
     (req.headers.get('origin') && req.headers.get('origin')!==url.origin) ||
     ['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')))return err('请从本站操作',403)
  if(Number(req.headers.get('content-length'))>32768)return err('请求过大',413)
  const raw=await req.text()
  if(raw.length>32768)return err('请求过大',413)
  let data
  try{data=JSON.parse(raw)}catch{return err('请求格式无效')}
  if(!data||typeof data!=='object'||Array.isArray(data))return err('请求格式无效')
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
  if(!['start','join'].includes(action)){
    const member=await prepare(contract.reads.team,{actor}).first()
    if(!member||data.member!==member.me)return err('请重新加载企业空间',403)
    args.member=member.me
    if(['invite','cancel','rename','remove'].includes(action)&&member.role!=='owner')
      return err('仅企业负责人可操作',403)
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
    const rows=await db.batch(contract.writes[action].map(s=>prepare(s,args)))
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
      try{return await spaceAPI(request,env.DB,url)}
      catch{return err('无法读取企业数据，请稍后重试',503)}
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
