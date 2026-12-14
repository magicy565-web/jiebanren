
// Target markets belong to a project. Supply zones stay in the existing warehouse workflow.
const markets=(()=>{
 const page=one('[data-page="territory"]'),head=one('.territory-header',page),tools=one('.territory-buttons',page)
 const warehouse=node('div',undefined,'supply-map'),main=node('div',undefined,'target-map')
 for(const child of Array.from(page.children))if(child!==head)warehouse.append(child)
 const tabs=node('div',undefined,'market-switch')
 tabs.innerHTML='<button id="target-tab">目标地区</button><button id="warehouse-tab">海外仓与配送</button>'
 const add=action('',()=>editor(),'primary')
 add.innerHTML=icon('add',18)+'设置目标地区'
 head.append(add);page.append(tabs,main,warehouse)
 const oldTools=node('div',undefined,'supply-tools')
 oldTools.append(node('strong','仓库周边开发计划'),tools);warehouse.prepend(oldTools)
 one('.territory-map-head h2').textContent='开发半径'
 one('.territory-config summary').innerHTML='手动添加城市和海外仓 <span>使用已知经纬度</span>'
 $('territory-demo').textContent='查看示例仓'
 main.innerHTML='<div class="mp-grid"><section class="mp-scene"><div class="geo-canvas"><canvas aria-label="目标地区地理示意图"></canvas><div class="mp-pins"></div><div class="mp-mapbar"><div><button id="mp-local">当前地区</button><button id="mp-world">全球</button></div><div><button id="mp-minus" aria-label="缩小">−</button><button id="mp-fit" aria-label="还原地图">'+icon('expand',17)+'</button><button id="mp-plus" aria-label="放大">+</button></div></div><div id="mp-tip" hidden></div><div class="mp-legend"><span>目标位置</span><span>已开通采购</span><span>供货仓</span></div><button id="mp-source">地图说明</button></div></section><aside id="mp-summary"></aside></div><section class="mp-list"><div class="mp-list-head"><h2>我的目标地区</h2><div><select aria-label="筛选目标国家" id="mp-country-filter"></select><select id="mp-state-filter" aria-label="筛选计划状态"><option value="">全部状态</option><option value="on">计划中</option><option value="off">已暂停</option></select></div></div><div id="mp-rows"></div></section>'
 const assets=new Map(),displayNames=new Intl.DisplayNames(['zh-CN'],{type:'region'})
 function asset(key){
  if(!assets.has(key))assets.set(key,new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest()
   xhr.open('GET','/geo/'+key+'.json');xhr.responseType='json'
   xhr.onload=()=>xhr.response?resolve(xhr.response):reject(Error('未能读取地理目录'))
   xhr.onerror=()=>reject(Error('未能读取地理目录'));xhr.send()
  }).catch(e=>{assets.delete(key);throw e}))
  return assets.get(key)
 }
 const names={'Tampa':'坦帕','Clearwater':'克利尔沃特','St. Petersburg':'圣彼得堡','Sarasota':'萨拉索塔','Lakeland':'莱克兰','Orlando':'奥兰多','Miami':'迈阿密','Jacksonville':'杰克逊维尔','Fort Lauderdale':'劳德代尔堡','Naples':'那不勒斯','Tallahassee':'塔拉哈西','Tampa Bay':'坦帕湾','Los Angeles':'洛杉矶','San Diego':'圣迭戈','San Francisco':'旧金山','San Jose':'圣何塞','Sacramento':'萨克拉门托','New York City':'纽约','New York':'纽约','Houston':'休斯敦','Austin':'奥斯汀','Chicago':'芝加哥','Dallas':'达拉斯','Las Vegas':'拉斯维加斯','Seattle':'西雅图','Atlanta':'亚特兰大','Toronto':'多伦多','Vancouver':'温哥华','London':'伦敦','Sydney':'悉尼','Tokyo':'东京','Osaka':'大阪','Dubai':'迪拜','Paris':'巴黎','Berlin':'柏林','Melbourne':'墨尔本','Munich':'慕尼黑','Hamburg':'汉堡','Madrid':'马德里','Barcelona':'巴塞罗那','Frankfurt am Main':'法兰克福','Montréal':'蒙特利尔'}
 const types=['经销商','零售门店','工程服务商','独立站卖家']
 const country=c=>{try{return displayNames.of(c)||directory[c][0]}catch{return directory[c]?.[0]||c}}
 const region=(c,s)=>directory[c]?.[3][s]
 const rname=(c,s)=>s?(region(c,s)?.[3]||region(c,s)?.[0]||s):'全国'
 const cityName=n=>names[n]||n
 const title=p=>country(p.c)+' · '+rname(p.c,p.s)
 const scope=p=>p.cities.length?p.cities.map(x=>cityName(x[0])).join('、'):p.s?'整个地区':'全国范围'
 const key=()=>Demo.state.project?.id||'default'
 const area=()=>Demo.map
 let directory,activeId='',inWarehouse=false,selectedCity='',regionsFilter='',statusFilter='',world=false,loadId=0
 function plans(){
  const saved=Demo.state.markets?.[key()]
  if(saved)return saved
  if(key()!=='default')return []
  const h=area().hubs[0],zs=area().zones.filter(z=>z.hub===h.id&&['Tampa','Clearwater','St. Petersburg','Lakeland','Sarasota'].includes(z.name))
  return [{id:'sample',c:'US',s:'FL',cities:zs.sort((a,b)=>Number(b.name==='Tampa')-Number(a.name==='Tampa')).map(z=>[z.name,z.lat,z.lon]),goal:zs.reduce((n,z)=>n+z.goal,0),types:['经销商','零售门店'],hub:h.id,notes:'从坦帕仓周边开始，优先了解经营泳池和庭院建材的商家。',paused:false}]
 }
 const shown=()=>plans().filter(p=>(!regionsFilter||p.c===regionsFilter)&&(!statusFilter||(p.paused?'off':'on')===statusFilter))
 const active=()=>shown().find(p=>p.id===activeId)||shown()[0]
 const hub=p=>area().hubs.find(h=>h.id===p.hub)
 function setView(w){
  inWarehouse=w;warehouse.hidden=!w;main.hidden=w
  $('warehouse-tab').setAttribute('aria-pressed',w);$('target-tab').setAttribute('aria-pressed',!w)
  one('p',head).textContent=w?'开发半径按直线距离计算。实际配送需另行核对邮编、运费与库存。':(Demo.state.project?.company||'示例石材公司')+' · 选择要开发的国家、州省或城市，按地区跟进合作。'
  if(w&&territoryData)renderTerritory()
  else if(directory&&territoryData)render()
 }
 $('target-tab').onclick=()=>setView(false);$('warehouse-tab').onclick=()=>setView(true)
 $('mp-source').onclick=()=>panel('地图说明','<p>地图用于规划市场。标记代表目标中心或已知城市，边界和城市坐标仅供参考。仓库距离取两点间的地表直线距离。实际送达与运费仍需按订单核算。</p><p>国家边界来自 Natural Earth，美国州县边界来自美国人口普查局。地名使用 country-state-city 整理的离线目录，名称和区划可能有更新或缺漏。</p><pre class="mp-notice" id="geo-credits"></pre>')
 $('mp-source').addEventListener('click',()=>{$('geo-credits').textContent='World Atlas · US Atlas © Michael Bostock\nCountries States Cities Database · @dr5hn\nCC BY-SA 4.0 · 本地化地名目录\n详细许可文件 /geo/NOTICE.txt'})
 $('mp-country-filter').onchange=e=>{regionsFilter=e.target.value;choose('')}
 $('mp-state-filter').onchange=e=>{statusFilter=e.target.value;choose('')}
 function choose(id){activeId=id;selectedCity='';world=false;render()}
 async function load(){
  const id=++loadId
  try{directory=await asset('directory');if(id===loadId)setView(inWarehouse)}
  catch{one('#mp-summary').replaceChildren(node('p','地区目录加载失败'),action('重试',load))}
 }
 function persist(items,event,id){
  Demo.read();Demo.state.markets??={};Demo.state.markets[key()]=items
  Demo.save(event);closeLayer();regionsFilter='';statusFilter='';activeId=id;selectedCity='';world=false;setView(false)
  msg(event+' · 已保存到本机演示项目')
 }
 function distance(h,x){
  if(!h||!x||x[1]==null||x[2]==null)return null
  const r=Math.PI/180,a=Math.sin((x[1]-h.lat)*r/2)**2+Math.cos(x[1]*r)*Math.cos(h.lat*r)*Math.sin((x[2]-h.lon)*r/2)**2
  return 12742*Math.asin(Math.min(1,Math.sqrt(a)))
 }
 function zones(p){
  return area().zones.filter(z=>{
   if(p.hub&&p.hub!==z.hub)return false
   if(!p.cities.length&&Demo.state.zoneAreas?.[z.id]){const [c,s]=Demo.state.zoneAreas[z.id];return c===p.c&&(!p.s||s===p.s)}
   if(!p.cities.length)return p.c==='US'&&(!p.s||p.s==='FL')&&z.hub===area().hubs[0].id&&['Tampa','Orlando','St. Petersburg','Clearwater','Lakeland','Sarasota'].includes(z.name)
   return p.cities.some(x=>x[0]===z.name&&distance(z,x)!==null&&distance(z,x)<10)
  })
 }
 const contacts=p=>new Map(zones(p).flatMap(z=>z.dealers.filter(d=>!d.suppressed).map(d=>[d.id,d])))
 const progress=p=>Array.from(contacts(p).values()).filter(d=>d.active).length
 function reach(p){
  const h=hub(p);if(!h)return '供货仓待定'
  const d=p.cities.map(x=>distance(h,x)).filter(x=>x!==null)
  if(!d.length)return '需按具体城市核对'
  const n=d.filter(k=>k<=h.radius).length
  return n+' / '+p.cities.length+' 城在 '+h.radius+' km 开发半径内'
 }
 function render(){
  if(!directory||inWarehouse)return
  const list=shown(),p=active()
  activeId=p?.id||''
  const c=$('mp-country-filter')
  c.replaceChildren(new Option('全部国家和地区',''))
  for(const cc of new Set(plans().map(a=>a.c)))c.add(new Option(country(cc),cc))
  c.value=regionsFilter;$('mp-state-filter').value=statusFilter
  const rows=$('mp-rows')
  rows.innerHTML='<div class="mp-row mp-row-heading"><span>国家 / 地区</span><span>目标范围</span><span>供货仓</span><span>开通采购 / 目标</span><span>状态</span></div>'
  if(!list.length)rows.replaceChildren(node('p',plans().length?'没有符合筛选条件的目标地区。':'点击「设置目标地区」建立第一个开发计划。','mp-empty'))
  for(const item of list){
   const b=action('',()=>{choose(item.id);main.scrollIntoView({block:'start'})},'mp-row')
   b.setAttribute('aria-pressed',item.id===activeId)
   b.innerHTML='<strong>'+esc(title(item))+'</strong><span>'+esc(scope(item))+'</span><span>'+esc(hub(item)?.name||'待定')+'</span><span>'+progress(item)+' / '+item.goal+' 家</span><span class="mp-status">'+(item.paused?'已暂停':'计划中')+'</span>'
   rows.append(b)
  }
  summary(p);drawMap(p)
 }
 function summary(p){
  const el=$('mp-summary')
  if(!p){
   el.replaceChildren(node('h2',plans().length?'没有匹配的计划':'从哪里开始做生意？'),node('p','可以先选整个国家或一个州省，等确定供货条件后，再细化到具体城市。'),action(plans().length?'清除筛选':'选择国家和地区',()=>{if(plans().length){regionsFilter=statusFilter='';choose('')}else editor()},'primary'))
   return
  }
  const h=hub(p),n=progress(p),count=contacts(p).size
  el.innerHTML='<div class="mp-heading"><small>'+(p.id==='sample'?'样例计划':p.paused?'已暂停':'目标地区')+'</small><button id="mp-edit" class="text-action">'+icon('edit',15)+'编辑目标</button></div><h2>'+esc(title(p))+'</h2><div class="mp-goal"><span>模拟开通采购 / 目标</span><b>'+n+' <em>/ '+p.goal+' 家</em></b></div><div class="mp-track"><div style="width:'+Math.min(100,n*100/p.goal)+'%"></div></div><p class="mp-muted">已关联 '+count+' 家演示商家 · 开通采购不代表成交</p><div class="mp-kv"><span>合作对象</span><strong>'+esc(p.types.join('、'))+'</strong></div><div class="mp-kv"><span>供货安排</span><strong>'+esc(h?.name||'供货仓待定')+(h?'<small>'+esc(reach(p))+'</small>':'')+'</strong></div><div class="mp-kv"><span>经营范围</span><strong>'+esc(p.cities.length?p.cities.length+' 个城市':scope(p))+'</strong></div><div class="mp-cities"></div><div class="mp-last"></div><div class="mp-actions"></div>'
  $('mp-edit').onclick=()=>editor(p)
  const cityList=one('.mp-cities',el),last=one('.mp-last',el)
  for(const x of p.cities){
   const b=action(cityName(x[0]),()=>pin(p,x),'mp-chip')
   b.title=x[0];b.setAttribute('aria-pressed',x[0]===selectedCity);cityList.append(b)
  }
  const x=p.cities.find(a=>a[0]===selectedCity)
  if(x){
   const z=zones(p).find(z=>z.name===x[0]),d=distance(h,x)
   last.append(node('b',x[0]+(d!==null?' · 距仓约 '+d.toFixed(1)+' km':'')),node('p',d==null?'供货仓或坐标待定。':(d<=h.radius?'在计划开发半径内':'在计划开发半径外')+'，实际配送需核对邮编。'))
   for(const dealer of z?.dealers||[])last.append(action(dealer.name,()=>showStory(dealer.id)))
   if(z)last.append(action('查看仓库与城市进展',()=>openCity(z)))
   else if(h&&d!==null)last.append(action('加入仓库开发城市',()=>linkCity(p,x,h)))
   else last.append(action('设置供货仓',()=>editor(p,2)))
  }else if(p.notes)last.append(node('p',p.notes))
  else last.append(node('p',p.paused?'计划暂停中。':!h?'下一步先确认供货仓与配送条件。':!p.cities.length?'细化到城市后可核对仓库距离。':'选择城市查看配送条件和已关联商家。'))
  const controls=one('.mp-actions',el)
  controls.append(action(p.paused?'恢复计划':'暂停计划',()=>persist(plans().map(i=>i.id===p.id?{...i,paused:!i.paused}:i),p.paused?'已恢复计划':'已暂停计划',p.id),'text-action'),action('移除目标',()=>remove(p),'text-action'))
 }
 function remove(p){
  panel('移除目标地区','<p>'+esc(title(p))+' · '+esc(scope(p))+'</p><p>仅从当前项目移除这份计划。原有仓库、经销商和订单均会保留。</p><div class="form-foot"><button class="btn" id="mp-cancel">取消</button><button class="primary" id="mp-remove">确认移除</button></div>')
  $('mp-cancel').onclick=closeLayer;$('mp-remove').onclick=()=>persist(plans().filter(a=>a.id!==p.id),'已移除目标地区','')
 }
 function linkCity(p,x,h){
  if(p.paused){msg('请先恢复目标计划。');return}
  panel('加入仓库开发城市','<p>'+esc(x[0])+' · '+esc(h.name)+'</p><p>将这座城市加入海外仓开发计划，配送条件仍需单独核实。暂停或移除目标不会删除仓库记录。</p><form id="mp-link"><label class="form-label">这座城市计划合作多少家<input type="number" min="1" max="100" required value="1" name="goal"></label><button class="primary">加入开发计划</button></form>')
  $('mp-link').onsubmit=async e=>{
   e.preventDefault();one('#mp-link button').disabled=true
   try{const z=await post('territory/zone',{hub:h.id,name:x[0],lat:x[1],lon:x[2],goal:+e.target.elements.goal.value});Demo.read();Demo.state.zoneAreas??={};Demo.state.zoneAreas[z.id]=[p.c,p.s];Demo.save();closeLayer();openCity(z)}
   catch(err){one('#mp-link button').disabled=false;msg(err.message,true)}
  }
 }
 function pin(p,x){selectedCity=selectedCity===x[0]?'':x[0];summary(p);drawMap(p,true)}


 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f .'-]/g,'').toLowerCase()
 const fav=['US','CA','AU','GB','DE','JP','FR','AE','MX','SG','NL','CN']
 const stateAlias={CA:'加州',TX:'德州 德克萨斯',FL:'佛州',NY:'纽约'}
 function selector(label,items,value,change,placeholder){
  const wrap=node('div',undefined,'mp-picker'),select=node('select'),q=node('input')
  q.type='search';q.placeholder=placeholder;q.autocomplete='off';q.setAttribute('aria-label',placeholder)
  select.setAttribute('aria-label',label)
  const draw=()=>{
   const term=norm(q.value),visible=items.filter(i=>!term||norm(i.join(' ')).includes(term))
   select.replaceChildren(new Option(term&&!visible.length?'没有找到匹配项':term?'选择匹配项（'+visible.length+'）':'请选择'+label,''))
   for(const [code,name] of visible)select.add(new Option(name,code))
   select.value=visible.some(i=>i[0]===value)?value:''
   matches.replaceChildren()
   if(term)for(const [code,name] of visible.slice().sort((a,b)=>Number(norm(b[0])===term)-Number(norm(a[0])===term)).slice(0,8))matches.append(action(name,()=>change(code),'mp-match'))
   matches.hidden=!term||!visible.length
  }
  const matches=node('div',undefined,'mp-matches')
  q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();matches.firstElementChild?.click()}}
  select.onchange=()=>{if(select.value)change(select.value);else draw()}
  wrap.append(node('span',label),select,q,matches);draw();return wrap
 }
 async function editor(original,step=1,place=null){
  if(!directory){await load();if(!directory)return}
  const p=original?structuredClone(original):{id:Demo.uid(),c:'',s:'',cities:[],types:[types[0]],goal:1,hub:'',notes:'',paused:false}
  if(place){p.c=place.c;p.s=place.s||''}
  let mode=p.cities.length?'cities':p.s?'region':'country',renderIndex=0
  const countries=Object.keys(directory).sort((a,b)=>(fav.includes(a)?fav.indexOf(a):100)-(fav.includes(b)?fav.indexOf(b):100)||country(a).localeCompare(country(b),'zh')).map(c=>[c,country(c)+' · '+directory[c][0],c==='US'?'USA 美利坚':c==='GB'?'UK':''])
  function show(){
   const ix=++renderIndex
   panel(original?'编辑目标地区':'设置目标地区','<form id="mp-form"><div id="mp-step"></div><div class="mp-form-error" role="alert"></div><div class="mp-footer"><button type="button" id="mp-back" class="btn">'+(step===1?'取消':'上一步')+'</button><button type="submit" class="primary">'+(step===1?'设置经营目标':'保存目标地区')+'</button></div></form>','mp-editor',step===1?'选择经营范围 · 1 / 2':'合作目标与供货条件 · 2 / 2')
   const body=$('mp-step'),form=$('mp-form'),error=one('.mp-form-error',form)
   $('mp-back').onclick=()=>{if(step===1)return closeLayer();step=1;show()}
   const sections=()=>Object.entries(directory[p.c]?.[3]||{}).map(([s,r])=>[s,(r[3]?r[3]+' · ':'')+r[0]+' ('+s+')',p.c==='US'?stateAlias[s]||'':''])
   const hasRegions=sections().length>0
   if(step===1){
    const row=node('div',undefined,'mp-select-pair')
    row.append(selector('国家或地区',countries,p.c,c=>{if(p.c!==c){p.c=c;p.s='';p.cities=[];mode='country'}show()},'搜索国家、中英文或代码'))
    if(p.c&&hasRegions)row.append(selector('州 / 省 / 行政区',sections(),p.s,s=>{if(s!==p.s){p.s=s;p.cities=[]}mode=p.cities.length?'cities':'region';show()},'搜索州省或代码'))
    else if(!p.c){
     const hot=node('div',undefined,'mp-hot')
     hot.append(node('span','常用市场'))
     for(const code of fav.slice(0,6))hot.append(action(country(code),()=>{p.c=code;mode='country';show()},'mp-chip'))
     row.append(hot)
    }
    body.append(row)
    if(p.c){
     const modes=node('div',undefined,'mp-modes')
     for(const [k,label] of [['country','全国'],['region','整个州省 / 区域'],['cities','指定城市']]){
      if(!hasRegions&&k==='region')continue
      const b=action(label,()=>{mode=k;show()},'')
      b.setAttribute('aria-pressed',mode===k);modes.append(b)
     }
     body.append(modes)
     if(mode!=='country'&&hasRegions&&!p.s)body.append(node('p','请先选择州、省或行政区。','mp-muted'))
     else if(mode==='cities'){
      const cityBox=node('div',undefined,'mp-search-cities')
      cityBox.innerHTML='<input type="search" id="mp-query" placeholder="输入城市英文名或常用中文名，可多选" aria-label="搜索城市"><div id="mp-choices"></div><div id="mp-suggestions">正在读取城市目录…</div>'
      body.append(cityBox)
      const query=$('mp-query'),chips=$('mp-choices'),results=$('mp-suggestions')
      let cities=[]
      function paint(){
       const term=norm(query.value),found=cities.filter(x=>!term||norm(x[0]+' '+(names[x[0]]||'')).includes(term))
       chips.replaceChildren();results.replaceChildren()
       function toggle(x){
        const idx=p.cities.findIndex(c=>x[0]===c[0])
        if(idx<0)p.cities.push(x);else p.cities.splice(idx,1)
        paint();preview()
       }
       for(const x of p.cities)chips.append(action(cityName(x[0])+' ×',()=>toggle(x),'mp-chip picked'))
       const showCity=x=>{
        const chip=action('',()=>toggle(x),'mp-city-row')
        const checked=p.cities.some(c=>c[0]===x[0])
        chip.setAttribute('aria-pressed',checked)
        chip.innerHTML='<span>'+(checked?icon('check',15):'')+'</span>'+esc((names[x[0]]?names[x[0]]+' · ':'')+x[0])
        results.append(chip)
       }
       let cursor=0
       function more(){
        found.slice(cursor,cursor+60).forEach(showCity);cursor+=60
        if(cursor<found.length){const b=action('显示更多城市',()=>{b.remove();more()});results.append(b)}
       }
       more()
       if(!found.length)results.append(node('p','目录暂无匹配城市。可输入完整地名，先保存为待定位目标。','mp-muted'))
       if(query.value.trim()&&!cities.some(x=>norm(x[0])===term)&&!p.cities.some(x=>norm(x[0])===term))results.append(action('手动添加「'+query.value.trim()+'」 · 待定位',()=>{toggle([query.value.trim(),null,null]);query.value='';paint()}))
      }
      query.maxLength=75;query.oninput=paint;query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}}
      asset('places-'+p.c[0]).then(group=>{
       if(ix!==renderIndex||!query.isConnected)return
       cities=(group[p.c+'-'+p.s]||[]).slice().sort((a,b)=>Number(!!names[b[0]])-Number(!!names[a[0]])||a[0].localeCompare(b[0]))
       paint()
      }).catch(()=>paint())
     }
    }
    function preview(){
     const all=mode==='country',selected={...p,s:all?'':p.s,cities:mode==='cities'?p.cities:[]}
     hint.textContent=!p.c?'先选择国家。可按整个国家、州省或具体城市开展规划。':!all&&hasRegions&&!p.s?'尚未选择州省':title(selected)+(mode==='cities'?' · 已选 '+p.cities.length+' 个城市':all?'':' · 覆盖整个行政区')
     error.textContent=''
    }
    const hint=node('div',undefined,'mp-preview');body.append(hint);preview()
    form.onsubmit=e=>{
     e.preventDefault()
     if(!p.c)return error.textContent='请选择国家或地区。'
     if(mode!=='country'&&hasRegions&&!p.s)return error.textContent='请选择州、省或行政区。'
     if(mode==='cities'&&!p.cities.length)return error.textContent='请至少选择一个城市。'
     if(mode==='country')p.s=''
     if(mode!=='cities')p.cities=[]
     const sig=x=>JSON.stringify([x.c,x.s,x.cities.map(a=>norm(a[0])).sort()])
     if(plans().some(t=>t.id!==p.id&&sig(t)===sig(p)))return error.textContent='已有相同范围的目标。请编辑现有计划，或调整城市范围。'
     step=2;show()
    }
   }else{
    body.innerHTML='<div class="mp-chosen"><strong>'+esc(title(p))+'</strong><p>'+esc(scope(p))+'</p></div><fieldset><legend>想和哪类商家合作？</legend><div id="mp-types"></div></fieldset><div class="mp-select-pair"><label>计划开通采购的商家数<input name="goal" type="number" min="1" max="1000000" step="1" required value="'+p.goal+'"></label><label>计划供货仓<select id="mp-hub"></select></label></div><div class="mp-preview" id="reach-preview"></div><label>经营要求（可选）<textarea name="notes" maxlength="400" rows="3" placeholder="例如，优先有展厅的泳池建材经销商，先从按箱试销开始。"></textarea></label><p class="mp-muted">保存为本项目的开发计划。不会自动联系商家，也不会改变仓库配送范围。</p>'
    const overlap=plans().some(x=>x.id!==original?.id&&x.c===p.c&&(!p.s||!x.s||x.s===p.s&&(!x.cities.length||!p.cities.length||x.cities.some(y=>p.cities.some(z=>z[0]===y[0])))))
    if(overlap)one('.mp-chosen',body).append(node('small','与已有计划存在重叠。相同商家会在各自计划内显示，不能直接累加。'))
    const wh=$('mp-hub')
    wh.add(new Option('暂不指定，先研究市场',''))
    for(const h of area().hubs)wh.add(new Option(h.name,h.id))
    wh.value=p.hub
    const update=()=>{
     p.hub=wh.value
     $('reach-preview').textContent=reach(p)+(p.hub?'。直线距离仅作开发参考，配送需要核价。':'。可随时补充海外仓。')
    }
    wh.onchange=update;update()
    const notes=form.elements.notes
    notes.value=p.notes;notes.oninput=()=>p.notes=notes.value
    form.elements.goal.oninput=e=>p.goal=Number(e.target.value)
    for(const label of types){
     const b=action(label,()=>{
      if(p.types.includes(label))p.types=p.types.filter(t=>t!==label);else p.types.push(label)
      b.setAttribute('aria-pressed',p.types.includes(label));error.textContent=''
     },'mp-chip')
     b.setAttribute('aria-pressed',p.types.includes(label));$('mp-types').append(b)
    }
    form.onsubmit=e=>{
     e.preventDefault()
     if(!p.types.length)return error.textContent='请至少选择一类合作商家。'
     if(p.id==='sample')p.id=Demo.uid()
     const list=[p,...plans().filter(x=>x.id!==original?.id)]
     persist(list,(original?'已更新':'已添加')+title(p),p.id)
    }
   }
  }
  show()
 }


 // Decode the local topology only when the map is visible. Project all layers alike.
 const canvas=one('.geo-canvas canvas'),frame=canvas.parentElement,pins=one('.mp-pins')
 const loadedAtlas=new Map()
 let view,drawId=0,drag,hitTest=null,moveDistance=0
 const merc=y=>Math.log(Math.tan(Math.PI/4+Math.max(-84,Math.min(84,y))*Math.PI/360))*180/Math.PI
 function decode(src,key){
  const {translate:t,scale:s}=src.transform
  const paths=src.arcs.map(a=>{let x=0,y=0;return a.map(([i,j])=>[(x+=i)*s[0]+t[0],-merc((y+=j)*s[1]+t[1])])})
  return src.objects[key].geometries.filter(g=>g.code!=='AQ').map(g=>{
   const path=new Path2D(),box=[180,180,-180,-180]
   const rings=g.type==='Polygon'?g.arcs:g.arcs.flat(1)
   for(const ring of rings){
    let start=true,prev=null
    for(const n of ring){
     const points=paths[n<0?~n:n]
     for(let i=0;i<points.length;i++){
      let [x,y]=points[n<0?points.length-1-i:i]
      if(prev!==null){while(x-prev>180)x-=360;while(x-prev< -180)x+=360}
      prev=x
      if(start)path.moveTo(x,y);else path.lineTo(x,y)
      start=false
      box[0]=Math.min(x,box[0]);box[1]=Math.min(y,box[1]);box[2]=Math.max(x,box[2]);box[3]=Math.max(y,box[3])
     }
    }
    path.closePath()
   }
   return {path,box,code:g.code}
  })
 }
 async function boundaries(usa){
  if(!loadedAtlas.has('world'))loadedAtlas.set('world',decode(await asset('world'),'countries'))
  if(usa&&!loadedAtlas.has('states')){
   const us=await asset('us')
   for(const k of ['states','counties'])loadedAtlas.set(k,decode(us,k))
  }
 }
 const coords=x=>x?.[1]!=null&&x[2]!=null?[x[2],-merc(x[1])]:null
 const centerOf=p=>coords(region(p.c,p.s))||coords(directory[p.c])
 const validCities=p=>p.cities.filter(x=>coords(x))
 function focus(p,w,h){
  if(!p||world)return {x:0,y:-31,s:Math.min(w/375,h/255)}
  let positions=validCities(p).map(coords),minSpan=1.25
  const shape=loadedAtlas.get(p.s?'states':'world')?.find(g=>g.code===(p.s||p.c))
  if(!positions.length&&shape&&(!p.s||p.c==='US')&&shape.box[2]-shape.box[0]<160)positions=[shape.box.slice(0,2),shape.box.slice(2)]
  if(!positions.length){
   positions=[centerOf(p)||[0,0]];minSpan=p.s?7:26
   if(p.c==='US'&&!p.s)positions=[[-125,-merc(24)],[-66,-merc(49)]]
   if(p.c==='US'&&p.s==='AK')minSpan=50
  }
  if(!p.s&&p.c==='US')positions=[[-125,-merc(24)],[-66,-merc(49)]]
  const xs=positions.map(q=>q[0]),ys=positions.map(q=>q[1])
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
  return {x:(a+b)/2,y:(c+d)/2,s:Math.min((w-128)/Math.max(minSpan,b-a),(h-165)/Math.max(minSpan*.65,d-c))}
 }
 async function drawMap(p,same=false){
  const ix=++drawId
  if(!directory||inWarehouse||!frame.clientWidth)return
  $('mp-local').setAttribute('aria-pressed',!world);$('mp-world').setAttribute('aria-pressed',world)
  try{await boundaries(p?.c==='US'&&!world)}catch{pins.textContent='暂时无法读取底图。仍可在下方选择目标地区。';return}
  if(drawId!==ix||inWarehouse)return
  const w=frame.clientWidth,h=frame.clientHeight,dpr=Math.min(devicePixelRatio||1,2)
  if(!same||!view)view=focus(p,w,h)
  const {x,y,s}=view,ox=w/2-x*s,oy=h/2-y*s
  canvas.width=w*dpr;canvas.height=h*dpr
  const ctx=canvas.getContext('2d')
  ctx.setTransform(dpr*s,0,0,dpr*s,dpr*ox,dpr*oy);ctx.lineJoin='round'
  const us=p?.c==='US'&&!world,countries=new Set((world?shown():p?[p]:[]).map(a=>a.c))
  function layer(name,fill,stroke,width){
   for(const g of loadedAtlas.get(name)){
    const [a,b,c,d]=g.box
    if(a*s+ox>w||b*s+oy>h||c*s+ox<0||d*s+oy<0)continue
    const color=fill(g)
    if(color){ctx.fillStyle=color;ctx.fill(g.path,'evenodd')}
    ctx.strokeStyle=stroke;ctx.lineWidth=width/s;ctx.stroke(g.path)
   }
  }
  layer('world',g=>us&&g.code==='US'?null:countries.has(g.code)?p?.s&&!world?'#dee9da':'#b0d8c0':'#ecefe6','#aebfb9',.85)
  if(us){
   layer('states',g=>p.s===g.code?'#dcebd7':'#edf1e9','#aabfb8',1.1)
   if(s>10)layer('counties',()=>null,'#ffffff',1.1)
   layer('states',()=>null,'#8eaea5',1.05)
  }
  // Hit-testing uses the same projected paths as the visible basemap.
  hitTest=(a,b)=>{
   const test=(key)=>loadedAtlas.get(key)?.find(g=>g.code&&a>=g.box[0]&&a<=g.box[2]&&b>=g.box[1]&&b<=g.box[3]&&ctx.isPointInPath(g.path,(a*s+ox)*dpr,(b*s+oy)*dpr,'evenodd'))
   const state=us&&test('states')
   if(state&&region('US',state.code))return {c:'US',s:state.code}
   const c=test('world')?.code
   return c&&directory[c]?{c}:null
  }
  const tip=$('mp-tip')
  tip.hidden=false;tip.textContent=us?'点击州界内设置目标':'点选国家设置目标'
  pins.replaceChildren()
  const occupied=[]
  const point=([a,b])=>[a*s+ox,b*s+oy]
  const checksForCollision=p&&!world?validCities(p).map(c=>point(coords(c))):[]
  function mark(pos,label,kind,handler,chosen=false){
   if(!pos)return
   const [x,y]=point(pos)
   if(x<0||y<0||x>w||y>h)return
   const b=handler?action('',handler,'mp-pin '+kind):node('div',undefined,'mp-pin '+kind)
   if(handler)b.setAttribute('aria-pressed',chosen)
   b.innerHTML='<i>'+(kind==='depot'?icon('warehouse',17):'')+'</i><span>'+esc(label)+'</span>'
   b.style.left=x+'px';b.style.top=y+'px';pins.append(b)
   const text=one('span',b),width=text.offsetWidth
   const places=[[17,-11],[-width-17,-11],[-width/2,17],[-width/2,-37],[12,13],[-width-12,13]]
   let ok=false
   for(const [a,b] of places){
    const l=x+a,t=y+b
    if(checksForCollision.some(([mx,my])=>Math.hypot(mx-x,my-y)>2&&mx>=l-11&&mx<=l+width+11&&my>=t-11&&my<=t+33))continue
    if(l<2||l+width>w-3||t<42||t>h-46||occupied.some(o=>o[0]<l+width+4&&o[2]>l-4&&o[1]<t+21&&o[3]>t))continue
    text.style.left=a+'px';text.style.top=b+'px';occupied.push([l,t,l+width,t+21]);ok=true;break
   }
   if(!ok){text.hidden=true;b.setAttribute('aria-label',label);b.title=label}
  }
  if(world||!p){
   for(const item of shown())mark(centerOf(item),title(item),'plan',()=>choose(item.id))
   return
  }
  const selected=validCities(p).find(a=>a[0]===selectedCity)
  const zs=zones(p),h1=hub(p)
  const checks=validCities(p).sort((a,b)=>Number(b===selected)-Number(a===selected))
  const overlap=h1&&checks.some(x=>distance(h1,x)*s/100<15)
  if(h1){
   const [a,b]=point([h1.lon,-merc(h1.lat)])
   ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0)
   const scale=s/(111.195*Math.cos(h1.lat*Math.PI/180))
   if(Number.isFinite(scale)&&scale>0&&scale*h1.radius>5&&Math.hypot(a-w/2,b-h/2)<Math.max(w,h)){
    ctx.beginPath();ctx.arc(a,b,scale*h1.radius,0,Math.PI*2);ctx.fillStyle='#1c866608';ctx.fill()
    ctx.strokeStyle='#438168ac';ctx.lineWidth=1.5;ctx.setLineDash([6,5]);ctx.stroke()
    if(selected){
     const [ex,ey]=point(coords(selected))
     ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(ex,ey);ctx.strokeStyle='#1a5948';ctx.lineWidth=2;ctx.stroke()
    }
   }
   ctx.restore()
  }
  if(h1&&!overlap)mark([h1.lon,-merc(h1.lat)],'供货仓','depot',()=>{territoryHub=h1.id;territoryRadius=null;setView(true)})
  for(const x of checks){
   const z=zs.find(z=>z.name===x[0])
   const same=overlap&&distance(h1,x)*s/100<15
   mark(coords(x),x[0]+(same?' · 仓':'')+(z?.active_count&&w>480?' · '+z.active_count+' 家已开通':''),same?'depot':z?.active_count?'partner':'plan',()=>pin(p,x),x===selected)
  }
  if(!checks.length)mark(centerOf(p),title(p)+(p.cities.length?' · 待定位':''),'plan')
  if(!selected&&p.c==='US'&&p.s==='FL'&&checks.length>1&&w>520){
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#547582';ctx.font='italic 15px Georgia';ctx.textAlign='center'
   const [cx,cy]=point([-83.06,-merc(27.64)]);if(cx>58&&cx<w-50)ctx.fillText('Gulf of Mexico',cx,cy)
  }
 }
 function zoomBy(n){if(!view)return;view.s=Math.min(750,Math.max(.5,view.s*n));drawMap(active(),true)}
 $('mp-minus').onclick=()=>zoomBy(.72);$('mp-plus').onclick=()=>zoomBy(1.4)
 $('mp-fit').onclick=()=>drawMap(active())
 $('mp-local').onclick=()=>{world=false;drawMap(active())}
 $('mp-world').onclick=()=>{world=true;drawMap(active())}
 canvas.onpointerdown=e=>{if(view){moveDistance=0;drag=[e.clientX,e.clientY,view.x,view.y];canvas.setPointerCapture(e.pointerId)}}
 canvas.onpointermove=e=>{
  if(!drag){if(hitTest&&view){
   const a=(e.offsetX-frame.clientWidth/2)/view.s+view.x,b=(e.offsetY-frame.clientHeight/2)/view.s+view.y
   const place=hitTest(a,b)
   canvas.style.cursor=place?'pointer':'grab'
   if(place)$('mp-tip').textContent=(place.s?rname(place.c,place.s):country(place.c))+' · 点选设为目标'
   else $('mp-tip').textContent='拖动查看周边市场'
  }return}
  moveDistance=Math.max(moveDistance,Math.hypot(e.clientX-drag[0],e.clientY-drag[1]))
  if(moveDistance<5)return
  view.x=Math.max(-180,Math.min(180,drag[2]-(e.clientX-drag[0])/view.s));view.y=Math.max(-170,Math.min(170,drag[3]-(e.clientY-drag[1])/view.s));drawMap(active(),true)
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
  if(drag&&moveDistance<5&&hitTest&&e.button===0){
   const place=hitTest((e.offsetX-frame.clientWidth/2)/view.s+view.x,(e.offsetY-frame.clientHeight/2)/view.s+view.y)
   if(place)editor(null,1,place)
  }
  drag=null
 }
 new ResizeObserver(()=>{if(directory&&!inWarehouse)drawMap(active())}).observe(frame)
 setView(false)
 return {load,leave(){inWarehouse=false},showWarehouse(){inWarehouse=true}}
})()

