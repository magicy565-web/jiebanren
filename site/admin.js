
// Complement the supplier workspace without changing data-page IDs.
const esc=Demo.escape,clean=s=>String(s||'').replace(' (demo)',''),one=(q,el=document)=>el.querySelector(q)
const home=one('[data-page="operations"]'),sidebar=one('.sidebar'),header=one('.workspace-top')
const displayedName=id=>clean(data?.dealers.find(d=>d.id===id)?.name)
const openPage=p=>{closeLayer();navigateStudio(p)}
let closeHook=()=>{}
const layer=document.createElement('dialog')
layer.id='review-layer'
document.body.append(layer)
function closeLayer(){if(layer.open)layer.close();closeHook();closeHook=()=>{}}
function panel(title,body,cls='',subtitle=''){
 closeLayer();layer.className=cls
 layer.innerHTML='<header class="modal-head"><div><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div><button type="button" class="icon-btn" aria-label="关闭" id="preview-close">'+icon('close',21)+'</button></header><div class="modal-body">'+body+'</div>'
 $('preview-close').onclick=closeLayer;layer.showModal();one('.modal-body',layer).scrollTop=0
}
layer.oncancel=e=>{e.preventDefault();closeLayer()}
layer.addEventListener('click',e=>{if(e.target===layer){const r=layer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeLayer()}})
const action=(s,fn,c='text-action')=>{const b=node('button',s,c);b.type='button';b.onclick=fn;return b}
const dateStr=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date())
for(const b of sidebar.querySelectorAll('[data-nav]'))one('span',b).innerHTML=icon(b.dataset.nav)
one('.space-select').remove()
one('.sidebar-foot').prepend(one('[data-nav=system]'))
one('.sidebar nav .nav-label:last-child')?.remove()
one('.runtime').remove()
$('logout').textContent='退出演示'
$('logout').onclick=()=>{panel('退出演示','<p>本机的经营项目与演示记录会保留。</p><button id="exit-review" class="primary">确认退出</button>');$('exit-review').onclick=()=>{closeLayer();loginState(false)}}
const login=one('.login-content')
login.innerHTML='<h2>接班人 · 商业智能体 AI</h2><p>私密演示，仅使用此浏览器内的样例记录。</p><button id="enter" class="primary">进入经营空间</button>'
$('enter').onclick=()=>{loginState(true);navigateStudio('operations')}
const profile=action('',()=>projectMenu(),'space-profile')
one('.sidebar-foot').append(profile)
function profileLabel(){
 const name=Demo.state.project?.company||'示例石材公司'
 profile.innerHTML='<span class="company-icon">'+icon('building')+'</span><span><strong>'+esc(name)+'</strong><small>企业负责人</small></span>'+icon('more',19)
}
profileLabel()
const topTools=one('.toolbar',header)
one('div',header).insertAdjacentHTML('afterbegin','<button class="icon-btn collapse" aria-label="收起或展开侧栏">'+icon('panel')+'</button><i class="divider"></i>')
one('.collapse').onclick=()=>document.body.classList.toggle('folded')
topTools.innerHTML='<button id="mode-info" class="mode-flag"><i></i>演示模式</button><i class="divider"></i><a class="portal-link" href="/dealer.html" target="_blank" rel="noopener">'+icon('earth',17)+'经销商端</a><button id="alerts" aria-label="待处理消息" class="icon-btn">'+icon('bell',20)+'</button>'
$('mode-info').onclick=projectMenu
$('alerts').onclick=notifications
one('.ops-heading').innerHTML='<div class="heading-title"><h1>我的生意</h1><span>'+dateStr+'</span></div><div class="heading-actions"><button class="ai-state" id="state-show"></button><button class="primary" id="start-project">'+icon('add',17)+'新建经营项目</button></div>'
$('start-project').onclick=()=>wizard({})
$('state-show').onclick=()=>workLog()
const hero=one('.trade-intro')
hero.className='casework'
hero.setAttribute('aria-label','优先合作与区域进展')
hero.innerHTML='<article id="trade-focus"></article><aside id="market-lens" aria-label="坦帕湾市场示意图"></aside>'
const stocks=one('.trade-stock'),deals=one('.trade-dealers')
stocks.classList.add('sheet');deals.classList.add('sheet')
one('.trade-section-head',stocks).innerHTML='<div><h2 id="trade-stock-title">可售商品</h2><span class="location">'+icon('warehouse',15)+'坦帕海外仓</span></div><button id="all-stock" class="text-action">管理库存</button>'
$('all-stock').onclick=()=>navigateStudio('stock')
$('trade-stock-grid').insertAdjacentHTML('beforebegin','<div class="stock-label"><span>商品 / SKU</span><span>可售库存</span><span>经销价 / 箱</span></div>')
stocks.insertAdjacentHTML('afterend','<section class="sheet activity"><div class="trade-section-head"><h2>经营动态</h2><button class="text-action" id="more-activity">全部记录</button></div><div id="event-list"></div></section>')
$('more-activity').onclick=()=>workLog(true)
const search=$('trade-search')
one('.trade-section-head',deals).innerHTML='<h2 id="trade-dealer-title">经销商合作进展</h2><div class="deal-tools"><label class="company-query">'+icon('search',16)+'</label><button class="text-action" id="all-partners">全部经销商</button></div>'
search.setAttribute('aria-label','搜索经销商');one('.company-query').append(search)
$('all-partners').onclick=()=>navigateStudio('partners')
one('.trade-list-head').hidden=true
$('trade-list').insertAdjacentHTML('beforebegin','<div class="company-head"><span>经销商</span><span>所在城市</span><span>合作阶段</span><span>最新进展</span><span></span></div>')
const detailSlot=one('.trade-detail-slot'),story=$('business-journey')
story.hidden=true
$('business-journey-title').textContent='合作记录与下一步'
one('.journey-head p').textContent='查看选品依据、客户原话与采购进度'

const toolbar=node('div',undefined,'toolbar')
toolbar.innerHTML='<span class="ops-live" id="ops-live"></span><button class="btn" id="ops-refresh">刷新记录</button><button class="btn" id="ops-run">更新跟进计划</button>'
$('trade-work-details').insertBefore(toolbar,one('.ops-mission'))
$('ops-refresh').onclick=()=>act(async()=>{await refresh();msg('已读取最新演示记录。')})
$('ops-run').onclick=()=>act(async()=>{await post('operations/run',{confirm:true});await refresh();opsSwitch('plan');msg('已更新本机计划，没有对外联系。')})
$('trade-work-details').ontoggle=()=>one('.trade-expand').textContent=$('trade-work-details').open?'收起':'展开'
function workLog(history=false){
 closeLayer();if(studioPage!=='operations')navigateStudio('operations')
 $('trade-work-details').open=true
 requestAnimationFrame(()=>$('trade-work-details').scrollIntoView({block:'start'}))
 if(history)showEvents()
}
function projectMenu(){
 const p=Demo.state.project
 panel('经营空间','<div class="intro-note">'+icon('building',23)+'<div><strong>'+esc(p?.company||'示例石材公司')+'</strong><p>'+(p?'当前经营目标 · '+esc(p.goal):'坦帕海外仓 · 当地经销商开发')+'</p></div></div><p class="explain">演示中的客户、商品、报价与订单均为样例。修改只保存在当前浏览器。不会发送邮件、执行付款、自动联系客户或调用真实仓库。</p><div class="menu-list"><button id="setup">'+icon('edit')+(p?'查看项目与经营授权':'首次使用 · 介绍你的生意')+'</button><button id="sync">'+icon('reload')+'刷新经营记录</button><button id="settings">'+icon('system')+'系统设置与审计</button><button id="clear">重置演示数据</button><button id="leave">退出演示</button></div>')
 $('setup').onclick=()=>wizard(p||{});if(p)$('setup').after(action('切换经营项目',listProjects))
 $('sync').onclick=async()=>{closeLayer();await refresh();navigateStudio(studioPage);msg('已读取本机最新记录。')}
 $('settings').onclick=()=>openPage('system')
 $('clear').onclick=()=>{panel('重置演示数据','<p>将清除这台设备上保存的项目资料和操作记录，恢复原始演示样例。</p><button class="primary" id="reset-all">确认重置</button>');$('reset-all').onclick=Demo.reset}
 $('leave').onclick=$('logout').onclick
}
function wizard(base){
 let p={...base},step=0
 const fields=[
 [['company','你的企业叫什么？','公司名称'],['products','你们主要做哪些产品？','描述商品、应用场景与供货优势']],
 [['warehouse','货在哪里？当地有多少库存？','写下仓库城市、配送范围和现有数量'],['sale','哪些商品可以马上供货？','写下商品、规格、经销价和可售数量']],
 [['market','希望在哪些地方找到什么样的合作伙伴？','国家、城市、客户类型'],['terms','经销商可以怎样与你合作？','例如按箱起订、样品政策、中性代发条件'],['goal','你想实现什么经营目标？','例如让首家本地门店完成试单']]
 ]
 function render(){
  const body=step<3?fields[step].map(([key,label,ph])=>'<label class="form-label">'+label+(key==='company'?'<input name="company" maxlength="55" required placeholder="公司名称" value="'+esc(p.company)+'">':'<textarea required maxlength="'+(key==='goal'?160:800)+'" name="'+key+'" placeholder="'+ph+'">'+esc(p[key])+'</textarea>')+'</label>').join(''):'<div class="summary-list">'+fields.flat().map(([key,label])=>'<div><small>'+label+'</small><p>'+esc(p[key])+'</p></div>').join('')+'</div><label class="check-me"><input type="checkbox" name="allow" '+(p.allow?'checked':'')+'>允许按目标整理客户资料、核对库存和起草合作邀请</label><label class="check-me"><input type="checkbox" name="schedule" '+(p.schedule?'checked':'')+'>允许在授权范围内安排内部跟进提醒</label><p class="explain">发送邀请、改价、开通采购和发货都要你确认。演示仅在本机保存项目和授权，不会后台运行。库存与经销商仍沿用示例数据。</p>'
  panel(['先介绍一下你的生意','告诉我有哪些货','你想和谁做生意？','确认目标与经营授权'][step],'<div class="steps">'+[0,1,2,3].map(i=>'<i class="'+(i<=step?'done':'')+'"></i>').join('')+'</div><form id="onboard">'+body+'<div class="form-foot">'+(step?'<button type="button" class="btn" id="prev">上一步</button>':'<button class="btn" type="button" id="fill">填入示例</button>')+'<button class="primary">'+(step===3?'启动演示项目':'继续')+'</button></div></form>','wizard', '第 '+(step+1)+' 步，共 4 步 · 用平常介绍业务的方式填写即可')
  const form=$('onboard')
  const values=()=>{for(const [k,v] of new FormData(form))p[k]=v.trim();if(step===3){p.allow=form.elements.allow.checked;p.schedule=form.elements.schedule.checked}}
  if(!step)$('fill').onclick=()=>{p={company:'示例石材公司',products:'泳池压顶石、庭院铺路砖和户外地砖',warehouse:'美国坦帕仓，计划开发半径 100 公里。配送按邮编确认。',sale:Demo.data.inventory.map(x=>journeyProductName(x)+' '+x.stock+' 箱，$'+x.cost+'/箱').join('，'),market:'美国佛州坦帕湾的泳池用品商和庭院零售商',terms:'一箱起订，审核后提供中性代发，样品按需确认。',goal:'在坦帕湾找到愿意按箱试销泳池压顶石的经销商',allow:true,schedule:true};render()}
  else $('prev').onclick=()=>{values();step--;render()}
  form.onsubmit=async e=>{
   e.preventDefault();values()
   if(step<3){for(const [key] of fields[step])if(!p[key]){form.elements[key].value='';form.elements[key].reportValidity();return}step++;render();return}
   projectSwitch(p);openPage('territory');await refresh();msg('已保存经营项目。可在生意地图选择具体国家和地区。')
  }
 }
 render()
}
function pendingTrial(){
 const g=data.dealers.find(d=>Demo.threads.some(t=>t.dealer===d.id&&t.pending.includes('ops-ui-message-1')))
 return g&&!g.suppressed&&!Demo.approved(g.id)&&!data.offers.some(o=>o.dealer===g.id&&o.state==='published'&&o.proposal.skus.includes('coping'))&&Demo.threads.some(t=>t.dealer===g.id&&t.available&&t.pending.includes('ops-ui-message-1'))&&!Demo.state.decisions[g.id]?g:null
}
function notices(){
 const list=[],g=pendingTrial()
 if(g)list.push(['确认是否向 '+clean(g.name)+' 开放试销',()=>{closeLayer();navigateStudio('operations');selectCase('trial') }])
 for(const t of Demo.threads.filter(t=>t.available&&t.pending.length&&t.dealer!==g?.id))list.push([clean(t.name)+' · 有客户消息待答复',()=>messages(t.dealer)])
 for(const o of data.orders.filter(o=>['requested','reserved','shipped'].includes(o.state)))list.push([displayedName(o.dealer)+' · '+states[o.state],()=>openPage(o.fulfillment_mode?'commerce':'orders')])
 for(const i of data.intents.filter(i=>!i.reviewed&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))))list.push([displayedName(i.dealer)+' · '+(plainIntentNames[i.payload.action]||'合作申请'),()=>showStory(i.dealer)])
 return list
}
function notifications(){
 const list=notices()
 panel('需要你决定','<div class="menu-list" id="todo-list"></div><p class="explain">这里只展示需要核对的客户申请、消息和订单。</p>')
 if(!list.length)$('todo-list').textContent='暂时没有需要决定的事项。'
 list.forEach(([name,fn])=>$('todo-list').append(action(name,fn)))
}
function messages(id){closeLayer();conversationSelected=Demo.threads.find(t=>t.dealer===id&&t.pending.length)?.id||Demo.threads.find(t=>t.dealer===id)?.id;navigateStudio('conversations')}
const findStock=id=>data.inventory.find(p=>p.id===id)
function timeline(){
 const events=Demo.state.events.map(e=>['check',e.label,e.dealer?displayedName(e.dealer):'本机演示记录',()=>e.dealer?showStory(e.dealer):openPage('overview')])
 const gulf=data.dealers.find(d=>d.name.startsWith('Gulf Patio')),tampa=data.dealers.find(d=>d.name.startsWith('Tampa Outdoor Supply')),count=Demo.map.zones.filter(z=>z.inside&&z.state==='running').length
 return events.concat([
 ['conversations','Gulf Patio 发来合作咨询','希望零库存销售泳池压顶石',()=>messages(gulf.id)],
 ['commerce','Tampa Outdoor Supply 已签收','泳池压顶石 · 1 箱 · 模拟订单',()=>showStory(tampa.id)],
 ['territory','已梳理坦帕仓周边市场',count+' 座城市在计划开发范围内',()=>openPage('territory')],
 ['cards','已准备两份专属合作邀请','邀请页已生成，邮件未发送',()=>openPage('cards')]])
}
function feedItem([type,title,info,fn]){
 const b=action('',fn,'event')
 b.innerHTML='<span class="event-icon '+type+'">'+icon(type,18)+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(info)+'</small></span>'
 return b
}
function showEvents(){
 panel('经营动态','<div id="history-list"></div><button class="btn" id="plan-link">查看 AI 工作安排</button>','', '按最新记录排序 · 仅展示本机演示进展')
 $('history-list').append(...timeline().map(feedItem));$('plan-link').onclick=()=>workLog()
}
function paintBrief(items,filtered,goods){
 const count=notices().length
 $('alerts').classList.toggle('unseen',!!count)
 narrative()
 $('state-show').innerHTML=icon('sparkle',16)+'经营计划'
 paintCase(items,goods)
 $('event-list').replaceChildren(...timeline().slice(0,3).map(feedItem))
 const max=Math.max(...goods.map(p=>p.stock))
 const grid=$('trade-stock-grid')
 for(const [n,b] of Array.from(grid.querySelectorAll('.trade-product')).entries()){
  const x=goods[n],name=journeyProductName(x)
  b.innerHTML='<span><strong>'+esc(name)+'</strong><small>'+esc(x.id.toUpperCase())+'</small></span><span class="avail"><strong>'+x.stock+' <small>箱</small></strong><span class="scale"><i style="width:'+x.stock/max*100+'%"></i></span></span><strong>$'+x.cost.toFixed(2)+'</strong>'
  b.tabIndex=0;b.setAttribute('role','button');b.onclick=()=>stockPanel(x);b.onkeydown=e=>{if(e.key==='Enter')b.click()}
 }
 ledgerRows(items,filtered,goods)
 if(!story.hidden&&layer.classList.contains('story-layer'))extendStory()
 if(Demo.state.project){
  let p=$('goal-strip')
  if(!p){p=action('',projectMenu,'goal-strip');p.id='goal-strip';hero.before(p)}
  p.textContent='经营目标 · '+Demo.state.project.goal+'　/　坦帕样例数据'
 }
}
function stockPanel(p){
 panel(journeyProductName(p),'<p class="explain">'+esc(p.name)+' · '+esc(p.id.toUpperCase())+'</p><div class="summary-list"><div>包装　'+(p.id==='coping'?'4 件 / 箱':'按箱供货，件数待核验')+'</div><div>可售　'+p.stock+' 箱</div><div>经销价　$'+p.cost.toFixed(2)+' / 箱</div><div>配送　基础运费 $'+Demo.state.db['/api/admin/commerce'].warehouse.shipping.base_per_order+'，每箱加 $'+p.shipping_per_unit+'</div></div><p>尚未提供尺寸、表面处理和实拍图，报价前请核对。</p><button id="manage-one" class="primary">管理库存</button>','', '坦帕海外仓 · 演示商品')
 $('manage-one').onclick=()=>openPage('stock')
}
function showStory(id){
 closeLayer()
 if(!data.dealers.find(d=>d.id===id&&!d.suppressed)){pickDealer(id);msg('该客户已退订，邀请已停止。');return}journeyThreads=Demo.threads;journeyMessagesKnown=true;opsData=Demo.ops
 journeyDealerId=id;journeyStory()
 panel(displayedName(id),'<div id="story-place"></div>','story-layer',data.dealers.find(x=>x.id===id).region+'  ·  经销商合作记录')
 story.hidden=false;story.classList.remove('hidden');$('story-place').append(story)
 closeHook=()=>{story.hidden=true;detailSlot.append(story)}
 extendStory()
}
function extendStory(){
 const id=journeyDealerId,d=data.dealers.find(d=>d.id===id)
 if(!d)return
 const s=Demo.approved(id),inbox=data.intents.filter(i=>i.dealer===id),log=node('section',undefined,'record-log')
 $('extra-log')?.remove()
 log.id='extra-log'
 log.innerHTML='<h3>采购联系人与合作记录</h3><p>'+esc([(d.contact==='Category buyer (fictional)'?'品类采购（演示）':d.contact)||'采购负责人待补充',d.email,s?'采购已开通（演示）':d.verified?'采购身份已核验（演示）':'采购身份待核验'].filter(Boolean).join(' · '))+'</p>'
 for(const r of inbox)log.append(node('p',(plainIntentNames[r.payload.action]||r.payload.action)+' · '+r.quote.name+' × '+r.quote.quantity+' · '+(r.quote.total_cents===null?'运费待确认':journeyMoney(r.quote.total_cents))+' · '+(r.reviewed?'已答复 '+r.reviewed:((s&&r.payload.action==='activation')?'已开通':'待复核'))))
 for(const o of data.orders.filter(o=>o.dealer===id))log.append(node('p',states[o.state]+' · '+o.quote.name+' × '+o.quote.quantity+' · '+journeyMoney(o.quote.total_cents)))
 const t=Demo.threads.filter(t=>t.dealer===id&&t.messages.length)
 const follow=data.followups.filter(f=>f.dealer===id&&f.state==='scheduled')
 for(const f of follow)log.append(node('p','跟进安排 · '+localDate(f.due)+' · '+(f.kind==='manual_review'?f.detail:followKind[f.kind]||'客户复核')))
 for(const f of data.tasks.filter(t=>t.dealer===id&&t.note))log.append(node('p','处理结果 · '+f.note))
 const active=activeCases().find(a=>a.dealer===id)
 const plan=one('.journey-next h3',story)
 if(plan&&active?.o)plan.textContent=orderContext(active.o)
 else if(plan&&active?.i)plan.textContent=inquiryHint(active.i)
 else if(plan&&!active&&inbox[0]?.reviewed&&!s)plan.textContent='已答复客户，等待确认采购数量及交付条件'
 else if(plan&&!active&&!s&&Demo.state.decisions[id]==='trial')plan.textContent='已开放试销，等待客户提供邮编和首单数量'
 if(t.length){
  const thread=node('details'),list=t.flatMap(t=>t.messages)
  thread.append(node('summary','全部客户消息与答复（'+list.length+'）'))
  for(const m of list)thread.append(node('p',({buyer:'客户',supplier:'供货方',assistant:'演示助手'})[m.author]+' · '+englishQuote(m.body)))
  log.append(thread)
 }
 const row=node('div',undefined,'toolbar')
 if(s)row.append(action('进入采购空间',()=>portal(s.token,true),'primary small'))
 else row.append(action('核验并开通采购',()=>confirmSpace(d),'primary small'))
 if(t.length)row.append(action(t.some(a=>a.pending.length)?'回复客户':'查看对话',()=>messages(id),'btn small'))
 if(inbox.length)row.append(action(inbox.some(a=>!a.reviewed&&!(s&&a.payload.action==='activation'))?'处理客户申请':'查看申请记录',()=>{closeLayer();pickDealer(id,'followups');$('task-filter').value='selected';renderTasks()},'btn small'))
 if(pendingTrial()?.id===id)row.append(action('查看试销建议',()=>{closeLayer();navigateStudio('operations');selectCase('trial')},'btn small'))
 log.append(row);$('journey-content').append(log)
 layer.querySelector('h2').textContent=displayedName(id)
 const sub=one('.modal-head p',layer)
 if(sub)sub.textContent=d.region+' · 经销商合作记录'
 if(active){
  const step=one('.journey-next button',story)
  if(step){
   step.textContent=active.o?'处理这笔订单':active.i?'处理申请':active.type==='trial'?'核对试销条件':'回复这条消息'
   step.onclick=()=>{closeLayer();navigateStudio('operations');selectCase(active.id)}
  }
 }
 const note=one('.journey-note',story)
 if(note)note.textContent='本机演示 · 邀请、消息与订单均为样例，未向外部发送。'
}
story.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#extra-log')&&layer.open)closeLayer()},true)
function confirmSpace(d){
 panel('开通数字经营空间','<p>'+esc(clean(d.name))+' 将可以获取经销价格、销售资料，申请采购和中性代发。</p><label class="check-me"><input type="checkbox" id="v-identity">模拟核验企业身份与采购授权</label><label class="check-me"><input type="checkbox" id="v-terms">模拟确认经销价、配送及客户保护条款</label><div class="form-foot"><button class="btn" id="back-story">返回档案</button><button class="primary" disabled id="activate">确认开通</button></div>','', '仅本机演示，不授予任何真实权限')
 for(const e of layer.querySelectorAll('input'))e.onchange=()=>{$('activate').disabled=!$('v-identity').checked||!$('v-terms').checked}
 $('back-story').onclick=()=>showStory(d.id)
 $('activate').onclick=async()=>{const s=await post('dealers/'+d.id+'/activate',{identity_verified:true,terms_approved:true});await refresh();portal(s.token,true)}
}
function portal(token,space=false,sku=''){
 const url='/dealer.html?'+(space?'space':'offer')+'='+encodeURIComponent(token)+'&sku='+encodeURIComponent(sku)
 panel(space?'数字经营空间':'经销商合作卡片','<iframe title="Dealer Direct" src="'+url+'"></iframe>','portal-modal','Dealer Direct · 英文演示')
 one('.modal-head',layer).insertBefore(Object.assign(document.createElement('a'),{className:'btn small',href:url,target:'_blank',rel:'noopener',textContent:'独立打开'}),$('preview-close'))
 closeHook=()=>{one('iframe',layer)?.remove();refresh().then(()=>{if(studioPage==='conversations')loadConversations();if(studioPage==='commerce')loadCommerce()})}
}
function mailPreview(id){
 const o=data.offers.find(x=>x.id===id)
 if(!o)return
 panel('英文合作邀请','<iframe title="邮件预览" sandbox="allow-scripts"></iframe>','portal-modal mail-modal',displayedName(o.dealer)+' · 尚未发出')
 const frame=one('iframe',layer)
 frame.srcdoc=Demo.mail(o).replace('</body>',"<script>document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();parent.postMessage({type:a.dataset.optout?'optout':'card',sku:a.dataset.previewSku},'*')})<\/script></body>")
 const onmessage=e=>{if(e.source!==frame.contentWindow)return;if(e.data?.type==='card')portal(o.token,false,e.data.sku);if(e.data?.type==='optout')panel('停止邀请','<p>这是供应商的邮件预览。经销商可以在合作卡片底部确认退订。</p>')}
 addEventListener('message',onmessage);closeHook=()=>removeEventListener('message',onmessage)
}
function mailEditor(id){
 const o=data.offers.find(x=>x.id===id),d=data.dealers.find(x=>x.id===o.dealer)
 panel('编辑英文合作邀请','<form id="edit-mail"><p class="explain">收件方　'+esc(clean(d.name))+' · '+esc(d.email||'邮箱待核验')+'</p><label class="form-label">邮件主题<input name="subject" value="'+esc(o.subject)+'" required maxlength="180"></label><label class="form-label">合作标题<input name="headline" value="'+esc(o.proposal.headline)+'" required maxlength="180"></label><label class="form-label">结合客户品类介绍新机会<textarea name="copy" maxlength="1500" required>'+esc(o.proposal.rationale)+'</textarea></label><strong>邀请中的商品</strong>'+data.inventory.map(x=>'<label class="check-me"><input type="checkbox" name="sku" value="'+esc(x.id)+'" '+(o.proposal.skus.includes(x.id)?'checked':'')+'>'+esc(x.name)+' · '+x.stock+' 箱</label>').join('')+'<p class="explain" id="mail-warning">修改只影响本机演示邮件和合作卡片。</p><div class="form-foot"><button type="button" class="btn" id="to-story">合作档案</button><button class="primary">保存并预览</button></div></form>','wizard','Agentive Mail · '+clean(d.name))
 $('to-story').onclick=()=>showStory(d.id)
 $('edit-mail').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);const skus=f.getAll('sku')
  if(!skus.length||!f.get('subject').trim()||!f.get('headline').trim()||!f.get('copy').trim()){$('mail-warning').textContent='请完善邮件并至少选择一种商品。';return}
  Demo.read();const x=Demo.find(Demo.data.offers,id);x.subject=f.get('subject').trim();Object.assign(x.proposal,{headline:f.get('headline'),rationale:f.get('copy'),skus})
  const t=Demo.find(Demo.threads,id);if(t)t.headline=x.proposal.headline
  Demo.save('更新了专属邀请草稿',d.id);await refresh();mailPreview(id)
 }
}
function paintLibrary(){
 if(studioPage==='distribution')supplyDesk.render()
 const lib=$('card-library');if(!data||!lib)return
 lib.className='mail-library'
 const first=one('.library-card',lib)
 if(first) for(const [i,card] of Array.from(lib.children).entries()){
  const o=data.offers[i],d=data.dealers.find(q=>q.id===o.dealer),enabled=o.state==='published'&&o.expires>Demo.now()
  const actions=node('div',undefined,'toolbar')
  card.className='mail-entry'
  card.innerHTML='<div class="recipient"><i class="avatar shade'+(i%4)+'">'+esc(d.name[0])+'</i><div><strong>'+esc(clean(d.name))+'</strong><small>'+esc(d.email||'采购邮箱待核验')+'</small></div><span class="trade-state '+(enabled?'active':'')+'">'+(enabled?o.mail_state==='exported'?'已导出 · 未发送':'邀请页已发布 · 未发送':o.state==='published'?'已过期':states[o.state])+'</span></div><div class="mail-copy"><small>新品合作邀请　/　'+esc(o.proposal.skus.join(' · ').toUpperCase())+'</small><h3>'+esc(o.subject)+'</h3><p>'+esc(o.proposal.rationale)+'</p></div>'
  if(enabled)actions.append(action('邮件预览',()=>mailPreview(o.id),'primary small'),action('体验合作卡片',()=>portal(o.token),'btn small'),action('导出草稿',async()=>{
   const r=await fetch('/api/admin/offers/'+o.id+'/export',{method:'POST',body:'{}'})
   if(!r.ok){msg((await r.json()).error,true);return}
   const file=document.createElement('a');file.href=URL.createObjectURL(await r.blob());file.download='invitation-'+o.id+'.eml';file.click()
   setTimeout(()=>URL.revokeObjectURL(file.href),2000);await refresh();msg('已导出邮件草稿，没有发送。')
  },'btn small'))
  if(o.state!=='revoked')actions.append(action('编辑邀请',()=>mailEditor(o.id),'btn small'))
  actions.append(action(o.state==='draft'?'审核与发布':'查看合作档案',()=>o.state==='draft'?pickDealer(d.id):showStory(d.id),'text-action'))
  card.append(actions)
 }
 if(first&&studioPage==='cards')buildMailDesk(lib)
 const detail=$('dealer-detail')
 if(selected&&detail&&detail.children[1]&&!$('story-link')){
  const b=action('查看完整合作记录',()=>showStory(selected),'btn small');b.id='story-link';detail.children[1].after(b)
 }
 for(const [n,x] of Array.from($('orders').children).entries())if(data.orders[n]&&!one('.order-name',x))x.prepend(node('strong',displayedName(data.orders[n].dealer),'order-name'))
 paintTaskNames()
 const link=data.offers.find(o=>o.state==='published'&&o.expires>Demo.now())
 one('.portal-link').href=link?'/dealer.html?offer='+link.token:'/dealer.html'
 if(studioPage!=='operations')$('alerts').classList.toggle('unseen',!!notices().length)
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(!a)return
 const h=a.getAttribute('href')
 if(h.startsWith('blob:')||h.startsWith('/dealer.html')||h.startsWith('/store.html')||h.startsWith('#'))return
 e.preventDefault()
 if(h.startsWith('/api/admin/offers/')&&h.endsWith('/preview'))mailPreview(h.split('/')[4])
 else if(/^\/[sc]\//.test(h))portal(h.slice(3),h.startsWith('/s/'))
 else msg('演示资料不会打开外部网站。')
},true)
addEventListener('popstate',()=>{closeLayer();navigateStudio(pageLabels[location.hash.slice(1)]?location.hash.slice(1):'operations')})
addEventListener('storage',e=>{if(e.key==='jbr.local.v3'&&!layer.open&&!busy){Demo.read();if(studioPage==='cards'&&letterMode==='card'&&one('.mail-surface iframe')){mailDirty=true;return}refresh().then(()=>{if(studioPage==='conversations')loadConversations();if(studioPage==='commerce')loadCommerce()})}})
$('notice').onclick=hideMsg
one('[data-page="system"]').insertAdjacentHTML('afterbegin','<button id="own-settings" class="btn">企业资料与经营授权</button>')
$('own-settings').onclick=projectMenu
one('[data-page="territory"] .territory-header p').textContent='开发半径用于选定城市。实际配送须按邮编核算，开通采购不代表已成交。'
one('.territory-map-foot span').textContent='示意图按直线距离绘制。演示运费支持邮编前缀 335、336、337、346。'
one('.nav-label').textContent='日常工作'
one('.ops-home-banner').addEventListener('click',()=>workLog())
one('.ops-home-banner strong').textContent='AI 工作安排'
one('.ops-home-banner b').textContent='查看计划'
const scheduleNote=node('div',undefined,'plan-explainer')
toolbar.after(scheduleNote)
function narrative(){
 const p=Demo.state.project
 const coverage=Demo.map.zones.filter(z=>z.inside&&z.state==='running')
 const unsupported=data.dealers.filter(d=>!d.suppressed&&(!d.email||!d.contact))
 const pending=notices()
 const opts=[['目前进展','已核对 '+data.inventory.length+' 种库存商品，整理出 '+coverage.length+' 个计划开发城市。'+(data.offers.filter(o=>o.state==='published').length)+' 个合作邀请页在演示中开放，未对外发信。'],['下一步',pending.length?'优先处理「'+pending[0][0]+'」。核对客户要求后，再确认供货与配送方案。':'复核企业经营品类，向有合作意愿的经销商准备下一批选品。'],['需要核验',unsupported.length?unsupported.length+' 家客户尚缺采购联系人或邮箱，不能直接发信。':'发信前仍需确认真实身份和沟通权限。'],['经营授权',(p&&!p.allow?'未授权自动整理资料与起草邀请。':'可以整理客户资料并准备草稿。')+(Demo.ops.policy.state==='paused'?'已暂停跟进安排。':'可安排内部跟进。')+'发信、改价、开通采购及发货需另行确认。演示不会在后台执行。']]
 scheduleNote.innerHTML=opts.map(([k,v])=>'<div><strong>'+k+'</strong><span>'+esc(v)+'</span></div>').join('')
 scheduleNote.append(action('查看经营授权',projectMenu),action('查看所需决策',notifications))
}
$('task-filter').addEventListener('change',()=>paintTaskNames())
function paintTaskNames(){
 const list=[...data.intents,...data.tasks].filter(i=>$('task-filter').value!=='selected'||!selected||i.dealer===selected)
 for(const [i,x] of Array.from($('tasks').children).entries()){
 const r=list[i];if(r&&!one('.text-action',x)&&x.classList.contains('entry'))x.prepend(action(displayedName(r.dealer)+' · 合作记录',()=>showStory(r.dealer)))}
}



// Keep selection, list and map synchronized. Counts above the map cover the full warehouse.
function visibleZones(){
 const f=$('territory-filter').value
 return territoryZones().filter(z=>f==='inside'?territoryIn(z):f==='outside'?!territoryIn(z):f==='active'?!!z.active_count:true)
}
$('territory-filter').onchange=()=>{territoryZoom=1;renderTerritory()}
const geoFilter=$('territory-filter').parentElement
one('.territory-buttons').prepend(geoFilter)
one('.territory-panel-title').append(action('重置区域筛选',()=>{$('territory-filter').value='all';renderTerritory()}))
one('.network-art').replaceChildren()
const oldHero=one('.overview-hero'),overview=one('[data-page="overview"]')
const summaryNav=node('div',undefined,'summary-links')
summaryNav.append(one('.ops-home-banner'),one('.territory-home-banner'))
$('stats').after(summaryNav)
$('seed').textContent='查看示例企业'
$('seed').className='btn'
one('.page-heading',overview).append($('seed'))
oldHero.remove()
one('.research-hero h2').remove()
one('.research-hero p').remove()
one('.research-hero .eyebrow').remove()
one('[data-page="research"] .pilot-tag').textContent='仅使用已核验的资料'
one('.territory-home-icon').innerHTML=icon('territory',24)
$('research-provider').onclick=()=>{
 panel('手动核对客户资料','<p>演示未接入官网检索。你可以从客户网站复制经营品类原文，连同来源网址一起审核。系统仅在已核验的资料中匹配试点石材品类。</p><button id="manual-import" class="primary">添加公开资料</button>')
 $('manual-import').onclick=()=>{closeLayer();one('.research-import').open=true;$('research-url').focus()}
}
function projectSwitch(p){
 Demo.read()
 const saved=Demo.state.projects||[]
 if(!p.id)p.id=Demo.uid()
 Demo.state.projects=[p,...saved.filter(x=>x.id!==p.id)]
 Demo.state.project=p
 Object.assign(Demo.ops.policy,{goal:p.goal,state:p.schedule?'running':'paused'})
 Demo.plan();Demo.save('已在本机保存经营项目与授权');profileLabel()
}
function listProjects(){
 panel('切换经营项目','<div id="projects-menu" class="menu-list"></div><p class="explain">经营目标与授权分别保存。所有演示项目共用坦帕样例仓库和经销商记录。</p><button class="primary" id="add-another">新建经营项目</button>')
 for(const p of Demo.state.projects||[])$('projects-menu').append(action(p.company+' · '+p.goal,async()=>{projectSwitch(p);openPage('operations');await refresh()}))
 $('add-another').onclick=()=>wizard({})
}


// The first view follows the outstanding business record, not the fixture's default dealer.
Object.assign(symbols,{
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 back:'M15 5l-7 7 7 7',forward:'M9 5l7 7-7 7',
 filter:'M3 6h18M6 12h12m-9 6h6',
 file:'M6 3h8l5 5v13H5V3h1M14 3v6h5M9 13h6m-6 4h5',
 shield:'M12 2L4 6v6q0 6 8 10 8-4 8-10V6ZM8 12l3 3 5-6',
 sort:'M6 4v16m-3-3 3 3 3-3M18 20V4m-3 3 3-3 3 3',
 location:'M12 2v3m0 14v3M2 12h3m14 0h3M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4'
})
const marketName='坦帕湾本地分销'
const ledger=one('#trade-home')
let caseKey='',caseSignature='',areaSelected='',areaManual=false,ledgerView='partners',mailSelection='',letterMode='mail'
const selectedCity=id=>Demo.map.zones.find(z=>z.dealers.some(d=>d.id===id))
const amount=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n)
const shortDate=ts=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(ts*1000)
const englishQuote=t=>String(t||'').replace(/^Demo inquiry: /i,'').replace(/^\w/,c=>c.toUpperCase())
const activeOffer=id=>data.offers.find(o=>o.dealer===id&&o.expires>Demo.now()&&o.state==='published')
const toolbarClock=node('span',undefined,'market-time')
topTools.prepend(toolbarClock)
function setClock(){
 const local=new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/New_York'})
 toolbarClock.innerHTML=icon('clock',15)+' 坦帕 '+local
}
setClock();setInterval(setClock,30000)
one('.heading-title').innerHTML='<h1>我的生意</h1><button id="project-menu">'+icon('pin',16)+'<span>'+marketName+'</span>'+icon('down',14)+'</button>'
$('project-menu').onclick=()=>Demo.state.project?listProjects():projectMenu()
$('start-project').innerHTML=icon('add',17)+'新建项目'
$('state-show').className='btn'
one('.heading-actions').insertBefore(action('经营授权',projectMenu,'btn auth-options'),$('start-project'))
one('.auth-options').innerHTML=icon('shield',16)+'经营授权'
one('.portal-link').innerHTML=icon('earth',16)+'经销商视角'
one('.sidebar .identity small').textContent='商业智能体 AI'
one('.sidebar .identity').onclick=()=>navigateStudio('operations')
one('.sidebar .identity').style.cursor='pointer'
const listTabs=node('div',undefined,'record-tabs')
listTabs.innerHTML='<div class="tabs-core" role="group" aria-label="经营记录类型"></div><div id="list-controls"></div>'
const records=node('section',undefined,'ledger')
const notes=one('.activity'),orderTable=node('section',undefined,'queue-orders')
ledger.append(records)
records.append(listTabs,deals,stocks,orderTable,notes)
const filters=node('div',undefined,'ledger-filters')
const statusChoice=node('select')
statusChoice.setAttribute('aria-label','筛选合作阶段')
for(const [key,name] of [['all','全部阶段'],...tradeStages])statusChoice.add(new Option(name,key))
statusChoice.onchange=()=>{tradeFilter=statusChoice.value;renderTradeHome()}
const filterBox=node('label',undefined,'status-filter');filterBox.innerHTML=icon('filter',16);filterBox.append(statusChoice)
filters.append(one('.company-query'),filterBox)
$('list-controls').append(filters)
const recordGroups={partners:deals,stock:stocks,orders:orderTable,events:notes}
function switchLedger(key){
 ledgerView=key
 for(const [id,p] of Object.entries(recordGroups)){
  p.hidden=key!==id
  $('tab-'+id).setAttribute('aria-pressed',String(id===key))
 }
 filters.hidden=key!=='partners'
 $('ledger-alt').hidden=key==='partners'
 if(key!=='partners')$('ledger-alt').textContent={stock:'管理商品库存',orders:'全部订单',events:'查看经营计划'}[key]
}
for(const [id,title] of [['partners','经销商'],['stock','可售商品'],['orders','订单履约'],['events','经营动态']]){
 const b=action('',()=>switchLedger(id),'ledger-tab')
 b.id='tab-'+id;b.innerHTML=title+'<span></span>';one('.tabs-core').append(b)
}
const alt=action('',()=>ledgerView==='events'?workLog():navigateStudio(ledgerView),'text-action')
alt.id='ledger-alt';$('list-controls').append(alt)
switchLedger('partners')
one('.company-head').innerHTML='<span>经销商</span><span>所在城市</span><span>合作阶段</span><span>最新进展</span><span>下一步</span><span></span>'
const restoreFollower=id=>{selected=id;render();navigateStudio('followups');$('task-filter').value='selected';renderTasks();paintTaskNames()}
function openCity(z){
 markets.showWarehouse()
 $('territory-filter').value='all'
 territoryHub=z.hub;territorySelected=z.id;territoryRadius=null;territoryZoom=1
 navigateStudio('territory')
}
function paintMap(dealerId){
 const area=$('market-lens'),city=selectedCity(dealerId)
 const marks=[['Clearwater',198,116],['St. Petersburg',273,212],['Tampa',351,124],['Lakeland',564,83]]
 const areas=Demo.map.zones.filter(z=>z.hub===Demo.map.hubs[0].id&&marks.some(([n])=>n===z.name))
 const focused=(areaManual&&areas.find(z=>z.name===areaSelected))||areas.find(z=>z.id===city?.id)||areas.find(z=>z.name==='Tampa')
 if(!focused)return
 areaSelected=focused.name
 const px=x=>(x-102)*100/536,py=y=>(y+51)*100/383
 const [,cx,cy]=marks.find(([n])=>n===areaSelected)
 const mapView='<svg class="market-line" viewBox="102 -51 536 383" preserveAspectRatio="none" aria-hidden="true"><path d="M351 124L'+cx+' '+cy+'" stroke-width="3.8" stroke="white" fill="none"/><path d="M351 124L'+cx+' '+cy+'" stroke-width="2.4" stroke="#155643" stroke-dasharray="6 3" fill="none"/></svg>'
 area.innerHTML='<div class="map-cap">坦帕湾 · 仓库示意图</div><button class="enlarge" id="all-market" title="打开仓库与配送" aria-label="打开仓库与配送">'+icon('expand',18)+'</button>'+mapView
 for(const [n,x,y] of marks){
  const z=areas.find(q=>q.name===n);if(!z)continue
  const point=action('',()=>{
   if(focused.name===n){openCity(z);return}
   areaManual=true;areaSelected=n;paintMap(dealerId)
  },'geo-point '+(n==='Tampa'?'warehouse-point':'')+(areaSelected===n?' current':''))
  point.style.left=px(x)+'%';point.style.top=py(y)+'%'
  point.innerHTML=(n==='Tampa'?'<b>'+icon('warehouse',21)+'</b>':'<b></b>')+'<span>'+esc(n)+'</span>'
  point.setAttribute('aria-pressed',String(focused.name===n));point.title='查看 '+n+' 区域'
  area.append(point)
 }
 $('all-market').onclick=()=>openCity(focused)
 const about=action('',()=>openCity(focused),'map-footnote')
 about.innerHTML=icon('location',17)+'<span><strong>'+esc(areaSelected)+'</strong>'+(focused.distance_km?'距坦帕仓 '+focused.distance_km+' km':'仓库所在地')+'</span><i></i><span>'+focused.candidate_count+' 家经销商</span>'+icon('forward',15)
 area.append(about)
}
function activeCases(){
 const items=[],g=pendingTrial()
 for(const t of Demo.threads.filter(t=>t.available)){
  for(const parent of t.pending){
   const m=t.messages.find(x=>x.id===parent)
   if(!m)continue
   const isTrial=g?.id===t.dealer&&m.id==='ops-ui-message-1'
   items.push({type:isTrial?'trial':'reply',id:isTrial?'trial':m.id,ts:m.created,dealer:t.dealer,t,m})
  }
 }
 for(const i of data.intents.filter(i=>!i.reviewed&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))))items.push({type:'intent',id:i.id,dealer:i.dealer,ts:i.created,i})
 for(const o of data.orders.filter(o=>['requested','reserved','shipped'].includes(o.state)))items.push({type:'order',id:o.id,dealer:o.dealer,ts:o.created,o})
 return items.sort((a,b)=>b.ts-a.ts)
}
function selectCase(key){caseKey=key;areaManual=false;caseSignature='';paintCase()}
function paintCase(){
 const p=findStock('coping'),list=activeCases()
 const k=list.findIndex(i=>i.id===caseKey),i=k<0?0:k
 const item=list[i]||{id:'clear',type:'clear',dealer:data.orders[0]?.dealer}
 const signature=JSON.stringify([item,p,list.map(x=>x.id),Demo.state.decisions[item.dealer],Demo.state.events[0]])
 if(signature===caseSignature)return
 if(caseKey!==item.id)areaManual=false
 caseKey=item.id;caseSignature=signature
 const j=item.dealer,d=data.dealers.find(x=>x.id===j),o=item.o,r=item.i,offer=activeOffer(j)
 const full=displayedName(j),isTrial=item.type==='trial',done=item.type==='clear'
 const unit=selectedCity(j)
 const title=done?'暂无待确认的客户请求':isTrial?'Gulf Patio 想零库存试销泳池压顶石':r?full+' · '+(plainIntentNames[r.payload.action]||'合作申请'):o?full+' · '+states[o.state]:full+' 的消息待回复'
 const quote=item.m?englishQuote(item.m.body):r?.payload.question||''
 const hint=done?'可查看已签收订单，安排经销商回访。':isTrial?'原邀请只含铺路砖和地砖。建议补充压顶石，收到邮编后再确认代发条件。':o?orderContext(o):r?inquiryHint(r):Demo.state.decisions[j]==='trial'?'压顶石已加入合作卡片，尚未回复客户。请确认首批数量、收货邮编和代发要求。':'核对供货条件后，编辑英文回复。'
 const f=$('trade-focus'),q=o?.quote||r?.quote
 f.classList.toggle('has-quote',!!q)
 const specs=q?[['商品',journeyProductName(q)],['数量',q.quantity+' 箱'],['含运费估算',q.total_cents===null?'待核算':journeyMoney(q.total_cents)],['邮编',q.zip]]:isTrial||item.m?.id==='ops-ui-message-1'?[['坦帕仓可售',p.stock+' 箱'],['经销价 / 箱',amount(p.cost)],['包装','4 件 / 箱'],['当地运费','待确认']]:[['可售品类',data.inventory.filter(x=>x.stock).length+' 款'],['跟进经销商',data.dealers.filter(d=>!d.suppressed).length+' 家'],['已开通采购',data.metrics.active_spaces+' 家'],['模拟签收',data.metrics.delivered_orders+' 单']]
 f.innerHTML='<div class="case-meta"><span class="priority '+(done?'clear':'')+'"><i></i>'+(done?'已处理':isTrial?'待你决策':o?o.fulfillment_mode?'中性代发':'经销采购':'待处理')+'</span><span class="case-place">'+(done?'坦帕海外仓':icon('pin',14)+esc(unit?.name||d?.region))+'</span><div class="case-pages">'+(list.length>1?'<button aria-label="上一条" id="case-prev">'+icon('back',15)+'</button><span>'+(i+1)+' / '+list.length+'</span><button aria-label="下一条" id="case-next">'+icon('forward',15)+'</button>':(item.ts?shortDate(item.ts):''))+'</div></div><h2>'+esc(title)+'</h2>'+(quote?'<blockquote lang="en">“'+esc(quote)+'”</blockquote>':'')+'<div class="case-specs">'+specs.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div><div class="insight">'+icon('sparkle',18)+'<span>'+esc(hint)+'</span></div><div class="case-controls"></div><div id="case-response"></div>'
 if(list.length>1){$('case-prev').onclick=()=>selectCase(list[(i+list.length-1)%list.length].id);$('case-next').onclick=()=>selectCase(list[(i+1)%list.length].id)}
 const buttons=one('.case-controls',f)
 if(done)buttons.append(action('查看经营计划',()=>workLog(),'primary'),action('安排回访',()=>navigateStudio('followups'),'btn'))
 else{
  if(isTrial){
   const accept=action('同意试销',()=>prepareResponse(item,true),'primary')
   accept.disabled=!p.stock||!offer;accept.id='decide'
   buttons.append(accept,action('先询问条件',()=>prepareResponse(item,false),'btn'))
  }else if(item.m)buttons.append(action('起草回复',()=>prepareResponse(item,false),'primary'),action('完整对话',()=>messages(j),'btn'))
  else if(r){
   if(r.payload.action==='activation')buttons.append(action('核验并开通',()=>confirmSpace(d),'primary'))
   else buttons.append(action(r.payload.action==='quote'?'核对并报价':'答复申请',()=>prepareResponse(item,false),'primary'))
   buttons.append(action('跟进记录',()=>restoreFollower(j),'btn'))
  }else{
   const primary=action(({requested:'核对并预留',reserved:'登记发货',shipped:'核对签收'})[o.state],()=>prepareOrder(o),'primary')
   primary.disabled=o.state==='requested'&&findStock(o.quote.sku).stock<o.quote.quantity
   buttons.append(primary,action('订单详情',()=>navigateStudio(o.fulfillment_mode?'commerce':'orders'),'btn'))
  }
  buttons.append(action('合作档案',()=>showStory(j)))
 }
 paintMap(j)
}
function prepareResponse(item,allow){
 const holder=$('case-response')
 if(holder.dataset.choice===String(allow)){holder.replaceChildren();delete holder.dataset.choice;return}
 const o=Demo.find(data.offers,item.i?.offer||item.t.id),p=findStock('coping')
 const name=displayedName(item.dealer)
 const updated=allow||Demo.state.decisions[item.dealer]==='trial'
 const text=item.i?inquiryDraft(item.i):item.m.id==='ops-ui-message-1'?(updated?'We can offer limestone pool coping by the case from our Tampa warehouse. Each case contains four pieces at '+amount(p.cost)+' per case, before freight. Could you share the delivery ZIP and your expected first order quantity? We’ll confirm neutral shipping terms before you commit.':'Thanks for asking about pool coping. Could you share your delivery ZIP, expected first order quantity and any packaging requirements? We’ll check local delivery and confirm whether we can ship directly to your customers.'):'Thank you for your note. Could you confirm the product, quantity and delivery ZIP? We’ll check availability and follow up with the terms.'
 const dest=item.i?'申请记录':item.m.channel==='email'?'邮件草稿':'合作卡片'
 holder.dataset.choice=String(allow)
 holder.innerHTML='<form id="response-form"><div><strong>'+esc(name)+' · '+dest+'</strong><button id="cancel-case" type="button" class="icon-btn" aria-label="取消编辑">'+icon('close',17)+'</button></div><textarea maxlength="2400" required aria-label="英文回复"></textarea><label class="check-me"><input type="checkbox" required>'+ (allow?'同意将压顶石加入邀请，确认这份回复。采购和代发另行审批。':'已核对内容，同意将回复保存到'+dest+'。')+'</label><div><small>仅本机演示，不对外发送</small><button class="primary">'+(allow?'更新邀请并回复':'确认回复')+'</button></div><div class="reply-error" role="status"></div></form>'
 const box=one('textarea',holder)
 box.value=text;box.focus()
 $('cancel-case').onclick=()=>{holder.replaceChildren();delete holder.dataset.choice}
 $('response-form').onsubmit=async e=>{
  e.preventDefault();const button=one('button.primary',holder)
  if(!box.value.trim()||item.i?.payload.action==='question'&&box.value.trim()===text.trim()){one('.reply-error',holder).textContent='请填写对客户问题的答复。';return}
  button.disabled=true
  try{
   Demo.read()
   if(item.i){
    const latest=Demo.find(Demo.data.intents,item.id),available=Demo.find(Demo.data.inventory,item.i.quote.sku),seen=findStock(item.i.quote.sku)
    if(!latest||latest.reviewed||available?.cost!==seen?.cost||available?.stock!==seen?.stock)throw Error('申请或库存已更新，请刷新后再核对。')
    await post('intents/'+item.id+'/reply',{reply:box.value.trim(),approved:true})
    await refresh()
    const confirm=node('div',undefined,'done-strip')
    confirm.append(node('strong','已回复 '+name),node('span','仅本机演示 · 未预留库存'),action('查看合作记录',()=>showStory(item.dealer)))
    $('case-response')?.append(confirm)
    return
   }
   const record=Demo.find(Demo.data.offers,o.id)
   if(!Demo.find(Demo.threads,item.t.id)?.pending.includes(item.m.id)||record.state!=='published')throw Error('合作进展已变化，请刷新后再处理。')
   if(allow){
    const product=Demo.find(Demo.data.inventory,'coping')
    if(!product.stock||product.cost!==p.cost)throw Error('库存或价格已变化，请重新核对。')
    if(!record.proposal.skus.includes('coping'))record.proposal.skus.unshift('coping')
    record.subject='Pool coping by the case for '+name;record.proposal.headline='Offer pool coping without stocking it first'
    record.proposal.rationale='Your patio customers can now explore limestone coping alongside paving and tile. Check the delivered price by ZIP. Direct shipping is subject to account approval.'
    Demo.find(Demo.threads,record.id).headline=record.proposal.headline
    Demo.state.decisions[item.dealer]='trial';Demo.save('已将泳池压顶石加入试销邀请',item.dealer)
   }
   await post('conversations/'+item.t.id+'/reply',{parent:item.m.id,body:box.value.trim(),approved:true,request_id:researchId()})
   Demo.read();const x=Demo.data.dealers.find(d=>d.id===item.dealer)
   if(x&&!Demo.approved(x.id))x.stage='engaged'
   Demo.save();await refresh()
   const confirm=node('div',undefined,'done-strip')
   confirm.append(node('strong',allow?'已开放试销并保存卡片答复':'答复已保存'),node('span','本机演示 · 未发送邮件'),action('查看合作卡片',()=>portal(o.token,false,allow?'coping':'')))
   $('case-response')?.append(confirm)
  }catch(err){button.disabled=false;one('.reply-error',holder).textContent=err.message}
 }
}
function ledgerRows(items,filtered,goods){
 const byStage={prospect:'待核验',talk:'洽谈中',invite:'已备邀请',active:'已开通',order:'已合作'}
 $('nav-cards').textContent=data.offers.filter(o=>o.state==='draft').length||''
 $('nav-tasks').textContent=data.tasks.filter(t=>t.state==='pending').length||''
 one('#project-menu span').textContent=Demo.state.project?.company||marketName
 statusChoice.value=tradeFilter
 for(const [key,n] of [['partners',items.length],['stock',goods.length],['orders',data.orders.length],['events',timeline().length]])one('#tab-'+key+' span').textContent=n
 for(const [n,b] of Array.from($('trade-list').querySelectorAll('.trade-dealer-row')).entries()){
  const x=filtered[n],d=x.d,name=clean(d.name),o=x.order
  const z=selectedCity(d.id),unread=Demo.threads.find(t=>t.dealer===d.id&&t.pending.length)
  let note=x.desc,next='核验资料',status=byStage[x.stage]
  if(o){note=journeyProductName(o.quote)+' × '+o.quote.quantity+' 箱 · '+states[o.state].replace('模拟','');next=({delivered:'跟进补货',requested:'确认库存',reserved:'安排发货',shipped:'跟踪配送'})[o.state]||'查看订单'}
  else if(x.stage==='prospect'){note=d.evidence.some(e=>e.verified)?'已核对经营品类':'尚未核验主营品类';next=d.evidence.some(e=>e.verified)?'准备选品':'核验资料'}
  else if(x.stage==='invite'){note=x.offer?.state==='draft'?'待审核邀请内容':'已生成邀请页，邮件未发出';next=x.offer?.state==='draft'?'审核邀请':'确认触达方式'}
  else if(x.stage==='active'){note='采购权限已开通';next='确认首单'}
  else if(x.stage==='talk'){note='已保存答复，等待客户确认';next='跟进客户'}
  if(Demo.state.decisions[d.id]==='trial'&&!o){note='已加入压顶石，等待客户确认';next='确认配送条件'}
  if(unread){const m=unread.messages.find(m=>m.id===unread.pending[0]);note=m?.id==='ops-ui-message-1'?'咨询压顶石按单代发':m?.body||'客户发来新消息';next=pendingTrial()?.id===d.id?'确认试销条件':'回复客户'}
  const request=data.intents.find(r=>r.dealer===d.id&&!r.reviewed&&!(r.payload.action==='activation'&&Demo.approved(d.id)))
  if(!request&&!unread&&!o&&data.intents.some(i=>i.dealer===d.id&&i.reviewed)){note='已回复客户申请';next='跟进客户'}
  if(request&&!unread){note=plainIntentNames[request.payload.action]||'合作申请';next='审核申请'}
  const avatar=name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  b.innerHTML='<strong><i class="avatar shade'+(data.dealers.indexOf(d)%4)+'">'+esc(avatar)+'</i>'+esc(name)+'</strong><span>'+esc(z?.name||d.region)+'</span><span class="trade-state '+x.stage+'"><i></i>'+esc(status)+'</span><small title="'+esc(note)+'">'+esc(note)+'</small><span class="row-next">'+esc(next)+'</span>'+icon('forward',15)
  b.removeAttribute('aria-pressed')
 }
 orderTable.replaceChildren()
 if(!data.orders.length)orderTable.textContent='暂无订单。'
 for(const o of data.orders){
  const b=action('',()=>{if(['requested','reserved','shipped'].includes(o.state)){selectCase(o.id);hero.scrollIntoView({block:'center'})}else showStory(o.dealer)},'fulfill-row')
  b.innerHTML='<strong>'+esc(displayedName(o.dealer))+'</strong><span>'+esc(journeyProductName(o.quote))+' × '+o.quote.quantity+' 箱</span><span>'+esc(o.fulfillment_mode?'中性代发':'经销采购')+'</span><span>'+journeyMoney(o.quote.total_cents)+'</span><span>'+esc(states[o.state])+'</span>'+icon('forward',15)
  orderTable.append(b)
 }
 $('event-list').replaceChildren(...timeline().map(feedItem))
}


let mailDirty=false
function onMailNavigation(name){
 if(name!=='territory')markets.leave()
 if(!data)return
 if(name==='cards'){
  if(!one('.mail-desk')){renderLibrary();paintLibrary()}
 }else if(one('.mail-desk')){
  $('card-library').replaceChildren();$('card-library').className='mail-library'
  letterMode='mail'
  if(mailDirty){mailDirty=false;refresh()}
 }
}
function buildMailDesk(lib){
 const cards=Array.from(lib.children)
 lib.className='mail-desk'
 const rail=node('aside',undefined,'mail-rail'),read=node('section',undefined,'mail-read')
 lib.replaceChildren(rail,read)
 const quick=node('input');quick.type='search';quick.placeholder='搜索公司或邮件主题';quick.setAttribute('aria-label',quick.placeholder)
 const recipients=node('div',undefined,'recipients')
 const mask=node('select');mask.setAttribute('aria-label','筛选邀请')
 for(const [value,s] of [['all','全部邀请'],['draft','待审核'],['published','已发布邀请页'],['revoked','已撤销']])mask.add(new Option(s,value))
 rail.append(quick,mask,recipients)
 function list(){
  recipients.replaceChildren()
  const visible=data.offers.filter(o=>(mask.value==='all'||o.state===mask.value)&&(displayedName(o.dealer)+' '+o.subject).toLowerCase().includes(quick.value.toLowerCase().trim()))
  if(!visible.length){read.replaceChildren(node('p','没有匹配的合作邀请。','muted'));return}
  if(!visible.some(o=>o.id===mailSelection))mailSelection=visible[0].id
  for(const o of visible){
   const b=action('',()=>{mailSelection=o.id;letterMode='mail';list()},'mail-line')
   b.setAttribute('aria-pressed',String(o.id===mailSelection))
   b.innerHTML='<strong>'+esc(displayedName(o.dealer))+'</strong><span>'+esc(o.subject)+'</span><small>'+esc(o.state==='published'?'邀请页已发布':states[o.state])+' · '+o.proposal.skus.length+' 款商品</small>'
   recipients.append(b)
  }
  display()
 }
 function display(){
  const i=data.offers.findIndex(o=>o.id===mailSelection),o=data.offers[i],d=Demo.find(data.dealers,o.dealer)
  if(!o)return
  const ready=o.state==='published'&&o.expires>Demo.now()
  const card=cards[i]
  const header=node('div',undefined,'mail-info')
  header.innerHTML='<div><b>'+esc(displayedName(o.dealer))+'</b><span>'+esc(d.email||'采购邮箱未核验')+'</span></div><h2>'+esc(o.subject)+'</h2>'
  const menu=node('div',undefined,'mail-menu'),surface=node('div',undefined,'mail-surface')
  const stages=[['mail','英文邮件'],['card','经销商卡片'],['terms','商品与条件']]
  if(!ready&&letterMode==='card')letterMode='mail'
  stages.forEach(([k,label])=>{
   if(k==='card'&&!ready)return
   const b=action(label,()=>{letterMode=k;display()},'ledger-tab');b.setAttribute('aria-pressed',String(k===letterMode));menu.append(b)
  })
  const badge=one('.trade-state',card).cloneNode(true);menu.append(badge)
  if(letterMode==='card'){
   const space=node('iframe');space.title='经销商合作卡片';space.src='/dealer.html?offer='+o.token;surface.append(space)
  }else if(letterMode==='mail'){
   const preview=node('iframe')
   preview.title='英文合作邀请';preview.setAttribute('sandbox','allow-same-origin')
   preview.onload=()=>{
    for(const a of preview.contentDocument?.querySelectorAll('a')||[]){
     a.onclick=e=>{e.preventDefault();if(a.dataset.optout){msg('退订需由经销商在邀请页确认。');return}
      if(!ready){msg('审核并发布邀请页后才可打开。');return}
      portal(o.token,false,a.dataset.previewSku||'')}
    }
   }
   preview.srcdoc=Demo.mail(o)
   surface.append(preview)
  }else{
   const body=node('div',undefined,'terms-view')
   body.innerHTML='<h3>坦帕仓 · 按箱供货</h3><p>邀请页按邮编估算运费。最终交付条件和中性包装需双方确认。</p>'
   for(const id of o.proposal.skus){
    const p=findStock(id);if(!p)continue
    body.append(action(p.name+'   ·   '+p.stock+' 箱   ·   '+amount(p.cost)+' / 箱',()=>stockPanel(p),'terms-row'))
   }
   surface.append(body)
  }
  const actions=one('.toolbar',card)
  read.replaceChildren(header,actions||card.savedActions,menu,surface)
  if(actions)card.savedActions=actions
 }
 quick.oninput=list;mask.onchange=list;list()
}


// An inquiry carries the dealer's original estimate. Never silently recompute an edited price.
function inquiryDraft(r){
 const q=r.quote,sku=findStock(q.sku),unit=q.quantity===1?'case':'cases'
 const request=q.quantity+' '+unit+' of '+q.name+' to ZIP '+q.zip
 if(!sku||sku.stock<q.quantity||Math.round(sku.cost*100)*q.quantity!==q.goods_cents)
  return 'Thank you for your interest in '+request+'. We need to recheck the available quantity and trade price before confirming a quote. What delivery date do you have in mind?'
 if(r.payload.action==='sample')return 'Thanks for your interest in a sample of '+q.name+'. Could you confirm the finish and size you would like to review? We’ll check sample availability and shipping to '+q.zip+' before you commit.'
 if(r.payload.action==='question')return 'Thank you for asking about '+q.name+'. '
 if(q.total_cents===null)return 'Thanks for your inquiry about '+request+'. We need to check freight for your area. Could you confirm the delivery site type and whether you have unloading equipment?'
 return 'For '+request+', the estimated delivered cost is '+journeyMoney(q.total_cents)+' ('+journeyMoney(q.goods_cents)+' for the stone and '+journeyMoney(q.freight_cents)+' for freight), before tax. Please confirm your delivery date and unloading requirements so we can verify final availability and freight.'
}
function inquiryHint(r){
 const q=r.quote,sku=findStock(q.sku)
 if(!sku||sku.stock<q.quantity||Math.round(sku.cost*100)*q.quantity!==q.goods_cents)return '申请时的供货条件已经变化。请先复核库存和价格，再答复客户。'
 if(r.payload.action==='activation')return '先核验采购人身份及经销条款。开通采购后才可申请中性代发。'
 if(r.payload.action==='sample')return '核对客户想看的规格和表面处理，再确认样品库存与邮费。'
 if(r.payload.action==='question')return '请根据客户原话补全英文答复。'
 if(q.total_cents===null)return '邮编超出演示配送范围。仅提供货价，运费需要单独核实。'
 return '货款 '+journeyMoney(q.goods_cents)+'，预计运费 '+journeyMoney(q.freight_cents)+'。答复会保存在经销商的申请记录中，库存暂不预留。'
}


function orderRef(o){
 return o.id==='territory-fixture-order'?'DEMO-01':o.id.slice(-8).toUpperCase()
}
function orderContext(o){
 const q=o.quote, stock=findStock(q.sku), delivery=Demo.state.db['/api/admin/commerce'].fulfillments.find(r=>r.order_id===o.id)
 const lead=(delivery?'中性代发 · '+delivery.reference:'经销商采购')+' · #'+orderRef(o)
 if(o.state==='requested')return lead+'。仓库可售 '+stock.stock+' 箱，'+(stock.stock>=q.quantity?'预留后剩余 '+(stock.stock-q.quantity)+' 箱。':'库存不足，请联系客户调整数量。')
 if(o.state==='reserved')return lead+'。已预留 '+q.quantity+' 箱。'+(delivery?'核对中性包装，登记承运商和物流单号。':'请确认已安排仓库出货。')
 return lead+'。'+(delivery?.tracking?delivery.carrier+' · '+delivery.tracking+'。':'')+'核对签收凭证后再确认收货。'
}
function prepareOrder(o){
 const root=$('case-response'),q=o.quote
 const ship=o.state==='reserved'&&o.fulfillment_mode
 const [op,label]=({requested:['reserve','预留库存'],reserved:['ship','登记发货'],shipped:['deliver','确认签收']})[o.state]
 if(one('#response-form',root)){root.replaceChildren();return}
 root.innerHTML='<form id="response-form"><div><strong>'+esc(label)+' · #'+esc(orderRef(o))+'</strong><button class="icon-btn" id="cancel-case" type="button" aria-label="取消编辑">'+icon('close',17)+'</button></div><div class="order-check"><span>商品小计　'+journeyMoney(q.goods_cents)+'</span><span>预估运费　'+journeyMoney(q.freight_cents)+'</span></div>'+(ship?'<label class="form-label">模拟承运商<input required maxlength="72" name="carrier" autocomplete="off"></label><label class="form-label">模拟物流单号<input required maxlength="76" name="tracking" autocomplete="off"></label>':'')+'<label class="check-me"><input required type="checkbox">已核对'+esc(({reserve:'余量、价格及配送条件',ship:'出库与包装信息',deliver:'收货记录'})[op])+'，确认'+label+'。</label><div><small>仅本机演示，不调用仓库</small><button class="primary">确认'+(op==='deliver'?'签收':label)+'</button></div><div class="reply-error" role="status"></div></form>'
 $('cancel-case').onclick=()=>root.replaceChildren()
 const form=$('response-form')
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=one('button.primary',form)
  button.disabled=true
  try{
   Demo.read()
   const latest=Demo.find(Demo.data.orders,o.id)
   if(!latest||latest.state!==o.state)throw Error('订单状态有变化，请刷新后重新核对。')
   if(op==='reserve'&&Demo.find(Demo.data.inventory,q.sku)?.stock!==findStock(q.sku)?.stock)throw Error('可售库存已变化，请刷新后重新核对。')
   if(ship)await post('commerce/orders/'+o.id+'/dispatch',{carrier:form.elements.carrier.value.trim(),tracking:form.elements.tracking.value.trim(),approved:true})
   else await post('orders/'+o.id,{action:op})
   await refresh();msg('订单 #'+orderRef(o)+' 已完成模拟'+label+'。')
  }catch(err){button.disabled=false;one('.reply-error',form).textContent=err.message}
 }
}


addEventListener('pageshow',e=>{if(e.persisted){closeLayer();Demo.read();refresh()}})
