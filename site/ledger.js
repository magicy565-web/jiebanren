
// Sole data source for owner catalog, dealer pricing, purchase requests and holds.
const TradeLedger=(()=>{
 const G=Goods,key='jbr.goods.v1',init=()=>({items:[],quotes:[],supplier:'',rev:'',history:[]})
 function read(){
  const db=JSON.parse(localStorage.getItem(key)||'null')||init()
  if(!Array.isArray(db.items)||!Array.isArray(db.quotes))throw Error('Invalid ledger')
  return db
 }
 function write(prev,label,update){
  const current=read()
  if(current.rev!==prev.rev)throw Error('另一窗口已更新货盘，请刷新后重试。')
  const next=structuredClone(current)
  update(next)
  next.rev=crypto.randomUUID()
  next.history=[{at:Date.now(),label},...(next.history||[])].slice(0,150)
  if(read().rev!==prev.rev)throw Error('货盘刚刚发生变化，请刷新后重试。')
  try{localStorage.setItem(key,JSON.stringify(next))}catch{throw Error('本机存储不足，未保存。请先备份。')}
  return next
 }
 const visible=(db,a)=>!db.hidden?.includes(a.key)
 const name=a=>a.nameEn||a.name
 const mode=q=>q.dest.drop?'Neutral dropshipping':q.dest.ship?'Local delivery':'Warehouse pickup'
 const translate=(m,a)=>m?(m.startsWith('起订量')?'Minimum '+a.moq+' '+a.unit+'. Enter whole units.':({
  '可分销数量不足':'Not enough stock at this warehouse.',
  '该商品未开通中性代发':'Neutral shipping is unavailable for this item.',
  '请确认代发操作费，免收填 0':'Handling fee needs confirmation.',
  '配送国家未设置或不匹配':'Choose a supported country or warehouse pickup.',
  '邮编未匹配配送规则':'No delivery rate for this postal code.',
  '请补全运费，免收填 0':'Freight needs confirmation.'
 })[m]||'Check the quantity and delivery terms.'):''
 function review(db,cart,dest){
  const index=new Map(db.items.map(a=>[a.key,a]))
  const seen=new Set()
  const lines=cart.map(c=>{
   const a=index.get(c.key)
   if(!a||!visible(db,a))return {...c,issue:'Removed from the catalog. Remove this line.'}
   if(seen.has(c.key))throw Error('Duplicate item. Refresh the basket.')
   seen.add(c.key)
   const l=G.quote(db,a,c.qty,dest)
   l.issue=translate(l.issue,a)
   if(c.unit&&c.unit!==a.unit)l.issue='Unit changed. Remove this line and add it again.'
   return l
  })
  const total=lines.reduce((v,l)=>v+l.total,0)
  return {lines,total,ok:!!lines.length&&lines.every(l=>!l.issue)&&Number.isSafeInteger(total)}
 }
 function submit(db,cart,dest,contact,reviewed){
  const dealer=contact.company.trim(),ref=contact.reference.trim(),notes=contact.notes.trim()
  if(!dealer||!ref)throw Error('Enter your company and purchase reference.')
  if(db.quotes.some(q=>q.origin==='store'&&q.state!=='void'&&q.dealer.toLowerCase()===dealer.toLowerCase()&&q.reference.toLowerCase()===ref.toLowerCase()))throw Error('This reference already exists for your company. Check your requests.')
  const r=review(db,cart,dest)
  if(!r.ok||JSON.stringify(r)!==JSON.stringify(reviewed))throw Error('Supply changed. Review the latest quantities and prices.')
  const q={id:'PO-'+G.today().replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8).toUpperCase(),origin:'store',dealer,reference:ref,notes,supplier:db.supplier||'Dealer Direct',dest,lines:r.lines,total:r.total,state:'draft',created:Date.now(),valid:G.today(7)}
  return write(db,'商城收到采购申请 '+q.id+' · '+dealer,d=>d.quotes.unshift(q))
 }
 return {key,init,read,write,name,mode,visible,translate,review,submit}
})()

