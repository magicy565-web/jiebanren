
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
hero.className='brief';hero.setAttribute('aria-label','经营简报与区域市场')
hero.innerHTML='<button class="bay" aria-label="查看坦帕湾区域市场" data-local="territory"><span>'+icon('pin',15)+'坦帕湾 · 市场示意图</span></button><div id="trade-focus"></div>'
one('.bay').onclick=()=>navigateStudio('territory')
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
   projectSwitch(p);openPage('operations');await refresh();msg('已保存经营目标。商品和客户仍是坦帕演示记录。')
  }
 }
 render()
}
function pendingTrial(){
 const g=data.dealers.find(d=>d.name.startsWith('Gulf Patio'))
 return g&&!g.suppressed&&!Demo.approved(g.id)&&!data.offers.some(o=>o.dealer===g.id&&o.state==='published'&&o.proposal.skus.includes('coping'))&&Demo.threads.some(t=>t.dealer===g.id&&t.available&&t.pending.includes('ops-ui-message-1'))&&!Demo.state.decisions[g.id]?g:null
}
function notices(){
 const list=[],g=pendingTrial()
 if(g)list.push(['确认 Gulf Patio 的按单代发条件',()=>decision(g)])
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
function decision(d){
 const p=findStock('coping')
 panel('Gulf Patio 的代发咨询','<blockquote>“Can we sell pool coping without stock?”</blockquote><p>客户希望按单销售泳池压顶石。原邀请只有铺路砖和地砖，采购负责人尚未核验。</p><div class="intro-note">'+icon('warehouse',22)+'<div><strong>坦帕仓 · '+p.stock+' 箱可售</strong><p>石灰岩泳池压顶石 · 4 件/箱 · $'+p.cost.toFixed(2)+'/箱</p></div></div><p>建议把压顶石加入专属邀请，允许对方测算按单供货成本。正式代发前仍需核对配送邮编、身份和合作条件。</p><div class="form-foot"><button class="btn" id="discuss">先回复客户</button><button id="allow" class="primary" '+(p.stock<1?'disabled':'')+'>同意试销并更新邀请</button></div>','', '经营建议 · 本机演示')
 $('discuss').onclick=()=>messages(d.id)
 $('allow').onclick=async()=>{
  Demo.read();const o=Demo.data.offers.find(o=>o.dealer===d.id&&o.state==='published')
  if(!o){openPage('cards');return}
  if(!o.proposal.skus.includes('coping'))o.proposal.skus.unshift('coping')
  o.subject='Pool coping by the case for Gulf Patio';o.proposal.headline='Offer pool coping without stocking it first'
  o.proposal.rationale='Your patio customers can now explore limestone coping alongside paving and tile. Check the delivered price by ZIP. Direct shipping is subject to account approval.'
  Demo.find(Demo.threads,o.id).headline=o.proposal.headline
  Demo.state.decisions[d.id]='trial';Demo.save('已将压顶石加入合作邀请，等待回复',d.id)
  await refresh();closeLayer();mailEditor(o.id)
 }
}
function messages(id){closeLayer();conversationSelected=Demo.threads.find(t=>t.dealer===id&&t.pending.length)?.id||Demo.threads.find(t=>t.dealer===id)?.id;navigateStudio('conversations')}
const findStock=id=>data.inventory.find(p=>p.id===id)
function timeline(){
 const events=Demo.state.events.map(e=>['check',e.label,e.dealer?displayedName(e.dealer):'本机演示记录',()=>e.dealer?showStory(e.dealer):openPage('overview')])
 const gulf=data.dealers[1],tampa=data.dealers[0],count=Demo.map.zones.filter(z=>z.inside&&z.state==='running').length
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
 const count=notices().length,g=pendingTrial(),coping=findStock('coping')
 $('alerts').classList.toggle('unseen',!!count)
 const live=Demo.ops.policy.state==='running';narrative()
 $('state-show').innerHTML='<i class="'+(live?'':'off')+'"></i>'+(live?'AI 经营中':'已暂停安排')+'<span>· 演示</span>'
 const focus=$('trade-focus')
 const info=g?'Gulf Patio 询问能否不囤货就销售泳池压顶石。坦帕仓还有 '+coping.stock+' 箱可售，是否支持按单代发？':count?notices()[0][0]+'。请核对需求与供货条件。':'目前有 '+items.length+' 家经销商在跟进，'+data.metrics.active_spaces+' 家已开通采购。下一步可以复核合作记录和补货需求。'
 focus.innerHTML='<div class="brief-label">'+icon('sparkle',19)+' AI 经营简报</div><h2>'+(count?'有 <em>'+count+'</em> 件事需要你决定':'合作进展已更新')+'</h2><p>'+esc(info)+'</p><div class="brief-foot"><button class="primary" id="decide">'+(count?'查看并决定':'查看合作进展')+'</button><button class="ghost" id="next-work">查看经营计划</button></div>'
 $('decide').onclick=()=>count?(count===1?notices()[0][1]():notifications()):deals.scrollIntoView()
 $('next-work').onclick=()=>workLog()
 $('event-list').replaceChildren(...timeline().slice(0,3).map(feedItem))
 const max=Math.max(...goods.map(p=>p.stock))
 const grid=$('trade-stock-grid')
 for(const [n,b] of Array.from(grid.querySelectorAll('.trade-product')).entries()){
  const x=goods[n],name=journeyProductName(x)
  b.innerHTML='<span><strong>'+esc(name)+'</strong><small>'+esc(x.id.toUpperCase())+'</small></span><span class="avail"><strong>'+x.stock+' <small>箱</small></strong><span class="scale"><i style="width:'+x.stock/max*100+'%"></i></span></span><strong>$'+x.cost.toFixed(2)+'</strong>'
  b.tabIndex=0;b.setAttribute('role','button');b.onclick=()=>stockPanel(x);b.onkeydown=e=>{if(e.key==='Enter')b.click()}
 }
 for(const [n,b] of Array.from($('trade-list').querySelectorAll('.trade-dealer-row')).entries()){
  const x=filtered[n],name=clean(x.d.name),line=x.desc.startsWith('Demo inquiry')?'咨询泳池压顶石按单代发':x.desc
  b.innerHTML='<strong><i class="avatar shade'+(data.dealers.indexOf(x.d)%4)+'">'+esc(name[0])+'</i>'+esc(name)+'</strong><span>'+esc(x.d.region)+'</span><span class="trade-state '+x.stage+'">'+esc(({prospect:'待了解',talk:'正在沟通',invite:'合作邀请',active:'可以采购',order:x.status})[x.stage])+'</span><small>'+esc(line)+'</small><span class="detail-text">查看详情</span>'
 }
 if(!story.hidden)extendStory()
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
 tradeFilter='all';tradeQuery='';search.value=''
 tradeSelect(id)
 panel(displayedName(id),'<div id="story-place"></div>','story-layer','数字经营空间 · 合作档案')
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
 log.innerHTML='<h3>采购联系人与合作记录</h3><p>'+esc([d.contact||'采购负责人待补充',d.email,d.verified?'身份及条款已核验（演示）':'采购身份待核验'].filter(Boolean).join(' · '))+'</p>'
 for(const r of inbox)log.append(node('p',(plainIntentNames[r.payload.action]||r.payload.action)+' · '+r.quote.name+' × '+r.quote.quantity+' · '+(r.quote.total_cents===null?'运费待确认':journeyMoney(r.quote.total_cents))+' · '+(r.reviewed||((s&&r.payload.action==='activation')?'已开通':'待复核'))))
 for(const o of data.orders.filter(o=>o.dealer===id))log.append(node('p',states[o.state]+' · '+o.quote.name+' × '+o.quote.quantity+' · '+journeyMoney(o.quote.total_cents)))
 const t=Demo.threads.filter(t=>t.dealer===id&&t.messages.length)
 const follow=data.followups.filter(f=>f.dealer===id&&f.state==='scheduled')
 for(const f of follow)log.append(node('p','跟进安排 · '+localDate(f.due)+' · '+(f.kind==='manual_review'?f.detail:followKind[f.kind]||'客户复核')))
 for(const f of data.tasks.filter(t=>t.dealer===id&&t.note))log.append(node('p','处理结果 · '+f.note))
 if(t.length){
  const thread=node('details'),list=t.flatMap(t=>t.messages)
  thread.append(node('summary','全部客户消息与答复（'+list.length+'）'))
  for(const m of list)thread.append(node('p',({buyer:'客户',supplier:'供货方',assistant:'演示助手'})[m.author]+' · '+m.body))
  log.append(thread)
 }
 const row=node('div',undefined,'toolbar')
 if(s)row.append(action('进入采购空间',()=>portal(s.token,true),'primary small'))
 else row.append(action('核验并开通采购',()=>confirmSpace(d),'primary small'))
 if(t.length)row.append(action('回复客户',()=>messages(id),'btn small'))
 if(inbox.length)row.append(action('处理客户申请',()=>{closeLayer();pickDealer(id,'followups');$('task-filter').value='selected';renderTasks()},'btn small'))
 if(pendingTrial()?.id===id)row.append(action('查看试销建议',()=>decision(d),'btn small'))
 log.append(row);$('journey-content').append(log)
 layer.querySelector('h2').textContent=displayedName(id)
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
 const detail=$('dealer-detail')
 if(selected&&detail&&detail.children[1]&&!$('story-link')){
  const b=action('查看完整合作记录',()=>showStory(selected),'btn small');b.id='story-link';detail.children[1].after(b)
 }
 for(const [n,x] of Array.from($('orders').children).entries())if(data.orders[n])x.prepend(node('strong',displayedName(data.orders[n].dealer),'order-name'))
 paintTaskNames()
 const link=data.offers.find(o=>o.state==='published'&&o.expires>Demo.now())
 one('.portal-link').href=link?'/dealer.html?offer='+link.token:'/dealer.html'
 if(studioPage!=='operations')$('alerts').classList.toggle('unseen',!!notices().length)
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(!a)return
 const h=a.getAttribute('href')
 if(h.startsWith('blob:')||h.startsWith('/dealer.html')||h.startsWith('#'))return
 e.preventDefault()
 if(h.startsWith('/api/admin/offers/')&&h.endsWith('/preview'))mailPreview(h.split('/')[4])
 else if(/^\/[sc]\//.test(h))portal(h.slice(3),h.startsWith('/s/'))
 else msg('演示资料不会打开外部网站。')
},true)
addEventListener('popstate',()=>{closeLayer();navigateStudio(pageLabels[location.hash.slice(1)]?location.hash.slice(1):'operations')})
addEventListener('storage',e=>{if(e.key==='jbr.local.v3'&&!layer.open&&!busy){Demo.read();refresh().then(()=>{if(studioPage==='conversations')loadConversations();if(studioPage==='commerce')loadCommerce()})}})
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

