
(()=>{
 const N=Network,E=Demo.escape,$=id=>document.getElementById(id),usd=N.usd,db=()=>N.db()
 const modal=$('store-dialog'),root=$('store-work'),shopSelect=$('shop')
 const id=()=>Demo.uid()
 const current=()=>N.shop(shopSelect.value)
 const listings=()=>db().listings.filter(a=>a.shop===shopSelect.value)
 const sales=()=>db().sales.filter(a=>a.shop===shopSelect.value)
 const items=()=>Demo.data.inventory.map(p=>N.inventory(p.id,dealerId))
 const tag=(text,on=true)=>`<span class="dx-tag ${on?'':'idle'}">${E(text)}</span>`
 const act=(el,fn)=>{if(el)el.onclick=fn}
 const bind=(selector,fn)=>document.querySelectorAll(selector).forEach(b=>act(b,()=>fn(b)))
 const info=(k,v)=>`<div class="sheet-line"><span>${k}</span><b>${v}</b></div>`
 const stamp=t=>new Date(t*1000).toLocaleString('en-US',{timeZone:'America/New_York',timeZoneName:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
 const warning=msg=>`<p class="shop-warning">${E(msg)}</p>`
 let timeout,sku='coping',term='',filter='',storeId='',dealerId=''
 const pages={catalog:'Catalog',listings:'My products',orders:'Store orders',support:'Sourcing & support'}
 const page=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'catalog'
 function say(t){
  clearTimeout(timeout);$('store-message').hidden=false;$('store-message').textContent=t
  timeout=setTimeout(()=>$('store-message').hidden=true,4800)
 }
 function dialog(title,content,submit){
  modal.innerHTML=`<header><h2>${E(title)}</h2><button aria-label="Close" id="close-dialog">${icon('close')}</button></header><form id="shop-form" class="dx-form">${content}<div role="alert" id="shop-error"></div></form>`
  act($('close-dialog'),()=>modal.close())
  $('shop-form').onsubmit=async e=>{
   e.preventDefault()
   if(!submit)return
   const f=e.currentTarget
   if(f.dataset.locked)return
   f.dataset.locked='yes'
   try{await submit(Object.fromEntries(new FormData(f)),e.submitter?.value)}
   catch(err){if($('shop-error'))$('shop-error').textContent=err.message;else say(err.message)}
   finally{delete f.dataset.locked}
  }
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
 }
 function route(p){
  filter='';term='';modal.close()
  if(page()!==p)location.hash=p
  else render()
 }
 function commit(label,next=page(),note='Saved locally.'){
  Demo.save(label,dealerId);route(next);say(note)
 }
 addEventListener('pageshow',e=>{if(e.persisted){modal.close();start()}})
 const catalogUrl=()=>'/dealer.html?space='+encodeURIComponent(Demo.handler)
 function start(){
  Demo.read()
  try{
   if(Demo.route!=='s')throw Error('Access required')
   dealerId=Demo.sample().d.id
  }catch{
   modal.close();root.innerHTML='<h1>Dealer approval required</h1><p>Open an active dealer space or request access through your invitation.</p><a class="primary" href="/dealer.html">View invitation</a>'
   $('store-nav').hidden=true;shopSelect.hidden=true;$('add-shop').hidden=true;return
  }
  let shops=db().shops.filter(a=>a.dealer===dealerId)
  if(!shops.length){
   const a={name:Demo.sample().data.company,platform:'Manual',id:id(),dealer:dealerId}
   db().shops.push(a);Demo.save();shops=[a]
  }
  const saved=sessionStorage.getItem('shop-'+dealerId)
  storeId=shops.find(a=>a.id===(storeId||saved))?.id||shops[0].id
  shopSelect.replaceChildren(...shops.map(a=>new Option(a.name+' · '+a.platform,a.id)))
  shopSelect.value=storeId;sessionStorage.setItem('shop-'+dealerId,storeId)
  $('dealer-link').href=catalogUrl()
  $('account').textContent=Demo.sample().data.company+'  /  USD'
  render()
 }
 function render(){
  if(!current())return
  document.querySelector('#store-nav nav').innerHTML=Object.entries(pages).map(([k,v])=>`<a href="#${k}" ${k===page()?'aria-current="page"':''}>${v}${['listings','orders'].includes(k)?`<span>${k==='listings'?listings().length:sales().length}</span>`:''}</a>`).join('')
  ;({catalog,listings:products,orders,support})[page()]()
 }
 function heading(title,sub,actions=''){
  return `<div class="dx-heading"><div><h1>${title}</h1><p>${sub}</p></div><div class="dx-actions">${actions}</div></div>`
 }
 act($('add-shop'),()=>dialog('Add a sales channel',`<label>Store name<input name="name" required maxlength="60" placeholder="Store or showroom name"></label><label>Channel<select name="platform"><option>Manual</option><option>Shopify</option><option>WooCommerce</option><option>Marketplace</option></select></label><p>Channels are simulated in this browser. Orders can be entered manually or imported as CSV. No store credentials are needed.</p><button class="primary">Create demo store</button>`,v=>{
  Demo.read();const name=v.name.trim()
  if(!name||db().shops.some(x=>x.dealer===dealerId&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique store name.')
  storeId=id();db().shops.push({name,platform:v.platform,dealer:dealerId,id:storeId});Demo.save('已添加演示店铺',dealerId);modal.close();start();route('catalog')
 }))
 shopSelect.onchange=()=>{storeId=shopSelect.value;term='';filter='';start()}
 addEventListener('hashchange',()=>{term='';filter='';modal.close();window.scrollTo(0,0);start()})
 addEventListener('storage',e=>{if(e.key==='jbr.local.v3'){if(modal.open){say('Supply changed. Close this panel to refresh.');modal.addEventListener('close',start,{once:true})}else start()}})
 function catalog(){
  const all=items(),p=all.find(a=>a.id===sku)||all[0],l=N.list(shopSelect.value,p.id)
  sku=p.id
  root.innerHTML=heading('Product catalog','Explore local supply and build your store assortment.',`<button class="btn" id="source-btn">${icon('search',17)} Request sourcing</button><a class="btn" href="${catalogUrl()}#supply-section">${icon('export',17)} Sales materials</a>`)+
  `<div class="store-grid"><section class="dx-box assort"><header><strong>${icon('warehouse',19)} Tampa, FL</strong><input type="search" aria-label="Search products" placeholder="Search product or SKU" id="sku-search" value="${E(term)}"></header>
  <div class="catalog-line dx-label"><span>Product</span><span>Trade / case</span><span>Available</span></div><div id="shelf"></div>
  <div class="spec-sheet"><small>PRODUCT DETAILS</small><h2>${E(p.name)}</h2><p>${E(p.description)}</p>
  ${info('Supplier SKU',E(p.id.toUpperCase()))}${info('Selling unit',E(p.unit))}${info('Local freight',usd(100*N.commerce().warehouse.shipping.base_per_order)+' + '+usd(100*p.shipping_per_unit)+' / case')}${info('Neutral packaging',N.enabled(dealerId)&&N.policy(p.id).enabled?'Available':'Paused')}
  <p>Confirm dimensions and finish before publishing. Availability excludes protected stock and orders under review.</p></div></section>
  <aside class="dx-box calc"><small>LISTING PREVIEW</small><h2>${E(p.name)}</h2><p>Estimate a single case delivered from Tampa.</p><div class="two-field"><label>Retail / case ($)<input id="retail" type="number" min="0.01" step=".01" max="100000" value="${l?N.quote(l).retail/100:p.default_sale}"></label><label>Delivery ZIP<input id="estimate-zip" maxlength="5" inputmode="numeric" value="${l?E(l.zip):'33602'}"></label></div>
  <div id="economics" aria-live="polite"></div>
  <button class="primary" id="prepare">${l?'Edit listing':'Add to my products'}</button>
  <p>Only local demo listings are created. No external store will change.</p><a class="store-link" href="${catalogUrl()}&sku=${encodeURIComponent(sku)}">Buy directly from supplier</a></aside></div>`
  function shelf(){
   $('shelf').innerHTML=all.filter(a=>(a.name+' '+a.id+' '+a.category).toLowerCase().includes(term.trim().toLowerCase())).map(a=>{
    const listed=N.list(storeId,a.id)
    return `<button class="catalog-line" aria-pressed="${a.id===sku}" data-item="${a.id}"><strong>${E(a.name)}<small>${E(a.id.toUpperCase())} · ${listed?N.quote(listed).status:E(a.category)}</small></strong><span>${usd(a.cents)}</span><span>${tag(a.available?a.available+' cases':'On hold',a.available>0)}</span></button>`
   }).join('')||'<p class="dx-empty">No matching products.</p>'
   bind('[data-item]',b=>{sku=b.dataset.item;catalog();if(innerWidth<790)document.querySelector('.calc').scrollIntoView({block:'start'})})
  }
  shelf()
  $('sku-search').oninput=e=>{term=e.target.value;shelf()}
  const update=()=>{
   const v=+$('retail').value,price=Math.round(v*100),zip=$('estimate-zip').value,calc=N.calc(p,1,zip)
   const valid=price>0&&$('retail').checkValidity(),profit=valid&&calc.cost!=null?price-calc.cost:null
   $('economics').innerHTML=info('Product cost',usd(p.cents))+info('Estimated freight',usd(calc.freight))+info('Delivered cost',usd(calc.cost))+`<div class="margin-box ${profit<0?'loss':''}"><small>Gross profit / case</small><div><strong>${usd(profit)}</strong><span>${profit!=null?(profit/price*100).toFixed(1)+'% margin':''}</span></div></div>`+(calc.cost==null?warning('No local rate. Try a supported ZIP starting with '+N.commerce().warehouse.shipping.demo_zip_prefixes.join(', ')+'.'):!valid?warning('Enter a valid retail price.'):!p.available?warning('Distribution paused or no stock available.'):'<p>Before taxes, selling fees and returns.</p>')
   $('prepare').disabled=!valid||calc.cost==null
  }
  $('retail').oninput=$('estimate-zip').oninput=update;update()
  act($('prepare'),()=>editItem(p.id,{retail:Math.round(+$('retail').value*100),zip:$('estimate-zip').value}))
  act($('source-btn'),()=>request())
 }
 function editItem(sku,preset={}){
  const p=N.inventory(sku,dealerId),old=N.list(storeId,sku)
  const l={code:sku.toUpperCase(),name:p.name,copy:p.description,margin:25,auto:false,zip:'33602',retail:p.default_sale*100,...old,...preset,sku,shop:storeId}
  dialog(old?'Edit store product':'Prepare a listing',`<p>Supplier SKU <b>${E(sku.toUpperCase())}</b> · ${E(p.name)} · ${p.available} cases available</p><label>Store title<input name="name" required maxlength="100" value="${E(l.name)}"></label><div class="two-field"><label>Store SKU<input name="code" required maxlength="48" value="${E(l.code)}"></label><label>Pricing ZIP<input name="zip" required pattern="[0-9]{5}" value="${E(l.zip)}"></label></div><label>Listing copy<textarea name="copy" required rows="2" maxlength="1600">${E(l.copy)}</textarea></label>
  <div class="two-field"><label>Price rule<select name="rule"><option value="fixed">Fixed price</option><option value="margin" ${l.auto?'selected':''}>Target margin</option></select></label><label id="fixed-field">Retail / case ($)<input type="number" name="retail" required min="0.01" max="100000" step=".01" value="${l.retail/100}"></label><label id="margin-field">Target margin (%)<input type="number" name="margin" required min="0" max="90" step="1" value="${l.margin}"></label></div>
  <div class="dx-paper" id="rule-readout"></div><p>Target pricing adjusts with supplier costs for one case to the pricing ZIP. Existing orders retain the original sale price. Listings and inventory sync locally only.</p><div class="dx-actions"><button class="btn" value="draft">${old?.live?'Unpublish to draft':'Save draft'}</button><button class="primary" value="live">${old?.live?'Update listing':'Publish to demo store'}</button></div>`,(v,how)=>{
   Demo.read();const item=read();item.live=how==='live'
   if(!Number.isInteger(item.margin)||item.margin<0||item.margin>90) item.margin=25
   if(!N.isRef(item.code)||!item.name||!item.copy)throw Error('Provide a title, description and a valid store SKU. Use letters, digits, dots, dashes or underscores.')
   if(listings().some(x=>x.code===item.code&&x.sku!==sku))throw Error('This store SKU is already linked to another item.')
   const q=N.quote(item)
   if(item.live&&q.status!=='Listed')throw Error('Cannot publish. Check stock, account permissions, ZIP and retail price.')
   if(item.auto&&q.retail!=null)item.retail=q.retail
   db().listings=[item,...db().listings.filter(x=>!(x.shop===storeId&&x.sku===sku))]
   commit(item.live?'已在演示店铺发布商品':'已保存店铺商品草稿','listings',item.live?'Listed in the local demo store.':'Draft saved.')
  })
  const f=$('shop-form').elements
  function read(){return {...l,name:f.name.value.trim(),copy:f.copy.value.trim(),zip:f.zip.value.trim(),code:f.code.value.trim().toUpperCase(),retail:Math.round(+f.retail.value*100),auto:f.rule.value==='margin',margin:+f.margin.value}}
  function update(){
   const v=read();$('fixed-field').hidden=f.retail.disabled=v.auto;$('margin-field').hidden=f.margin.disabled=!v.auto
   const q=N.quote({...v,live:true})
   $('rule-readout').textContent=q.cost==null?'Local freight unavailable. Change the pricing ZIP.':'Delivered cost '+usd(q.cost)+' · Retail '+usd(q.retail)+' · Gross profit '+usd(q.retail-q.cost)
  }
  $('shop-form').oninput=update;update()
 }
 function download(file,rows){
  const format=v=>{let s=String(v);if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([rows.map(row=>row.map(format).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 function products(){
  root.innerHTML=heading('My products','Manage drafts, link existing store SKUs and review local price changes.',`<button class="btn" id="dx-export" ${listings().length?'':'disabled'}>${icon('export',17)} Export CSV</button><a class="primary" href="#catalog">Add products</a>`)+`<section class="dx-box"><header><strong>${E(current().name)}</strong><button id="dx-sync" class="btn">${icon('sync',16)} Sync supply</button></header><div class="dx-row prod-cols dx-label"><span>Store product / SKU</span><span>Rule</span><span>Stock</span><span>Retail</span><span>Status</span><span></span></div>
  ${listings().map(l=>{
   const {p,retail,status}=N.quote(l)
   return `<div class="dx-row prod-cols"><strong>${E(l.name)}<small>${E(l.code)} · Supplier ${E(l.sku.toUpperCase())}</small></strong><span>${l.auto?l.margin+'% margin':'Fixed'}<small>ZIP ${E(l.zip)}</small></span><span>${p.available} cases</span><span>${usd(retail)}</span><div>${tag(status,status==='Listed')}</div><div class="dx-actions"><button class="btn" data-edit="${l.sku}">Edit</button>${status==='Listed'?`<button class="primary" data-sale="${l.sku}">New order</button>`:''}</div></div>`
  }).join('')||'<div class="dx-empty">Choose a product from the catalog to start your first listing. <a href="#catalog">Browse catalog</a></div>'}</section><p class="dx-note">Availability and target prices reflect current demo supply. Fixed prices below delivered cost are put on hold. No external channel is connected.</p>`
  bind('[data-edit]',b=>editItem(b.dataset.edit));bind('[data-sale]',b=>newOrder(N.list(storeId,b.dataset.sale)))
  act($('dx-sync'),()=>{start();say('Updated from the local supplier catalog.')})
  act($('dx-export'),()=>download('store-products.csv',[['store_sku','title','supplier_sku','description','retail_usd','stock','status'],...listings().map(l=>{const q=N.quote(l);return [l.code,l.name,l.sku,l.copy,(q.retail/100).toFixed(2),q.p.available,q.status]})]))
 }


 const header='order_id,store_sku,quantity,unit_price,zip'
 const ready=()=>listings().filter(l=>N.quote(l).status==='Listed')
 const ref=()=>'ORD-'+id().slice(-6).toUpperCase()
 function importRows(raw){
  Demo.read()
  const rows=N.parseOrders(raw,storeId),fresh=rows.filter(s=>!s.duplicate)
  if(rows.some((s,i)=>rows.some((r,j)=>j<i&&s.ref===r.ref&&(r.code!==s.code||r.retail!==s.retail||r.qty!==s.qty||s.zip!==r.zip))))throw Error('Conflicting rows for the same order ID. Import a single SKU per order.')
  if(!fresh.length)throw Error('These order IDs already exist in this store.')
  db().sales.unshift(...fresh)
  commit('店铺导入 '+fresh.length+' 笔演示订单','orders',fresh.length+' added for review · '+(rows.length-fresh.length)+' duplicates skipped.')
 }
 function newOrder(l=ready()[0]){
  if(!l)return route('catalog')
  dialog('Enter a store order',`<p>Use a fictional paid order awaiting fulfillment. Do not enter customer details.</p>
   <label>Store order ID<input name="ref" maxlength="48" required value="${ref()}"></label>
   <label>Product<select name="code" id="sold">${ready().map(x=>`<option value="${E(x.code)}" ${l.code===x.code?'selected':''}>${E(x.code+' · '+x.name)}</option>`).join('')}</select></label>
   <div class="two-field"><label>Cases<input name="qty" type="number" min="1" max="9999" value="1" required></label><label>Sale price / case ($)<input name="price" type="number" min=".01" step=".01" required max="100000"></label></div>
   <label>Delivery ZIP<input name="zip" required pattern="[0-9]{5}"></label>
   <button class="primary">Add for review</button>`,v=>importRows([v.ref,v.code,v.qty,v.price,v.zip].join(',')))
  const f=$('shop-form').elements
  $('sold').onchange=()=>{const x=ready().find(a=>a.code===f.code.value);f.price.value=(N.quote(x).retail/100).toFixed(2);f.zip.value=x.zip}
  $('sold').onchange()
 }
 function upload(){
  const l=ready()[0],example=[header,[ref(),l?.code||'POOL-01',1,l?(N.quote(l).retail/100).toFixed(2):130,l?.zip||'33602'].join(',')].join('\n')
  dialog('Import store orders',`<p>Import up to 200 paid demo orders. One SKU per order ID. Existing IDs are skipped. Use fictional data only.</p>
   <label>Choose CSV<input id="csv-file" type="file" accept=".csv,text/csv"></label>
   <label>Paste CSV<textarea name="raw" required rows="6" id="csv-text" placeholder="${E(example)}"></textarea></label>
   <small>${header}</small><div class="dx-actions"><button class="btn" type="button" id="example">Use example</button><button class="primary">Import for review</button></div>`,v=>importRows(v.raw))
  act($('example'),()=>$('csv-text').value=example)
  $('csv-file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   if(file.size>100000)return $('shop-error').textContent='Choose a CSV under 100 KB.'
   $('csv-text').value=await file.text()
  }
 }

 function batch(){
  Demo.read()
  const pool=sales().filter(s=>!s.order).sort((a,b)=>a.created-b.created)
  if(!pool.length){start();say('No orders awaiting submission.');return}
  const floor=current().floor??15
  let matches=[]
  dialog('Review a fulfillment batch',`<p>All unsubmitted orders in ${E(current().name)}, oldest first. Only orders with a linked SKU, local freight, enough stock and the required margin can be included.</p>
   <label>Minimum gross margin (%)<input id="floor" required type="number" min="0" max="99" step="1" value="${floor}"></label>
   <div id="bundle"></div><div class="dx-paper" id="batch-cost"></div>
   <label><input type="checkbox" id="batch-consent" required> I approve these simulated purchases for neutral shipping. No charges will be made.</label>
   <button class="primary" id="batch-submit">Submit eligible orders</button>`,async()=>{
    const approved=matches.slice(),threshold=+$('floor').value
    if(!approved.length)return
    $('batch-submit').disabled=true
    Demo.read()
    current().floor=threshold;Demo.save()
    let count=0
    for(const row of approved){
     Demo.read()
     const s=sales().find(o=>o.id===row.id)
     if(!s||s.order)continue
     const k=N.check(s)
     if(k.issue||k.cost!==row.cost||s.zip!==row.zip||s.qty!==row.qty||s.retail!==row.retail||k.l.sku!==row.sku)continue
     try{
      const tk=await rpc('quote-ticket',{sku:k.l.sku,quantity:s.qty,retail_price:s.retail/100,zip:s.zip})
      if(tk.quote.total_cents!==row.cost)continue
      await rpc('checkout',{quote_id:tk.id,request_id:s.id,reference:'DS-'+s.id.toUpperCase(),neutral:true,consent:true})
      count++
     }catch{continue}
    }
    Demo.read();route('orders');say(count+' submitted · '+(pool.length-count)+' skipped. Review remaining orders individually.')
   })
  function update(){
   const values=N.plan(pool,+$('floor').value)
   matches=values.filter(v=>!v.issue)
   $('batch-consent').checked=false
   $('batch-submit').disabled=!matches.length||!$('floor').checkValidity()
   $('bundle').innerHTML=values.map(v=>info(E(v.ref)+' · '+v.qty+' × '+E(v.code),v.issue?tag(v.issue,false):usd(v.cost)+' · '+(v.margin/100).toFixed(1)+'%')).join('')
   $('batch-cost').innerHTML=info('Eligible orders',matches.length+' of '+pool.length)+info('Supply & freight',usd(matches.reduce((a,v)=>a+v.cost,0)))+info('Gross profit',usd(matches.reduce((a,v)=>a+v.profit,0)))
  }
  $('floor').oninput=update;update()
 }

 function exportOrders(){
  download('store-orders.csv',[['order_id','store_sku','quantity','unit_price','zip','supplier_order','stage','carrier','tracking','supply_usd','gross_profit_usd'],...sales().map(s=>{
   const o=N.findOrder(s.order),f=N.delivery(s.order),k=N.check(s),cost=o?s.cost:k.cost
   return [s.ref,s.code,s.qty,(s.retail/100).toFixed(2),s.zip,f?.reference||'',o?N.stateLabel[o.state]:k.issue||'Ready to submit',f?.carrier||'',f?.tracking||'',cost==null?'':(cost/100).toFixed(2),cost==null?'':((s.qty*s.retail-cost)/100).toFixed(2)]
  })])
 }
 function orders(){
  root.innerHTML=heading('Store orders','Check your margin and approve supply before each shipment.',`${sales().some(s=>!s.order)?'<button class="btn" id="batch">Review batch</button>':''}${sales().length?'<button class="btn" id="export-orders">Export orders</button>':''}<button class="btn" id="import-orders">${icon('export',16)} Import CSV</button>${ready().length?'<button class="primary" id="enter-order">Enter order</button>':'<a class="primary" href="#catalog">List a product</a>'}`)+
  `<section class="dx-box"><header><strong>${E(current().name)}</strong><div class="dx-actions"><input type="search" id="orders-search" aria-label="Search orders" placeholder="Order ID or SKU" value="${E(term)}"><select id="stage" aria-label="Filter by stage"><option value="">All stages</option><option value="blocked">Needs attention</option><option value="ready">Ready to submit</option><option value="sent">Submitted</option><option value="shipped">In transit</option><option value="delivered">Delivered</option></select></div></header>
  <div class="dx-row prod-cols dx-label"><span>Order / SKU</span><span>Sales</span><span>Supply incl. freight</span><span>Gross profit</span><span>Status</span><span></span></div><div id="order-body"></div></section>
  <p class="dx-note">ZIP estimates apply only to the local demo delivery area. Gross profit excludes channel fees, tax and returns. Imported orders stay here until you confirm a supplier request.</p>`
  function draw(){
   $('order-body').innerHTML=sales().map(s=>{
    const o=N.findOrder(s.order),k=N.check(s),state=o?'sent':k.issue?'blocked':'ready'
    if(filter&&filter!==state&&filter!==o?.state||!(s.ref+' '+s.code).includes(term.trim().toUpperCase()))return ''
    const cost=o?s.cost:k.cost,rev=s.qty*s.retail,tracking=N.delivery(s.order)?.tracking
    return `<button class="dx-row prod-cols" data-review="${s.id}"><strong>${E(s.ref)}<small>${E(s.code)} × ${s.qty} · ${E(s.zip)}</small></strong><span>${usd(rev)}<small>Sales</small></span><span>${usd(cost)}<small>Supply</small></span><span>${usd(cost==null?null:rev-cost)}<small>Gross profit</small></span><div>${tag(o?N.stateLabel[o.state]:k.issue||'Ready to submit',o?o.state!=='cancelled':!k.issue)}${tracking?'<small>'+E(tracking)+'</small>':''}</div><b class="store-link">${o?'Track order':k.issue?'Resolve':'Review'} →</b></button>`
   }).join('')||'<div class="dx-empty">No matching orders. Enter an order or import a CSV to start.</div>'
   bind('[data-review]',b=>review(b.dataset.review).catch(err=>say(err.message)))
  }
  $('stage').value=filter;$('stage').onchange=e=>{filter=e.target.value;draw()}
  $('orders-search').oninput=e=>{term=e.target.value;draw()};draw()
  act($('export-orders'),exportOrders);act($('batch'),batch);act($('enter-order'),()=>newOrder());act($('import-orders'),upload)
 }
 async function rpc(part,body){
  const r=await fetch('/api/space/'+Demo.handler+'/'+part,{method:'POST',body:JSON.stringify(body)})
  const j=await r.json();if(!r.ok)throw Error(j.error);return j
 }
 async function review(key){
  Demo.read()
  const s=sales().find(a=>a.id===key)
  if(!s)return start()
  const k=N.check(s),o=N.findOrder(s.order),f=N.delivery(s.order),cost=o?s.cost:k.cost,rev=s.qty*s.retail
  const brief=`<p>${E(s.code)} × ${s.qty} · ZIP ${E(s.zip)} · ${stamp(s.created)}</p><div class="dx-paper">${info('Store sale',usd(rev))}${info('Trade cost',usd(o?o.quote.goods_cents:k.goods))}${info('Delivery',usd(o?o.quote.freight_cents:k.freight))}${info('Total payable',usd(cost))}${info('Estimated gross profit',usd(cost==null?null:rev-cost))}</div>`
  if(o){
   dialog(s.ref+' · '+N.stateLabel[o.state],brief+`<strong>Neutral shipping · ${E(f.reference)}</strong>
   <div>${[{at:o.created,state:'requested'},...(o.history||[])].map(a=>info(N.stateLabel[a.state],stamp(a.at))).join('')}</div>${f.tracking?info(E(f.carrier),E(f.tracking)):''}
   <button class="btn" id="claim" type="button">Report an issue</button>`)
   act($('claim'),()=>request(o.id));return
  }
  if(k.issue){
   dialog(s.ref+' · Review needed',brief+warning(k.issue)+`<label>Map this order to a store product<select name="code" required><option value="">Choose a listing</option>${listings().map(x=>`<option value="${E(x.code)}" ${s.code===x.code?'selected':''}>${E(x.code+' · '+x.name)}</option>`).join('')}</select></label>
    <label>Confirm delivery ZIP<input name="zip" required pattern="[0-9]{5}" value="${E(s.zip)}"></label><p>Check the original store order before correcting a match. For price or stock issues, contact the supplier.</p>
    <div class="dx-actions"><a class="btn" href="#catalog">Catalog</a><a class="btn" href="#listings">My products</a><a class="btn" href="#support">Support</a><button class="primary">Recheck order</button></div>`,v=>{
     Demo.read();const sale=sales().find(a=>a.id===key)
     if(!sale||sale.order)throw Error('Order has changed. Refresh the list.')
     Object.assign(sale,{code:v.code,zip:v.zip})
     const issue=N.check(sale).issue
     commit('已复核店铺订单','orders',issue?'Still on hold · '+issue:'Ready for supplier review.')
    });return
  }
  const tk=await rpc('quote-ticket',{sku:k.l.sku,quantity:s.qty,retail_price:s.retail/100,zip:s.zip})
  if(tk.quote.total_cents!==cost)throw Error('Supply cost changed. Refresh your order.')
  dialog(s.ref+' · Confirm supply',brief+`<strong>${E(k.p.name)} · ${s.qty} case(s)</strong><p>Ships from Tampa in neutral packaging. Quote expires ${stamp(tk.expires)}. No payment or shipment will be made.</p><label><input type="checkbox" required> I approve this simulated purchase.</label><button class="primary">Submit for fulfillment · ${usd(cost)}</button>`,async()=>{
   await rpc('checkout',{quote_id:tk.id,request_id:s.id,reference:'DS-'+s.id.toUpperCase(),neutral:true,consent:true})
   route('orders');say('Sent to the local supplier queue for review.')
  })
 }
 function request(order=''){
  dialog(order?'Report an order issue':'Request sourcing',`<label>${order?'What happened?':'Product, specifications and target trade price'}<textarea name="body" rows="6" maxlength="1600" required></textarea></label><p>Local supplier review only. Do not include personal information.</p><button class="primary">Submit demo request</button>`,v=>{
   if(!v.body.trim())throw Error('Enter a few details.')
   Demo.read();db().cases.unshift({shop:storeId,id:id(),order,body:v.body.trim(),created:Demo.now()})
   commit(order?'收到代发售后申请':'收到店铺寻品申请','support','Request added to the local supplier queue.')
  })
 }
 function support(){
  root.innerHTML=heading('Sourcing & support','Request a new product or report an issue from a submitted order.',`<a class="btn" href="#orders">Find an order</a><button class="primary" id="ask">Request sourcing</button>`)+
   `<section class="dx-box">${db().cases.filter(c=>c.shop===storeId).map(c=>`<article class="spec-sheet">${info(c.order?'Order '+E(sales().find(s=>s.order===c.order)?.ref):'Sourcing',stamp(c.created))}<p>${E(c.body)}</p>${c.reply?'<div class="dx-paper"><strong>Supplier response</strong><p>'+E(c.reply)+'</p></div>':tag('Awaiting response',false)}</article>`).join('')||'<div class="dx-empty">You have no requests for this store.</div>'}</section>`
  act($('ask'),()=>request())
 }
 start()
})()

