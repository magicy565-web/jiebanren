(()=>{
 const p=new URLSearchParams(location.search)
 const sample=p.has('space')||p.has('offer')
 if(location.pathname.endsWith('/dealer.html')){
  if(!sample)location.replace('/store.html'+location.search+location.hash)
  return
 }
 function load(file){
  const s=document.createElement('script');s.src='/'+file;s.async=false
  s.onerror=()=>document.querySelector('#store-work').textContent='Unable to load the catalog. Reload this page to try again.'
  document.body.append(s)
 }
 if(sample){
  document.querySelector('.store-head .store-inner').insertAdjacentHTML('beforeend','<a href="/store.html">Supplier catalog</a>')
  document.body.hidden=false;load('review.js');load('store.js');return
 }
 document.body.classList.add('tc')
 document.title='Dealer Direct · Wholesale catalog'
 document.querySelector('.store-actions').remove()
 document.getElementById('dealer-link').remove()
 const link=document.querySelector('.store-head a[href="/#distribution"]')
 link.textContent='Supplier workspace'
 document.querySelector('.mode-line').innerHTML='<span><b>Private catalog</b> Linked to the supplier inventory in this browser only.</span><span id="account"></span>'
 document.querySelector('#store-work').insertAdjacentHTML('beforebegin','<p class="shop-warning" role="status" hidden id="tc-update"></p>')
 document.body.hidden=false
 load('trade.js')
})()
