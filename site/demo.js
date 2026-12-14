// Browser-only state for the private review build. Original routes and request bodies are retained.
const Demo=(()=>{
 const key='jbr.local.v3', now=()=>Math.floor(Date.now()/1000), uid=()=>Math.random().toString(36).slice(2,12)
 const find=(items,id)=>items.find(x=>x.id===id), need=(v,t='请先核对内容并勾选确认。')=>{if(!v)throw Error(t)}
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 let state,db,admin,store,ops,map,threads,memory
 const query=new URLSearchParams(location.search),spaceMode=query.get('space')||(location.pathname==='/store.html'?SEED['/api/admin/dashboard'].spaces[0].token:null),invite=query.get('offer')
 const route=spaceMode?'s':'c',handler=spaceMode||invite||SEED['/api/admin/dashboard'].offers[0].token
 function start(){
  db=structuredClone(SEED)
  const ads=db['/api/admin/dashboard'].offers
  const plans=[['Pool coping for your next backyard project','Pair pool equipment with natural stone finishes','Your customers already come to Tampa Outdoor Supply for pool equipment. Offer limestone coping by the case, then check Tampa delivery and your margin for their next project.'],['Stone finishes for your patio customers','Complete the patio with natural stone','Pair your outdoor furniture with paving and tiles. Compare two stone finishes for your next patio project, with local delivery priced by ZIP.']]
  ads.forEach((o,i)=>{[o.subject,o.proposal.headline,o.proposal.rationale]=plans[i];o.expires=now()+2592000
    Object.assign(db['/api/admin/conversations'].threads[i],{headline:o.proposal.headline,expires:o.expires})})
  return {db,events:[],tickets:{},project:null,decisions:{},mailEdits:{}}
 }
 function read(){
  let raw;try{raw=localStorage.getItem(key)}catch{}
  state=raw?JSON.parse(raw):memory||start()
  db=state.db;admin=db['/api/admin/dashboard'];store=db['/api/admin/commerce'];ops=db['/api/admin/operations'];map=db['/api/admin/territory'];threads=db['/api/admin/conversations'].threads
  sync();return state
 }
 function save(label,dealer){
  if(label){state.events.unshift({label,dealer,created:now()});ops.events.unshift({label,created:now()});admin.audit.unshift({kind:'demo.local',detail:label,created:now()})}
  sync();memory=state;try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 }
 function reset(){try{localStorage.removeItem(key)}catch{}memory=null;location.assign('/')}
 const approved=id=>admin.spaces.find(x=>x.dealer===id&&x.state==='active')
 function sync(){
  for(const d of [...admin.dealers,...threads])if(d.name?.endsWith(' (demo)'))d.name=d.name.slice(0,-7)
  for(const t of admin.tasks)if(t.detail)t.detail=t.detail.replace(' (demo)','')
  for(const i of admin.intents){
   if(i.payload.action==='activation'&&!i.reviewed)i.automatic=approved(i.dealer)?'Dealer ordering is now available. Open your ordering space to request a purchase.':'Dealer access requires supplier approval.'
   if(i.reviewed&&i.payload.action!=='activation'){
    const t=admin.tasks.find(t=>t.source==='intent:'+i.id)
    if(t)t.state='done'
   }
  }
  if(store.warehouse.name==='Tampa demo warehouse')store.warehouse.name='Tampa, FL'
  if(store.warehouse.source==='demo catalog')store.warehouse.source='演示目录'
  store.inventory=admin.inventory
  // Do not keep a completed activation or fulfilled purchase in the pending queue.
  const finished=new Set()
  for(const t of admin.tasks){
   const s=t.source||''
   if(t.kind==='activation'&&approved(t.dealer)||s.startsWith('order:')&&find(admin.orders,s.slice(6))?.state!=='requested')t.state='done'
   if(t.state==='done')finished.add(t.id)
  }
  for(const k of ['queue','plan'])ops[k]=ops[k].map(g=>({...g,actions:g.actions.filter(a=>!finished.has(a.id))})).filter(g=>g.actions.length)
  ops.queue_total=ops.queue.length;ops.metrics.due_packages=ops.queue_total
  for(const f of admin.followups)if(f.kind==='unanswered_request'&&approved(f.dealer)&&admin.intents.some(i=>f.source?.includes(i.id)&&i.payload.action==='activation'))f.state='done'
  const assigned=[]
  for(const z of map.zones){
   z.inside=z.distance_km<=find(map.hubs,z.hub).radius
   z.dealers=z.dealers.map(r=>{
    const d=find(admin.dealers,r.id);assigned.push(d.id)
    const active=!!approved(d.id),delivered_demo=admin.orders.filter(o=>o.dealer===d.id&&o.state==='delivered').length,explicit_requests=admin.intents.filter(i=>i.dealer===d.id).length+threads.filter(t=>t.dealer===d.id&&t.messages.some(m=>m.author==='buyer')).length
    return {...r,name:d.name,region:d.region,suppressed:d.suppressed,verified_evidence:d.evidence.filter(e=>e.verified).length,stage:d.suppressed?'excluded':delivered_demo?'growth':active?'first_order':explicit_requests?'conversation':r.stage||'research',active,delivered_demo,explicit_requests}
   })
   const eligible=z.dealers.filter(d=>!d.suppressed)
   Object.assign(z,{candidate_count:eligible.length,active_count:eligible.filter(d=>d.active).length,explicit_count:eligible.filter(d=>d.explicit_requests).length,delivered_demo_count:eligible.filter(d=>d.delivered_demo).length})
  }
  map.unassigned=admin.dealers.filter(d=>!assigned.includes(d.id)&&!d.suppressed)
  ops.zones=map.zones;ops.metrics.priority_packages=ops.queue.filter(g=>g.priority>=89).length
  ops.metrics.explicit_dealers=new Set([...admin.intents.map(i=>i.dealer),...threads.filter(t=>t.messages.some(m=>m.author==='buyer')).map(t=>t.dealer)]).size
  ops.metrics.delivered_demo_dealers=new Set(admin.orders.filter(o=>o.state==='delivered').map(o=>o.dealer)).size
  ops.upcoming=admin.followups.filter(f=>f.state==='scheduled').map(f=>({...f,name:find(admin.dealers,f.dealer)?.name})).sort((a,b)=>a.due-b.due)
  admin.metrics={active_spaces:admin.spaces.filter(s=>s.state==='active').length,delivered_orders:admin.orders.filter(o=>o.state==='delivered').length,explicit_requests:admin.intents.length}
  Object.assign(ops.metrics,{active_spaces:admin.metrics.active_spaces,eligible_dealers:admin.dealers.filter(d=>!d.suppressed).length,scheduled_followups:ops.upcoming.length})
 }
 function sample(){
  const active=route==='s',origin=(active?admin.spaces:admin.offers).find(x=>x.token===handler)
  need(origin&&(active?origin.state==='active':origin.state==='published'&&origin.expires>now()),'This preview has expired or been closed. Return to the supplier workspace.')
  const d=find(admin.dealers,origin.dealer),disc=active?store.terms.find(t=>t.dealer===d.id)?.discount_bps||0:0
  const products=admin.inventory.filter(p=>active||origin.proposal.skus.includes(p.id)).map(p=>({...p,cost:Math.round(p.cost*(10000-disc)/100)/100}))
  const orders=admin.orders.filter(o=>o.dealer===d.id).map(o=>({...o,fulfillment:store.fulfillments.find(r=>r.order_id===o.id)}))
  const requests=admin.intents.filter(i=>i.offer===origin.id).map(i=>({...i,action:i.payload.action}))
  const data={company:d.name.replace(' (demo)',''),region:d.region,products,requests,orders,shipping:store.warehouse.shipping,supply_fresh:true,expires:active?'':new Date(origin.expires*1000).toISOString(),headline:origin.proposal?.headline,rationale:origin.proposal?.rationale}
  const supply={assets:products.map(p=>({sku:p.id,title:p.name,unit:p.unit,description:p.description,notice:'Demo copy. Confirm product dimensions, finish and availability before publication.'})),warehouse:store.warehouse,discount_bps:disc,fresh:true,launches:store.launches.filter(l=>l.dealer===d.id)}
  return {origin,d,mode:route,data,supply,conversation:find(threads,origin.id)||{messages:[]}}
 }
 function mail(o){
  const company=find(admin.dealers,o.dealer).name.replace(' (demo)','')
  const rows=o.proposal.skus.map(id=>find(admin.inventory,id)).filter(Boolean).map(p=>'<tr><td style="padding:12px 0;border-top:1px solid #e3e8df"><strong style="font-size:14px">'+escape(p.name)+'</strong><br><span style="font-size:13px;color:#566c60">$'+p.cost.toFixed(2)+' / '+escape(p.unit)+' &middot; '+p.stock+' cases available</span></td><td align="right" style="border-top:1px solid #e3e8df"><a style="color:#215a44" href="#preview" data-preview-sku="'+escape(p.id)+'">Explore</a></td></tr>').join('')
  return MAIL.replace(/\{\{(company|title|copy|rows)\}\}/g,(_,k)=>({company:escape(company),title:escape(o.proposal.headline),copy:escape(o.proposal.rationale),rows})[k])
 }
 function task(dealer,kind,detail,source){
  const t={id:uid(),dealer,kind,state:'pending',detail,due:now(),source}
  admin.tasks.unshift(t);return t
 }
 function publish(o){
  const d=find(admin.dealers,o.dealer);need(d&&!d.suppressed,'该客户已退订。')
  Object.assign(o,{state:'published',mail_state:'ready',expires:now()+2592000})
  threads.unshift({id:o.id,dealer:d.id,name:d.name,headline:o.proposal.headline,email:d.email,state:'published',messages:[],pending:[],deliveries:[],drafts:[],available:true,expires:o.expires})
 }
 function activate(d){
  let s=admin.spaces.find(x=>x.dealer===d.id)
  if(!s){s={dealer:d.id,id:uid()};admin.spaces.unshift(s)}
  Object.assign(s,{state:'active',created:now(),token:uid()});d.stage='active';d.verified=true
  for(const t of admin.tasks.filter(t=>t.dealer===d.id&&t.kind==='activation'))t.state='done'
  return s
 }
 function draft(d,skus,assessment_id){
  need(!d.suppressed&&d.evidence.some(e=>e.verified),'请先核验客户经营资料，并确认没有退订。')
  const items=admin.inventory.filter(p=>p.stock>0&&(!skus||skus.includes(p.id)))
  need(items.length,'需要选择可售商品。')
  const o={id:uid(),token:uid(),dealer:d.id,created:now(),state:'draft',subject:'Local supply options for '+d.name,proposal:{skus:items.map(p=>p.id),generator:'rules',assessment_id,headline:'Explore '+items[0].name.toLowerCase()+' by the case',rationale:'For your next project in '+d.region+', compare local delivery costs and margins on '+items.map(p=>p.name.toLowerCase()).join(', ')+'. Request a sample before you commit.'}}
  admin.offers.unshift(o);return o
 }
 function plan(){
  const list=[]
  for(const t of admin.tasks.filter(t=>t.state==='pending')){
   const d=find(admin.dealers,t.dealer);if(!d||d.suppressed)continue
   const page=t.kind==='conversation_review'?'conversations':t.kind==='order'?'orders':'followups'
   let g=list.find(x=>x.dealer===d.id)
   if(!g){g={key:'dealer:'+d.id,dealer:d.id,name:d.name,region:d.region,actions:[],priority:90};list.push(g)}
   g.actions.push({...t,page,current:true,source:'task',reason:'客户记录需要复核，未执行外部操作。',label:page==='conversations'?'查看客户消息':page==='orders'?'审核订单':'跟进客户申请'})
  }
  for(const z of map.zones.filter(z=>z.inside&&z.state==='running'))list.push({key:'city:'+z.id,territory:z.id,name:z.name,region:z.name,priority:40,actions:[{id:z.id,kind:'prospect',detail:'核验本地销售能力与配送条件。',label:'核对当地经销商',page:'territory',current:true,reason:'计划范围内，尚需确认实际合作。'}]})
  const p=ops.policy;ops.queue=list;ops.plan=list.slice(0,p.capacity);ops.queue_total=list.length;ops.metrics.due_packages=list.length
  ops.latest={id:uid(),goal:p.goal,revision:p.revision,trigger:'manual',capacity:p.capacity,selected:ops.plan.length,available:list.length,created:now()};ops.history.unshift(ops.latest);p.next_run=now()+60*p.interval_minutes
 }
 function transition(id,action,v){
  const o=find(admin.orders,id),p=find(admin.inventory,o.quote.sku),f=store.fulfillments.find(r=>r.order_id===id)
  const next={requested:{reserve:'reserved',cancel:'cancelled'},reserved:{ship:'shipped',cancel:'cancelled'},shipped:{deliver:'delivered'}}[o.state]?.[action]
  need(next,'订单状态已变化，请刷新。')
  if(action==='reserve'){if(f)need(p.stock-Network.policy(p.id).buffer>=o.quote.quantity,'扣除保护库存后余量不足，请核对供货设置。');need(p.stock>=o.quote.quantity,'库存不足，请调整订单。');p.stock-=o.quote.quantity}
  if(action==='ship'&&f){need(v.approved&&v.carrier.trim()&&v.tracking.trim());Object.assign(f,{tracking:v.tracking,carrier:v.carrier})}
  if(action==='cancel'&&o.state==='reserved')p.stock+=o.quote.quantity
  o.state=next;if(f)f.state=next;(o.history??=[]).push({state:next,at:now()})
  for(const t of admin.tasks.filter(t=>t.source==='order:'+id))t.state='done'
  save(({reserve:'已预留库存',ship:'已模拟发货',cancel:'已取消演示订单',deliver:'已模拟签收'})[action],o.dealer)
 }
 function ask(p,v){
  const q=v.quantity,goods_cents=Math.round(p.cost*100)*q,sh=store.warehouse.shipping
  need(p.stock>=q&&Number.isInteger(q)&&q>0&&/^\d{5}$/.test(v.zip)&&v.retail_price>=0&&v.retail_price<=100000,'Check quantity, availability, retail price and ZIP.')
  const freight_cents=sh.demo_zip_prefixes.includes(v.zip.slice(0,3))?Math.round((sh.base_per_order+p.shipping_per_unit*q)*100):null
  const total_cents=freight_cents===null?null:goods_cents+freight_cents,revenue_cents=Math.round(v.retail_price*100)*q
  return {name:p.name,sku:p.id,quantity:q,zip:v.zip,retail_price:v.retail_price,goods_cents,freight_cents,total_cents,revenue_cents,margin_cents:total_cents===null?null:revenue_cents-total_cents}
 }
 async function dealerRequest(path,v){
  const s=sample(),{origin,d}=s,part=path.split('/').pop(),dealer=d.id,offer=origin.id,id=uid(),created=now()
  if(!v)return part==='supply'?s.supply:part==='conversation'?{messages:s.conversation.messages.filter(m=>m.channel==='card')}:s.data
  const product=find(s.data.products,v.sku)
  if(['quote','help','quote-ticket'].includes(part)){
   const result=await originalQuote('/api/'+(route==='s'?'space':'card')+'/offline/'+part,{body:JSON.stringify(v)})
   const r=await result.json();need(result.ok,r.error)
   if(part==='quote-ticket'){Network.validate(product.id,dealer,v.quantity);for(const [key,t] of Object.entries(state.tickets))if(t.expires<=now())delete state.tickets[key];r.id=id;r.quote=ask(product,v);state.tickets[id]={...r,dealer};save()}
   return r
  }
  if(part==='optout'){d.suppressed=true;for(const t of threads.filter(t=>t.dealer===d.id))t.available=false;for(const o of admin.offers.filter(o=>o.dealer===d.id))o.state='revoked';save('客户已选择停止接收邀请',dealer);return {id}}
  need(v.consent,'Please confirm this demo request.')
  if(part==='intent'){
   const quote=ask(product,v)
   admin.intents.unshift({id,offer,dealer,payload:v,quote,created,automatic:'This demo request is waiting for supplier review.'})
   const kind=({activation:'开通采购',sample:'样品',quote:'报价',question:'咨询'})[v.action]
   task(dealer,v.action,d.name+' · '+kind+' · '+product.name+' × '+v.quantity,'intent:'+id);save('收到'+kind+'申请',dealer)
  }else if(part==='conversation'){
   const t=s.conversation
   t.messages.push({id,channel:'card',author:'buyer',body:v.body,created});t.pending.push(id)
   const a=/price|cost|stock|avail/i.test(v.body)?s.data.products.map(p=>p.name+': '+p.stock+' cases at $'+p.cost.toFixed(2)+' per case.').join(' '):/deliver|shipping|ship/i.test(v.body)?'Try a ZIP starting with '+s.data.shipping.demo_zip_prefixes.join(', ')+' for an estimate. Neutral shipping requires dealer approval.':'Your question is saved in this browser for supplier review. Product dimensions and terms require confirmation.'
   t.messages.push({id:uid(),parent:id,channel:'card',author:'assistant',body:a,created})
   task(dealer,'conversation_review',v.body,'message:'+id);save('收到经销商留言',dealer)
  }else if(part==='launch'){store.launches.unshift({dealer,sku:v.sku,created});task(dealer,'manual_review','协助经销商上架 '+v.sku,id);save('收到上架支持申请',dealer)}
  else if(part==='checkout'||part==='order'){
   const tk=state.tickets[v.quote_id],neutral=part==='checkout'
   need(!neutral||tk&&tk.dealer===dealer&&tk.expires>now()&&v.neutral,'Create a new quote first.')
   const quote=neutral?tk.quote:ask(product,v),p=find(s.data.products,quote.sku)
   need(p&&quote.total_cents!==null&&ask(p,quote).total_cents===quote.total_cents,'Stock or prices changed. Refresh your quote.')
   if(neutral){
    Network.validate(quote.sku,dealer,quote.quantity)
    const sale=Network.bridge(v.request_id,dealer)
    if(sale)Network.bind(sale,{id,quote})
    delete state.tickets[v.quote_id];store.fulfillments.unshift({dealer,reference:v.reference,order_id:id,state:'requested'})}
   admin.orders.unshift({dealer,id,space:origin.id,quote,state:'requested',created,fulfillment_mode:neutral?'neutral':null})
   task(dealer,'order','请核对 '+quote.name+' × '+quote.quantity,'order:'+id);save(neutral?'收到中性代发申请':'收到采购申请',dealer)
  }else throw Error('Unavailable in demo mode.')
  return {id}
 }
 function adminRequest(path,v){
  if(!v){need(Object.hasOwn(db,path),'演示中没有这条记录。');return db[path]}
  const [kind,id,op,sub,extra]=path.slice(11).split('/'),created=now()
  let result={},label='',dealer
  if(v.use_ai)throw Error('演示未接入外部模型，请使用本地规则。');if(kind==='inventory'){
   const p=find(admin.inventory,id);need(Number.isInteger(v.stock)&&v.stock>=0&&v.stock<=999999&&Number(v.cost)>0&&Number(v.cost)<100000,'请填写有效箱数和单价。')
   Object.assign(p,{stock:v.stock,cost:Math.round(+v.cost*100)/100});label='更新了 '+p.name+' 的库存与供货价'
  }else if(kind==='tick'||kind==='operations'){
   if(id==='settings'){need(v.goal.trim());Object.assign(ops.policy,v,{revision:ops.policy.revision+1});if(state.project){state.project.goal=v.goal;state.project.schedule=v.state==='running';state.projects=state.projects.map(p=>p.id===state.project.id?state.project:p)}}
   plan();result=ops;label=id==='settings'?'更新了经营授权与目标':'已按现有申请整理跟进计划'
  }else if(kind==='dealers'||kind==='seed'){
   if(kind==='seed')return admin.dealers[0]
   if(!id){
    need(v.name.trim()&&v.region.trim(),'请填写企业和市场。')
    result={...v,id:uid(),evidence:[],created,stage:'discovered',suppressed:false};admin.dealers.push(result)
    db['/api/admin/dealers/'+result.id+'/category-workspace']={dealer:result.id,sources:[],assessment:null,runs:[],drafts:[]};label='添加了经销商';dealer=result.id
   }else{
    dealer=id
    const d=find(admin.dealers,id),work=db['/api/admin/dealers/'+id+'/category-workspace']
    if(op==='activate'){need(v.identity_verified&&v.terms_approved,'请先核验授权代表及合作条款。');result=activate(d);label='已开通数字经营空间'}
    else if(op==='followups'){need(v.detail&&v.due>now(),'请选择未来的时间。');admin.followups.unshift({id:uid(),dealer,kind:'manual_review',state:'scheduled',...v});label='已安排客户跟进'}
    else if(op==='offer'||op==='assessed-draft'){result=draft(d,v.skus,v.assessment_id);label='准备了合作邀请草稿'}
    else if(op==='research'||op==='research-run'&&v.mode==='parallel'){throw Error('演示模式未接入外部研究服务。可在客户资料中导入官网原文并核对。')}
    else if(op==='evidence'||op==='research-run'){
     if(sub){find(d.evidence,sub).verified=1;label='已核对经营资料'}else{
      const info=v.sources?.[0]||v
      need(/^https?:\/\/\S+$/i.test(info.url)&&info.excerpt.trim(),'需要完整网址和资料原文。')
      d.evidence.unshift({...info,id:uid(),kind:'demo',dealer,verified:+!!info.verified,created})
      label='已导入经营资料'
     }
     work.sources=d.evidence;if(work.assessment)work.assessment.stale=true
    }else if(op==='assess-category'){
     const ev=d.evidence.filter(e=>e.verified),candidates=admin.inventory.map(p=>{
      const words=p.id==='coping'?/pool|泳池/i:/garden|outdoor|patio|landscap|庭院|户外|花园/i
      const related=ev.filter(e=>words.test(e.excerpt)).map(e=>({kind:'demo',url:e.url,terms:[e.excerpt.match(words)[0]]}))
      const eligible=!!(related.length&&p.stock)
      return {sku:p.id,name:p.name,category:p.category,available:!!p.stock,eligible,related,overlap:[],pending:[],state:eligible?'adjacent_hypothesis':'insufficient'}
     });work.assessment={id:uid(),created,stale:false,report:{candidates,reviewed_count:ev.length}};label='已按演示规则核对新品类'
    }
   }
  }else if(kind==='offers'){
   const o=find(admin.offers,id);dealer=o.dealer
   if(op==='publish'){need(v.approved);publish(o);label='发布了演示邀请页，未发送邮件'}
   if(op==='revoke'){o.state='revoked';const t=find(threads,id);if(t)t.available=false;label='已关闭邀请页'}
   if(op==='export'){o.mail_state='exported';save('已导出邀请草稿',dealer);return new Blob(['Subject: [DEMO] '+o.subject.replace(/[\r\n]/g,' ')+'\r\nX-Unsent: 1\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n'+mail(o).replace(/href="#preview" data-preview-sku="([^"]*)"/g,(_,sku)=>'href="'+location.origin+'/dealer.html?offer='+o.token+'&amp;sku='+sku+'"')],{type:'message/rfc822'})}
   if(op==='send-test')throw Error('未连接发信服务。请通过邮件预览检查邀请。')
  }else if(kind==='conversations'){
   const t=find(threads,id);dealer=t.dealer
   if(op==='draft'){
    const parent=find(t.messages,v.parent)
    const body=/coping/i.test(parent.body)?'Thanks for asking about pool coping. We can explore fulfillment by the case from Tampa, subject to delivery and dealer approval. Could you share a delivery ZIP and expected quantity?':'Thank you for your note. Which product, quantity and delivery ZIP would you like us to review? We’ll check availability and confirm the terms before you commit.'
    result={parent:v.parent,state:'ready',body};t.drafts.unshift(result)
   }else if(op==='reply'){
    need(v.approved&&v.body.trim()&&t.pending.includes(v.parent),'请核验回复内容。')
    t.messages.push({id:uid(),parent:v.parent,channel:find(t.messages,v.parent).channel,body:v.body,author:'supplier',created})
    t.pending=t.pending.filter(x=>x!==v.parent)
    for(const task of admin.tasks.filter(a=>a.dealer===dealer&&a.kind==='conversation_review'&&a.source?.split(':').slice(1).join(':')===v.parent))task.state='done'
    label='已在演示卡片中记录回复'
   }else if(op==='preview-email'||op==='import-email'){
    result={sender:v.raw.match(/^From:\s*(.*)/im)?.[1],subject:v.raw.match(/^Subject:\s*(.*)/im)?.[1],body:v.raw.split(/\r?\n\r?\n/).slice(1).join('\n'),fingerprint:v.raw}
    need(result.sender&&result.subject&&result.body,'仅支持带 From、Subject 和纯文本正文的演示邮件。')
    if(op==='import-email'){need(v.verified&&v.fingerprint===v.raw);const mid=uid();t.messages.push({id:mid,channel:'email',author:'buyer',body:result.body,created});t.pending.push(mid);label='导入了一封演示邮件'}
   }else throw Error('演示中未接入邮件投递服务。')
  }else if(kind==='spaces'){
   const s=find(admin.spaces,id);dealer=s.dealer
   if(v.action==='revoke')s.state='revoked';else s.token=uid()
   label='已更新采购权限'
  }else if(kind==='tasks'){
   const t=find(admin.tasks,id);need(v.note.trim(),'请先填写处理结果。');dealer=t.dealer;t.state='done';t.note=v.note;label='已完成跟进 · '+v.note
  }else if(kind==='intents'){
   const i=find(admin.intents,id);need(v.approved&&v.reply.trim());dealer=i.dealer;i.reviewed=v.reply;label='已答复'+({quote:'报价',sample:'样品',activation:'采购权限',question:'咨询'}[i.payload.action]||'客户')+'申请'
  }else if(kind==='followups'){
   const f=find(admin.followups,id);dealer=f.dealer
   if(v.action==='cancel')f.state='cancelled';else{need(v.due>now(),'请选择未来的时间。');f.due=v.due}
   label='已调整客户跟进安排'
  }else if(kind==='orders')transition(id,v.action,v)
  else if(kind==='commerce'){
   if(id==='orders')transition(op,'ship',v)
   else if(id==='dealers'){
    need(v.approved&&v.discount_bps>=0&&v.discount_bps<=3000,'请批准 0–30% 范围内的经销折扣。')
    store.terms=store.terms.filter(t=>t.dealer!==op);store.terms.push({dealer:op,...v});label='已调整经销政策';dealer=op
   }else if(id==='stage'){
    need(v.schema==='agentive.warehouse.v1'&&v.currency==='USD'&&typeof v.warehouse==='string'&&Array.isArray(v.products)&&v.products.length&&v.products.every(p=>find(admin.inventory,p.sku)&&Number.isInteger(p.available)&&p.available>=0&&Number.isFinite(p.dealer_price)&&p.dealer_price>0&&Number.isFinite(p.shipping_per_unit)&&p.shipping_per_unit>=0)&&Array.isArray(v.shipping?.demo_zip_prefixes)&&v.shipping.demo_zip_prefixes.every(z=>/^\d{3}$/.test(z))&&Number.isFinite(v.shipping.base_per_order)&&v.shipping.base_per_order>=0,'请对照仓库示例检查 SKU、价格、数量和配送参数。')
    store.imports.unshift({id:uid(),snapshot:v,state:'staged'});label='已暂存模拟库存文件'
   }else if(id==='imports'){
    need(v.approved);const r=find(store.imports,op);r.state='applied'
    store.warehouse.shipping=r.snapshot.shipping
    for(const p of r.snapshot.products)Object.assign(find(admin.inventory,p.sku),{stock:p.available,cost:p.dealer_price,shipping_per_unit:p.shipping_per_unit})
    label='更新了仓库库存与价格'
   }
  }else if(kind==='territory'){
   if(id==='hub'){result=find(map.hubs,v.id);if(!result){result={id:uid(),mode:'demo'};map.hubs.push(result)}Object.assign(result,v)}
   if(id==='zone'){
    const h=find(map.hubs,v.hub),rad=Math.PI/180
    const km=12742*Math.asin(Math.min(1,Math.sqrt(Math.sin((v.lat-h.lat)*rad/2)**2+Math.cos(h.lat*rad)*Math.cos(v.lat*rad)*Math.sin((v.lon-h.lon)*rad/2)**2)))
    result={...v,id:uid(),state:'running',distance_km:+km.toFixed(1),dealers:[]};map.zones.push(result)
   }
   if(id==='actions')Object.assign(find(map.actions,op),{state:'done',note:v.note})
   if(id==='zones'){const z=find(map.zones,op);if(sub==='assign')z.dealers.push({id:v.dealer});else{need(v.goal>=1&&v.goal<=100);Object.assign(z,v)}}
   if(id==='run'){for(const z of map.zones.filter(z=>z.inside&&z.state==='running'&&!map.actions.some(a=>a.territory===z.id&&a.state==='pending')))map.actions.unshift({id:uid(),territory:z.id,kind:'prospect',state:'pending',due:now(),detail:'核对当地配送与合作目标。'})}
   if(id==='demo')result=map.hubs[0]
  }else throw Error('此操作需要真实服务，演示中未对外提交。')
  save(label,dealer);return result
 }
 read();if(!memory)save()
 window.fetch=async(path,options={})=>{
  try{
   read()
   const v=options.body?JSON.parse(options.body):null
   const value=/^\/api\/(card|space)\//.test(path)?await dealerRequest(path,v):adminRequest(path,v)
   return {ok:true,status:200,json:async()=>structuredClone(value),blob:async()=>value}
  }catch(e){return {ok:false,status:409,json:async()=>({error:e.message})}}
 }
 return {read,save,reset,mail,escape,sample,route,handler,find,approved,activate,publish,plan,uid,now,get state(){return state},get data(){return admin},get ops(){return ops},get threads(){return threads},get map(){return map}}
})();
