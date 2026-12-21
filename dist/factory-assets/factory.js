'use strict';
(()=>{
const $=s=>document.querySelector(s),main=$('#main'),dlg=$('dialog'),sheet=$('#sheet'),G=Goods,L=TradeLedger
const demo=Array.isArray(window.FACTORY_EXAMPLES),base='/factory-assets/',esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={space:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',hall:'M3 10h18M4 10v10h16V10M2 10l2-7h16l2 7a3.3 3.3 0 01-6.6 0 3.4 3.4 0 01-6.8 0A3.3 3.3 0 012 10M9 20v-5h6v5',mine:'M4 6h16a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2M8 6V3h8v3M2 11q10 5 20 0M12 12v3',goods:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',messages:'M21 11.5c0 5-4 9-9 9a10 10 0 01-4-.8L3 21l1.3-5A9 9 0 1121 11.5ZM8 10h8M8 14h5',ai:'M5 6h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V8q0-2 2-2M12 6V2M8 11v2M16 11v2M10 16h4M1 11v4M23 11v4',search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0ZM16 16l5 5',save:'M6 3h12a1 1 0 011 1v17l-7-4.5L5 21V4a1 1 0 011-1Z',factory:'M3 21V4h4v8l7-4v5l7-4v12ZM7 17h1m3 0h1m3 0h1',down:'M6 9l6 6 6-6',close:'M6 6l12 12M18 6L6 18',clock:'M21.5 12a9.5 9.5 0 11-19 0 9.5 9.5 0 0119 0ZM12 6v6l4 2',plus:'M5 12h14M12 5v14',check:'M4 12l5 5L20 6',pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0Zm-5 0a3 3 0 11-6 0 3 3 0 016 0Z'}
const ic=(k,n=19)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const values=f=>Object.fromEntries(Array.from(new FormData(f),([k,v])=>[k,typeof v==='string'?v.trim():v]))
const navs={hall:'生意大厅',space:'我的生意',mine:'报价记录',goods:'我的供货',ai:'接班人 AI',messages:'消息'},labels={prepared:'已报价',submitted:'待确认',accepted:'申请通过',declined:'未通过',withdrawn:'已撤回',draft:'草稿'}
const btn=(a,t,id='',cls='act',extra='')=>'<button type="button" data-a="'+a+'" data-id="'+esc(id)+'" class="'+cls+'" '+extra+'>'+t+'</button>'
const sel=(name,list,v,label)=>'<span class="select"><select aria-label="'+label+'" name="'+name+'">'+list.map(x=>{const [val,txt]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(val)+'" '+(val===v?'selected':'')+'>'+esc(txt)+'</option>'}).join('')+'</select>'+ic('down',16)+'</span>'
const field=(n,label,v='',extra='',type='text')=>'<label>'+label+'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>'
const facts=pairs=>'<div class="facts">'+pairs.map(([k,v])=>'<div><small>'+k+'</small>'+esc(v||'待协商')+'</div>').join('')+'</div>'
const promptBox=t=>'<div class="hint">'+esc(t)+'</div>',foot=t=>'<div class="actions">'+t+'</div>'
const empty=(head,note,cta='',ico='mine')=>'<div class="box empty"><div class="avatar">'+ic(ico,25)+'</div><h3>'+head+'</h3><div>'+note+'</div>'+cta+'</div>'
const date=d=>new Date(d).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
let scope='all',view='hall',session={},rows=[],apps=[],store,key,query='',cat='',country='',sort='default',saved=false,mineTab='',page=1,job=null,upload=null,timer,reqNo=0,hallTab='rfq',crowdProjects=[]
const marketAiAvailable=()=>session.market_ai_available??false
function local(){
 key=demo?'jbr.factory.sandbox.2':'jbr.factory.user.'+(session.user?.id||'guest')
 let raw=null
 try{raw=localStorage.getItem(key)}catch{}
 store=JSON.parse(raw||'null')||{saved:[],drafts:{},read:[],applications:[],profile:'',templates:[]}
 if(demo)apps=store.applications
}
function persist(){localStorage.setItem(key,JSON.stringify(store))}
function toast(t){const el=$('#notice');el.hidden=false;el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3500)}
function fail(e){const l=dlg.open?$('#problem'):null;if(l){l.textContent=e.message;l.scrollIntoView({block:'center'})}else toast(e.message)}
function show(title,html){sheet.innerHTML='<div class="line modalhead"><h2 id="dialogTitle">'+esc(title)+'</h2>'+btn('close',ic('close'),'', 'close','aria-label="关闭"')+'</div><div id="problem" role="alert" class="error"></div><div class="modalbody stack">'+html+'</div>';if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function close(){
 const password=sheet.querySelector('#auth [name="password"]')
 if(password)password.value=''
 dlg.close()
}
function go(target){close();if(location.hash==='#'+target)render();else location.hash=target}
const operator=()=>session.user?.role==='operator'&&!session.user.moderator
function clearAccount(){
 Space.clearChats?.()
 Space.leave()
 close()
 sheet.replaceChildren()
 main.replaceChildren()
 $('#account').replaceChildren()
 location.reload()
}
// Never put account names, goals, or credentials on the multi-tab notification.
let sessionChannel
if(!demo){
 try{
   sessionChannel=new BroadcastChannel('jbr.factory.session')
   sessionChannel.onmessage=event=>{if(event.data==='changed')clearAccount()}
 }catch{}
}
const lookup=id=>rows.find(r=>r.id===+id)
const appFor=id=>apps.find(a=>a.opportunity_id===+id)
const starred=id=>store.saved.includes(+id)
const unread=a=>!store.read.includes(a.id+'-'+a.status)
const mark=a=>{if(unread(a)){store.read.push(a.id+'-'+a.status);persist();bar()}}
async function api(path,method='GET',body={}){
 if(demo)throw Error('示例环境不连接业务服务')
 const opt={method,credentials:'same-origin',headers:{Accept:'application/json'}}
 if(method!=='GET'){opt.headers['Content-Type']='application/json';opt.headers['X-CSRF-Token']=session.csrf;opt.body=JSON.stringify(body)}
 const r=await fetch('/api'+path,opt);if(!r.headers.get('content-type')?.includes('application/json'))throw Error('市场服务暂不可用')
 const data=await r.json();if(!r.ok)throw Error(data.error||'暂时无法完成操作');return data
}
async function load(resumeGoal=''){
 let seq=++reqNo
 if(demo)rows=[...(store.briefs||[]),...window.FACTORY_EXAMPLES]
 else{
 const found=[];let p=1,resp
 do{resp=await api('/opportunities?kind=rfq&page='+p++);found.push(...resp.items)}while(found.length<resp.total&&resp.items.length&&p<=1000)
 const list=operator()?(await api('/my/applications')).items:[]
 if(seq!==reqNo)return
 rows=Array.from(new Map(found.map(r=>[r.id,r])).values());apps=list
 }
 render(resumeGoal)
}
Object.assign(paths,{
 rail:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM9 4v16',
 pencil:'M11 4H5a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-6 M17 3a2.1 2.1 0 013 3L10 16l-4 1 1-4z',
 bubble:'M21 11.6a8.6 8.6 0 01-9 8.5 10 10 0 01-4.1-.9L3 20.5l1.5-4.6A8.5 8.5 0 013 11.6a9 8.5 0 0118 0Z',
 magnify:'M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6',
 stars:'M9.5 4.5q0 7-7 7 7 0 7 7 0-7 7-7-7 0-7-7zM18 2v6m-3-3h6m-3 10v6m-3-3h6'
})
const rail=$('#sideRail'),narrow=matchMedia('(max-width: 860px)')
let collapsed=false
try{collapsed=localStorage.getItem('jbr.rail.collapsed')==='yes'}catch{}
function railMode(open=false){
 const drawer=narrow.matches
 const visible=drawer?open:!collapsed
 document.body.classList.toggle('is-folded',!drawer&&!visible)
 document.body.classList.toggle('is-drawer',drawer&&visible)
 rail.inert=!visible
 $('.jbr-stage').inert=drawer&&visible
 $('#railShade').hidden=!drawer||!visible
 document.querySelectorAll('[data-a="railToggle"]').forEach(b=>{
   b.innerHTML=ic('rail',20)
   b.setAttribute('aria-expanded',String(visible))
 })
}
function closeDrawer(){
 if(document.body.classList.contains('is-drawer')){
   railMode()
   $('.jbr-topline .jbr-icon').focus({preventScroll:true})
 }
}
narrow.addEventListener('change',()=>railMode())
railMode()
function renderChatSidebar(){
 const all=Space.currentChats?.()||[]
 const parent=$('#chatList')
 const list=all.map(item=>btn('openChat',ic('bubble',16)+'<span>'+esc(item.title)+'</span>',item.id,
   'jbr-item'+(view==='space'&&item.active?' active':''),'title="'+esc(item.title)+'"')).join('')
 parent.innerHTML=list||'<div class="jbr-zero">开始对话后，可以在这里接着聊。</div>'
}
function searchChats(){
 show('搜索对话','<div class="jbr-lookup">'+ic('magnify',20)+'<input type="search" aria-label="搜索对话" placeholder="搜索标题或聊天内容" autocomplete="off"></div><div class="jbr-found" id="foundChats"></div>')
 const input=$('.jbr-lookup input')
 const filter=()=>{
   const results=Space.currentChats?.(input.value.trim())||[]
   $('#foundChats').innerHTML=results.map(c=>btn('openChat',ic('bubble',17)+'<span>'+esc(c.title)+'</span>',c.id,'jbr-item')).join('')||
     '<div class="jbr-zero">'+(input.value?'没有匹配的对话':'还没有对话')+'</div>'
 }
 input.addEventListener('input',filter)
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)$('#foundChats button')?.click()})
 filter();input.focus()
}
document.addEventListener('keydown',e=>{
 if(dlg.open||e.isComposing)return
 if(e.key==='Escape'){closeDrawer();return}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();closeDrawer();searchChats()}
})
rail.addEventListener('click',e=>{if(e.target.closest('a,button')&&!e.target.closest('[data-a="railToggle"]'))closeDrawer()})
function bar(){
 const n=apps.filter(unread).length
 $('#chatTools').innerHTML=btn('newChat',ic('pencil',19)+'<span>新对话</span>','','jbr-item jbr-new')+
   btn('searchChats',ic('magnify',19)+'<span>搜索对话</span><kbd>Ctrl K</kbd>','','jbr-item')
 const pages=[['space','经营空间'],['hall','生意大厅'],['mine','报价记录'],['goods','我的供货'],['ai','接班人 AI']]
 $('nav').innerHTML='<div class="jbr-category">业务</div>'+pages.map(([k,v])=>btn(k==='space'?'officePage':'go',ic(k,19)+'<span>'+v+'</span>',k,
   'jbr-item'+(k===view?' active':''),k===view?'aria-current="page"':'')).join('')
 $('#roomTitle').innerHTML=view==='space'?'<span class="jbr-live-icon">'+ic('stars',19)+'</span>OpenMausBot':esc(navs[view])
 $('#roomActions').innerHTML=btn('newChat',ic('pencil',19),'','jbr-icon','aria-label="新对话" title="新对话"')
 renderChatSidebar()
 const inbox=btn('go',ic('messages',21)+(n?'<i>'+n+'</i>':''),'messages','inbox','aria-label="消息'+(n?'，'+n+' 条未读':'')+'"')
 if(view==='space'&&demo){
  $('#account').innerHTML='<div id="space-account"></div>'+inbox
  return
 }
 const guest=!demo&&!session.user
 const accountName=demo?(store.profile||'工厂端'):guest?'登录 / 注册':session.user.name
 const description=guest?'登录或注册工厂账户':'工厂账户，'+accountName
 $('#account').innerHTML=btn('profile','<span>'+ic('factory')+'</span><em>'+esc(accountName)+'</em>'+ic('down',15),'',guest?'user sp-signin-btn':'user','aria-label="'+esc(description)+'"')+inbox+
   (demo?btn('preview','本机资料','','test'):operator()?'<span class="test">'+Number(session.user.credits)+' 测试积分</span>':'')
}
function render(resumeGoal=''){
 const route=location.hash.slice(1).split('/')
 if(!route[0]&&location.pathname==='/space')route[0]='space'
 const deep=['business','quote','review'].includes(route[0])&&/^\d+$/.test(route[1])
 view=deep?'hall':route[0];if(!Object.hasOwn(navs,view))view='hall'
 document.title=navs[view]+' · 接班人';bar()
 if(deep){Space.leave();openJob(route[0],Number(route[1]));return}
 if(view==='space'&&(demo||operator()||!session.user)){
  Space.mount({main,dlg,sheet,show,close,fail,go,esc,ic,sel,field,foot,btn,values,toast,
    hosted:demo,csrf:session.csrf, me:session.user?.name,email:session.user?.email,active:()=>view==='space',
    guest:!demo&&!session.user,company:!demo?session.user?.name:'',signIn:()=>profile(),resumeGoal,clearAccount,
    actorId:session.user?.id,chatsChanged:renderChatSidebar,
    sources:async()=>demo?(store.briefs||[]).filter(o=>o.own&&!o.example):(await api('/my/unlocks')).items.filter(o=>o.kind==='rfq'),
    account:demo?$('#space-account'):null})
  return
 }
 Space.leave()
 if(view==='hall'){
 main.innerHTML='<div class="hero"><h1>生意大厅</h1><p>按商品、采购量和备货要求，挑选适合工厂的生意</p><form class="search" id="search">'+ic('search',21)+'<input aria-label="搜索生意" name="q" type="search" placeholder="搜索生意、商品或目标市场" value="'+esc(query)+'"><button class="act">搜索</button></form></div>'+(demo?'<div class="scope line"><div class="flex">'+[['all','全部生意'],['own','我的询盘'],['example','示例生意']].map(([k,t])=>btn('scope',t+' <span>'+(k==='all'?rows.length:rows.filter(o=>o[k]).length)+'</span>',k,'scopeTab '+(scope===k?'on':''))).join('')+'</div>'+btn('brief',ic('plus',17)+'录入询盘','','act second')+'</div>':'')+'<div id="filters" class="filter"></div><div id="result"></div>'
 listing()
 }else if(!demo&&!operator()&&view!=='ai')main.innerHTML=empty('进入工厂账户','请使用经营者账号管理企业业务和采购商。',btn('profile','账户管理'))
 else if(view==='mine')mine()
 else if(view==='goods')goods()
 else if(view==='messages')messages()
 else assistant()
}
function filterRows(){
 const a=rows.filter(o=>(scope==='all'||o[scope])&&(!cat||o.industry===cat)&&(!country||o.country===country)&&(!saved||starred(o.id))&&[o.title,o.summary,o.need,o.industry,o.mode,o.country,o.city,...(o.lines||[]).flatMap(l=>[l.product,l.spec])].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 if(sort==='ending')a.sort((x,y)=>days(x)-days(y))
 if(sort==='saved')a.sort((x,y)=>Number(starred(y.id))-Number(starred(x.id)))
 return a
}
const days=o=>o.own?Infinity:demo?o.days:Math.max(0,Math.ceil((Date.parse(o.expires_at)-Date.now())/86400000))
const cover=o=>o.cover!=null?base+o.cover+'.webp':base+'port.webp'
const flag=o=>o.example?'<img width="20" height="14" alt="" src="'+base+'flag'+o.id+'.svg">':ic('pin',15)
function listing(){
 const pool=rows.filter(o=>scope==='all'||o[scope])
 if(!pool.length&&scope==='own'){
 $('#filters').innerHTML=''
 $('#result').innerHTML=empty('整理自己的客户询盘','录入客户的商品、数量与交期，核对供货条件并导出 Excel 报价单。',btn('brief','录入第一份询盘'))
 return
 }
 const industries=[...new Set(pool.map(r=>r.industry))],regions=[...new Set(pool.map(r=>r.country))]
 const filters=$('#filters'),scroll=filters.querySelector('.tabs')?.scrollLeft||0
 filters.innerHTML='<div class="tabs">'+['',...industries].map(x=>btn('cat',esc(x||'全部行业'),x,'pill '+(cat===x?'on':''))).join('')+'</div><div class="flex">'+sel('country',[['','全部市场'],...regions],country,'目标市场')+sel('sort',[['default',demo?'默认排序':'最新发布'],['ending','即将截止'],['saved','收藏优先']],sort,'排序')+btn('saved',ic('save',17)+'已收藏','','saved '+(saved?'on':''),'aria-pressed="'+saved+'"')+'</div>'
 filters.querySelector('.tabs').scrollLeft=scroll
 const a=filterRows(),size=12;page=Math.min(page,Math.max(1,Math.ceil(a.length/size)))
 $('#result').innerHTML=a.length?'<div class="grid">'+a.slice((page-1)*size,page*size).map(card).join('')+'</div>'+(a.length>size?'<div class="flex pages">'+btn('page','上一页',page-1,'act second',page===1?'disabled':'')+page+' / '+Math.ceil(a.length/size)+btn('page','下一页',page+1,'act second',page*size>=a.length?'disabled':'')+'</div>':'')+'<div class="counter">共 '+a.length+' 门生意'+(demo?' · 自录询盘与示例申请保存在本机':' · 发布方提供资料，合作前请核实')+'</div>':empty(!rows.length?'暂无招募中的生意':saved?'没有符合条件的收藏':'暂时没有匹配的生意',!rows.length?'审核通过的采购需求会出现在这里。':'试试其他商品、行业或市场。',rows.length?btn('reset','查看全部'):btn('reload','刷新'),'search')
}
const money=(d)=>d.currency+' '+OfferModel.total(d.price,d.qty)
const statusOf=o=>appFor(o.id)?.status||(store.drafts[o.id]?'draft':'')
const geo=o=>[o.country,o.city].filter(Boolean).join(' · ')
const tag=(o)=>o.example?'示例生意':o.own?'自录询盘':'发布方提供'
const ask=o=>o.lines?.[0]
const due=o=>o.own?'自录询盘':o.example?'示例 · '+o.quantity:'剩余 '+days(o)+' 天'
const itemText=l=>l.qty+' '+l.unit+' · '+l.lead+' 天内备货'
const quoted=(o)=>store.sent?.[o.id]
function card(o){
 const liked=starred(o.id),state=statusOf(o),l=ask(o)
 const thumbnail=o.example?`<img src="${cover(o)}" alt="" class="cover">`:`<div class="letter">${ic('goods',32)}<b>${esc(o.industry)}</b></div>`
 return `<article class="card">
   <div class="photo">
    ${btn('detail',thumbnail,o.id,'cover','aria-label="查看'+esc(o.title)+'"')}
    <span class="country">${flag(o)}<span class="trunc">${esc(geo(o))}</span></span>
    ${btn('star',ic('save',18),o.id,'heart '+(liked?'liked':''),'aria-label="'+(liked?'取消收藏':'收藏')+esc(o.title)+'" aria-pressed="'+liked+'"')}
   </div>
   <div class="body">
    <div class="line"><h2>${btn('detail',esc(o.title),o.id,'')}</h2><span class="badge">${labels[state]||esc(o.own?'待报价':o.mode||'招募中')}</span></div>
    <div class="demand"><b>求购</b><span class="trunc">${esc(o.need||o.summary)}</span></div>
    <div class="listingdata">${l?`<span>${esc(o.own?(l.spec||'备货要求'):l.product)}</span><b>${esc(itemText(l))}</b>`:`<span>${esc(o.quantity||'数量待确认')}</span><b>${esc(o.delivery||'交付待协商')}</b>`}</div>
    <div class="foot"><span class="muted">${ic(o.own?'mine':'clock',16)}${esc(due(o))}</span>${btn(state==='draft'?'resume':state?'record':'detail',state==='draft'?'继续报价':state?'查看进展':'查看生意',o.id)}</div>
   </div></article>`
}
function contextBar(o,stage){
 return `<div class="crumb">${btn('go','生意大厅','hall','textbtn')}<span>/</span>${stage?btn('detail',esc(o.title),o.id,'textbtn')+'<span>/</span>'+stage:esc(o.title)}</div>`
}
function present(o){
 const id=o.id,a=appFor(id),draft=store.drafts[id],access=demo||o.unlocked
 const action=a?btn('record','查看供货进展',id):!o.active?'本次招募已结束':!demo&&!operator()?btn('profile',session.user?'切换账户':'登录后参与'):access?btn('join',draft?'继续填写供货方案':o.own?'为这份询盘报价':'加入生意，我能供货',id):btn('unlock','解锁供货条件 · '+o.credit_cost+' 积分',id)
 const info=[[o.own?'客户来源':'目标客户',o.buyers||o.publisher],['合作方式',o.mode],['交付地点',o.delivery],o.resources?['已有资源',o.resources]:['采购计划',o.quantity]]
 const lines=o.lines||[]
 const picked=draft?.line??quoted(o)?.line??0
 main.innerHTML=contextBar(o,'')+`<div class="layout">
 <div class="stack">
  <section class="surface intro">
   ${o.example?`<img class="scene" src="${cover(o)}" alt="">`:''}
   <div class="introtext">
   <div class="place">${flag(o)} ${esc(geo(o))}<span>·</span>${esc(tag(o))}</div>
   <h1>${esc(o.title)}</h1>
   <p>${esc(o.summary)}</p></div>
  </section>
  <section class="surface"><div class="line"><h2>${lines.length?'选择供货商品':'采购要求'}</h2><small>${lines.length?'本次选择一款报价':''}</small></div>
   ${lines.length?`<div class="choices">${lines.map((l,i)=>`<label class="choice"><input type="radio" name="line" ${a?'disabled':''} value="${i}" ${+picked===i?'checked':''}><span><strong>${esc(l.product)}</strong><small>${esc(l.spec||'规格待协商')}</small></span><span><strong>${esc(l.qty+' '+l.unit)}</strong><small>${esc(l.lead)} 天内备货</small></span></label>`).join('')}</div>`:facts([['品类',o.industry],['需求量',o.quantity],['采购预算',o.budget?o.currency+' '+o.budget:'待协商'],['交付',o.delivery]])}
   <h3>供货条件</h3><p class="pre">${esc(access?o.details:'解锁后可查看详细要求、联系方式及资料来源。')}</p>
   ${!demo&&access?`<p class="pre">联系渠道　${esc(o.contact)}<br>资料来源　${esc(o.evidence)}</p>`:''}
   ${!demo?btn('check',ic('ai')+'供货检查',id,'textbtn')+'<div id="checks"></div>':''}
  </section>
 </div>
 <aside class="surface sidebarQ"><div class="line"><h2>合作信息</h2>${btn('bookmark',ic('save',17)+(starred(id)?'已收藏':'收藏'),id,'textbtn')}</div>
 <dl>${info.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v||'待协商')}</dd></div>`).join('')}</dl>
 <div class="selected" id="selection">${selection(lines[picked])}</div>
 ${!o.example&&access&&(o.own||operator())?btn('linkSpace','纳入业务跟进',id,'act second'):''}
 <div class="take">${action}</div>
 <small>${o.example?'示例需求，供体验报价流程。申请只保存在本机。':o.own?'你的询盘仅保存在本机，可导出报价单自行发送。':'申请提交后由发布方确认，请先核实交易条件。'}</small>
 </aside></div>`
}
function selection(l){
 return l?`<small>当前选品</small><b>${esc(l.product)} · ${esc(l.qty+' '+l.unit)}</b>`:''
}
function navigate(step,id){
 const path=step+'/'+id
 if(location.hash==='#'+path){close();render();scrollTo(0,0)}
 else go(path)
}
function openJob(step,id){
 const requested=location.hash
 const draw=o=>{
   if(location.hash!==requested)return
   if(!o){main.innerHTML=empty('暂时无法查看这门生意','这条需求可能已经下架。',btn('go','返回生意大厅','hall'));return}
   job=o
   if(step==='business'||!o.active||(appFor(id)&&!(o.own&&store.drafts[id]))||(!demo&&(!operator()||!o.unlocked)))present(o)
   else if(step==='review'&&store.drafts[id]?.ready)reviewPage(store.drafts[id])
   else quotePage(store.drafts[id]||{})
   document.title=o.title+' · 接班人'
 }
 if(demo)return draw(lookup(id))
 main.innerHTML='<p>正在读取需求…</p>'
 api('/opportunities/'+id).then(draw).catch(()=>draw(null))
}
function briefForm(){
 show('录入客户询盘',`<form id="brief" class="stack"><small>把已收到的采购要求整理成报价单。信息只保存在本机。</small>
 ${field('title','询盘名称','','required maxlength="70" placeholder="客户简称和采购项目"')}
 <div class="formgrid">${field('country','目标市场','','required maxlength="40"')+field('industry','行业','','required maxlength="20"')+field('product','采购商品','','required maxlength="80"')+field('spec','规格要求','','maxlength="120"')+field('qty','采购量','','required min="1" max="99999999"','number')+field('unit','单位','','required maxlength="12"')+field('lead','要求备货天数','','required min="1" max="3650"','number')+field('delivery','交付地点','','maxlength="80"')}</div>
 <label>客户原文或其他要求<textarea name="details" maxlength="1200"></textarea></label>
 ${foot('<button class="act">保存并查看询盘</button>')}</form>`)
}
function saveBrief(d){
 if(!demo||!d.title||!d.country||!d.industry||!d.product||!d.unit)throw Error('请填写询盘名称、市场、行业、商品和单位')
 const id=Date.now(),{product,spec,qty,unit,lead}=d
 const o={...d,id,own:true,active:true,unlocked:true,need:product,mode:'直接询价',buyers:'自行录入',details:d.details||'其他条件待确认',quantity:qty+' '+unit,summary:[product,spec,qty+' '+unit].filter(Boolean).join(' · '),lines:[{product,spec,qty,unit,lead}]}
 store.briefs=[o,...(store.briefs||[])];persist()
 scope='own';cat=country=query='';saved=false;page=1
 rows=[...store.briefs,...window.FACTORY_EXAMPLES]
 navigate('business',id)
}

function title(t,more=''){return '<div class="line titlebar"><h1>'+t+'</h1>'+more+'</div>'}
function sources(){const db=demo?L.read():null;return [...store.templates,...(db?db.items.filter(a=>L.visible(db,a)).map(a=>({product:a.name,price:(a.price/100).toFixed(2),currency:'USD',unit:a.unit,moq:a.moq,days:a.days??'',spec:a.spec,desc:a.wh+' · 可供 '+G.available(db,a)+a.unit,sku:a.sku})):[])]}
async function check(){
 const o=job,box=$('#checks');if(!box)return
 if(!demo&&!session.user){box.innerHTML=promptBox('请先登录，再查看供货检查。');box.scrollIntoView({block:'center'});return}
 const list=demo?{checks:[o.question||o.details,'核对样品费用、运费与目的地的交付责任。']}:await api('/opportunities/'+o.id+'/analysis','POST',{model:false})
 box.innerHTML='<div class="hint"><b>规则检查 · 待核实</b><ul>'+[...list.checks,...(list.next_steps||[])].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+(marketAiAvailable()?btn('model','使用已配置的 AI 分析',o.id,'textbtn'):'')+'</div>';box.scrollIntoView({block:'center'})
}
function offerFields(d={}){
 return '<div class="formgrid">'+field('product','供货商品',d.product,'required maxlength="90" class="item"')+field('spec','规格 / 型号',d.spec,'maxlength="120"')+field('price','供货单价',d.price,'min="0.01" max="99999999" step=".01" required','number')+'<label>币种'+sel('currency',['USD','CNY','EUR','GBP','JPY','AUD'],d.currency||'USD','币种')+'</label>'+field('unit','计价单位',d.unit,'placeholder="件、套、平方米" required maxlength="12"')+field('moq','起订量',d.moq,'required min="1" max="99999999"','number')+field('capacity','月产能（同上单位）',d.capacity,'min="1" max="999999999" required','number')+field('days','备货天数',d.days,'required min="0" max="3650"','number')+'</div><div class="flex chips">'+[['sample','可提供样品'],['custom','支持定制'],['packing','可定制包装']].map(([k,t])=>'<label class="check"><input type="checkbox" name="'+k+'" '+(d[k]?'checked':'')+'>'+t+'</label>').join('')+'</div>'
}
function selectedLine(d){return job.lines?.[+d.line||0]||{}}
function startQuote(){
 const line=$('input[name=line]:checked')?.value||'0',d=store.drafts[job.id]
 if(d && +(d.line||0)!==+line){
  confirmAction('更换报价商品','将保留工厂名称，清空此前这门生意的报价草稿，避免把旧价格带给另一款商品。','replaceLine',line,'更换并重填')
  return
 }
 if(!d){store.drafts[job.id]={line};persist()}
 navigate('quote',job.id)
}
function quotePage(d){
 const l=selectedLine(d),all=sources(),id=job.id
 const v={...l,...d}
 const picker=all.length?`<label>从已有商品带入资料${sel('pick',[['','手动填写'],...all.map((x,i)=>[String(i),x.product+' · '+(x.desc||x.spec||x.currency+' '+x.price)])],d.pick??'','选择已有商品')}</label>`:''
 main.innerHTML=contextBar(job,'填写供货方案')+`<form id="offer" class="layout">
  <div class="stack">
   <section class="surface stack">
    <div class="line"><h2>供货商品</h2>${btn('importOffer','导入目录','','textbtn')}</div>
    <input type="hidden" name="line" value="${esc(d.line||0)}">
    ${field('factory','工厂名称',d.factory??(store.profile||session.user?.name||''),'required maxlength="80" placeholder="填写报价单上的企业名称"')}
    ${picker}
    <div id="specs" class="stack">
    ${offerFields(v)}
    </div>
   </section>
   <section class="surface stack"><h2>报价条件</h2>
    <div class="formgrid">
    ${field('qty','本次报价数量',v.qty,'required min="1" max="99999999"','number')}
    ${field('basis','交货与运费约定',d.basis,'required maxlength="90" placeholder="如出厂交货，运费另计"')}
    </div>
    <label>补充说明<textarea name="note" maxlength="600" placeholder="如样品政策、分批交付、报价有效期">${esc(d.note)}</textarea></label>
   </section>
  </div>
  <aside class="surface sidebarQ">
    <div class="line"><h2>本次需求</h2><small>${tag(job)}</small></div>
    <h3>${esc(l.product||job.title)}</h3>
    <p>${esc(l.spec||job.details||job.summary)}</p>
    <dl><div><dt>采购量</dt><dd>${esc(l.qty?l.qty+' '+l.unit:job.quantity||'待确认')}</dd></div><div><dt>备货要求</dt><dd>${l.lead?esc(l.lead)+' 天内':'待确认'}</dd></div><div><dt>交付地点</dt><dd>${esc(job.delivery||'待确认')}</dd></div></dl>
    <div id="calculation" aria-live="polite"></div>
    <div class="take"><button type="submit" class="act">核对供货方案</button></div>
    <div class="line"><small id="savedNote">草稿仅保存在本机</small>${btn('draft','保存并退出','','textbtn')}</div>
  </aside>
 </form>`
 updateQuote(false)
}
function warnings(issues){
 return issues.length?`<div class="warning"><b>有 ${issues.length} 项需要协商</b>${issues.map(t=>'<div>'+esc(t)+'</div>').join('')}</div>`:''
}
function updateQuote(save=true){
 const form=$('#offer')
 if(!form||!job)return
 const d=values(form),result=OfferModel.evaluate(d,selectedLine(d))
 $('#calculation').innerHTML=`<div class="total"><small>货款合计</small><strong>${result.amount?esc(money(d)):'待填写单价和数量'}</strong><small>${result.amount?esc(d.price+' × '+d.qty+' '+d.unit):'按本次报价数量计算'}</small></div>${warnings(result.issues)}`
 if(save){
  store.drafts[job.id]=d
  try{persist();$('#savedNote').textContent='已自动保存到本机'}catch(e){$('#savedNote').textContent='未能保存，请检查浏览器空间'}
 }
}
function message(d){return OfferModel.lines(d).map(r=>r.join('　')).join('\n')}
function review(d){
 if(!d.factory||!d.product||!d.unit||!d.basis||!OfferModel.total(d.price,d.qty))throw Error('请核对工厂名称、商品、单价、单位和交付约定')
 store.drafts[job.id]={...d,ready:true};persist()
 navigate('review',job.id)
}
function summaryTable(d){
 return `<dl class="quoteTable">${OfferModel.lines(d).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
}
function reviewPage(d){
 const o=job,issues=OfferModel.evaluate(d,selectedLine(d)).issues
 main.innerHTML=contextBar(o,'核对供货方案')+`<div class="layout">
 <section class="surface"><div class="line"><h2>供货报价单</h2>${btn('resume','返回修改',o.id,'textbtn')}</div>
 <p>${esc(o.title)} · ${tag(o)}</p>${summaryTable(d)}</section>
 <aside class="surface sidebarQ"><h2>核对供货方案</h2>
 <div class="total"><small>货款合计</small><strong>${esc(money(d))}</strong><small>${esc(d.basis)}</small></div>
 ${warnings(issues)}
 ${issues.length?'<label class="ack"><input type="checkbox" id="ack">我已核对差异，将与对方确认</label>':''}
 <p>${o.own?'保存后可在「报价记录」查看并导出报价，由你决定何时发给客户。':demo?'这是一份示例申请，保存后可以查看进展。不会发送给经营者或扣费。':'将把报价和账号邮箱提交给发布方，提交后无法修改。'}</p>
 <div class="take">${btn('submit',o.own?(appFor(o.id)?'保存新版报价':'保存报价单'):demo?'提交供货方案（示例）':'提交供货方案')}</div>
 ${btn('exportReview','导出 Excel 报价单',o.id,'act second')}</aside></div>`
}
function downloadQuote(id,version){
 const o=lookup(id)||{title:appFor(id)?.title,example:demo&&!store.briefs?.some(b=>b.id===+id)}
 const older=store.versions?.[id]||[]
 const d=version==='draft'?store.drafts[id]:version==null?quoted({id}):older[version]
 const number=version==='draft'?older.length+(appFor(id)?2:1):version==null?older.length+1:Number(version)+1
 if(!d||!OfferModel.total(d.price,d.qty))throw Error('请先完善本次报价')
 const entries=[['供货报价单',o.example?'示例 · 不作为真实报价':o.title],['版本','V'+number],['项目',o.title],['交付目的地',o.delivery||'待确认'],...OfferModel.lines(d)]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(Workbook.write(entries,[24,80]))
 a.download=(o.example?'示例-':'')+'供货报价单-'+id+'-V'+number+'.xlsx'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function submit(){
 const o=job,d=store.drafts[o.id]
 if(!d?.ready||(!o.own&&appFor(o.id)))throw Error('请查看已有申请')
 if($('#ack')&&!$('#ack').checked){$('#ack').focus();throw Error('请先核对供货差异')}
 const body=message(d)
 if(demo&&o.own&&appFor(o.id)){
  const old=quoted(o),a=appFor(o.id)
  if(!old)throw Error('无法读取上次报价，请刷新重试')
  const prior=((store.versions??={})[o.id]??=[])
  prior.push(old)
  a.message=body;a.updated_at=new Date().toISOString()
  store['follow'+o.id]={phase:'待自行发送',next:aState(o.id).next}
 }else if(demo)store.applications.unshift({id:Date.now(),opportunity_id:o.id,title:o.title,message:body,status:o.own?'prepared':'submitted',updated_at:new Date().toISOString()})
 else await api('/opportunities/'+o.id+'/apply','POST',{message:body})
 ;(store.sent??={})[o.id]=d
 store.profile=d.factory;delete store.drafts[o.id];persist();close();mineTab='';go('mine');await load()
 toast(o.own?'报价已保存，可导出后自行发送':demo?'示例申请已保存':'已提交，请查看申请状态')
}

function sourceTag(id){return lookup(id)?.own?'自录询盘':demo?'示例':'市场申请'}
function currentStage(a){
 const own=lookup(a.opportunity_id)?.own
 if(a.status==='draft')return '继续填写报价条件'
 if(own&&store.drafts[a.opportunity_id])return '新版报价草稿待核对'
 if(a.status==='submitted'&&aState(a.opportunity_id).phase)return aState(a.opportunity_id).phase
 if(own||a.status==='accepted')return aState(a.opportunity_id).phase||(own?'待自行发送':'准备样品')
 return {submitted:'等待经营者确认',withdrawn:'申请已撤回',declined:'申请未通过'}[a.status]
}
function mine(){
 const drafts=Object.entries(store.drafts).filter(([id])=>!appFor(id)).map(([id,d])=>({title:lookup(id)?.title||d.product||'原生意已下架',opportunity_id:+id,status:'draft'}))
 const all=[...apps,...drafts],list=all.filter(a=>!mineTab||a.status===mineTab)
 const filters=['','draft',...(demo?['prepared']:[]),'submitted','accepted','withdrawn','declined'].filter(k=>!k||k==='draft'||k===mineTab||all.some(a=>a.status===k))
 main.innerHTML=title('报价记录',(demo?'':btn('reload','刷新进展','','act second'))+btn('go',ic('hall')+'浏览生意','hall','act second'))+
 '<div class="tabs chips">'+filters.map(k=>btn('mineTab',(labels[k]||'全部')+' '+all.filter(x=>!k||x.status===k).length,k,'pill '+(mineTab===k?'on':''))).join('')+'</div>'+
 (list.length?list.map(a=>{
   const id=a.opportunity_id,o=lookup(id),draft=a.status==='draft',d=draft?store.drafts[id]:store.sent?.[id]
   return `<section class="surface deal">
    <div class="line"><span class="place">${sourceTag(id)}　${esc(geo(o||{}))}</span><span class="badge">${labels[a.status]}</span></div>
    <div class="row">
     ${o?.example?`<img src="${cover(o)}" alt="">`:''}
     <div><h3>${esc(a.title)}</h3><div class="muted">${esc([d?.product,o?.own&&d&&!draft?'V'+((store.versions?.[id]?.length||0)+1):'',d&&OfferModel.total(d.price,d.qty)?money(d):'',a.updated_at?date(a.updated_at):''].filter(Boolean).join(' · '))}</div></div>
     <div class="flex">${draft?btn('dropDraft','删除草稿',id,'textbtn')+btn('resume','继续填写',id):(d?btn('xlsx','导出报价',id,'act second'):'')+btn('record',o?.own?(store.drafts[id]?'跟进与改价':'跟进报价'):a.status==='accepted'?'查看供货进展':'查看申请',id)}</div>
    </div>
    <div class="nextstep">${ic('clock',16)} ${esc(currentStage(a))}${aState(id).next?' · '+esc(aState(id).next):''}</div>
   </section>`
 }).join(''):empty('暂无'+(labels[mineTab]||'参与的')+'生意','在生意大厅找到合适的项目，填写供货方案。',btn('go','去生意大厅','hall')))
}
function record(id){
 const a=appFor(id);if(!a)return;mark(a)
 const o=lookup(id),own=o?.own,ok=a.status==='accepted',waiting=a.status==='submitted',d=store.sent?.[id]
 const follow=own?'记录你与客户的实际沟通。更新跟进不会发出邮件或创建订单。':ok?'可按双方商定的条件推进样品和报价。':waiting?(demo?'示例申请，不会收到真实回复。可记录下一步安排。':'等待经营者确认，期间可以撤回申请。'):a.status==='withdrawn'?'你已撤回这份申请。':'经营者未接受这份申请。'
 const history=store.history?.[id]||[],current=aState(id),older=store.versions?.[id]||[]
 const steps=own?['待自行发送','已自行发送','等待回复','调整报价','准备样品','暂停跟进']:['准备样品','核对报价','确认交期','等待回复']
 show(own?'报价跟进':ok?'供货进展':'供货申请',`<div class="line"><h3>${esc(a.title)}</h3><span class="badge">${sourceTag(id)} · ${labels[a.status]}</span></div>
 ${promptBox(follow)}
 <details><summary>查看供货方案 ${d?esc(money(d)):''}</summary>${d?summaryTable(d):'<div class="pre">'+esc(a.message)+'</div>'}</details>
 ${own?btn('revise',store.drafts[id]?'继续改价':'在此基础上改价',id,'act second'):''}
 ${older.length?`<details><summary>历史报价（${older.length}）</summary>${older.map((v,i)=>`<div class="line"><span>V${i+1} · ${esc(money(v))}</span>${btn('version','导出 V'+(i+1),id+'-'+i,'textbtn')}</div>`).reverse().join('')}</details>`:''}
 ${own||ok||waiting?`<form class="stack" id="follow" data-id="${id}"><div class="formgrid"><label>当前事项${sel('phase',steps,current.phase,'当前事项')}</label>${field('next','下次跟进日期',current.next,'','date')}</div><label>跟进记录<textarea maxlength="500" name="note" placeholder="询价反馈、样品进度或下次需要核实的事项"></textarea></label><button class="act">保存跟进</button></form><small>仅保存在本机，日期用于记录，不会自动发送提醒。</small>`:''}
 ${history.map(h=>`<div class="entry"><small>${esc(date(h.at))} · ${esc(h.phase)}${h.next?' · 下次 '+esc(h.next):''}</small><p>${esc(h.note)}</p></div>`).join('')}
 ${!history.length&&current.note?'<p>'+esc(current.note)+'</p>':''}
 ${foot(((!demo||own)?btn('linkSpace','纳入业务跟进',id,'act second'):'')+(waiting?btn('withdraw','撤回申请',id,'textbtn'):'')+(d?btn('xlsx','导出报价',id,'act second'):'')+btn('detail','查看生意',id))}`)
 if(view==='messages')messages()
}

function aState(id){return store['follow'+id]||{}}
async function transition(id,status){
 const a=appFor(id);if(!a||a.status!=='submitted')throw Error('申请状态已变更，请刷新')
 if(demo){a.status=status;a.updated_at=new Date().toISOString();persist()}
 else await api('/applications/'+a.id+'/status','POST',{status})
 close();await load();if(status==='accepted')record(id);else toast('申请已撤回')
}
function messages(){
 main.innerHTML=title('消息',btn('reload','刷新消息','','act second'))+ (apps.length?apps.map(a=>'<div class="box line '+(unread(a)?'unread':'')+'"><div><h3>'+esc(a.title)+'</h3><p class="muted">'+sourceTag(a.opportunity_id)+' · '+(a.status==='prepared'?'报价单已保存':'供货申请'+labels[a.status])+' · '+date(a.updated_at)+'</p></div>'+btn('record',unread(a)?'查看新消息':'查看记录',a.opportunity_id,'act second')+'</div>').join(''):empty('暂无供货消息','申请进度和经营者的处理结果会显示在这里。',btn('go','查看生意','hall'),'messages'))
}
function goods(){
 const list=sources()
 main.innerHTML=title('我的供货','<div class="flex">'+btn('import','导入目录','','act second')+btn('new',ic('plus')+'添加商品')+'</div>')+'<div class="line"><small>供货资料仅保存在此浏览器，申请时可直接选用。'+(demo?'同一浏览器的原货盘也会列在这里。':'')+'</small>'+(demo?'<a class="textbtn" href="/owner.html#stock">原货盘管理</a>':'')+'</div>'+(list.length?'<div class="box">'+list.map((x,i)=>'<div class="row"><div><h3>'+esc(x.product)+'</h3><p class="muted">'+esc([x.sku,x.spec,x.desc,x.moq+' '+x.unit+' 起订'].filter(Boolean).join(' · '))+'</p><b>'+esc(x.currency+' '+x.price+' / '+x.unit)+'</b></div><div class="flex">'+(i<store.templates.length?btn('edit','编辑',i,'act second'):'')+btn('find','找生意',i)+'</div></div>').join('')+'</div>':empty('添加可供货的商品','添加单件商品或从 Excel、CSV 批量导入目录。',btn('new','添加第一件商品'),'goods'))
}
function edit(i){
 const d=store.templates[i];show(d?'编辑商品':'添加供货商品','<form id="product" class="stack" data-id="'+i+'">'+offerFields(d)+promptBox('保存到本机供货资料，不上架商城，不变更库存。')+foot((d?btn('remove','移除商品',i,'textbtn'):'')+'<button class="act">保存商品</button>')+'</form>')
}
function importer(returnToOffer=false){
 upload=null
 show('导入供货目录',(returnToOffer?btn('join','返回供货方案','','textbtn'):'')+'<p>使用原货盘模板，必填 SKU、商品名称、发货仓、实物库存、供货价（美元）。</p>'+btn('template','下载 Excel 模板','','act second')+'<label>选择 .xlsx 或 .csv 文件<input type="file" id="file" accept=".csv,.xlsx"></label><div id="importList" data-back="'+(returnToOffer?1:0)+'"></div>'+promptBox('仅导入供货资料，不修改原库存或向外部上传文件。相同 SKU 和发货仓会更新此前导入的供货资料。'))
}
async function importRead(file){
 upload=null;$('#importList').textContent='正在检查目录…'
 try{
 const data=await Workbook.read(file);if(!data.length)throw Error('文件为空')
 const check=G.validate(L.init(),data,G.mapping(data[0]))
 if(check.errors.length)throw Error(check.errors.slice(0,4).map(([n,t])=>'第 '+n+' 行 · '+t).join('；'))
 upload=check.out.map(({a})=>({product:a.name,sku:a.sku,desc:a.wh,price:(a.price/100).toFixed(2),currency:'USD',unit:a.unit,moq:a.moq,days:a.days??'',spec:a.spec,code:a.key}))
 $('#importList').innerHTML='<p>已检查 '+upload.length+' 件商品，首件为 '+esc(upload[0].product)+'</p>'+btn('commitImport','确认导入')
 }catch(e){if($('#importList'))$('#importList').textContent=e.message}
}
function assistant(){
 const list=sources()
  main.innerHTML=title('接班人 AI')+'<div class="box stack"><div class="flex"><div class="avatar">'+ic('ai',24)+'</div><h2>哪些生意适合我的工厂？</h2></div><p class="muted">按产品关键词匹配正在招募的生意，查看每门生意的供货检查。'+(marketAiAvailable()?'可在检查后按需请求模型分析。':'当前使用本地规则，未调用模型。')+'</p><form id="match" class="stack">'+(list.length?sel('matchProduct',[['','选择已有商品'],...list.map((x,i)=>[String(i),x.product])],'','我的商品'):'')+field('words','商品或品类','','placeholder="例如：石灰岩、藤编家具" required maxlength="100"')+'<button class="act">匹配生意</button></form></div><div id="matchResult"></div>'
}
function match(words){
 const terms=words.toLowerCase().split(/[\s、,，/]+/).filter(Boolean)
 if(!terms.length)throw Error('请输入商品或品类')
 const scored=rows.map(o=>{const corpus=[o.industry,o.title,o.summary,o.need].join(' ').toLowerCase();const hits=new Set()
 for(const word of terms){if(corpus.includes(word))hits.add(word);else for(let i=0;i+1<word.length;i++){let t=word.slice(i,i+2);if(corpus.includes(t))hits.add(t)}}
 return {o,hits:[...hits]}}).filter(x=>x.hits.length).sort((x,y)=>y.hits.length-x.hits.length)
 $('#matchResult').innerHTML=scored.length?scored.map(({o,hits})=>'<div class="box line"><div><h3>'+esc(o.title)+'</h3><small>匹配到 '+esc(hits.join('、'))+'</small></div>'+btn('detail','查看生意',o.id)+'</div>').join(''):empty('没有匹配的生意','换一个品类关键词，或浏览全部生意。',btn('go','去生意大厅','hall'))
}
function profile(reg=false){
 if(demo)show('工厂资料','<form class="stack" id="profileForm">'+field('factory','工厂名称',store.profile,'required maxlength="80" placeholder="填写后在供货申请中复用"')+'<button class="act">保存名称</button></form>'+btn('go','我的供货','goods','menu')+btn('preview','本机数据说明','','menu')+'<a class="menu" href="/owner.html">原经营工作台</a>')
 else if(session.user)show('我的账户','<h3>'+esc(session.user.name)+'</h3><p>'+esc(session.user.email)+'</p><a href="/" class="menu">经营机会市场与管理后台</a>'+btn('logout','退出登录','','act second'))
 else show(reg?'注册工厂账户':'登录工厂账户',(view==='space'?'<p class="muted">登录后可继续编辑目标，确认后再创建空间。</p>':'')+'<form class="stack" id="auth" data-register="'+(reg?1:0)+'">'+(reg?field('name','工厂名称','','required maxlength="80"'):'')+field('email','邮箱','','required autocomplete="email"','email')+field('password','密码','','required minlength="10" maxlength="128" autocomplete="'+(reg?'new':'current')+'-password"','password')+'<button class="act">'+(reg?'创建账号':'登录')+'</button></form>'+btn(reg?'profile':'register',reg?'已有账号，登录':'注册工厂账号','','textbtn')+'<a href="/" class="textbtn">发布与审核工作台</a>')
}
function confirmAction(title,body,action,id,label){show(title,promptBox(body)+foot(btn('close','取消','','act second')+btn(action,label,id)))}
async function click(a,id){
 switch(a){
 case 'railToggle':{
   const opening=narrow.matches?!document.body.classList.contains('is-drawer'):collapsed
   if(!narrow.matches){
     collapsed=!opening
     try{localStorage.setItem('jbr.rail.collapsed',collapsed?'yes':'no')}catch{}
   }
   railMode(opening)
   $(opening?'.jbr-brand .jbr-icon':'.jbr-topline .jbr-icon').focus({preventScroll:true})
   break
 }
 case 'railClose':closeDrawer();break
 case 'searchChats':searchChats();break
 case 'newChat':case 'openChat':case 'officePage':
   close()
   if(a==='newChat')Space.newChat()
   else if(a==='openChat')Space.openChat(id)
   else Space.openOffice()
   if(view!=='space')go('space')
   break
 case 'go':go(id);break
 case 'close':close();break
 case 'reload':await load();toast('已刷新');break
 case 'profile':profile();break
 case 'register':profile(true);break
 case 'logout':await api('/logout','POST');sessionChannel?.postMessage('changed');clearAccount();break
 case 'preview':show('本机工作区',promptBox('标为示例的生意和采购条件为虚构资料。原始自录询盘、商品、报价和本机备注仅在当前浏览器保存。你在「我的生意」主动保存的业务、采购商和跟进记录由企业成员共享。')+'<p>在「我的询盘」录入客户需求，生成报价单并导出留存。系统不会对外发送、扣费或代替客户确认。</p>'+foot(btn('close','知道了')));break
 case 'cat':cat=id;page=1;listing();break
 case 'page':page=+id;listing();scrollTo(0,0);break
 case 'saved':saved=!saved;page=1;listing();break
 case 'star':store.saved=starred(id)?store.saved.filter(x=>x!==+id):[...store.saved,+id];persist();listing();toast(starred(id)?'已收藏生意':'已取消收藏');break
 case 'reset':cat=query=country='';saved=false;sort='default';page=1;render();break
 case 'scope':scope=id;cat=query=country='';saved=false;page=1;render();break
 case 'brief':briefForm();break
 case 'linkSpace':Space.link((demo?'local:':'market:')+id);go('space');break
 case 'detail':navigate('business',id);break
 case 'resume':navigate('quote',id);break
 case 'xlsx':downloadQuote(id);break
 case 'exportReview':downloadQuote(id,'draft');break
 case 'version':{const [key,i]=id.split('-');downloadQuote(key,i);break}
 case 'revise':{
  if(!lookup(id)?.own||!store.sent?.[id])break
  store.drafts[id]??={...store.sent[id],ready:false}
  persist();navigate('quote',id);break
 }
 case 'bookmark':store.saved=starred(id)?store.saved.filter(x=>x!==+id):[...store.saved,+id];persist();$('button[data-a="bookmark"]').innerHTML=ic('save',17)+(starred(id)?'已收藏':'收藏');break
 case 'replaceLine':store.drafts[job.id]={line:id,factory:store.drafts[job.id].factory};persist();navigate('quote',job.id);break
 case 'check':await check();break
 case 'model':{const r=await api('/opportunities/'+job.id+'/analysis','POST',{model:true});$('#checks').innerHTML='<div class="hint pre">模型建议\n'+esc(r.summary)+'</div>';break}
 case 'unlock':confirmAction('确认解锁','本次消耗 '+job.credit_cost+' 测试积分，当前余额 '+session.user.credits+'。解锁后可查看联系方式及供货条件。','pay',job.id,'确认解锁');break
 case 'pay':{const r=await api('/opportunities/'+Number(id)+'/unlock','POST',{});session.user=r.user;bar();close();render();break}
 case 'join':if(dlg.open)close();else startQuote();break
 case 'draft':store.drafts[job.id]=values($('#offer'));persist();close();go('mine');toast('已保存草稿');break
 case 'submit':await submit();break
 case 'record':record(id);break
 case 'mineTab':mineTab=id;mine();break
 case 'withdraw':confirmAction('撤回供货申请','撤回后本次申请将关闭，同一生意不能再次提交。','removeApply',id,'确认撤回');break
 case 'removeApply':await transition(id,'withdrawn');break

 case 'dropDraft':confirmAction('删除本机草稿','删除后无法恢复。','deleteDraft',id,'确认删除');break
 case 'deleteDraft':delete store.drafts[id];persist();close();mine();break
 case 'new':edit(-1);break
 case 'edit':edit(+id);break
 case 'remove':confirmAction('移除供货资料','原货盘和已提交申请不受影响。','delete',id,'确认移除');break
 case 'delete':store.templates.splice(+id,1);persist();close();goods();break
 case 'find':{const t=sources()[id];go('ai');setTimeout(()=>{if($('#match')){$('#match [name=words]').value=t.product;match(t.product)}},40);break}
 case 'importOffer':updateQuote();importer(true);break
 case 'import':importer();break
 case 'commitImport':{if(!upload)return;const map=new Map(upload.map(x=>[x.code,x]));store.templates=[...upload,...store.templates.filter(x=>!map.has(x.code))];persist();const count=upload.length;upload=null;if($('#importList').dataset.back==='1'){close();quotePage(store.drafts[job.id]);toast('已导入目录，请选择商品')}else{close();goods();toast('已导入 '+count+' 件商品')}break}
 case 'template':{const a=document.createElement('a');a.href=URL.createObjectURL(Workbook.write([G.headers]));a.download='工厂供货目录.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);break}
 }}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;b.disabled=true;try{await click(b.dataset.a,b.dataset.id)}catch(err){fail(err)}finally{b.disabled=false}})
document.addEventListener('submit',async e=>{
 if(e.target.hasAttribute('data-sp-form'))return; e.preventDefault();const f=e.target,d=values(f)
 try{
 switch(f.id){
 case 'search':query=d.q;page=1;listing();break
 case 'offer':review(d);break
 case 'match':match(d.words);break
 case 'auth':{
   if(f.getAttribute('aria-busy')==='true')return
   f.setAttribute('aria-busy','true')
   const submit=f.querySelector('button')
   submit.disabled=true
   try{
    const r=await api(f.dataset.register==='1'?'/register':'/login','POST',{...d,role:'operator'})
    const goal=view==='space'&&!session.user?Space.guestGoal():''
    session={...session,...r}
    sessionChannel?.postMessage('changed')
    local()
    close()
    await load(operator()?goal:'')
   }finally{
    f.elements.password.value=''
    f.removeAttribute('aria-busy')
    submit.disabled=false
   }
   break
 }
 case 'profileForm':if(!d.factory)throw Error('请输入工厂名称');store.profile=d.factory;persist();close();bar();toast('已保存');break
 case 'brief':saveBrief(d);break
 case 'follow':{
 const id=f.dataset.id
 const list=((store.history??={})[id]??=[])
 list.unshift({...d,at:new Date().toISOString()})
 store['follow'+id]=d;persist();close();render();toast('跟进已保存到本机');break}
 case 'product':{if(!d.product||!d.unit)throw Error('请填写商品名称和单位');let i=+f.dataset.id;if(i>=0)store.templates[i]={sku:store.templates[i].sku,desc:store.templates[i].desc,code:store.templates[i].code,...d};else store.templates.unshift(d);persist();close();goods();toast('已保存商品');break}
 }
 }catch(err){fail(err)}
})
document.addEventListener('change',e=>{const t=e.target
 if(t.closest('[data-sp-zone]'))return; if(t.name==='country'||t.name==='sort'){if(t.name==='sort')sort=t.value;else country=t.value;page=1;listing()}
 if(t.name==='line')$('#selection').innerHTML=selection(job.lines[t.value])
 if(t.name==='pick'){
  const prev=values($('#offer')),item=sources()[t.value]
  $('#specs').innerHTML=offerFields(item?{...item,capacity:item.capacity||prev.capacity,days:item.days||prev.days}:selectedLine(prev))
  updateQuote()
 }
 if(t.name==='matchProduct')$('#match [name=words]').value=sources()[t.value]?.product||''
 if(t.id==='file'&&t.files.length)importRead(t.files[0])
})
document.addEventListener('input',e=>{if(e.target.closest('#offer')&&e.target.name!=='pick')updateQuote();if(e.target.name==='q'){query=e.target.value;page=1;listing()}})
dlg.addEventListener('close',()=>{
 const password=sheet.querySelector('#auth [name="password"]')
 if(password&&!dlg.open)password.value=''
})
dlg.addEventListener('click',e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)close()})
addEventListener('hashchange',()=>{close();render();scrollTo(0,0)})
addEventListener('storage',e=>{if((e.key===key||e.key===L.key)&&!dlg.open&&!$('#offer')){local();if(view!=='space')load().catch(fail)}})
async function init(){
 try{if(!demo)session=await api('/session');local();if(demo&&store.briefs?.length)scope='own';await load()}
 catch(e){main.innerHTML=empty('加载失败',esc(e.message),'<a href="" class="act">重新加载</a>')}
}
init()
})()
