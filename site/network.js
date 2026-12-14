
// Local distribution state extends the existing review fixture. Money is held in cents.
const Network=(()=>{
 const db=()=>Demo.state.distribution??={shops:[],listings:[],sales:[],cases:[],stock:{},access:{}}
 const commerce=()=>Demo.state.db['/api/admin/commerce']
 const usd=c=>c==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100)
 const policy=sku=>db().stock[sku]||{enabled:true,buffer:0}
 const terms=d=>commerce().terms.find(t=>t.dealer===d)?.discount_bps||0
 const enabled=d=>!!Demo.approved(d)&&db().access[d]!==false
 const list=(shop,sku)=>db().listings.find(l=>l.shop===shop&&l.sku===sku)
 const shop=id=>Demo.find(db().shops,id)
 const findOrder=id=>Demo.find(Demo.data.orders,id)
 const delivery=id=>commerce().fulfillments.find(f=>f.order_id===id)
 const canSell=(sku,d)=>enabled(d)&&policy(sku).enabled
 const pendingCases=sku=>Demo.data.orders.filter(o=>o.fulfillment_mode&&o.state==='requested'&&o.quote.sku===sku).reduce((a,o)=>a+o.quote.quantity,0)
 const supply=p=>policy(p.id).enabled?Math.max(0,p.stock-policy(p.id).buffer-pendingCases(p.id)):0
 const inventory=(sku,d)=>{
  const p=Demo.find(Demo.data.inventory,sku)
  if(!p)return null
  return {...p,pending:pendingCases(sku),available:enabled(d)?supply(p):0,cents:Math.round(p.cost*(10000-terms(d))/100)}
 }
 function calc(p,n,zip){
  const sh=commerce().warehouse.shipping
  if(!p||!Number.isInteger(n)||n<1)return {}
  const goods=n*p.cents,freight=/^\d{5}$/.test(zip)&&sh.demo_zip_prefixes.includes(zip.slice(0,3))?Math.round(100*(sh.base_per_order+n*p.shipping_per_unit)):null
  return {goods,freight,cost:freight==null?null:goods+freight}
 }
 function quote(l){
  const p=inventory(l.sku,shop(l.shop).dealer),cost=calc(p,1,l.zip).cost
  const retail=l.auto&&cost!=null?Math.ceil(cost*100/(100-l.margin)):l.retail
  const status=!l.live?'Draft':!canSell(l.sku,shop(l.shop).dealer)?'On hold':p.available<1?'Out of stock':cost==null||retail<cost||retail>10000000?'Review price':'Listed'
  return {p,cost,retail,status}
 }
 function check(s){
  const l=db().listings.find(x=>x.shop===s.shop&&x.code===s.code)
  if(!l)return {issue:'Link SKU'}
  const {p,status}=quote(l),q=calc(p,s.qty,s.zip)
  let issue=status==='Listed'?'':status==='Draft'?'Publish draft':status
  if(!issue&&s.qty>p.available)issue='Insufficient stock'
  if(!issue&&q.cost==null)issue='Check delivery ZIP'
  if(!issue&&s.retail*s.qty<q.cost)issue='Below cost'
  return {...q,l,p,issue}
 }
 const isRef=v=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(v)
 function parseOrders(raw,shopId){
  const seen=new Set(db().sales.filter(x=>x.shop===shopId).map(x=>x.ref))
  const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(x=>x.trim())
  if(lines[0]?.toLowerCase().replace(/[\s"]/g,'')==='order_id,store_sku,quantity,unit_price,zip')lines.shift()
  if(!lines.length||lines.length>200)throw Error('Include 1–200 order rows.')
  return lines.map((line,i)=>{
   const cells=line.split(',').map(x=>x.trim().replace(/^"(.*)"$/,'$1'))
   const [ref,code,q,price,zip]=cells
   if(cells.length!==5||!isRef(ref)||!isRef(code)||!/^\d+$/.test(q)||+q<1||+q>9999||!/^\d+(\.\d{1,2})?$/.test(price)||+price<=0||+price>100000||!/^\d{5}$/.test(zip))throw Error('Check row '+(i+1)+'. Use a reference, SKU, whole cases, unit price and five-digit ZIP.')
   const duplicate=seen.has(ref.toUpperCase());seen.add(ref.toUpperCase())
   return {id:Demo.uid(),shop:shopId,ref:ref.toUpperCase(),code:code.toUpperCase(),qty:+q,retail:Math.round(+price*100),zip,duplicate,created:Demo.now()}
  })
 }
 function validate(sku,dealer,qty){
  if(!canSell(sku,dealer))throw Error('Dropshipping is paused for this item or account.')
  if(inventory(sku,dealer).available<qty)throw Error('Insufficient dropshipping stock. Check the latest availability.')
 }
 const bridge=(saleId,d)=>db().sales.find(s=>s.id===saleId&&shop(s.shop)?.dealer===d)
 function bind(sale,o){
  const now=check(sale)
  if(sale.order||now.issue||now.l?.sku!==o.quote.sku||sale.qty!==o.quote.quantity||sale.zip!==o.quote.zip||sale.retail!==Math.round(o.quote.retail_price*100)||now.cost!==o.quote.total_cents)throw Error('The order changed or has already been submitted. Refresh your store.')
  Object.assign(sale,{order:o.id,sku:o.quote.sku,cost:o.quote.total_cents,submitted:Demo.now()})
 }
 function plan(rows,minimum){
  const stock=new Map()
  return rows.map(s=>{
   const k=check(s),sku=k.l?.sku,revenue=s.qty*s.retail,profit=revenue-k.cost
   let issue=s.order?'Already submitted':k.issue
   const margin=Math.floor(profit*10000/revenue)
   if(!issue&&margin<minimum*100)issue='Low margin'
   if(!issue){
    const available=stock.get(sku)??k.p.available
    if(available<s.qty)issue='Batch stock limit'
    else stock.set(sku,available-s.qty)
   }
   return {...s,issue,sku,profit,cost:k.cost,margin}
  })
 }
 const stateLabel={requested:'In review',reserved:'Stock reserved',shipped:'In transit',delivered:'Delivered',cancelled:'Cancelled'}
 return {plan,supply,db,commerce,usd,policy,terms,enabled,list,shop,findOrder,delivery,inventory,calc,quote,check,isRef,parseOrders,validate,bridge,bind,stateLabel}
})()

