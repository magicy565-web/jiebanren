
const goodsDesk=(()=>{
 const G=Goods,W=Workbook,E=esc,el=$,money=Network.usd,key=TradeLedger.key
 const original=one('[data-page=stock]'),old=document.createElement('div'),home=document.createElement('div')
 old.append(...original.childNodes);home.id='goods-desk';original.append(home,old)
 const initial=TradeLedger.init
 let db=initial(),tab='items',query='',wh='',state='',page=0,basket=new Map(),unavailable=false
 const portal=()=>'<a href="/store.html" target="_blank" rel="noopener" class="btn">'+icon('distribution',17)+'经销商城</a>'
 const header=()=>one('.workspace-footer span')
 const read=()=>{
  try{
   const saved=TradeLedger.read()
   if(!Array.isArray(saved.items)||!Array.isArray(saved.quotes))throw Error()
   db=saved;unavailable=false
  }catch{unavailable=true}
 }
 const uid=()=>crypto.randomUUID()
 function write(label,update){
  if(unavailable)throw Error('无法读取本机货盘，已停止写入。')
  db=TradeLedger.write(db,label,update)

 }
 const bind=(id,fn)=>{if(el(id))el(id).onclick=fn}
 const on=(sel,fn,at=home)=>at.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b))
 const download=(name,blob)=>{
  const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 const xls=(name,rows,widths)=>download(name+'.xlsx',W.write(rows,widths))
 const button=(id,t,cl='btn',ic='')=>`<button type="button" class="${cl}" id="${id}">${ic?icon(ic,17):''}${t}</button>`
 const option=(k,s,v)=>`<option value="${E(k)}" ${k===v?'selected':''}>${E(s)}</option>`
 const when=n=>new Date(n).toLocaleString('zh-CN',{hour12:false})
 const status=a=>G.available(db,a)<a.moq?'不足起订量':a.cost!=null&&a.cost>=a.price?'检查售价':'可供货'

 const alertRow='<div class="gd-alert" role="alert"></div>'
 function alertMsg(m){const box=layer.open?one('.gd-alert',layer):one('.gd-alert',home);if(box){box.textContent=m;box.scrollIntoView({block:'nearest'})}else msg(m,true)}
 function done(s,next=tab){closeLayer();tab=next;render();msg(s)}
 function form(title,inner,fn,cl=''){
  panel(title,`<form class="gd-form" id="gd-form">${inner}</form>`,'gd-modal '+cl)
  const f=el('gd-form')
  f.onsubmit=e=>{
   e.preventDefault()
   try{fn(Object.fromEntries(new FormData(f)),e.submitter?.value)}
   catch(err){alertMsg(err.message)}
  }
  return f
 }
 const emptyNotice='货盘保存在当前浏览器，跨经营项目共用。清除网站数据会丢失记录，请定期导出。'

 const work=one('[data-page=operations]'),live=document.createElement('div')
 live.id='gd-live';work.prepend(live)
 let example=false
 function openDesk(section='items'){tab=section;example=false;clear();navigateStudio('stock')}
 function situation(){
  const active=!example&&(db.items.length||db.quotes.length)
  document.body.classList.toggle('gd-real',!!active)
  if(!active){
   live.innerHTML=`<div class="gd-access"><span>${icon('stock',18)} 当前为示例经营记录</span>${button('gd-return',db.items.length||db.quotes.length?'查看我的供货记录':'导入我的商品','text-action')}</div>`
   bind('gd-return',()=>{if(db.items.length||db.quotes.length){example=false;navigate('operations')}else openDesk()})
   return
  }
  document.body.classList.add('gd-active','gd-private')
  header().textContent='本机供货记录 · 已连接本机经销商城'
  el('mode-info').innerHTML=icon('stock',16)+' 本机记录'
  el('mode-info').onclick=()=>openDesk('history')
  const held=db.quotes.filter(q=>q.state==='held'),exp=held.filter(q=>q.valid<G.today())
  const low=db.items.filter(a=>G.available(db,a)<a.moq)
  const ready=new Set(db.items.filter(a=>G.available(db,a)>=a.moq).map(a=>a.sku.toUpperCase())).size
  const places=[...new Set(db.items.map(a=>a.wh))]
  const incoming=db.quotes.filter(q=>q.origin==='store'&&q.state==='draft'&&q.valid>=G.today()).length
  const n=db.quotes.filter(q=>q.state==='draft'&&q.valid>=G.today()&&q.origin!=='store').length
  live.innerHTML=`<div class="dx-heading"><div><h1>我的生意</h1><p>${E(db.supplier||'本机货盘')} · ${places.length} 个发货仓</p></div><div class="dx-actions">${portal()}${button('gd-demo','查看演示流程') }${button('gd-work','管理商品与报价','primary','stock')}</div></div>
  <div class="gd-overview gd-focus"><div><h2>${ready} 款商品可供货，${held.length} 份报价已预留库存</h2>
  <p>${incoming?incoming+' 份经销商城采购申请待确认。':exp.length?'有 '+exp.length+' 份报价已到期，库存仍在预留，请核实后释放。':low.length?'有 '+low.length+' 条仓库库存不足起订量，请核对可售数量。':''+(n?'还有 '+n+' 份有效报价未预留库存。':'当前没有待预留的有效报价。')}</p></div>${button('gd-attn',incoming?'处理采购':exp.length?'核对到期报价':low.length?'查看缺货':n?'核对报价':'选品报价')}</div>
  <div class="gd-columns"><section class="dx-box"><header><strong>近期报价与采购</strong>${button('gd-see','全部报价','text-action')}</header>
  ${db.quotes.slice(0,6).map((q,i)=>`<button class="dx-row dx-flex" data-recent="${i}"><div><strong>${E(q.dealer)}</strong><small>${E(q.id)} · ${E(q.valid)} 到期</small></div><b>${money(q.total)}</b><span class="dx-tag">${statusLabel(q)}</span></button>`).join('')||'<div class="dx-empty">在货盘勾选商品，为经销商创建报价。</div>'}</section>
  <section class="dx-box"><header><strong>各仓供货情况</strong></header>
  ${places.map((v,i)=>{const all=db.items.filter(a=>a.wh===v),short=all.filter(a=>G.available(db,a)<a.moq).length;return `<button class="dx-row dx-flex" data-place="${i}"><div><strong>${E(v)}</strong><small>${all.length} 款 · ${short} 款不足起订量</small></div><b>查看货盘</b></button>`}).join('')}</section></div>
  <p class="dx-note">这里只统计当前浏览器里的商品和报价。报价金额未计为收入。商城采购申请与货盘共用本机记录。</p>`
  bind('gd-demo',()=>{example=true;navigate('operations')})
  bind('gd-work',()=>openDesk());bind('gd-see',()=>openDesk('quotes'))
  bind('gd-attn',()=>{if(incoming){view='requests';navigateStudio('distribution');return}if(exp.length||!low.length)return openDesk(exp.length||n?'quotes':'items');openDesk();state='不足起订量';render()})
  on('[data-place]',b=>{openDesk();wh=places[b.dataset.place];render()},live)
  on('[data-recent]',b=>{openDesk('quotes');viewQuote(db.quotes[b.dataset.recent])},live)
 }
 function pricelist(){
  const selected=basket.size?db.items.filter(a=>basket.has(a.key)):filtered(),available=selected.filter(a=>G.available(db,a)>=a.moq)
  if(!available.length)return msg('没有满足起订量的商品。请先检查可分销数量。',true)
  form('生成经销商价目表',`<div class="gd-tip">导出${basket.size?'已勾选的商品（含跨页勾选）':(wh||query||state?'当前筛选结果':'所有仓库')}中满足起订量的 ${available.length} 条商品。使用英文表头与原始商品资料，隐藏成本、库存底数和内部预留。</div>
  <label>供货方英文名称<input name="company" maxlength="120" required value="${E(db.supplier)}"></label><label class="gd-check"><input type="checkbox" name="qty"> 向客户显示当前可分销数量</label>
  <label class="gd-check"><input type="checkbox" name="assets"> 包含素材网址，已核对分享范围</label>
  <div class="gd-scroll">${available.slice(0,30).map(a=>`<div class="gd-item"><strong>${E(a.nameEn||a.name)} · ${E(a.sku)}</strong><span>${E(a.wh)} · ${money(a.price)} / ${E(a.unit)} · ${a.moq} 起订</span></div>`).join('')}</div>${available.length>30?'<p>仅预览前 30 条。</p>':''}${alertRow}<button class="primary">下载经销价目表 Excel</button>`,v=>{
   if(!v.company.trim())throw Error('请填写供货方。')
   const rows=[['Supplier','As of','SKU','Product','Variant','Brand','Warehouse','Unit','MOQ','Trade price USD','Volume rates (qty:USD)','Neutral shipping','Delivery country','Postal prefixes','Base freight USD','Per unit USD','Handling USD','Lead days','Returns',...v.qty?['Available']:[],...v.assets?['Sales assets']:[]]]
   for(const a of available)rows.push([v.company.trim(),G.today(),a.sku,a.nameEn||a.name,a.spec,a.brand,a.wh,a.unit,a.moq,a.price/100,a.tiers,a.drop?'Yes':'No',a.region,a.prefix,...[a.base,a.extra,a.drop?a.fee:null].map(c=>c==null?'TBC':c/100),a.days??'TBC',a.returns,...v.qty?[G.available(db,a)]:[],...v.assets?[a.asset]:[]])
   xls('Trade-price-list-'+G.today(),rows,[31,16,22,35,28,20,20,15,10,20,32]);closeLayer()
  })
 }


 function navigate(name){
  document.body.classList.remove('gd-real','gd-private')
  const inStock=name==='stock'
  if(inStock)example=false
  document.body.classList.toggle('gd-active',inStock)
  if(name==='distribution'){read();return}
  if(!inStock){tab='items';el('mode-info').innerHTML='<i></i>演示模式';el('mode-info').onclick=projectMenu;header().textContent='本地演示 · 所有库存、交易及邮件为模拟';if(name==='operations'){read();situation()}return}
  read();render()
 }
 function render(){
  if(studioPage==='distribution'){supplyDesk.render();return}
  const sample=tab==='sample'
  old.hidden=!sample
  document.body.classList.toggle('gd-private',!sample&&studioPage==='stock')
  el('mode-info').innerHTML=sample?'<i></i>演示模式':icon('stock',16)+' 本机货盘'
  el('mode-info').onclick=sample?projectMenu:history
  header().textContent=sample?'本地演示 · 所有库存、交易及邮件为模拟':'本机保存 · 已连接本机经销商城'
  if(unavailable){home.innerHTML='<h1>无法读取本机商品资料</h1><p>请检查浏览器是否允许保存网站数据。现有资料没有被覆盖。</p>';return}
  for(const k of basket.keys())if(!db.items.some(a=>a.key===k))basket.delete(k)
  const tabs={items:'我的货盘',quotes:'报价与采购',history:'变更记录',sample:'示例库存'}
  home.innerHTML=`<div class="dx-heading"><div><h1>商品与供货</h1><p>${sample?'原站样品仅供演练，不会计入你的货盘。':db.supplier?E(db.supplier)+' · 本机独立账本 · USD':'管理各仓可供数量，按经销商需求生成英文报价。'}</p></div><div class="dx-actions">${portal()}${db.items.length?button('gd-export','内部货盘','btn','export'):''}${button('gd-import','批量导入','btn','stock')}${button('gd-new','新增商品','primary','add')}</div></div>
  <nav class="dx-tabs">${Object.entries(tabs).map(([k,v])=>`<button data-gt="${k}" aria-pressed="${k===tab}">${v}${k==='quotes'&&db.quotes.length?'<em>'+db.quotes.length+'</em>':''}</button>`).join('')}</nav>
  <div id="gd-main"></div>`
  on('[data-gt]',b=>{tab=b.dataset.gt;render()})
  if(sample)one('.dx-heading .dx-actions',home).hidden=true
  bind('gd-import',importer);bind('gd-new',()=>edit())
  bind('gd-export',()=>xls(db.items.length?'内部货盘-'+G.today():'供货导入模板',[G.headers,...db.items.map(G.cells)],[23,32,22]))
  if(tab==='items')items()
  if(tab==='quotes')quotes()
  if(tab==='history')history()
 }
 function history(){
  if(tab!=='history'){tab='history';render();return}
  el('gd-main').innerHTML=`<div class="gd-tip">${emptyNotice} Excel 仅导出商品资料，不含报价和预留。完整备份包含成本和客户信息，请妥善保管。</div>
   <section class="dx-box"><header><strong>最近 150 次本机变更</strong><div class="dx-actions">${button('gd-backup','完整备份','btn','export')}${button('gd-restore','恢复备份')}</div></header>
   ${db.history.map(r=>`<div class="dx-row dx-flex"><span>${E(r.label)}</span><time>${when(r.at)}</time></div>`).join('')||'<p class="dx-empty">保存商品或报价后会在这里记录变更。</p>'}</section>`
  bind('gd-backup',()=>download('接班人-本机货盘-'+G.today()+'.json',new Blob([JSON.stringify({format:'jbr.goods.1',data:db})],{type:'application/json'})))
  bind('gd-restore',restore)
 }
 function restore(){
  let data
  form('恢复本机货盘',`<p>恢复会替换当前货盘、报价和预留记录。请先完整备份。</p><input type="file" id="gd-json" accept=".json" required><p id="gd-binfo"></p><label class="gd-check"><input type="checkbox" required> 确认替换本机货盘</label>${alertRow}<button class="primary" disabled id="gd-load">恢复</button>`,()=>{
   if(!data)throw Error('请先选择有效备份。')
   write('从完整备份恢复',d=>Object.assign(d,data));basket.clear();clear();done('已恢复本机货盘','items')
  })
  el('gd-json').onchange=async e=>{
   el('gd-load').disabled=true;data=null;one('.gd-alert',layer).textContent='';el('gd-binfo').textContent=''
   try{
    const f=e.target.files[0];if(!f||f.size>10*1024*1024)throw Error()
    const {format,data:x}=JSON.parse(await f.text())
    if(format!=='jbr.goods.1'||![x.items,x.quotes,x.history].every(Array.isArray)||typeof x.supplier!=='string')throw Error()
    x.items=x.items.map(a=>G.parse(G.raw(a)))
    if(new Set(x.items.map(a=>a.key)).size!==x.items.length)throw Error()
    for(const q of x.quotes){
     if(!['draft','void','held','shipped'].includes(q.state)||!Array.isArray(q.lines)||!q.lines.length||!/^[A-Z0-9-]+$/.test(q.id)||!Number.isSafeInteger(q.total)||!q.dest||!q.lines.every(l=>Number.isSafeInteger(l.qty)&&l.qty>0&&Number.isSafeInteger(l.total)&&typeof l.key==='string'&&(q.state!=='held'||x.items.some(a=>a.key===l.key))))throw Error()
    }
    if(x.items.some(a=>G.reserved(x,a.key)+a.locked>a.stock))throw Error()
    data={items:x.items,quotes:x.quotes,history:x.history,supplier:x.supplier,hidden:Array.isArray(x.hidden)?x.hidden:[],shareAssets:x.shareAssets===true}
    el('gd-binfo').textContent=x.items.length+' 条仓库商品 · '+x.quotes.length+' 份报价';el('gd-load').disabled=false
   }catch{alertMsg('无法校验备份，请选择本模块导出的完整 JSON。')}
  }
 }
 const clear=()=>{page=0;query='';wh='';state=''}
 function items(){
  const main=el('gd-main')
  if(!db.items.length){
   main.innerHTML=`<section class="gd-start"><div><div class="gd-kicker">${icon('warehouse',20)} 我的货盘</div><h2>从第一张供货表开始</h2><p>准备好 SKU、商品名称、发货仓、实物库存和供货价，就能核对可售数量，开出第一份报价。</p><div class="dx-actions">${button('gd-first','导入 Excel 或 CSV','primary','stock')}${button('gd-template','下载 Excel 模板','btn','export')}</div></div>
   <div class="gd-paste"><label for="gd-quick">从 Excel 直接粘贴</label><textarea rows="5" id="gd-quick" placeholder="复制表头和商品行，粘贴到这里。"></textarea><div class="dx-flex"><small>含表头 · 最多 5000 行</small>${button('gd-check','检查数据')}</div>${alertRow}</div></section>
   <div class="gd-guide"><h3>同一 SKU 分仓填写，每个仓库一行</h3><p>实际可分销数量会扣除已占用、保护库存和报价预留。未填写配送规则的商品可按仓库自提报价。</p></div>`
   bind('gd-check',()=>{try{mapSheet(W.csv(el('gd-quick').value))}catch(e){alertMsg(e.message)}})
   bind('gd-first',importer);bind('gd-template',template)
  }else{
   const warehouses=[...new Set(db.items.map(a=>a.wh))]
   const good=db.items.filter(a=>G.available(db,a)>=a.moq)
   main.innerHTML=`<div class="gd-overview"><div>${icon('warehouse',23)}<strong>${new Set(good.map(a=>a.sku.toUpperCase())).size} 款商品满足起订量</strong></div><span>${warehouses.length} 个仓库 · ${db.items.length} 条仓库商品 · ${db.quotes.filter(q=>q.state==='held').length} 份报价占用库存</span></div>
    <section class="dx-box"><header class="gd-filter"><input id="gd-search" type="search" placeholder="搜索品名、SKU、条码" aria-label="搜索货盘" value="${E(query)}"><select id="gd-wh" aria-label="仓库">${option('','全部仓库',wh)+warehouses.map(v=>option(v,v,wh)).join('')}</select><select id="gd-state" aria-label="供货状态">${['','可供货','不足起订量','检查售价','支持代发'].map(v=>option(v,v||'供货状态',state)).join('')}</select><div class="dx-actions">${button('gd-reset','清空选择','text-action')}${button('gd-prices','经销价目表','btn')+button('gd-quote','创建报价','primary')}</div></header>
    <div id="gd-list"></div></section>`
   for(const [id,fn] of [['gd-search',v=>query=v],['gd-wh',v=>wh=v],['gd-state',v=>state=v]])el(id).oninput=e=>{fn(e.target.value);page=0;draw()}
   bind('gd-prices',pricelist);bind('gd-quote',compose);bind('gd-reset',()=>{basket.clear();draw()})
   draw()
  }
  main.insertAdjacentHTML('beforeend',`<div class="gd-foot">${icon('stock',16)}<span>${emptyNotice}</span>${button('gd-history','备份与恢复','text-action')}</div>`)
  bind('gd-history',history)
 }
 const filtered=()=>db.items.filter(a=>(!wh||a.wh===wh)&&(!state||(state==='支持代发'?a.drop:status(a)===state))&&[a.sku,a.name,a.barcode,a.nameEn,a.category,a.spec,a.brand].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function draw(){
  const list=filtered()
  const pages=Math.max(1,Math.ceil(list.length/30));page=Math.min(page,pages-1)
  const shown=list.slice(page*30,page*30+30)
  el('gd-list').innerHTML=`<div class="gd-line gd-head"><input id="gd-all" aria-label="选择本页可报价商品" type="checkbox"><span>商品 / SKU</span><span>发货仓</span><span>可分销 / 实物</span><span>供货价 / 单位</span><span>供货状态</span><span></span></div>
   ${shown.map((a,i)=>`<div class="gd-line"><input type="checkbox" data-sel="${i}" aria-label="选择 ${E(a.name+' '+a.wh)}" ${basket.has(a.key)?'checked':''} ${G.available(db,a)<a.moq?'disabled':''}>
   <button class="gd-name" data-edit="${i}">${E(a.name)}<small>${E([a.sku,a.spec].filter(Boolean).join(' · '))}</small></button>
   <div>${E(a.wh)}<small>${a.drop?'中性代发':'批发采购'}</small></div><div><b>${G.available(db,a)}</b> / ${a.stock} ${E(a.unit)}<small>预留 ${G.reserved(db,a.key)} · 保护 ${a.buffer}</small></div>
   <div>${money(a.price)}<small>${a.moq} ${E(a.unit)}起订${a.steps.length?' · 阶梯价':''}</small></div>
   <div><span class="dx-tag ${status(a)==='可供货'?'':'idle'}">${status(a)}</span></div><button class="text-action" data-edit="${i}">管理</button></div>`).join('')||'<div class="dx-empty">没有符合条件的商品。</div>'}
   <div class="gd-pager"><span>共 ${list.length} 条 · 第 ${page+1} / ${pages} 页</span><div class="dx-actions">${button('gd-prev','上一页')}${button('gd-next','下一页')}</div></div>`
  const checks=()=>Array.from(home.querySelectorAll('[data-sel]:enabled'))
  function sync(){
   el('gd-all').checked=!!checks().length&&checks().every(x=>x.checked)
   el('gd-all').disabled=!checks().length
   el('gd-quote').textContent=basket.size?'创建报价（'+basket.size+'）':'创建报价'
   el('gd-reset').hidden=!basket.size
  }
  const add=b=>{const a=shown[b.dataset.sel];if(b.checked)basket.set(a.key,a.moq);else basket.delete(a.key)}
  on('[data-sel]',b=>{add(b);sync()});on('[data-edit]',b=>edit(shown[b.dataset.edit]))
  bind('gd-all',()=>{for(const b of checks()){b.checked=el('gd-all').checked;add(b)}sync()})
  bind('gd-prev',()=>{page--;draw()});bind('gd-next',()=>{page++;draw()})
  el('gd-prev').disabled=!page;el('gd-next').disabled=page+1>=pages;sync()
 }
 const template=()=>xls('接班人-供货模板',[G.headers],[23,34,20])
 function importer(){
  panel('批量导入商品',`<div class="gd-form"><div class="gd-tip">读取第一张表。首行请保留列名，条码和邮编建议设为文本。供货价与成本均以美元计。${button('gd-tpl','下载 Excel 模板','text-action')}</div>
   <label>选择 Excel 或 CSV 文件<input id="gd-file" type="file" accept=".xlsx,.csv,.tsv,.txt"></label>
   <label>或粘贴表格<textarea id="gd-raw" rows="7" placeholder="粘贴包含表头的数据"></textarea></label>${alertRow}${button('gd-read','检查并匹配列','primary')}</div>`,'gd-modal')
  bind('gd-tpl',template)
  bind('gd-read',async()=>{
   const file=el('gd-file').files[0],raw=el('gd-raw').value,b=el('gd-read');b.disabled=true
   try{
    if(file&&raw.trim())throw Error('请选择文件或粘贴数据中的一种。')
    const rows=file?await W.read(file):W.csv(raw)
    if(b.isConnected&&layer.open)mapSheet(rows)
   }catch(e){alertMsg(e.message||'无法读取文件。')}finally{b.disabled=false}
  })
 }
 function mapSheet(rows,map){
  if(rows.length<=1||!rows[0]?.length)throw Error('请粘贴列名和至少一行商品。')
  const head=Array.from(rows[0],x=>String(x??'').trim());map??=G.mapping(head)
  const line=([k,label],i)=>`<label>${label}${i<5?' *':''}<select name="${k}">${option(-1,'不导入',map[k])+head.map((v,j)=>option(j,(j+1)+' · '+(v||'无列名'),map[k])).join('')}</select></label>`
  form('核对表格列',`<div class="gd-tip">读取到 ${rows.length-1} 行，按 SKU 和发货仓匹配。未选择的列保留旧值，已选择列的空白会清空原值或恢复默认值。</div><div class="gd-fields">${G.schema.slice(0,5).map(line).join('')}</div>
  <details><summary>更多字段 · 已匹配 ${Object.values(map).slice(5).filter(i=>i>=0).length} 列</summary><div class="gd-fields">${G.schema.slice(5).map((x,i)=>line(x,i+5)).join('')}</div></details>
  <p>销售单位默认件，起订量默认 1，保护与占用库存默认 0，中性代发默认关闭。请确认数量与价格使用同一单位。</p>${alertRow}<button class="primary">校验并预览</button>`,v=>{
   const mapping=Object.fromEntries(Object.entries(v).map(([k,i])=>[k,+i]))
   const {out,errors}=G.validate(db,rows,mapping),n=out.filter(r=>r.old).length
   const overview=`<div class="gd-overview"><strong>新增 ${out.length-n} · 更新 ${n} · 错误 ${errors.length}</strong></div>`
   form('导入预览',overview+(errors.length?`<div class="gd-tip bad">请修复错误后重新导入。本次不会写入任何行。${button('gd-errors','导出错误清单','text-action')}</div>${errors.slice(0,30).map(([i,t])=>`<div>第 ${i} 行 · ${E(t)}</div>`).join('')}`:
    `<div class="gd-scroll">${out.slice(0,100).map(({a,old})=>`<div class="gd-item"><strong>${E(a.name)} · ${E(a.sku)} · ${E(a.wh)}</strong><span>${old?'原库存 '+old.stock+'，原价 '+money(old.price)+' · 更新':'新增'} ${a.stock} ${E(a.unit)} · ${money(a.price)} · 可分销 ${G.available(db,a)}</span></div>`).join('')}</div>${out.length>100?'<p>仅预览前 100 行，确认后写入所有通过校验的行。</p>':''}`)+
    `${alertRow}<div class="dx-actions">${button('gd-back','重新匹配')}${errors.length?button('gd-again','重新导入','primary'):'<button class="primary">确认写入 '+out.length+' 行</button>'}</div>`,()=>{
     if(errors.length)return
     write('导入商品 · 新增 '+(out.length-n)+' 条，更新 '+n+' 条',d=>{const merged=new Map(d.items.map(a=>[a.key,a]));for(const {a} of out)merged.set(a.key,a);d.items=Array.from(merged.values())})
     clear();done('已保存 '+out.length+' 条商品','items')
    })
   bind('gd-back',()=>mapSheet(rows,mapping));bind('gd-again',importer);bind('gd-errors',()=>xls('导入错误',[['原表行号','原因'],...errors],[15,70]))
  })
 }


 function edit(oldItem,copy){
  const raw=oldItem?G.raw(oldItem):copy?{...G.raw(copy),wh:'',stock:'',locked:0,buffer:0,prefix:'',region:'',base:'',extra:''}:{unit:'件',moq:1,locked:0,buffer:0,drop:'否'}
  const held=oldItem?G.reserved(db,oldItem.key):0
  const fields=keys=>`<div class="gd-fields">${keys.split(' ').map(k=>{
   const [,label,t]=G.schema.find(x=>x[0]===k),v=raw[k]??'',required=['sku','name','wh','stock','price','unit','moq'].includes(k),ro=oldItem&&(['sku','wh'].includes(k)||held&&k==='unit')
   const hint={tiers:'例 10:48;50:45',region:'例 US',prefix:'例 336,337',size:'长 × 宽 × 高',asset:'https://',unit:'件 / 箱 / 托',fee:'每单，免收填 0',base:'免收填 0',extra:'免收填 0'}[k]||''
   return `<label>${label}${t==='cash'?' ($)':''}${required?' *':''}${t==='bool'?`<select name="${k}">${['否','是'].map(x=>option(x,x,v)).join('')}</select>`:`<input name="${k}" value="${E(v)}" placeholder="${hint}" ${required?'required':''} ${ro?'readonly':''} ${['positive','count','weight','cash'].includes(t)?'inputmode="decimal"':''}>`}</label>`
  }).join('')}</div>`
  const f=form(oldItem?'管理商品 · '+oldItem.sku:copy?'同款增加发货仓':'新增商品',
   `<h3>商品与包装</h3>${fields('sku name wh unit stock price')}
   <details><summary>规格、条码与销售素材</summary>${fields('nameEn category brand spec barcode pack weight size asset returns')}</details>
   <h3>可分销数量与定价</h3>${fields('locked buffer moq cost tiers days')}<p>同一销售单位按数量分档，填写数量和单价，如 10:48;50:45。预留 ${held}，由已确认报价自动扣除。</p>
   <div id="gd-math" class="gd-tip" aria-live="polite"></div>
   <details ${oldItem?.region||oldItem?.drop?'open':''}><summary>本地配送与中性代发</summary>${fields('drop fee region prefix base extra')}<p>按配送国家和邮编前缀匹配。每行独立发货，基础运费加数量乘每单位运费。代发操作费每票另计。</p></details>
   ${alertRow}<div class="gd-bottom">${oldItem?button('gd-copy','增加发货仓')+button('gd-delete','移除','text-action'):''}<button class="primary">保存商品</button></div>`,v=>{
    const a=G.parse(v)
    if(!oldItem&&db.items.some(x=>x.key===a.key))throw Error('该 SKU 在此仓库已有记录，请编辑已有商品。')
    if(a.stock<a.locked+held)throw Error('实物库存不能低于已占用与已预留之和。')
    write((oldItem?'更新':'新增')+' '+a.sku+' · '+a.wh+' · 实物 '+a.stock+' '+a.unit,d=>d.items=[a,...d.items.filter(x=>x.key!==a.key)])
    clear();done('已保存 '+a.name,'items')
   })
  function update(){
   try{
    const a=G.parse(Object.fromEntries(new FormData(f)))
    el('gd-math').textContent='可分销 '+G.available(db,a)+' '+a.unit+' · '+(a.cost==null?'填写单位成本可试算毛利':('标准价下单位毛利 '+money(a.price-a.cost)+' · 毛利率 '+((1-a.cost/a.price)*100).toFixed(1)+'%'+(a.steps.some(x=>x[1]<a.cost)?' · 有阶梯价低于成本':'')))
   }catch(e){el('gd-math').textContent=e.message}
  }
  f.oninput=update;update()
  bind('gd-copy',()=>edit(null,oldItem))
  bind('gd-delete',()=>{
   if(held)return alertMsg('这款商品有预留库存，请先处理预留。')
   if(!confirm('从本机货盘移除 '+oldItem.sku+' · '+oldItem.wh+'？历史报价仍会保留。'))return
   try{write('移除商品 '+oldItem.sku+' · '+oldItem.wh,d=>d.items=d.items.filter(x=>x.key!==oldItem.key));clear();done('已移除商品')}catch(e){alertMsg(e.message)}
  })
 }
 function compose(){
  if(!basket.size){msg('请先勾选需要报价的商品。');return}
  const items=Array.from(basket.keys()).map(k=>db.items.find(a=>a.key===k))
  const f=form('创建经销报价',`<div class="gd-fields">
   <label>供货方英文名称<input name="supplier" required maxlength="120" value="${E(db.supplier)}"></label>
   <label>经销商名称<input name="dealer" required maxlength="120"></label>
   <label>交付方式<select name="mode"><option value="pickup">仓库自提</option><option value="ship">本地配送</option><option value="drop">中性代发</option></select></label>
   <label>报价有效期至<input name="valid" type="date" required min="${G.today()}" value="${G.today(7)}"></label>
   <label class="gd-dest" hidden>配送国家<input name="country" maxlength="48" value="${E(items[0].region)}"></label>
   <label class="gd-dest" hidden>收货邮编<input name="zip" maxlength="16"></label></div>
   <p>按仓库商品分别计费，每行一票。报价以美元计，未含税。客户版不包含成本、毛利及库存底数。</p>
   <div>${items.map((a,i)=>`<div class="gd-qrow"><div><strong>${E(a.name)} · ${E(a.wh)}</strong><small>${E(a.sku)} · 可供 ${G.available(db,a)} ${E(a.unit)} · 起订 ${a.moq}</small></div><label>数量<input name="qty${i}" type="number" min="${a.moq}" step="1" required value="${basket.get(a.key)}"></label><div id="gd-l${i}"></div></div>`).join('')}</div>
   <div id="gd-totals" aria-live="polite"></div><label>英文备注及交易条件<textarea name="notes" rows="2" maxlength="900"></textarea></label>
   ${alertRow}<div class="gd-bottom"><button class="primary" id="gd-create">保存并预览英文报价</button></div>`,v=>{
    const {lines,dest,total}=calc()
    if(lines.some(l=>l.issue)||!v.supplier.trim()||!v.dealer.trim()||!Number.isSafeInteger(total))throw Error('请检查报价资料和金额。')
    const q={id:'Q-'+G.today().replaceAll('-','')+'-'+uid().slice(0,6).toUpperCase(),created:Date.now(),valid:v.valid,lines,total,dest,notes:v.notes,state:'draft',supplier:v.supplier.trim(),dealer:v.dealer.trim()}
    write('创建报价 '+q.id+' · '+q.dealer,d=>{d.supplier=q.supplier;d.quotes.unshift(q)})
    basket.clear();done('报价已保存，尚未预留库存。','quotes');viewQuote(q)
   })
  function calc(){
   const v=Object.fromEntries(new FormData(f)),dest={drop:v.mode==='drop',ship:v.mode!=='pickup',country:v.country.trim(),zip:v.zip.trim()}
   f.querySelectorAll('.gd-dest').forEach(l=>{l.hidden=!dest.ship;l.querySelector('input').required=dest.ship})
   const lines=items.map((a,i)=>G.quote(db,a,+v['qty'+i],dest))
   let total=0,goods=0,freight=0,cost=0,known=true
   lines.forEach((l,i)=>{
    const a=items[i]
    el('gd-l'+i).innerHTML=l.issue?`<b class="gd-err">${E(l.issue)}</b>`:`<b>${money(l.total)}</b><small>${money(l.rate)} / ${E(a.unit)} · 配送及代发 ${money(l.freight+l.fee)}</small>`
    total+=l.total;goods+=l.goods;freight+=l.freight+l.fee;cost+=l.qty*a.cost;if(a.cost==null)known=false
   })
   const blocked=lines.some(l=>l.issue)||!Number.isSafeInteger(total)
   el('gd-create').disabled=blocked
   el('gd-totals').innerHTML=blocked?'<div class="gd-tip bad">请先处理商品行中的问题。</div>':`<div class="gd-overview"><strong>合计 ${money(total)}</strong><span>货款 ${money(goods)} · 配送及代发 ${money(freight)}</span></div><p>${known?'内部商品毛利 '+money(goods-cost)+' · '+((1-cost/goods)*100).toFixed(1)+'% · 不含配送、税费及其他费用':'部分商品未填成本，不估算毛利。'}</p>`
   return {lines,total,dest}
  }
  f.oninput=calc;calc()
 }
 const labels={draft:'已报价',held:'已预留',shipped:'已登记出库',void:'已作废'}
 const statusLabel=q=>q.origin==='store'?(q.state==='draft'?q.valid<G.today()?'已过期':'待确认':q.state==='void'?'已取消':labels[q.state]):labels[q.state]
 const delivery=q=>q.dest.ship?(q.dest.drop?'Neutral dropshipping':'Local delivery')+' · '+q.dest.country+' '+q.dest.zip:'Warehouse pickup'
 const date=n=>new Date(n).toLocaleDateString('sv-SE')
 function quotes(){
  el('gd-main').innerHTML=`<section class="dx-box"><header><strong>报价记录</strong>${button('gd-pick','去货盘选品','primary')}</header>
   ${db.quotes.map((q,i)=>`<button class="dx-row dx-flex" data-view="${i}"><div><strong>${E(q.dealer)}</strong><small>${E(q.id)} · ${date(q.created)}</small></div><div>${money(q.total)} · ${q.lines.length} 行<small>有效期至 ${E(q.valid)}</small></div><span class="dx-tag ${q.state==='void'?'idle':''}">${statusLabel(q)}${q.valid<G.today()&&['held','draft'].includes(q.state)?' · 已到期':''}</span><b>查看报价</b></button>`).join('')||'<div class="dx-empty">在我的货盘中勾选商品，按采购数量生成阶梯报价。</div>'}</section><p class="dx-note">保存报价后，价格按开单时的条件保留。预留会减少可分销数量，到期需手动释放。出库登记仅更新本机台账。</p>`
  bind('gd-pick',()=>{tab='items';render()});on('[data-view]',b=>viewQuote(db.quotes[b.dataset.view]))
 }
 function viewQuote(q){
  const order=q.origin==='store',title=order?'Purchase request':'Trade quotation'
  const rows=[[title,q.id,q.state==='void'?'VOID':'USD · Excluding tax'],['Supplier',q.supplier],['Prepared for',q.dealer],['Issued',date(q.created),'Valid through',q.valid],['Fulfillment',delivery(q)],[],['SKU','Product','Specification','Warehouse','Unit','Qty','Unit price','Goods','Freight','Handling','Total USD','Lead days','Return terms'],
  ...q.lines.map(l=>[l.sku,l.name,l.spec,l.wh,l.unit,l.qty,l.rate/100,l.goods/100,l.freight/100,l.fee/100,l.total/100,l.days??'TBC',l.terms]),[],['Total USD',q.total/100],['Terms',q.notes],['Availability and delivery are subject to confirmation.']]
  const ops={draft:[['held',order?'确认并预留':'预留库存'],['void',order?'拒绝申请':'作废报价']],held:[['shipped','登记出库'],['draft','释放预留']]}[q.state]||[]
  panel((order?'商城采购 · ':'报价详情 · ')+statusLabel(q),`<div class="gd-form"><div class="gd-print" lang="en"><div class="dx-flex"><strong>${E(q.supplier)}</strong><b>${E(q.id)}</b></div>
   <h2>${q.state==='void'?'VOID · ':''}${title}</h2>${order?'<p>Buyer reference · '+E(q.reference)+'</p>':''}<p>Prepared for ${E(q.dealer)}<br>Issued ${date(q.created)} · Valid through ${E(q.valid)}<br>${E(delivery(q))} · USD, excluding tax</p>
   ${q.lines.map(l=>`<div class="gd-item"><div class="dx-flex"><strong>${E(l.name)} · ${E(l.sku)}</strong><b>${money(l.total)}</b></div>
    <p>${E([l.wh,l.spec].filter(Boolean).join(' · '))} · ${l.qty} × ${money(l.rate)} / ${E(l.unit)}<br>Freight ${money(l.freight)} · Handling ${money(l.fee)} · Lead time ${l.days==null?'to be confirmed':l.days+' days'}${l.terms?'<br>Returns · '+E(l.terms):''}</p></div>`).join('')}
   <h2>Total USD ${money(q.total)}</h2><p>${E(q.notes)}<br>Availability and delivery are subject to confirmation.</p></div>
   <div class="dx-actions">${button('gd-xquote','下载客户版 Excel','btn','export')}${button('gd-print','打印 / PDF')}</div>
   ${order&&q.state==='held'?'<div class="gd-fields"><label>承运商（可选）<input id="mc-carrier" maxlength="80"></label><label>物流单号（可选）<input id="mc-track" maxlength="100"></label></div>':''}${order&&q.tracking?'<p>'+E(q.carrier)+' · '+E(q.tracking)+'</p>':''}${alertRow}<p>预留与出库仅更新本机账本，不通知客户或仓库。</p><div class="dx-actions">${ops.map(([op,t],i)=>`<button data-move="${op}" class="${i?'btn':'primary'}">${t}</button>`).join('')}</div></div>`,'gd-modal')
  bind('gd-xquote',()=>xls(q.id,rows,[30,42,25,24,15,10,16,16,16,16,16,15,48]))
  bind('gd-print',()=>{const p=one('.gd-print',layer).cloneNode(true);p.id='gd-printout';document.body.append(p);try{window.print()}finally{p.remove()}})
  on('[data-move]',b=>{
   const op=b.dataset.move
   if(!confirm(b.textContent+' · '+q.id+'？'+(op==='shipped'?'将从实物库存扣减，操作不可撤销。':'仅记录在当前浏览器。')))return
   try{write(b.textContent+' · '+q.id,d=>{G.move(d,q.id,op);if(order&&op==='shipped'){const row=d.quotes.find(x=>x.id===q.id);row.tracking=el('mc-track').value.trim();row.carrier=el('mc-carrier').value.trim()}});done('已更新本机库存','quotes')}
   catch(e){alertMsg(e.message)}
  },layer)
 }
 layer.addEventListener('close',()=>{
  if(layer.open||!['stock','operations','distribution'].includes(studioPage))return
  try{if(TradeLedger.read().rev!==db.rev){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}}catch{}
 })
 addEventListener('storage',e=>{if(e.key===key&&!layer.open&&['stock','operations','distribution'].includes(studioPage)){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}})
 addEventListener('pageshow',e=>{if(e.persisted&&['stock','operations','distribution'].includes(studioPage)){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}})

 let view='items',filterWh='',filterText=''
 function merchant(sample,change){
  read()
  const root=el('distribution')
  const local=!sample
  document.body.classList.toggle('gd-active',local)
  document.body.classList.toggle('gd-private',local)
  el('mode-info').innerHTML=local?icon('stock',16)+' 本机商城':'<i></i>演示模式'
  el('mode-info').onclick=local?()=>openDesk('history'):projectMenu
  header().textContent=local?'经销商城与货盘共用本机记录 · 未连接外部仓库':'本地演示 · 模拟店铺'
  if(sample)return
  if(unavailable){root.textContent='货盘无法读取，请检查浏览器存储。';return}
  const req=db.quotes.filter(q=>q.origin==='store')
  const pending=req.filter(q=>q.state==='draft'&&q.valid>=G.today())
  root.innerHTML=`<div class="dx-heading"><div><h1>分销中心</h1><p>管理英文商城的供货范围，处理经销商采购申请。</p></div><div class="dx-actions">${button('mc-stock','商品与供货','btn','stock')}<a class="primary" href="/store.html" target="_blank" rel="noopener">${icon('distribution',17)}打开经销商城</a></div></div>
   <div class="dx-tabs">${[['items','商城商品'],['requests','采购申请'],['config','商城设置'],['legacy','原店铺演示']].map(([k,t])=>`<button data-mc="${k}" aria-pressed="${view===k}">${t}${k==='requests'&&pending.length?'<em>'+pending.length+'</em>':''}</button>`).join('')}</div><div id="mc-body"></div>`
  bind('mc-stock',()=>openDesk())
  on('[data-mc]',b=>{if(b.dataset.mc==='legacy')return change();view=b.dataset.mc;merchant(false,change)},root)
  const box=el('mc-body')
  if(view==='config'){
   box.innerHTML=`<section class="dx-box"><form class="gd-form mc-settings" id="mc-settings"><h3>商城供货信息</h3><label>供货方英文名称<input maxlength="120" name="supplier" value="${E(db.supplier)}" placeholder="Dealer Direct"></label>
   <label class="gd-check"><input type="checkbox" name="share" ${db.shareAssets?'checked':''}> 在商品详情中显示已录入的 HTTPS 素材网址</label>
   <p>现有货盘及后续新增商品自动进入商城，可按仓库商品下架。商城展示可分销数量、供货价与阶梯价。未填写英文品名时使用原商品名称。</p>
   <p>仅限当前浏览器，其他设备打开链接不能读取此货盘。正式对外开放前仍需接入共享数据与账户权限。</p>${alertRow}<button class="primary">保存设置</button></form></section>`
   el('mc-settings').onsubmit=e=>{
    e.preventDefault();const v=new FormData(e.target)
    try{write('更新经销商城设置',d=>{d.supplier=v.get('supplier').trim();d.shareAssets=v.has('share')});msg('已保存商城设置。')}catch(e){one('.gd-alert',box).textContent=e.message}
   };return
  }
  if(view==='requests'){
   box.innerHTML=`<section class="dx-box"><header><strong>商城采购申请</strong><select id="mc-state" aria-label="处理进度"><option value="">全部进度</option><option value="draft">待确认</option><option value="held">已预留</option><option value="shipped">已登记出库</option><option value="void">已取消</option></select></header><div id="mc-records"></div></section><p class="dx-note">确认前不会占用库存。登记出库只更新本机记录，不会通知承运商或自动扣款。</p>`
   function entries(){
    el('mc-records').innerHTML=req.map((q,i)=>el('mc-state').value&&el('mc-state').value!==q.state?'':`<button class="dx-row dx-flex" data-request="${i}"><div><strong>${E(q.dealer)} · ${E(q.reference)}</strong><small>${E(q.id)} · ${when(q.created)}</small></div><div>${E(q.lines[0].sku)} · ${q.lines.length} 项 · ${money(q.total)}<small>${E(delivery(q))}</small></div><span class="dx-tag ${q.state==='draft'?'idle':''}">${E(statusLabel(q))}</span><b>查看申请</b></button>`).join('')||'<p class="dx-empty">没有符合条件的采购申请。</p>'
    on('[data-request]',b=>viewQuote(req[b.dataset.request]),box)
   }
   el('mc-state').onchange=entries;entries();return
  }
  const places=Array.from(new Set(db.items.map(a=>a.wh)))
  if(!places.includes(filterWh))filterWh=''
  const online=db.items.filter(a=>TradeLedger.visible(db,a))
  box.innerHTML=`<section class="gd-overview"><div>${icon('distribution',22)}<strong>${online.length} 条仓库商品在架 · ${online.filter(a=>G.available(db,a)>=a.moq).length} 条可供货</strong></div><span>直接读取「我的货盘」 · 同一浏览器同步</span></section>
  <section class="dx-box"><header><strong>商城供货清单</strong><div class="dx-actions"><input id="mc-search" type="search" aria-label="搜索商品" placeholder="品名或 SKU" value="${E(filterText)}"><select id="mc-wh" aria-label="筛选仓库">${option('','全部仓库',filterWh)+places.map(w=>option(w,w,filterWh)).join('')}</select></div></header><div id="mc-lines"></div></section>
  <p class="dx-note">下架后停止接受新采购，原有货盘及已预留订单保留。库存不足的商品仍展示，无法提交采购。</p>`
  function list(){
   el('mc-lines').innerHTML=db.items.map((a,i)=>{
    if(filterWh&&a.wh!==filterWh||![a.name,a.nameEn,a.sku].join(' ').toLowerCase().includes(filterText.toLowerCase().trim()))return ''
    const online=TradeLedger.visible(db,a)
    return `<div class="dx-row dx-flex"><div><strong>${E(a.name)} · ${E(a.sku)}</strong><small>${E(a.wh)} · 可供 ${G.available(db,a)} ${E(a.unit)}</small></div><div>${money(a.price)} / ${E(a.unit)}<small>${a.moq} 起订 · ${a.steps.length} 档数量折扣</small></div><span class="dx-tag ${online?'':'idle'}">${online?'在架':'已下架'}</span><div class="dx-actions">${online?`<a class="btn" href="/store.html?sku=${encodeURIComponent(a.sku)}&amp;wh=${encodeURIComponent(a.wh)}" target="_blank" rel="noopener">查看商品</a>`:''}<button class="btn" data-toggle="${i}">${online?'下架':'上架'}</button></div></div>`
   }).join('')||'<div class="dx-empty">'+(db.items.length?'没有匹配的商品。':'在「商品与供货」录入或导入商品后，商城会自动显示。')+'</div>'
   on('[data-toggle]',b=>{
    const a=db.items[b.dataset.toggle]
    try{write(b.textContent+' · '+a.sku+' · '+a.wh,d=>{const set=new Set(d.hidden||[]);if(set.has(a.key))set.delete(a.key);else set.add(a.key);d.hidden=[...set]});merchant(false,change)}catch(e){msg(e.message,true)}
   },box)
  }
  el('mc-search').oninput=e=>{filterText=e.target.value;list()}
  el('mc-wh').onchange=e=>{filterWh=e.target.value;list()}
  list()
 }

 return {navigate,openDesk,merchant}
})()

