const isNeutral=()=>!$('delivery-method')||$('delivery-method').value==='neutral'
function showSpecs(){
 const p=selected();if(!p)return
 let specs=$('dealer-specs')
 if(!specs){specs=node('div',undefined,'spec-list');specs.id='dealer-specs';$('products').after(specs)}
 specs.replaceChildren(node('h3',p.name))
 for(const [label,text] of [['Category',p.category],['Selling unit',p.id==='coping'?'1 case · 4 pieces':'1 case'],['Local stock',p.stock+' cases · Tampa, FL'],['Price per case',money(p.cost)],['Shipping',money(data.shipping.base_per_order)+' + '+money(p.shipping_per_unit)+' per case']]){
  const row=node('div');row.append(node('span',label),node('strong',text));specs.append(row)
 }
 specs.append(node('p','Confirm dimensions, finish and packing details with the supplier before listing.','muted'))
 const b=node('button','Download product copy','btn small');b.type='button';b.onclick=()=>{
  const blob=new Blob([p.name+'\n'+p.category+' | SKU '+p.id.toUpperCase()+'\n\n'+p.description+'\nUnit: '+p.unit+'\n\nDemo copy. Confirm dimensions, finish, availability and pricing before publication.'],{type:'text/plain;charset=utf-8'})
  const a=node('a');a.href=URL.createObjectURL(blob);a.download=p.id+'-product-copy.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 specs.append(b)
}
function portalReady(){
 $('fallback-home')?.remove();const top=document.querySelector('.dealer-top'),nav=document.querySelector('.dealer-steps')
 const origin=Demo.sample(),s=Demo.approved(origin.d.id)
 const offer=Demo.data.offers.find(o=>o.dealer===origin.d.id&&o.state==='published')
 top.querySelector('.badge').remove()
 const links=node('nav',undefined,'portal-actions')
 function anchor(parent,label,url,cl=''){const a=node('a',label,cl);a.href=url;parent.append(a);return a}
 if(s)anchor(links,'My stores','/store.html?space='+s.token,'primary')
 if(!active&&s)anchor(links,'Open ordering space','/dealer.html?space='+s.token,'primary')
 if(active&&offer)anchor(links,'View invitation','/dealer.html?offer='+offer.token,'btn')
 if(window===window.top)anchor(links,'Supplier view','/','btn')
 top.append(links)
 nav.replaceChildren()
 for(const [label,id] of [['Products','products'],['Profit calculator','dealer-profit-panel'],[active?'Purchase':'Sample or quote','request-options'],...(active?[['Sales materials','supply-section'],['Orders','order-section']]:[['Ask a question','dealer-conversation'],['Requests','request-section']])])anchor(nav,label,'#'+id)
 document.querySelector('.dealer-benefits').remove()
 document.querySelector('.offer-terms').remove()
 document.querySelector('.dealer-range .eyebrow').textContent='TAMPA, FL  /  LOCAL STOCK'
 document.querySelector('.dealer-profit .eyebrow').textContent='COSTS & MARGIN'
 $('description').textContent='Delivery estimates are based on your ZIP and the number of cases.'
 $('products').addEventListener('click',()=>{$('help-answer').classList.add('hidden');$('description').textContent='Delivery estimates are based on your ZIP and the number of cases.'})
 $('dealer-profit-panel').querySelector('.field .muted')?.remove()
 const quote=$('verify-quote')
 const note=node('p',undefined,'muted')
 note.id='quote-help';$('zip').after(note)
 const reset=()=>{
  if(!$('zip').value.match(/^\d{5}$/))note.textContent='Enter a five-digit US ZIP.'
  else if(!data.shipping.demo_zip_prefixes.includes($('zip').value.slice(0,3)))note.textContent='Outside the sample delivery area. Request a manual freight quote.'
  else note.textContent='Estimated delivery from Tampa, FL.'
  if(!$('qty').checkValidity()||!$('qty').value||+$('qty').value>selected().stock)note.textContent='Enter 1–'+selected().stock+' whole cases.'
  if(!$('price').value||!$('price').checkValidity())note.textContent='Enter a valid retail price.'
 }
 reset();['price','zip','qty'].forEach(id=>$(id).addEventListener('input',reset));$('products').addEventListener('click',reset)
 $('consent').parentElement.lastChild.textContent=' I confirm this local demo request. Nothing will be sent externally.'
 if(active){
  $('headline').textContent='Your dealer space'
  $('rationale').textContent='Check current case prices, download product copy and request a local delivery or a neutral shipment to your customer.'
  document.querySelector('.actionarea h3').textContent='Request an order'
  document.querySelector('.actionarea p').textContent='Select a fulfillment method. The supplier will review availability before reserving stock.'
  $('fulfillment-fields').insertAdjacentHTML('beforebegin','<div class="field"><label for="delivery-method">Fulfillment</label><select id="delivery-method"><option value="pickup">Purchase for my business</option><option value="neutral">Neutral shipping to my customer</option></select></div>')
  const checkout=$('submit').onclick
  function updateMethod(){
   clearTicket()
   $('fulfillment-fields').classList.toggle('hidden',!isNeutral())
   $('neutral').checked=false;$('consent').checked=false;changed()
   quote.textContent=isNeutral()?'Create 15-minute demo quote':'Check price and delivery'
   $('submit').textContent=isNeutral()?'Request neutral shipment':'Request purchase'
   compute()
  }
  $('delivery-method').onchange=updateMethod;updateMethod()
  $('submit').onclick=async()=>{
   if(isNeutral())return checkout()
   if(busy||!compute()||!$('consent').checked)return
   try{
    busy=true;compute()
    const r=await api('/api/space/'+token+'/order',{...payload(),request_id:Demo.uid(),action:'order'})
    data=await api('/api/space/'+token);renderOrders();renderProducts();clearTicket()
    feedback('Demo purchase '+r.id+' is awaiting supplier review. No payment or shipment was made.')
   }catch(e){feedback(e.message,true)}finally{busy=false;$('consent').checked=false;compute()}
  }
 }else{
  $('submit').textContent='Save demo request'
  const saveIntent=$('submit').onclick
  $('submit').onclick=async()=>{await saveIntent();$('consent').checked=false;compute()}
  const opt=document.querySelector('#footer a');if(opt)opt.onclick=async e=>{e.preventDefault();if(confirm('Stop invitations in this demo on this device?')){await api('/api/card/'+token+'/optout',{confirm:true});opt.remove();$('footer').append(node('span',' · Opted out in this demo.'))}}
  const refreshRequests=$('refresh-requests').onclick
  $('refresh-requests').onclick=async()=>{await refreshRequests();if(!s&&Demo.approved(origin.d.id))location.reload()}
 }
 tradeLayout()
}
if(window===window.top)document.querySelector('.dealer-top').insertAdjacentHTML('beforeend','<a id="fallback-home" class="btn" href="/">Supplier view</a>')
document.addEventListener('DOMContentLoaded',()=>{if(!$('main').classList.contains('hidden'))$('fallback-home')?.remove()})

function orderStatus(state){
 return {requested:'Awaiting review',reserved:'Stock reserved',shipped:'In transit',delivered:'Delivered',cancelled:'Cancelled',rejected:'Declined'}[state]||state
}
function requestLabel(action){
 return {sample:'Sample request',quote:'Trade quote',activation:'Dealer application',question:'Product inquiry'}[action]||action
}
function drawEconomics(goods,freight,revenue,profit,qty){
 const panel=document.querySelector('.dealer-profit'),metric=panel.querySelector('.metric')
 let summary=$('landed-summary')
 if(!summary){
  summary=node('div');summary.id='landed-summary'
  summary.innerHTML='<span>Delivered cost / case</span><strong></strong>'
  document.querySelector('.breakdown').append(summary)
  const chart=node('div');chart.id='cost-mix'
  chart.innerHTML='<div class="cost-track" aria-hidden="true"><span></span><span></span><span></span></div><div class="cost-key"><span>Product</span><span>Freight</span><span>Gross profit</span></div>'
  metric.after(chart)
  metric.setAttribute('aria-live','polite')
 }
 const ready=profit!==null&&qty>0
 summary.lastElementChild.textContent=ready?money((goods+freight)/qty):'—'
 const chart=$('cost-mix')
 chart.hidden=!ready||profit<0||!revenue
 metric.classList.toggle('loss',ready&&profit<0)
 if(!chart.hidden){
  const nums=[goods,freight,profit]
  Array.from(chart.firstElementChild.children).forEach((x,i)=>x.style.width=100*nums[i]/revenue+'%')
  Array.from(chart.lastElementChild.children).forEach((x,i)=>x.textContent=['Product','Freight','Gross profit'][i]+' '+(100*nums[i]/revenue).toFixed(1)+'%')
 }
 if(ready&&profit<0)$('margin').textContent='Below cost by '+money(-profit/qty)+' per case'
 const selectedSku=selected()
 if($('trade-sku'))$('trade-sku').textContent=selectedSku.name
}
function tradeLayout(){
 const left=document.querySelector('.dealer-range'),right=document.querySelector('.dealer-profit'),hero=document.querySelector('.dealer-hero')
 left.querySelector('h2').textContent='Trade catalog'
 left.querySelector(':scope > .muted').textContent='Select a product to see delivered costs. Prices are per case in USD.'
 left.querySelector('.details h3').textContent='Local delivery'
 right.querySelector('h2').textContent='Cost & margin'
 right.querySelector('.eyebrow').textContent='Order estimate'
 const current=right.querySelector(':scope > .muted');current.id='trade-sku';current.textContent=selected().name
 const fields=right.querySelector('.fields'),postal=$('zip').closest('.field')
 fields.after($('quote-help'));fields.append(postal)
 right.querySelector('label[for=price]').textContent='Retail / case ($)'
 $('price').max=100000
 right.querySelector('label[for=zip]').textContent='Delivery ZIP'
 $('eyebrow').textContent=(active?'Dealer account':'Trade invitation')+'   /   '+data.company
 $('headline').textContent=active?'Local purchasing & fulfillment':data.headline
 const address=node('aside',undefined,'trade-origin')
 address.innerHTML=icon('building',22)+'<span><strong>Tampa, FL</strong><small>Local warehouse · USD</small></span>'
 hero.append(address)
 if(!active){
  document.querySelector('.actionarea h3').textContent='Contact the supplier'
  document.querySelector('.actionarea p').textContent='Samples and quotes are subject to supplier confirmation.'
 }
 const nav=document.querySelector('.dealer-steps')
 const mark=()=>{
  const current=location.hash||'#products'
  for(const a of nav.querySelectorAll('a'))a.classList.toggle('current',a.hash===current)
 }
 mark();addEventListener('hashchange',mark)
}

function displayRef(id){
 return ({'territory-fixture-order':'DEMO-01','territory-fixture-act':'DEMO-02'})[id]||id.slice(-8).toUpperCase()
}
