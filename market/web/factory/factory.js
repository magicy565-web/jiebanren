'use strict';
(()=>{
const $=s=>document.querySelector(s),main=$('#main'),dlg=$('dialog'),sheet=$('#sheet'),G=Goods,L=TradeLedger
const demo=Array.isArray(window.FACTORY_EXAMPLES),base='/factory-assets/',esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={hall:'M3 10h18M4 10v10h16V10M2 10l2-7h16l2 7a3.3 3.3 0 01-6.6 0 3.4 3.4 0 01-6.8 0A3.3 3.3 0 012 10M9 20v-5h6v5',mine:'M4 6h16a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2M8 6V3h8v3M2 11q10 5 20 0M12 12v3',goods:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',messages:'M21 11.5c0 5-4 9-9 9a10 10 0 01-4-.8L3 21l1.3-5A9 9 0 1121 11.5ZM8 10h8M8 14h5',ai:'M5 6h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V8q0-2 2-2M12 6V2M8 11v2M16 11v2M10 16h4M1 11v4M23 11v4',search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0ZM16 16l5 5',save:'M6 3h12a1 1 0 011 1v17l-7-4.5L5 21V4a1 1 0 011-1Z',factory:'M3 21V4h4v8l7-4v5l7-4v12ZM7 17h1m3 0h1m3 0h1',down:'M6 9l6 6 6-6',close:'M6 6l12 12M18 6L6 18',clock:'M21.5 12a9.5 9.5 0 11-19 0 9.5 9.5 0 0119 0ZM12 6v6l4 2',plus:'M5 12h14M12 5v14',check:'M4 12l5 5L20 6',pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0Zm-5 0a3 3 0 11-6 0 3 3 0 016 0Z'}
const ic=(k,n=19)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const navs={hall:'生意大厅',mine:'我的生意',goods:'我的供货',messages:'消息',ai:'接班人 AI'},labels={submitted:'待确认',accepted:'合作中',declined:'未通过',withdrawn:'已撤回',draft:'草稿'}
const btn=(a,t,id='',cls='act',extra='')=>'<button type="button" data-a="'+a+'" data-id="'+esc(id)+'" class="'+cls+'" '+extra+'>'+t+'</button>'
const sel=(name,list,v,label)=>'<span class="select"><select aria-label="'+label+'" name="'+name+'">'+list.map(x=>{const [val,txt]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(val)+'" '+(val===v?'selected':'')+'>'+esc(txt)+'</option>'}).join('')+'</select>'+ic('down',16)+'</span>'
const field=(n,label,v='',extra='',type='text')=>'<label>'+label+'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>'
const facts=pairs=>'<div class="facts">'+pairs.map(([k,v])=>'<div><small>'+k+'</small>'+esc(v||'待协商')+'</div>').join('')+'</div>'
const promptBox=t=>'<div class="hint">'+esc(t)+'</div>',foot=t=>'<div class="actions">'+t+'</div>'
const empty=(head,note,cta='',ico='mine')=>'<div class="box empty"><div class="avatar">'+ic(ico,25)+'</div><h3>'+head+'</h3><div>'+note+'</div>'+cta+'</div>'
const date=d=>new Date(d).toLocaleDateString('zh-CN')
let view='hall',session={},rows=[],apps=[],store,key,query='',cat='',country='',sort='default',saved=false,mineTab='',page=1,job=null,upload=null,timer,reqNo=0
function local(){
 key=demo?'jbr.factory.sandbox.2':'jbr.factory.user.'+(session.user?.id||'guest')
 store=JSON.parse(localStorage.getItem(key)||'null')||{saved:[],drafts:{},read:[],applications:[],profile:'',templates:[]}
 if(demo)apps=store.applications
}
function persist(){localStorage.setItem(key,JSON.stringify(store))}
function toast(t){const el=$('#notice');el.hidden=false;el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3500)}
function fail(e){const l=dlg.open?$('#problem'):null;if(l){l.textContent=e.message;l.scrollIntoView({block:'center'})}else toast(e.message)}
function show(title,html){sheet.innerHTML='<div class="line modalhead"><h2 id="dialogTitle">'+esc(title)+'</h2>'+btn('close',ic('close'),'', 'close','aria-label="关闭"')+'</div><div id="problem" role="alert" class="error"></div><div class="modalbody stack">'+html+'</div>';if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function close(){dlg.close()}
function go(target){close();if(location.hash==='#'+target)render();else location.hash=target}
const operator=()=>session.user?.role==='operator'&&!session.user.moderator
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
async function load(){
 let seq=++reqNo
 if(demo)rows=window.FACTORY_EXAMPLES
 else{
 const found=[];let p=1,resp
 do{resp=await api('/opportunities?kind=rfq&page='+p++);found.push(...resp.items)}while(found.length<resp.total&&resp.items.length&&p<=1000)
 const list=operator()?(await api('/my/applications')).items:[]
 if(seq!==reqNo)return
 rows=Array.from(new Map(found.map(r=>[r.id,r])).values());apps=list
 }
 render()
}
function bar(){
 const n=apps.filter(unread).length
 $('nav').innerHTML=Object.entries(navs).map(([k,v])=>btn('go',ic(k)+v+(k==='messages'&&n?'<i>'+n+'</i>':''),k,k===view?'on':'',k===view?'aria-current="page"':'')).join('')
 $('#account').innerHTML=(demo?btn('preview','示例体验','','test'):operator()?'<span class="test">'+Number(session.user.credits)+' 测试积分</span>':'')+btn('profile','<span>'+ic('factory')+'</span><em>'+esc(demo?(store.profile||'工厂端'):session.user?.name||'登录 / 注册')+'</em>'+ic('down',15),'','user','aria-label="工厂账户"')
}
function render(){
 view=location.hash.slice(1);if(!Object.hasOwn(navs,view))view='hall'
 document.title=navs[view]+' · 接班人';bar()
 if(view==='hall'){
 main.innerHTML='<div class="hero"><h1>生意大厅</h1><p>发现全球正在招募供货商的生意</p><form class="search" id="search">'+ic('search',21)+'<input aria-label="搜索生意" name="q" type="search" placeholder="搜索生意、商品或目标市场" value="'+esc(query)+'"><button class="act">搜索</button></form></div><div id="filters" class="filter"></div><div id="result"></div>'
 listing()
 }else if(!demo&&!operator()&&view!=='ai')main.innerHTML=empty('进入工厂账户','请使用经营者账号查看自己的供货记录。',btn('profile','账户管理'))
 else if(view==='mine')mine()
 else if(view==='goods')goods()
 else if(view==='messages')messages()
 else assistant()
}
function filterRows(){
 const a=rows.filter(o=>(!cat||o.industry===cat)&&(!country||o.country===country)&&(!saved||starred(o.id))&&[o.title,o.summary,o.need,o.industry,o.mode,o.country,o.city].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 if(sort==='ending')a.sort((x,y)=>days(x)-days(y))
 if(sort==='saved')a.sort((x,y)=>Number(starred(y.id))-Number(starred(x.id)))
 return a
}
const days=o=>demo?o.days:Math.max(0,Math.ceil((Date.parse(o.expires_at)-Date.now())/86400000))
const cover=o=>o.cover!=null?base+o.cover+'.webp':base+'port.webp'
const flag=o=>demo?'<img width="20" height="14" alt="" src="'+base+'flag'+o.id+'.svg">':ic('pin',15)
function listing(){
 const industries=[...new Set(rows.map(r=>r.industry))],regions=[...new Set(rows.map(r=>r.country))]
 const filters=$('#filters'),scroll=filters.querySelector('.tabs')?.scrollLeft||0
 filters.innerHTML='<div class="tabs">'+['',...industries].map(x=>btn('cat',esc(x||'全部行业'),x,'pill '+(cat===x?'on':''))).join('')+'</div><div class="flex">'+sel('country',[['','全部市场'],...regions],country,'目标市场')+sel('sort',[['default',demo?'默认排序':'最新发布'],['ending','即将截止'],['saved','收藏优先']],sort,'排序')+btn('saved',ic('save',17)+'已收藏','','saved '+(saved?'on':''),'aria-pressed="'+saved+'"')+'</div>'
 filters.querySelector('.tabs').scrollLeft=scroll
 const a=filterRows(),size=12;page=Math.min(page,Math.max(1,Math.ceil(a.length/size)))
 $('#result').innerHTML=a.length?'<div class="grid">'+a.slice((page-1)*size,page*size).map(card).join('')+'</div>'+(a.length>size?'<div class="flex pages">'+btn('page','上一页',page-1,'act second',page===1?'disabled':'')+page+' / '+Math.ceil(a.length/size)+btn('page','下一页',page+1,'act second',page*size>=a.length?'disabled':'')+'</div>':'')+'<div class="counter">共 '+a.length+' 门生意'+(demo?' · 示例资料，仅保存在此浏览器':' · 发布方提供资料，合作前请核实')+'</div>':empty(!rows.length?'暂无招募中的生意':saved?'没有符合条件的收藏':'暂时没有匹配的生意',!rows.length?'审核通过的采购需求会出现在这里。':'试试其他商品、行业或市场。',rows.length?btn('reset','查看全部'):btn('reload','刷新'),'search')
}
function card(o){
 const liked=starred(o.id)
 return '<article class="card"><div class="photo">'+btn('detail','<img src="'+cover(o)+'" alt="" class="cover">',o.id,'cover','aria-label="查看'+esc(o.title)+'"')+'<span class="country">'+flag(o)+'<span class="trunc">'+esc(o.country)+' · '+esc(o.city||'全境')+'</span></span>'+btn('star',ic('save',18),o.id,'heart '+(liked?'liked':''),'aria-label="'+(liked?'取消收藏':'收藏')+esc(o.title)+'" aria-pressed="'+liked+'"')+'</div><div class="body"><div class="line"><h2>'+btn('detail',esc(o.title),o.id,'')+'</h2><span class="badge">招募中</span></div><div class="demand"><b>需要</b><span class="trunc">'+esc(o.need||o.summary)+'</span></div><div class="tags">'+[o.mode,o.quantity].filter(Boolean).map(x=>'<span class="tag">'+esc(x)+'</span>').join('')+'</div><div class="foot"><span class="muted">'+ic('clock',16)+'剩余 '+days(o)+' 天</span>'+btn('detail','查看生意',o.id)+'</div></div></article>'
}
function title(t,more=''){return '<div class="line titlebar"><h1>'+t+'</h1>'+more+'</div>'}
function sources(){const db=demo?L.read():null;return [...store.templates,...(db?db.items.filter(a=>L.visible(db,a)).map(a=>({product:a.name,price:(a.price/100).toFixed(2),currency:'USD',unit:a.unit,moq:a.moq,days:a.days??'',spec:a.spec,desc:a.wh+' · 可供 '+G.available(db,a)+a.unit,sku:a.sku})):[])]}
async function detail(id){
 job=demo?lookup(id):await api('/opportunities/'+Number(id))
 const o=job;if(!o)throw Error('生意已下架或不存在')
 const a=appFor(id)
 const access=demo||o.unlocked 
 const tail=a?btn('record','查看我的申请',id):!demo&&!operator()?btn('profile',session.user?'切换账户':'登录后参与'):access?btn('join',store.drafts[id]?'继续填写供货方案':'加入生意，我能供货',id):btn('unlock','解锁供货条件 · '+o.credit_cost+' 积分',id)
 show(o.title,'<img class="panelimg" src="'+cover(o)+'" alt=""><div class="line"><span class="flex">'+flag(o)+esc(o.country)+' · '+esc(o.city)+'</span><span class="badge">'+(demo?'示例 · ':'')+(o.active?'招募中':'已结束')+'</span></div><p>'+esc(o.summary)+'</p>'+facts([['需要供货',o.need||o.industry],['合作方式',o.mode],['采购计划',o.quantity],['交付地点',o.delivery],...(demo?[['目标客户',o.buyers],['已有资源',o.resources]]:[['发布方',o.publisher],['采购预算',o.budget?o.currency+' '+o.budget:'']])])+
 (access?'<h3>供货条件</h3><p class="pre">'+esc(o.details)+'</p>'+(demo?'':'<p class="pre">联系渠道　'+esc(o.contact)+'<br>资料来源　'+esc(o.evidence)+'</p>'):promptBox('解锁后可查看详细要求、联系方式和资料来源。每门生意仅扣一次测试积分。'))+
 '<div id="checks"></div>'+foot(btn('check',ic('ai')+'供货检查',id,'textbtn')+(o.active||a?tail:'')))
}
async function check(){
 const o=job,box=$('#checks');if(!box)return
 if(!demo&&!session.user){box.innerHTML=promptBox('请先登录，再查看供货检查。');box.scrollIntoView({block:'center'});return}
 const list=demo?{checks:[o.question||o.details,'核对样品费用、运费与目的地的交付责任。']}:await api('/opportunities/'+o.id+'/analysis','POST',{model:false})
 box.innerHTML='<div class="hint"><b>规则检查 · 待核实</b><ul>'+[...list.checks,...(list.next_steps||[])].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+(session.ai_available?btn('model','使用已配置的 AI 分析',o.id,'textbtn'):'')+'</div>';box.scrollIntoView({block:'center'})
}
function offerFields(d={}){
 return '<div class="formgrid">'+field('product','供货商品',d.product,'required maxlength="90" class="item"')+field('spec','规格 / 型号',d.spec,'maxlength="120"')+field('price','供货单价',d.price,'min="0.01" max="99999999" step=".01" required','number')+'<label>币种'+sel('currency',['USD','CNY','EUR','GBP','JPY','AUD'],d.currency||'USD','币种')+'</label>'+field('unit','计价单位',d.unit,'placeholder="件、套、平方米" required maxlength="12"')+field('moq','起订量',d.moq,'required min="1" max="99999999"','number')+field('capacity','月产能（同上单位）',d.capacity,'min="1" max="999999999" required','number')+field('days','备货天数',d.days,'required min="0" max="3650"','number')+'</div><div class="flex chips">'+[['sample','可提供样品'],['custom','支持定制'],['packing','可定制包装']].map(([k,t])=>'<label class="check"><input type="checkbox" name="'+k+'" '+(d[k]?'checked':'')+'>'+t+'</label>').join('')+'</div>'
}
function join(d=store.drafts[job.id]||{}){
 const all=sources()
 show('加入生意，提供货源','<div class="line"><h3>'+esc(job.title)+'</h3>'+btn('importOffer','导入目录','','textbtn')+'</div><small>供货要求　'+esc(job.details||job.summary)+'</small><form id="offer" class="stack">'+(all.length?'<label>从我的供货中选择'+sel('pick',[['','手动填写'],...all.map((x,i)=>[String(i),x.product+' · '+(x.desc||x.spec||x.currency+' '+x.price)])],'','选择已有商品')+'</label>':'')+field('factory','工厂名称',d.factory||store.profile,'required maxlength="80"')+'<div class="stack" id="specs">'+offerFields(d)+'</div><label>补充说明<textarea name="note" maxlength="600" placeholder="可说明报价条件、包装、运费或样品安排">'+esc(d.note)+'</textarea></label>'+foot(btn('draft','保存草稿','','textbtn')+'<button class="act">核对供货方案</button>')+'</form>')
}
const values=f=>Object.fromEntries(Array.from(new FormData(f),([k,v])=>[k,typeof v==='string'?v.trim():v]))
function message(d){return ['供货工厂　'+d.factory,'商品　'+d.product+' '+d.spec,'供货单价　'+d.currency+' '+d.price+' / '+d.unit,'起订量　'+d.moq+' '+d.unit,'月产能　'+d.capacity+' '+d.unit,'备货期　'+d.days+' 天','支持　'+([d.sample&&'样品',d.custom&&'定制',d.packing&&'定制包装'].filter(Boolean).join('、')||'待协商'),d.note].filter(Boolean).join('\n')}
function review(d){
 if(!d.factory||!d.product||!d.unit)throw Error('请填写工厂、商品及计价单位')
 store.drafts[job.id]=d;persist()
 show('核对供货方案','<h3>'+esc(job.title)+'</h3><div class="facts"><div class="wide pre">'+esc(message(d))+'</div></div>'+promptBox(demo?'示例申请只保存在本机，不会发送给经营者，也不扣积分。':'确认后将把上述资料和账号邮箱提交给发布方，待对方确认。提交后无法修改。')+foot(btn('join','返回修改','','act second')+btn('submit',demo?'提交供货方案（示例）':'提交供货方案')))
}
async function submit(){
 const o=job,d=store.drafts[o.id];if(!d||appFor(o.id))throw Error('请查看已有申请')
 const body=message(d)
 if(demo){store.applications.unshift({id:Date.now(),opportunity_id:o.id,title:o.title,message:body,status:'submitted',updated_at:new Date().toISOString()})}
 else await api('/opportunities/'+o.id+'/apply','POST',{message:body})
 store.profile=d.factory;delete store.drafts[o.id];persist();close();mineTab='';go('mine');await load();toast(demo?'示例申请已保存，等待模拟确认':'已提交，请查看申请状态')
}

function mine(){
 const drafts=Object.entries(store.drafts).filter(([id])=>!appFor(id)).map(([id,d])=>({title:lookup(id)?.title||d.product||'原生意已下架',opportunity_id:+id,status:'draft',message:message(d)}))
 const all=[...apps,...drafts],list=all.filter(a=>!mineTab||a.status===mineTab)
 main.innerHTML=title('我的生意',btn('reload',demo?'刷新记录':'刷新进展','','act second'))+'<div class="tabs chips">'+['','submitted','accepted','draft','withdrawn','declined'].map(k=>btn('mineTab',(labels[k]||'全部')+' '+all.filter(x=>!k||x.status===k).length,k,'pill '+(mineTab===k?'on':''))).join('')+'</div>'+(list.length?'<div class="box">'+list.map(a=>'<div class="row"><img src="'+cover(lookup(a.opportunity_id)||{})+'" alt=""><div><h3>'+esc(a.title)+'</h3><div class="muted">'+(demo?'示例 · ':'')+labels[a.status]+(a.updated_at?' · '+date(a.updated_at):'')+'</div></div><div class="flex">'+(a.status==='draft'?btn('dropDraft','删除草稿',a.opportunity_id,'textbtn')+btn('detail','继续填写',a.opportunity_id):btn('record',a.status==='accepted'?'进入合作空间':'查看申请',a.opportunity_id))+'</div></div>').join('')+'</div>':empty('暂无'+(labels[mineTab]||'参与的')+'生意','在生意大厅找到合适的项目，提交你的供货方案。',btn('go','去生意大厅','hall')))
}
function record(id){
 const a=appFor(id);if(!a)return;mark(a)
 const ok=a.status==='accepted',waiting=a.status==='submitted'
 const follow=ok?(demo?'示例经营者已确认合作。可准备样品和报价，尚无真实订单。':'经营者已确认合作，请按双方商定的条件推进样品与报价。'):waiting?'等待经营者确认，期间可以撤回申请。':a.status==='withdrawn'?'你已撤回这份申请。':'经营者未接受这份申请。'
 show(ok?'合作空间':'供货申请','<div class="line"><h3>'+esc(a.title)+'</h3><span class="badge">'+(demo?'示例 · ':'')+labels[a.status]+'</span></div>'+promptBox(follow)+'<small>最近更新　'+esc(date(a.updated_at))+'</small><div class="pre">'+esc(a.message)+'</div>'+(ok?'<div class="stack"><h3>合作跟进</h3><small>仅保存在本机，不发送给对方</small><form class="stack" id="follow" data-id="'+id+'">'+sel('phase',['准备样品','核对报价','确认交期','等待回复'],aState(id).phase,'当前事项')+'<textarea maxlength="500" name="note" aria-label="跟进记录" placeholder="记录对接进度和下一步">'+esc(aState(id).note)+'</textarea><button class="act">保存跟进</button></form></div>':'')+foot((waiting?btn('withdraw','撤回申请',id,'textbtn'):'')+(waiting&&demo?btn('accept','模拟经营者确认',id,'act second'):'')+btn('detail','查看生意',id)))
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
 main.innerHTML=title('消息',btn('reload','刷新消息','','act second'))+ (apps.length?apps.map(a=>'<div class="box line '+(unread(a)?'unread':'')+'"><div><h3>'+esc(a.title)+'</h3><p class="muted">'+(demo?'示例 · ':'')+'供货申请'+labels[a.status]+' · '+date(a.updated_at)+'</p></div>'+btn('record',unread(a)?'查看新消息':'查看记录',a.opportunity_id,'act second')+'</div>').join(''):empty('暂无供货消息','申请进度和经营者的处理结果会显示在这里。',btn('go','查看生意','hall'),'messages'))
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
 main.innerHTML=title('接班人 AI')+'<div class="box stack"><div class="flex"><div class="avatar">'+ic('ai',24)+'</div><h2>哪些生意适合我的工厂？</h2></div><p class="muted">按产品关键词匹配正在招募的生意，查看每门生意的供货检查。'+(session.ai_available?'可在检查后按需请求模型分析。':'当前使用本地规则，未调用模型。')+'</p><form id="match" class="stack">'+(list.length?sel('matchProduct',[['','选择已有商品'],...list.map((x,i)=>[String(i),x.product])],'','我的商品'):'')+field('words','商品或品类','','placeholder="例如：石灰岩、藤编家具" required maxlength="100"')+'<button class="act">匹配生意</button></form></div><div id="matchResult"></div>'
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
 if(demo)show('工厂资料','<form class="stack" id="profileForm">'+field('factory','工厂名称',store.profile,'required maxlength="80" placeholder="填写后在供货申请中复用"')+'<button class="act">保存名称</button></form>'+btn('go','我的供货','goods','menu')+btn('preview','示例体验说明','','menu')+'<a class="menu" href="/owner.html">原经营工作台</a>')
 else if(session.user)show('我的账户','<h3>'+esc(session.user.name)+'</h3><p>'+esc(session.user.email)+'</p><a href="/" class="menu">经营机会市场与管理后台</a>'+btn('logout','退出登录','','act second'))
 else show(reg?'注册工厂账户':'登录工厂账户','<form class="stack" id="auth" data-register="'+(reg?1:0)+'">'+(reg?field('name','工厂名称','','required maxlength="80"'):'')+field('email','邮箱','','required autocomplete="email"','email')+field('password','密码','','required minlength="10" maxlength="128" autocomplete="'+(reg?'new':'current')+'-password"','password')+'<button class="act">'+(reg?'创建账号':'登录')+'</button></form>'+btn(reg?'profile':'register',reg?'已有账号，登录':'注册工厂账号','','textbtn')+'<a href="/" class="textbtn">发布与审核工作台</a>')
}
function confirmAction(title,body,action,id,label){show(title,promptBox(body)+foot(btn('close','取消','','act second')+btn(action,label,id)))}
async function click(a,id){
 switch(a){
 case 'go':go(id);break
 case 'close':close();break
 case 'reload':await load();toast('已刷新');break
 case 'profile':profile();break
 case 'register':profile(true);break
 case 'logout':await api('/logout','POST');location.reload();break
 case 'preview':show('示例体验',promptBox('此私密前端使用虚构生意和示意图片。收藏、资料、申请与模拟处理结果仅在本浏览器保存，不会对外发送或扣费。')+'<p>在生意大厅查看生意并提交供货方案，在「我的生意」中打开申请，可模拟经营者确认合作。</p>'+foot(btn('close','知道了')));break
 case 'cat':cat=id;page=1;listing();break
 case 'page':page=+id;listing();scrollTo(0,0);break
 case 'saved':saved=!saved;page=1;listing();break
 case 'star':store.saved=starred(id)?store.saved.filter(x=>x!==+id):[...store.saved,+id];persist();listing();toast(starred(id)?'已收藏生意':'已取消收藏');break
 case 'reset':cat=query=country='';saved=false;sort='default';page=1;render();break
 case 'detail':await detail(id);break
 case 'check':await check();break
 case 'model':{const r=await api('/opportunities/'+job.id+'/analysis','POST',{model:true});$('#checks').innerHTML='<div class="hint pre">模型建议\n'+esc(r.summary)+'</div>';break}
 case 'unlock':confirmAction('确认解锁','本次消耗 '+job.credit_cost+' 测试积分，当前余额 '+session.user.credits+'。解锁后可查看联系方式及供货条件。','pay',job.id,'确认解锁');break
 case 'pay':{const r=await api('/opportunities/'+Number(id)+'/unlock','POST',{});session.user=r.user;bar();await detail(id);break}
 case 'join':join();break
 case 'draft':store.drafts[job.id]=values($('#offer'));persist();close();go('mine');toast('已保存草稿');break
 case 'submit':await submit();break
 case 'record':record(id);break
 case 'mineTab':mineTab=id;mine();break
 case 'withdraw':confirmAction('撤回供货申请','撤回后本次申请将关闭，同一生意不能再次提交。','removeApply',id,'确认撤回');break
 case 'removeApply':await transition(id,'withdrawn');break
 case 'accept':if(demo)await transition(id,'accepted');break
 case 'dropDraft':confirmAction('删除本机草稿','删除后无法恢复。','deleteDraft',id,'确认删除');break
 case 'deleteDraft':delete store.drafts[id];persist();close();mine();break
 case 'new':edit(-1);break
 case 'edit':edit(+id);break
 case 'remove':confirmAction('移除供货资料','原货盘和已提交申请不受影响。','delete',id,'确认移除');break
 case 'delete':store.templates.splice(+id,1);persist();close();goods();break
 case 'find':{const t=sources()[id];go('ai');setTimeout(()=>{if($('#match')){$('#match [name=words]').value=t.product;match(t.product)}},40);break}
 case 'importOffer':store.drafts[job.id]=values($('#offer'));persist();importer(true);break
 case 'import':importer();break
 case 'commitImport':{if(!upload)return;const map=new Map(upload.map(x=>[x.code,x]));store.templates=[...upload,...store.templates.filter(x=>!map.has(x.code))];persist();const count=upload.length;upload=null;if($('#importList').dataset.back==='1'){join();$('#offer').insertAdjacentHTML('afterbegin',promptBox('目录已导入，请从我的供货中选择商品。'))}else{close();goods();toast('已导入 '+count+' 件商品')}break}
 case 'template':{const a=document.createElement('a');a.href=URL.createObjectURL(Workbook.write([G.headers]));a.download='工厂供货目录.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);break}
 }}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;b.disabled=true;try{await click(b.dataset.a,b.dataset.id)}catch(err){fail(err)}finally{b.disabled=false}})
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,d=values(f)
 try{
 switch(f.id){
 case 'search':query=d.q;page=1;listing();break
 case 'offer':review(d);break
 case 'match':match(d.words);break
 case 'auth':{const r=await api(f.dataset.register==='1'?'/register':'/login','POST',{...d,role:'operator'});session={...session,...r};local();close();await load();if(operator()&&job&&view==='hall')await detail(job.id);break}
 case 'profileForm':if(!d.factory)throw Error('请输入工厂名称');store.profile=d.factory;persist();close();bar();toast('已保存');break
 case 'follow':store['follow'+f.dataset.id]=d;persist();close();toast('已保存到本机');break
 case 'product':{if(!d.product||!d.unit)throw Error('请填写商品名称和单位');let i=+f.dataset.id;if(i>=0)store.templates[i]={sku:store.templates[i].sku,desc:store.templates[i].desc,code:store.templates[i].code,...d};else store.templates.unshift(d);persist();close();goods();toast('已保存商品');break}
 }
 }catch(err){fail(err)}
})
document.addEventListener('change',e=>{const t=e.target
 if(t.name==='country'||t.name==='sort'){if(t.name==='sort')sort=t.value;else country=t.value;page=1;listing()}
 if(t.name==='pick')$('#specs').innerHTML=offerFields(sources()[t.value])
 if(t.name==='matchProduct')$('#match [name=words]').value=sources()[t.value]?.product||''
 if(t.id==='file'&&t.files.length)importRead(t.files[0])
})
document.addEventListener('input',e=>{if(e.target.name==='q'){query=e.target.value;page=1;listing()}})
dlg.addEventListener('click',e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)close()})
addEventListener('hashchange',()=>{close();render();scrollTo(0,0)})
addEventListener('storage',e=>{if((e.key===key||e.key===L.key)&&!dlg.open){local();render()}})
async function init(){
 try{if(!demo)session=await api('/session');local();await load()}
 catch(e){main.innerHTML=empty('加载失败',esc(e.message),'<a href="" class="act">重新加载</a>')}
}
init()
})()
