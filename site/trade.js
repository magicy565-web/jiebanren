
(()=>{
 const G=Goods,L=TradeLedger,$=id=>document.getElementById(id),root=$('store-work')
 const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const money=n=>Number.isFinite(n)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100):'—'
 const qp=new URLSearchParams(location.search),storage='jbr.buyer.v1'
 let db,all=[],active='',word='',wh='',cat='',filter='all',sort='default',page=0,timeout,reviewed,policy={},banner=''
 const empty=()=>({basket:[],saved:[],company:'',mode:'pickup',country:'',zip:'',notes:'',reference:''})
 let buyer=empty()
 const nav=$('store-nav').querySelector('nav')
 const pages={catalog:'Shop products',sales:'Sales desk',saved:'Saved items',basket:'Basket',requests:'Purchase requests'}
 const path=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'catalog'
 const opts=(list,current)=>list.map(([v,t])=>`<option value="${E(v)}" ${v===current?'selected':''}>${E(t)}</option>`).join('')
 const row=(k,v)=>`<div class="sheet-line"><span>${E(k)}</span><b>${E(v)}</b></div>`
 const badge=(t,ok=true)=>`<span class="dx-tag ${ok?'':'idle'}">${E(t)}</span>`
 const click=(sel,f,base=document)=>base.querySelectorAll(sel).forEach(b=>b.onclick=()=>f(b))
 const bind=(id,f)=>{if($(id))$(id).onclick=f}
 const qty=a=>G.available(db,a)
 const label=a=>L.name(a)
 const unit=a=>({件:'piece',箱:'case',套:'set',个:'unit',托:'pallet',包:'pack',平方米:'m²',米:'m',片:'piece',块:'piece',公斤:'kg'})[a.unit]||a.unit
 const units=(a,n)=>{const u=unit(a);return n===1?u:({piece:'pieces',case:'cases',unit:'units',box:'boxes',pallet:'pallets',pack:'packs',set:'sets',pair:'pairs',carton:'cartons'})[u]||u}
 const record=k=>all.find(a=>a.key===k)
 const requestRows=()=>db.quotes.filter(q=>q.origin==='store')
 function toast(t){clearTimeout(timeout);$('store-message').hidden=false;$('store-message').textContent=t;timeout=setTimeout(()=>$('store-message').hidden=true,4200)}
 function save(){try{localStorage.setItem(storage,JSON.stringify(buyer));return true}catch{toast('Browser storage full. Changes were not saved.');return false}}
 function exportSheet(file,rows){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(Workbook.write(rows,[26,38,22,25,17,14,16,18,18,16,24,38]))
  a.download=file+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 function menu(){
  nav.innerHTML=Object.entries(pages).map(([k,t])=>`<a href="#${k}" ${path()===k?'aria-current="page"':''}>${t}${['catalog','sales'].includes(k)?'':'<span>'+(k==='requests'?requestRows().length:k==='saved'?all.filter(a=>buyer.saved.includes(a.key)).length:buyer[k].length)+'</span>'}</a>`).join('')
 }
 function heading(title,desc,buttons=''){return `<div class="dx-heading"><div><h1>${title}</h1><p>${desc}</p></div><div class="dx-actions">${buttons}</div></div>`}
 function start(event){
  try{
   db=L.read();buyer={...empty(),...JSON.parse(localStorage.getItem(storage)||'null')}
   all=db.items.filter(a=>L.visible(db,a))
  }catch{root.innerHTML='<h1>Catalog unavailable</h1><p>Check site storage and reload this window.</p>';return}
  buyer.saved=buyer.saved.filter(k=>db.items.some(a=>a.key===k))
  if(!active&&qp.has('sku'))active=G.key(qp.get('sku'),qp.get('wh')||'')
  if(!record(active)&&qp.has('sku')){
   if(!qp.has('wh'))active=all.find(a=>a.sku===qp.get('sku'))?.key||''
   if(!record(active))banner='The requested listing is unavailable. Other available products are shown below.'
  }
  if(event==='supply')banner='Supply changed. Check updated availability and trade prices before submitting.'
  document.querySelector('.shop-badge').textContent=db.supplier||'Wholesale marketplace'
  $('account').textContent='USD · '+new Set(all.map(a=>a.wh)).size+(new Set(all.map(a=>a.wh)).size===1?' warehouse':' warehouses')
  render()
 }
 function render(){
  menu()
  $('tc-update').textContent=banner;$('tc-update').hidden=!banner
  if(path()==='catalog'||path()==='saved')catalog()
  else if(path()==='sales')SalesDesk.mount({root,db,toast,onBasket:(d,r)=>{
   if(buyer.basket.length&&!confirm('Replace the current purchase basket with this estimate?'))return;
   const prior=structuredClone(buyer);Object.assign(buyer,{basket:r.lines.map(({key,sku,name,wh,unit,qty,rate})=>({key,sku,name,wh,unit,qty,rate})),company:d.seller,reference:d.id,notes:'',mode:d.mode,country:d.country,zip:d.zip});
   if(!save()){buyer=prior;return}location.hash='basket'
  }})
  else if(path()==='basket')basket()
  else requests()
 }
 function catalog(){
  const saved=path()==='saved',base=saved?all.filter(a=>buyer.saved.includes(a.key)):all
  const values=k=>Array.from(new Set(base.map(a=>a[k]).filter(Boolean))).sort().map(x=>[x,x])
  if(!base.some(a=>a.wh===wh))wh=''
  if(!base.some(a=>a.category===cat))cat=''
  root.innerHTML=heading(saved?'Saved items':'Wholesale catalog',saved?'Shortlist products and export a trade price sheet.':'Compare warehouse stock, volume pricing and delivered cost.',base.length?`<button class="btn" id="tc-export">${icon('export',17)} Price sheet</button><a class="primary" href="#basket">${icon('stock',17)} View basket (${buyer.basket.length})</a>`:'')
  if(!base.length){
   root.insertAdjacentHTML('beforeend',`<section class="dx-box tc-empty"><div>${icon(saved?'stock':'warehouse',36)}<h2>${saved?'No saved products':'No products available in this browser'}</h2><p>${saved?'Save a product from the catalog to compare it here.':db.items.length?'All warehouse listings are paused.':'This private catalog reads the supplier’s inventory in this browser. Add a product or import a price sheet in the supplier workspace.'}</p>
   <a class="primary" href="${saved?'#catalog':db.items.length?'/#distribution':'/#stock'}">${saved?'Browse products':db.items.length?'Manage listings':'Open supplier inventory'}</a></div></section>`)
   return
  }
  root.insertAdjacentHTML('beforeend',`<div class="tc-tools">
    <label class="tc-search">${icon('search',18)}<input type="search" id="tc-q" aria-label="Search products" placeholder="Product, SKU, brand or spec" value="${E(word)}"></label>
    <select id="tc-wh" aria-label="Warehouse">${opts([['','All warehouses'],...values('wh')],wh)}</select>
    ${values('category').length?`<select id="tc-cat" aria-label="Category">${opts([['','All categories'],...values('category')],cat)}</select>`:''}
    <select id="tc-filter" aria-label="Availability">${opts([['all','All products'],['stock','In stock'],['drop','Neutral shipping']],filter)}</select>
    <select id="tc-sort" aria-label="Sort by">${opts([['default','Catalog order'],['price','Lowest price'],['qty','Most available']],sort)}</select>
   </div><div class="store-grid tc-grid"><section class="dx-box tc-list"><header><strong id="tc-count"></strong><button class="store-link" id="tc-reset">Clear filters</button></header>
    <div class="tc-line dx-label"><span>Product / Warehouse</span><span>Trade price</span><span>Available</span></div><div id="tc-rows"></div><div id="tc-pager"></div></section><section class="dx-box calc tc-detail" id="tc-detail"></section></div>`)
  const search=()=>{
   const match=base.filter(a=>(!wh||wh===a.wh)&&(!cat||cat===a.category)&&(filter==='all'||(filter==='stock'?qty(a)>=a.moq:a.drop))&&[a.sku,a.name,a.nameEn,a.brand,a.spec,a.category,a.barcode].join(' ').toLowerCase().includes(word.trim().toLowerCase()))
   if(sort==='price')match.sort((a,b)=>a.price-b.price)
   if(sort==='qty')match.sort((a,b)=>qty(b)-qty(a))
   const pages=Math.ceil(match.length/16)
   page=Math.min(page,Math.max(0,pages-1))
   const visible=match.slice(page*16,page*16+16)
   if(!visible.some(a=>a.key===active))active=visible[0]?.key||''
   $('tc-count').textContent=match.length+' warehouse listing'+(match.length===1?'':'s')
   $('tc-rows').innerHTML=visible.map((a,i)=>`<button data-line="${i}" class="tc-line" aria-pressed="${active===a.key}">
    <strong>${E(label(a))}<small>${E(a.sku)} · ${E(a.wh)}</small>${a.spec?'<small>'+E(a.spec)+'</small>':''}</strong>
    <span>${money(a.price)}<small>per ${E(unit(a))}</small></span>
    <div>${badge(qty(a)+' '+units(a,qty(a)),qty(a)>=a.moq)}<small>${qty(a)<a.moq?'Below minimum':a.drop?'Neutral shipping':'Min. '+a.moq}</small></div></button>`).join('')||'<p class="dx-empty">No results. Adjust your filters.</p>'
   $('tc-pager').innerHTML=pages>1?`<button class="btn" id="tc-prev" ${page?'':'disabled'}>Previous</button>Page ${page+1} of ${pages}<button class="btn" id="tc-next" ${page===pages-1?'disabled':''}>Next</button>`:''
   bind('tc-prev',()=>{page--;search()});bind('tc-next',()=>{page++;search()})
   click('[data-line]',b=>{active=visible[b.dataset.line].key;search();if(innerWidth<821)$('tc-detail').scrollIntoView({block:'start'})})
   $('tc-export').disabled=!match.length
   bind('tc-export',()=>exportSheet('Trade-prices-'+G.today(),[['SKU','Product','Warehouse','Variant','Unit','Min. units','USD / unit','Available','Qty:USD','Neutral shipping','Lead days','Assets'],...match.map(a=>[a.sku,label(a),a.wh,a.spec,unit(a),a.moq,a.price/100,qty(a),a.tiers,a.drop?'Yes':'No',a.days??'TBC',db.shareAssets?a.asset:''])]))
   detail(record(active))
  }
  for(const [id,fn] of [['tc-wh',v=>wh=v],['tc-cat',v=>cat=v],['tc-filter',v=>filter=v],['tc-sort',v=>sort=v],['tc-q',v=>word=v]])if($(id))$(id).oninput=e=>{fn(e.target.value);page=0;search()}
  bind('tc-reset',()=>{reset();catalog()})
  if(active&&page===0&&word===''&&!wh&&!cat&&sort==='default'&&filter==='all')page=Math.max(0,Math.floor(base.findIndex(a=>a.key===active)/16))
  search()
 }
 function reset(){wh=cat=word='';page=0;filter='all';sort='default';active=''}
 function modeInput(v,drop){
  return `<label>Fulfillment<select id="tc-mode">${opts([['pickup','Warehouse pickup'],['ship','Local delivery'],...drop?[['drop','Neutral dropshipping']]:[]],v.mode)}</select></label>
   <div class="two-field" id="tc-dest"><label>Country<input id="tc-country" maxlength="60" value="${E(v.country)}" placeholder="Country or code"></label><label>Postal code<input id="tc-zip" maxlength="16" value="${E(v.zip)}"></label></div>`
 }
 function dest(){
  const ship=$('tc-mode').value!=='pickup'
  $('tc-dest').hidden=!ship
  return {ship,drop:$('tc-mode').value==='drop',country:ship?$('tc-country').value.trim():'',zip:ship?$('tc-zip').value.trim():''}
 }
 function detail(a){
  const el=$('tc-detail');el.hidden=!a
  if(!a){el.replaceChildren();return}
  const saved=buyer.saved.includes(a.key),ready=qty(a)>=a.moq,prev=buyer.basket.find(c=>c.key===a.key)
  const settings=policy[a.key]||{mode:buyer.mode==='drop'&&!a.drop?'pickup':buyer.mode,country:buyer.country||a.region,zip:buyer.zip,qty:prev?.qty||a.moq}
  const spec=[['Warehouse',a.wh],['Supplier SKU',a.sku],['Specification',a.spec],['Brand',a.brand],['Category',a.category],['Barcode',a.barcode],['Pieces per carton',a.pack],['Gross weight',a.weight?a.weight+' kg':''],['Package size',a.size?a.size+' cm':''],['Lead time',a.days!=null?a.days+' days':''],['Returns',a.returns]]
  el.innerHTML=`<div class="dx-flex"><small>${E(a.wh)} · ${E(a.sku)}</small><button class="store-link" id="tc-save" aria-pressed="${saved}">${saved?'Remove from saved':'Save item'}</button></div>
   <h2>${E(label(a))}</h2><p>${E(a.spec||a.category||a.brand||'')}${a.spec||a.category||a.brand?' · ':''}Minimum ${a.moq} ${E(units(a,a.moq))}</p>
   <div class="tc-tiers">${[[a.moq,a.price],...a.steps].map(([n,p])=>`<button data-break="${n}" ${n>qty(a)?'disabled':''}><small>${n}+ ${E(units(a,2))}</small><strong>${money(p)}</strong></button>`).join('')}</div>
   <details class="tc-spec"><summary>Specifications & supply terms</summary>
   ${spec.filter(([,v])=>v).map(([k,v])=>row(k,v)).join('')}
   ${row('Delivery area',a.region&&a.prefix?a.region+' · '+a.prefix+' (prefix)':'Confirm with supplier')}
   ${row('Freight per shipment',a.base!=null&&a.extra!=null?money(a.base)+' + '+money(a.extra)+' / '+unit(a):'Confirm with supplier')}
   ${row('Neutral handling',!a.drop?'Unavailable':a.fee==null?'Confirm with supplier':money(a.fee))}
   ${db.shareAssets&&/^https:\/\//i.test(a.asset)?`<a class="store-link" target="_blank" rel="noopener noreferrer" href="${E(a.asset)}">Open sales materials</a>`:''}</details>
   <div class="two-field"><label>Order quantity<input id="tc-qty" type="number" min="${a.moq}" step="1" value="${settings.qty}"></label><label>Resale / unit ($)<input id="tc-retail" type="number" step="0.01" min="0.01" max="9999999" placeholder="Optional" value="${E(settings.retail||'')}"></label></div>
   ${modeInput(settings,a.drop)}
   <div id="tc-cost" aria-live="polite"></div>
   <button class="primary" id="tc-add">${!ready?'Insufficient stock':prev?'Update basket':'Add to basket'}</button>
   <p>Each warehouse listing ships separately. Prices exclude tax. Resale estimates are excluded from purchase requests.</p>`
  function estimate(){
   const v=+$('tc-qty').value,d=dest(),l=G.quote(db,a,v,d),retail=$('tc-retail')
   const rev=retail.checkValidity()&&+retail.value>0?Math.round(+retail.value*100)*v:0
   policy[a.key]={mode:$('tc-mode').value,country:$('tc-country').value,zip:$('tc-zip').value,qty:v,retail:retail.value}
   const tiers=Array.from(el.querySelectorAll('[data-break]'))
   const at=tiers.filter(b=>+b.dataset.break<=v).at(-1)
   for(const b of tiers)b.setAttribute('aria-pressed',b===at)
   $('tc-cost').innerHTML=l.issue?`<p class="shop-warning">${E(L.translate(l.issue,a))}</p>`:
   row(v+' × '+money(l.rate),money(l.goods))+(d.ship?row('Freight',money(l.freight)):'')+(d.drop?row('Neutral handling',money(l.fee)):'')+
   `<div class="margin-box"><small>Order total</small><div><strong>${money(l.total)}</strong><span>${money(Math.round(l.total/v))} / ${E(unit(a))}</span></div></div>`+
   (rev?row('Gross profit',money(rev-l.total)+' · '+((rev-l.total)*100/rev).toFixed(1)+'%'):'')
   $('tc-add').disabled=!!l.issue
   return l
  }
  click('[data-break]',b=>{$('tc-qty').value=b.dataset.break;estimate()},el)
  el.oninput=estimate;estimate()
  bind('tc-save',()=>{buyer.saved=saved?buyer.saved.filter(k=>k!==a.key):[...buyer.saved,a.key];save();render()})
  bind('tc-add',()=>{
   const l=estimate()
   if(l.issue||!fresh())return
   buyer.basket=buyer.basket.filter(c=>c.key!==a.key)
   buyer.basket.push({key:a.key,sku:a.sku,qty:l.qty,wh:a.wh,name:label(a),unit:a.unit,rate:l.rate})
   const p=policy[a.key]
   if(buyer.basket.length===1)Object.assign(buyer,{mode:p.mode,country:p.country,zip:p.zip})
   save();menu();detail(a);toast('Basket updated. Confirm one delivery method for all items in the basket.')
  })
 }
 function fresh(){
  if(L.read().rev===db.rev)return true
  start('supply');return false
 }


 function basket(){
  root.innerHTML=heading('Purchase basket','Verify trade prices and availability before requesting supply.','<a href="#catalog" class="btn">Continue shopping</a>')
  if(!buyer.basket.length){root.insertAdjacentHTML('beforeend','<section class="dx-box tc-empty"><div><h2>Your basket is empty</h2><p>Choose a product and warehouse in the catalog.</p><a class="primary" href="#catalog">Browse products</a></div></section>');return}
  const cart=buyer.basket
  root.insertAdjacentHTML('beforeend',`<div class="store-grid tc-grid"><section class="dx-box"><header><strong>${cart.length} warehouse listing${cart.length===1?'':'s'}</strong></header>
  ${cart.map((c,i)=>{
   const a=record(c.key)
   return `<div class="tc-item"><div class="dx-flex"><div><b>${E(a?label(a):c.name)}</b><small>${E(c.sku)} · ${E(c.wh)} · ${a?qty(a)+' '+E(units(a,qty(a)))+' available':'No longer available'}</small></div><button data-rm="${i}" class="store-link">Remove</button></div>
   <div class="tc-dim"><label>Quantity<input data-n="${i}" type="number" min="${a?.moq||1}" value="${Number(c.qty)}" step="1"></label><div id="tc-line${i}"></div></div></div>`
  }).join('')}</section>
  <form class="dx-box calc tc-detail" id="tc-review"><h2>Purchase request</h2>
   <label>Company name<input name="company" required maxlength="120" value="${E(buyer.company)}"></label>
   <label>Your PO reference<input name="reference" required maxlength="64" value="${E(buyer.reference)}"></label>
   ${modeInput(buyer,true)}
   <label>Notes for the supplier<textarea name="notes" rows="2" maxlength="600" placeholder="Packing or delivery requirements">${E(buyer.notes)}</textarea></label>
   <div id="tc-summary"></div>
   <label class="tc-check"><input type="checkbox" id="tc-agree" required> I have reviewed the current quantities, prices and fulfillment method.</label>
   <p class="tc-issue" role="alert" id="tc-error"></p><button class="primary" id="tc-submit">Submit purchase request</button>
   <p>Saved to the supplier workspace in this browser. Stock is reserved after supplier approval. No payment, email or external shipment is triggered.</p>
  </form></div>`)
  if(!buyer.country)$('tc-country').value=record(cart[0].key)?.region||''
  const f=$('tc-review')
  function fields(){Object.assign(buyer,Object.fromEntries(new FormData(f)),{mode:$('tc-mode').value,country:$('tc-country').value,zip:$('tc-zip').value});save()}
  function update(){
   $('tc-agree').checked=false
   fields()
   const d=dest()
   const r=reviewed=L.review(db,cart,d)
   r.lines.forEach((l,i)=>{
    $('tc-line'+i).innerHTML=l.issue?`<span class="tc-issue">${E(l.issue)}</span>`:`<b>${money(l.total)}</b><small>${l.qty} × ${money(l.rate)}${d.ship?' + '+money(l.freight+l.fee)+' delivery & handling':''}</small>${cart[i].rate!==l.rate?'<small class="tc-issue">Unit price updated since selection</small>':''}`
   })
   const sum=k=>money(r.lines.reduce((v,l)=>v+l[k],0))
   $('tc-summary').innerHTML=r.ok?row('Merchandise',sum('goods'))+row('Freight',sum('freight'))+row('Handling',sum('fee'))+`<div class="margin-box"><small>Total excl. tax</small><div><strong>${money(r.total)}</strong><span>USD</span></div></div>`:'<p class="shop-warning">Resolve the highlighted items to continue.</p>'
   $('tc-submit').disabled=!r.ok
  }
  click('[data-rm]',b=>{cart.splice(+b.dataset.rm,1);save();render()})
  document.querySelectorAll('[data-n]').forEach(n=>n.oninput=()=>{cart[n.dataset.n].qty=+n.value;update()})
  f.oninput=e=>{if(e.target.id!=='tc-agree')update()}
  f.onsubmit=e=>{
   e.preventDefault();if(!fresh())return
   try{
    db=L.submit(db,cart,dest(),buyer,reviewed)
    buyer.basket=[];buyer.notes=buyer.reference='';save();banner=''
    location.hash='requests';toast('Purchase request saved. Awaiting supplier approval.')
   }catch(err){$('tc-error').textContent=/[\u4e00-\u9fff]/.test(err.message)?'Could not save. Check browser storage, reload and try again.':err.message}
  }
  update()
 }
 const state=q=>({draft:q.valid<G.today()?'Expired':'Awaiting approval',held:'Stock reserved',shipped:'Dispatch recorded',void:'Cancelled'})[q.state]
 function requests(){
  const rows=requestRows()
  root.innerHTML=heading('Purchase requests','Orders recorded in this browser. Prices are fixed at submission.','<a class="btn" href="#catalog">Shop products</a>')+
   `<section class="dx-box">${rows.map((q,i)=>`<details class="tc-po" ${i?'':'open'}><summary><span><strong>${E(q.reference)} · ${E(q.dealer)}</strong><small>${E(q.id)} · ${new Date(q.created).toLocaleDateString('en-US')}</small></span><b>${money(q.total)}</b>${badge(state(q),q.state!=='void'&&q.state!=='draft')}</summary>
    <div class="tc-body"><p>${E(L.mode(q))} ${q.dest.ship?' · '+E(q.dest.country)+' '+E(q.dest.zip):''} · Valid through ${E(q.valid)}</p>
    ${q.lines.map(l=>row(l.name+' · '+l.wh+' · '+l.sku,l.qty+' × '+money(l.rate)+' · '+money(l.total))).join('')}
    ${row('Included freight and handling',money(q.lines.reduce((n,l)=>n+l.fee+l.freight,0)))}
    ${q.tracking?row(q.carrier||'Tracking',q.tracking):''}<p>${E(q.notes)}</p>
    <div class="dx-actions"><button class="btn" data-po="${i}">Download Excel</button><button class="btn" data-repeat="${i}">Reorder at current prices</button></div></div></details>`).join('')||'<p class="dx-empty">No purchase requests in this browser yet.</p>'}</section>`
  click('[data-po]',b=>{
   const q=rows[b.dataset.po]
   exportSheet(q.id,[['Purchase request',q.id,state(q)],['Company',q.dealer],['Supplier',q.supplier],['Reference',q.reference],['Method',L.mode(q),q.dest.country,q.dest.zip],['Valid through',q.valid],['SKU','Product','Warehouse','Specification','Unit','Qty','Unit USD','Freight','Handling','Total USD'],...q.lines.map(l=>[l.sku,l.name,l.wh,l.spec,l.unit,l.qty,l.rate/100,l.freight/100,l.fee/100,l.total/100]),['Total USD',q.total/100],['Notes',q.notes],['Carrier',q.carrier||'',q.tracking||'']])
  })
  click('[data-repeat]',b=>{
   const q=rows[b.dataset.repeat]
   if(buyer.basket.length&&!confirm('Replace the current basket with these items?'))return
   Object.assign(buyer,{basket:q.lines.map(({key,sku,name,wh,unit,qty,rate})=>({key,sku,name,wh,unit,qty,rate})),company:q.dealer,reference:'',notes:'',country:q.dest.country,zip:q.dest.zip,mode:q.dest.drop?'drop':q.dest.ship?'ship':'pickup'})
   save();location.hash='basket'
  })
 }
 addEventListener('storage',e=>{if(e.key===L.key||e.key===storage||e.key===null)start(e.key===L.key?'supply':'basket')})
 addEventListener('pageshow',e=>{if(e.persisted)start('supply')})
 addEventListener('hashchange',()=>{reset();banner='';start();scrollTo(0,0)})
 start()
})()

