
'use strict';const $=id=>document.getElementById(id);const parts=['',Demo.route,Demo.handler];const mode=parts[1],token=parts[2],active=mode==='s';let data,sku,pending=null,busy=false,saved=null;const money=n=>n===null?'Manual quote needed':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);function node(tag,t,c){const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(c)e.className=c;return e}async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');return j}function status(t,error=false){$('status').textContent=t;$('status').classList.remove('hidden');$('status').classList.toggle('error',error)}function feedback(t,error=false){$('feedback').textContent=t;$('feedback').classList.remove('hidden');$('feedback').classList.toggle('error',error)}function selected(){return data.products.find(p=>p.id===sku)}function renderProducts(){const root=$('products');root.replaceChildren();for(const p of data.products){const b=node('button',undefined,'product');b.type='button';b.disabled=p.stock<1;b.setAttribute('aria-pressed',String(sku===p.id));const t=node('span');t.append(node('strong',p.name),node('small',String(p.id).toUpperCase()+' · '+p.unit,'catalog-sku'));const pr=node('span',undefined,'trade-rate');pr.append(node('strong',money(p.cost)),node('small',p.stock+' cases','stock'));b.append(t,pr);b.onclick=()=>{if(active&&typeof clearTicket==='function')clearTicket();sku=p.id;$('price').value=p.default_sale;$('qty').value=Math.max(1,Math.min(Number($('qty').value)||1,p.stock));changed();renderProducts();compute()};root.append(b)}$('description').textContent=selected().description;$('qty').max=selected().stock;showSpecs()}function payload(){return {sku,quantity:Number($('qty').value),retail_price:Number($('price').value),zip:$('zip').value.trim(),action:$('action').value,question:$('action').value==='question'?$('question').value.trim():'',consent:$('consent').checked}}function compute(){const v=payload(),p=selected(),valid=Number.isInteger(v.quantity)&&v.quantity>=1&&v.quantity<=p.stock&&$('price').value!==''&&Number.isFinite(v.retail_price)&&v.retail_price>=0&&v.retail_price<=100000&&Math.abs(v.retail_price*100-Math.round(v.retail_price*100))<1e-6;const z=/^\d{5}$/.test(v.zip),zone=z&&data.supply_fresh!==false&&data.shipping.demo_zip_prefixes.includes(v.zip.slice(0,3));const goods=valid?p.cost*v.quantity:null,freight=valid&&zone?data.shipping.base_per_order+p.shipping_per_unit*v.quantity:null,revenue=valid?v.retail_price*v.quantity:null,profit=freight===null?null:revenue-goods-freight;$('cost').textContent=goods===null?'—':money(goods);$('freight').textContent=money(freight);$('revenue').textContent=revenue===null?'—':money(revenue);$('profit').textContent=profit===null?'—':money(profit);$('margin').textContent=profit===null?'Delivery estimate unavailable.':revenue>0?(profit/revenue*100).toFixed(1)+'% of retail revenue':'Margin not defined';$('submit').disabled=busy||!valid||!z||!v.consent||(active&&(!zone||typeof checkoutReady!=='function'||(isNeutral()&&!checkoutReady())))||(!active&&v.action==='question'&&!v.question);drawEconomics(goods,freight,revenue,profit,v.quantity);return valid&&z}function changed(hideQuote=true){pending=null;saved=null;$('feedback').classList.add('hidden');if(hideQuote)$('quote-result').classList.add('hidden')}for(const id of ['qty','price','zip','action','question','consent'])$(id).addEventListener('input',()=>{changed(!active||['qty','price','zip'].includes(id));$('question-field').classList.toggle('hidden',$('action').value!=='question'||active);compute()});$('submit').onclick=async()=>{if(busy||!compute()||!$('consent').checked)return;const v=payload(),sig=JSON.stringify(v);if(saved===sig){feedback('This request has already been saved.');return}if(!pending||pending.sig!==sig)pending={sig,id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};busy=true;compute();try{const r=await api('/api/'+(active?'space/':'card/')+token+'/'+(active?'order':'intent'),{...v,request_id:pending.id});saved=sig;feedback('Request #'+displayRef(r.id)+' saved. '+(active?'The simulated order is awaiting review.':'Request recorded for local review only.'));if(active){data=await api('/api/space/'+token);renderOrders();renderProducts()}else{data=await api('/api/card/'+token);renderRequests()}}catch(e){feedback(e.message,true)}finally{busy=false;compute()}};function renderOrders(){const p=$('orders');p.replaceChildren();if(!data.orders.length)p.append(node('p','No demo orders yet.','muted'));for(const o of data.orders){const e=node('div',undefined,'entry');e.append(node('strong',o.quote.name+' × '+o.quote.quantity),node('p',orderStatus(o.state)+' · '+money(o.quote.total_cents/100),'muted'),node('p','Order #'+displayRef(o.id),'mono'));if(o.fulfillment)e.append(node('p','Neutral demo delivery · '+o.fulfillment.reference,'fulfillment-meta'),node('p',o.fulfillment.tracking?o.fulfillment.carrier+' / '+o.fulfillment.tracking:'Tracking pending','fulfillment-meta'));p.append(e)}}function renderRequests(){const p=$('requests');p.replaceChildren();if(!data.requests.length)p.append(node('p','No requests yet.','muted'));for(const r of data.requests){const e=node('div',undefined,'entry');e.append(node('strong',requestLabel(r.action)),node('p',r.automatic||'Awaiting review.','muted'));if(r.reviewed)e.append(node('p',r.reviewed));e.append(node('p',new Date(r.created*1000).toLocaleString('en-US')+' · #'+displayRef(r.id),'mono'));p.append(e)}}
$('refresh-requests').onclick=async()=>{try{data=await api('/api/card/'+token);renderRequests();renderProducts();compute()}catch(e){status(e.message,true)}};
for(const [label,topic] of [['Stock','availability'],['My margin','margin'],['Delivery','fulfillment'],['Customer protection','channel'],['Samples','sample']]){const b=node('button',label,'btn small');b.type='button';b.onclick=async()=>{const a=$('help-answer');a.classList.remove('hidden');a.textContent='Checking...';try{const r=await api('/api/card/'+token+'/help',{...payload(),topic});a.textContent=r.answer}catch(e){a.textContent=e.message}};$('help-buttons').append(b)}
$('opt-confirm').onclick=async()=>{try{await api('/api/card/'+token+'/optout',{confirm:true});$('opt-confirm').disabled=true;status('Opt-out saved. This dealer will not receive further invitations in this pilot.')}catch(e){status(e.message,true)}};(async()=>{if(mode==='unsubscribe'){$('unsubscribe').classList.remove('hidden');return}try{data=await api('/api/'+(active?'space/':'card/')+token);if(!data.products.length)throw new Error('No available products');const suggested=new URLSearchParams(location.search).get('sku');sku=data.products.some(p=>p.id===suggested&&p.stock>0)?suggested:(data.products.find(p=>p.stock>0)||data.products[0]).id;$('price').value=selected().default_sale;$('eyebrow').textContent=(active?'DEALER SPACE / ':'PREPARED FOR / ')+data.company;$('headline').textContent=active?'Your local supply space.':data.headline;$('rationale').textContent=active?'Access sample inventory, submit demo orders and view fulfillment status.':data.rationale;$('footer').textContent='Region: '+data.region+' · '+(active?'Verified dealer access (simulation)':'Invitation expires '+new Date(data.expires).toLocaleDateString('en-US'));if(!active){const a=node('a','Opt out');a.style.marginLeft='8px';a.href='/unsubscribe/'+token;$('footer').append(a)}if(!active){$('request-section').classList.remove('hidden');renderRequests()}else{$('help').classList.remove('hidden')}if(active){$('action-field').classList.add('hidden');$('submit').textContent='Submit demo order';$('fulfillment-fields').classList.remove('hidden');$('request-note').textContent='No actual payment or shipping. Stock is reserved only after supplier approval.';$('order-section').classList.remove('hidden');renderOrders()}renderProducts();$('main').classList.remove('hidden');compute();if(active&&typeof loadDealerSupply==='function')loadDealerSupply();portalReady()}catch(e){status(e.message,true)}})();

$('verify-quote').onclick=async()=>{const box=$('quote-result');box.classList.remove('hidden');box.textContent='Calculating your estimate…';const button=$('verify-quote');button.disabled=true;const value=payload(),snapshot=JSON.stringify(value);try{const r=await api('/api/'+(active?'space/':'card/')+token+'/quote',value);if(JSON.stringify(payload())!==snapshot){box.classList.add('hidden');return}box.textContent=r.total_cents===null?'Freight requires a manual estimate. No buying intent recorded.':'Demo estimate: '+money(r.total_cents/100)+' product + freight. Estimated gross profit: '+money(r.margin_cents/100)+'. No request or order created.'}catch(e){box.textContent=e.message}finally{button.disabled=false}};

;

'use strict';
(()=>{if(mode!=='c')return;const panel=$('dealer-conversation'),form=$('dealer-chat-form'),statusBox=$('dealer-chat-status'),log=$('dealer-chat-log'),button=$('dealer-chat-send');let sending=false,pending=null;
async function update(){try{const r=await api('/api/card/'+token+'/conversation');log.replaceChildren();for(const m of r.messages){const b=node('div',undefined,'chat-message '+m.author);b.append(node('small',({buyer:'You',assistant:'Supply assistant · demo',supplier:'Reviewed supplier reply'})[m.author]+' · '+new Date(m.created*1000).toLocaleString('en-US')),node('p',m.body));log.append(b)}if(!r.messages.length)log.append(node('p','Start a conversation when you have a business question.','muted'));panel.classList.remove('hidden')}catch(e){statusBox.textContent=e.message;panel.classList.remove('hidden')}}
$('chat-refresh').onclick=update;form.addEventListener('submit',async e=>{e.preventDefault();if(sending||!$('dealer-chat-consent').checked)return;const body=$('dealer-chat-text').value.trim();if(!body)return;if(!pending||pending.body!==body)pending={body,request_id:(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),consent:true};sending=true;button.disabled=true;try{await api('/api/card/'+token+'/conversation',pending);pending=null;$('dealer-chat-text').value='';$('dealer-chat-consent').checked=false;statusBox.textContent='Message saved. Check back for a reviewed supplier reply.';await update()}catch(e){statusBox.textContent=e.message}finally{sending=false;button.disabled=false}});
// Wait until the parent card has loaded. No automatic mutation or purchase intent.
const observer=new MutationObserver(()=>{if(!$('main').classList.contains('hidden')){observer.disconnect();update()}});observer.observe($('main'),{attributes:true,attributeFilter:['class']});if(!$('main').classList.contains('hidden')){observer.disconnect();update()}})();

;

'use strict';
// Installed only in an activated dealer space; invitation actions are unchanged.
let checkoutTicket=null,checkoutSignature='',checkoutPending=null,quoteBusy=false;
function checkoutSig(){const v=payload();return JSON.stringify([v.sku,v.quantity,v.retail_price,v.zip])}
function checkoutReady(){return !!(active&&checkoutTicket&&checkoutTicket.expires*1000>Date.now()&&checkoutSignature===checkoutSig()&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test($('project-ref').value.trim())&&$('neutral').checked&&!quoteBusy)}
function clearTicket(){checkoutTicket=null;checkoutSignature='';checkoutPending=null}
function quoteStatus(t){$('quote-result').textContent=t;$('quote-result').classList.remove('hidden')}
function launchStatus(t,error=false){const e=$('launch-feedback');e.textContent=t;e.classList.remove('hidden');e.classList.toggle('error',error)}
async function loadDealerSupply(){if(!active)return;try{const w=await api('/api/space/'+token+'/supply');$('supply-section').classList.remove('hidden');$('supply-summary').textContent=w.warehouse.name+' · '+(w.fresh?'Sample supply available':'Snapshot expired')+' · '+(w.discount_bps/100).toFixed(2)+'% dealer discount. Product copy only; no live fulfillment.';const list=$('asset-list');list.replaceChildren();for(const a of w.assets){const tile=node('div',undefined,'asset-tile');tile.append(node('h3',a.title),node('span',a.unit,'badge'),node('p',a.description),node('p',a.notice,'muted'));const download=node('button','Download sample product copy','btn small');download.type='button';download.onclick=()=>{const blob=new Blob([a.title+'\n\n'+a.description+'\n\nUnit: '+a.unit+'\n\n'+a.notice+'\n'],{type:'text/plain;charset=utf-8'});const href=URL.createObjectURL(blob),link=node('a');link.href=href;link.download=a.sku+'-sample-product-copy.txt';link.click();setTimeout(()=>URL.revokeObjectURL(href),1500)};const label=node('label',undefined,'inlinecheck'),consent=node('input');consent.type='checkbox';label.append(consent,node('span','Share an explicit category support request.'));const launch=node('button',w.launches.some(l=>l.sku===a.sku)?'Support requested':'Request launch support','btn small');launch.type='button';launch.disabled=w.launches.some(l=>l.sku===a.sku)||!w.fresh||!data?.products.find(p=>p.id===a.sku)?.stock;launch.onclick=async()=>{if(!consent.checked){launchStatus('Confirm the support request first.',true);return}launch.disabled=true;try{await api('/api/space/'+token+'/launch',{sku:a.sku,consent:true});await loadDealerSupply();launchStatus('Category support request saved for supplier review.')}catch(e){launch.disabled=false;launchStatus(e.message,true)}};tile.append(download,label,launch);list.append(tile)}}catch(e){$('supply-section').classList.remove('hidden');launchStatus(e.message,true)}}
if(active){
  $('verify-quote').textContent='Create 15-minute demo quote';
  for(const id of ['qty','price','zip'])$(id).addEventListener('input',()=>{clearTicket();if(data)compute()});
  for(const id of ['project-ref','neutral'])$(id).addEventListener('input',()=>{if(data)compute()});
  $('verify-quote').onclick=async()=>{if(quoteBusy||busy||!data)return;const v=payload(),sig=checkoutSig();clearTicket();quoteBusy=true;$('verify-quote').disabled=true;compute();quoteStatus('Checking current dealer price and freight…');try{const r=await api('/api/space/'+token+'/quote-ticket',v);if(sig!==checkoutSig()){quoteStatus('Selection changed. Check a new quote.');return}checkoutTicket=r;checkoutSignature=sig;quoteStatus('Current demo quote: '+money(r.quote.total_cents/100)+' including freight. Valid until '+new Date(r.expires*1000).toLocaleTimeString()+'. Stock is not reserved.')}catch(e){quoteStatus(e.message)}finally{quoteBusy=false;$('verify-quote').disabled=false;compute()}};
  $('submit').onclick=async()=>{if(busy||!data||!compute()||!checkoutReady()||!$('consent').checked)return;const ref=$('project-ref').value.trim(),ticket=checkoutTicket.id,signature=JSON.stringify([ticket,ref]);if(!checkoutPending||checkoutPending.signature!==signature)checkoutPending={signature,id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};busy=true;compute();try{const r=await api('/api/space/'+token+'/checkout',{quote_id:ticket,request_id:checkoutPending.id,reference:ref,neutral:true,consent:true});clearTicket();quoteStatus('Quote submitted as an order request. No inventory reserved yet.');feedback('Order #'+displayRef(r.id)+' is awaiting supplier review.');data=await api('/api/space/'+token);renderOrders();renderProducts();await loadDealerSupply()}catch(e){feedback(e.message,true)}finally{busy=false;compute()}};
  $('supply-refresh').onclick=async()=>{try{clearTicket();data=await api('/api/space/'+token);renderProducts();renderOrders();compute();quoteStatus('Supply refreshed. Create a new quote.');await loadDealerSupply()}catch(e){status(e.message,true)}};
  // Re-evaluate expiration without generating any request.
  setInterval(()=>{if(data&&checkoutTicket&&checkoutTicket.expires*1000<=Date.now()){clearTicket();quoteStatus('Quote expired. Create a new quote.');compute()}},1000);
  if(data)loadDealerSupply();
}

;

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

;
