
const symbols={
 distribution:'M3 3h18l1 6c0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0ZM4 12v9h16v-9M9 21v-6h6v6',
 sync:'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
 export:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 operations:'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 overview:'M3 20V4M3 20H21M8 16v-6M13 16V5M18 16v-4',
 followups:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
 territory:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15',
 partners:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M16 4a3.8 3.8 0 0 1 0 7M17 15a5 5 0 0 1 5 5',
 research:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M10 7v6M7 10h6',
 cards:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M3 7l9 6 9-6',
 conversations:'M21 11.5a9 9 0 0 1-12 8.7L3 21l1.3-5A9 9 0 1 1 21 11.5M8 10h8M8 14h5',
 orders:'M6 4H4v17h16V4h-3M8 3h8v4H8ZM8 11h8M8 15h5',
 stock:'M12 2 2.8 7 12 12l9.2-5L12 2ZM3 7v10l9 5 9-5V7M12 12v10M7.5 4.5l9 5',
 commerce:'M2 17V5h12v12H8M14 9h4l4 5v3h-1M14 17h2M2 17h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20.5 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 system:'M9 4l1-2h4l1 2 2 1 2-.2 2.3 3.5-1.7 2v3l1.7 2L19 19l-2-.4-2 1-1 2.4h-4l-1-2.4-2-1-2 .4-2.3-3.7 1.7-2v-3l-1.7-2L5 4.8l2 .2ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
 bell:'M3 18l2.5-4V9a6.5 6.5 0 0 1 13 0v5l2.5 4ZM10 21q2 2 4 0',
 earth:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 add:'M5 12h14M12 5v14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19L19 5',
 more:'M4 12h.1M12 12h.1M20 12h.1',
 sparkle:'M10 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9ZM19 2v6m-3-3h6',
 warehouse:'M3 21V8l9-5 9 5v13ZM7 21V11h10v10M7 14h10M7 17h10',
 building:'M4 21V3h12v18M16 9h4v12M2 21h20M8 7h.5M12 7h.5M8 11h.5M12 11h.5M8 15h.5M12 15h.5',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 panel:'M4 4h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1V5q0-1 1-1M9 4v16',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 check:'M4 12l5 5L20 6',
 reload:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 edit:'M4 16L17 3l4 4-13 13-5 1ZM14 6l4 4M13 21h8'
}
function icon(k,size=19){return '<svg class="symbol" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>'}

;


// A separate, user-owned inventory ledger. Each row is one SKU at one warehouse.
// All prices in records and quote snapshots use integer cents.
const Goods=(()=>{
 const schema=[
 ['sku','SKU','text','商品编码|货号|编码|product sku|item no|产品编号'],
 ['name','商品名称','text','品名|商品|名称|产品名称|name|title|product name|product'],
 ['wh','发货仓','text','仓库|仓库名称|海外仓|warehouse|location'],
 ['stock','实物库存','count','库存|现存量|库存数量|stock|on hand|quantity|qty'],
 ['price','供货价','cash','分销价|分销单价|分销价格|经销价|经销价格|供货价格|分销价usd|分销价格usd|批发价|供货价usd|price|wholesale price|unit price|dealer price|trade price|trade price usd|distribution price|单价'],
 ['unit','销售单位','text','单位|unit'],
 ['nameEn','英文品名','text','英文名称|英文商品名|英文商品名称|english name|product name en'],
 ['spec','规格型号','text','规格|型号|variant|spec'],
 ['brand','品牌','text','brand'],['category','品类','text','分类|category'],['barcode','条码','text','barcode|upc'],
 ['pack','每箱件数','positive','装箱数|pcs per carton'],['weight','单位毛重 kg','weight','重量|毛重|weight|kg'],
 ['size','包装尺寸 cm','text','包装尺寸|尺寸|dimensions'],
 ['locked','其他已占用','count','已锁库存|锁定库存|reserved'],['buffer','保护库存','count','安全库存|buffer'],
 ['moq','起订量','positive','moq'],['cost','单位成本','cash','成本价|成本|cost'],
 ['tiers','阶梯价','text','tiers|阶梯价格|数量折扣|volume pricing|tiered pricing'],['drop','中性代发','bool','代发|dropship|dropshipping'],
 ['fee','代发操作费','cash','handling'],['region','配送国家','text','国家|country'],
 ['prefix','邮编前缀','text','邮编|zip prefix'],['base','每单运费','cash','运费|base freight'],
 ['extra','每单位运费','cash','每件运费'],['days','备货天数','count','lead days'],
 ['returns','售后条款','text','returns'],['asset','素材网址','text','assets|url']
 ]
 const byKey=Object.fromEntries(schema.map(r=>[r[0],r])),headers=schema.map(r=>r[1])
 const key=(sku,wh)=>JSON.stringify([sku.trim().toUpperCase(),wh.trim().toUpperCase()])
 const trim=v=>String(v??'').trim()
 const fail=s=>{throw Error(s)}
 const cents=v=>{
  const s=trim(v).replace(/^\$|^USD\s*/i,'')
  if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))fail('请输入非负美元金额，最多两位小数')
  return Math.round(+s*100)
 }
 function tiers(text,price,min){
  let n=min,p=price
  if(!text)return []
  return text.split(/[;；\n]/).map(v=>{
   const [qty,val,...rest]=v.trim().split(/[:：]/)
   if(rest.length||!/^\d+$/.test(qty)||+qty<=n||+qty>9999999)fail('阶梯数量应大于起订量并逐级增加，如 10:48;50:45')
   const rate=cents(val)
   if(!rate||rate>=p)fail('阶梯单价应大于零并逐级降低')
   n=+qty;p=rate;return [n,p]
  })
 }
 function parse(row){
  const a={}
  for(const [k,label,t] of schema){
   let v=trim(row[k])
   if(!v&&['moq','buffer','locked','unit','drop'].includes(k))v=({moq:'1',buffer:'0',locked:'0',unit:'件',drop:'否'})[k]
   if(!v&&['sku','name','wh','stock','price'].includes(k))fail(label+'必填')
   if(v.length>(k==='returns'||k==='asset'?800:150))fail(label+'过长')
   if(!v){a[k]=t==='text'?'':null;continue}
   if(t==='cash'){try{a[k]=cents(v)}catch(err){fail(label+' · '+err.message)}}
   else if(t==='weight'){if(!/^\d{1,5}(\.\d{1,3})?$/.test(v)||+v<=0)fail('单位毛重需大于零，最多三位小数');a[k]=+v}
   else if(t==='count'||t==='positive'){if(!/^\d{1,7}$/.test(v)||t==='positive'&&!+v)fail(label+'需填写'+(t==='count'?'非负':'正')+'整数');a[k]=+v}
   else if(t==='bool'){if(!/^(是|否|允许|不允许|yes|no|true|false|0|1)$/i.test(v))fail('中性代发请填写是或否');a[k]=/^(是|允许|yes|true|1)$/i.test(v)}
   else a[k]=v
  }
  if(!a.price)fail('供货价须大于零')
  if(a.locked>a.stock)fail('其他已占用超过实物库存')
  if(a.asset&&!/^https:\/\/[^\s]+$/i.test(a.asset))fail('素材网址请使用 HTTPS')
  if(a.prefix&&!a.region)fail('指定邮编前缀时需填写配送国家')
  if(a.prefix&&!/^[a-z0-9]{1,10}([,，][a-z0-9]{1,10})*$/i.test(a.prefix))fail('邮编前缀用英文逗号分开，不含空格')
  a.key=key(a.sku,a.wh);a.steps=tiers(a.tiers,a.price,a.moq)
  return a
 }
 const raw=a=>Object.fromEntries(schema.map(([k,,t])=>[k,a?.[k]==null?'':t==='cash'?a[k]/100:t==='bool'?(a[k]?'是':'否'):a[k]]))
 const cells=a=>Object.values(raw(a))
 function reserved(db,k){return db.quotes.reduce((n,q)=>n+(q.state==='held'?q.lines.reduce((m,l)=>m+(l.key===k?l.qty:0),0):0),0)}
 const available=(db,a)=>Math.max(0,a.stock-a.buffer-a.locked-reserved(db,a.key))
 const normalize=x=>trim(x).toLowerCase().replace(/[\s_()（）/$.-]/g,'')
 function mapping(header){
  return Object.fromEntries(schema.map(([k,label,,alias])=>[k,[label,...alias.split('|')].map(h=>header.findIndex(c=>normalize(c)===normalize(h))).find(i=>i>=0)??-1]))
 }
 function validate(db,rows,map){
  const seen=new Set(),cols=new Set(),out=[],errors=[],existing=new Map(db.items.map(a=>[a.key,a]))
  for(const [k,i] of Object.entries(map)){
   if(i<0)continue
   if(cols.has(i))fail('重复匹配列，请检查 '+byKey[k][1])
   cols.add(i)
  }
  for(const [k,label] of schema.slice(0,5))if(!(map[k]>=0))fail('请选择「'+label+'」对应列')
  if(rows.length>5001)fail('每批最多 5000 行。')
  rows.slice(1).forEach((r,i)=>{
   if(!r.some(c=>trim(c)))return
   try{
    const patch=Object.fromEntries(Object.entries(map).filter(([,j])=>j>=0).map(([k,j])=>[k,trim(r[j])]))
    const old=existing.get(key(patch.sku,patch.wh))
    const a=parse({...raw(old),...patch})
    if(seen.has(a.key))fail('此 SKU 在同一仓库重复出现')
    seen.add(a.key)
    if(old&&old.unit!==a.unit&&reserved(db,a.key))fail('已有预留的商品不能变更销售单位')
    if(a.stock-a.locked<reserved(db,a.key))fail('库存低于报价已预留数量')
    out.push({a,old,no:i+2})
   }catch(e){errors.push([i+2,e.message])}
  })
  if(!out.length&&!errors.length)fail('未找到商品行，请在表头下方填写数据。')
  return {out,errors}
 }
 function quote(db,a,qty,dest){
  const rate=a.steps.reduce((p,[n,v])=>qty>=n?v:p,a.price),goods=rate*qty
  const zip=trim(dest.zip).replace(/\s/g,'').toUpperCase()
  let issue=''
  if(!Number.isInteger(qty)||qty<a.moq||qty>9999999)issue='起订量为 '+a.moq+' '+a.unit
  else if(qty>available(db,a))issue='可分销数量不足'
  else if(dest.drop&&!a.drop)issue='该商品未开通中性代发'
  else if(dest.drop&&a.fee==null)issue='请确认代发操作费，免收填 0'
  else if(dest.ship&&(!a.region||normalize(a.region)!==normalize(dest.country)))issue='配送国家未设置或不匹配'
  else if(dest.ship&&(!zip||!a.prefix||!a.prefix.toUpperCase().split(/[,，]/).some(p=>zip.startsWith(p))))issue='邮编未匹配配送规则'
  else if(dest.ship&&(a.base==null||a.extra==null))issue='请补全运费，免收填 0'
  const freight=dest.ship?a.base+qty*a.extra:0,fee=dest.drop?a.fee:0
  if(!Number.isSafeInteger(goods+freight+fee))issue='金额超出范围'
  return {key:a.key,sku:a.sku,name:a.nameEn||a.name,wh:a.wh,unit:a.unit,spec:a.spec,qty,rate,goods,fee,freight,total:goods+fee+freight,days:a.days,terms:a.returns,issue}
 }
 function move(db,id,next){
  const q=db.quotes.find(x=>x.id===id)
  if(!q||!({draft:['held','void'],held:['draft','shipped']}[q.state]||[]).includes(next))fail('请刷新报价状态')
  const counts=new Map()
  for(const l of q.lines)counts.set(l.key,(counts.get(l.key)||0)+l.qty)
  for(const [k,n] of counts){
   const a=db.items.find(x=>x.key===k)
   if(next==='held'&&(!a||available(db,a)<n))fail('可分销库存已变化，无法预留')
   if(next==='shipped'&&(!a||a.stock<n))fail('实物库存不足')
  }
  if(next==='held'&&q.lines.some(l=>db.items.find(a=>a.key===l.key)?.unit!==l.unit))fail('销售单位已变化，请重新报价')
  if(next==='held'&&q.origin==='store'&&q.lines.some(l=>db.hidden?.includes(l.key)))fail('包含已下架商品，无法确认采购。')
  if(next==='held'&&q.valid<today())fail('报价已过有效期，请重新报价')
  if(next==='shipped')for(const [k,n] of counts)db.items.find(a=>a.key===k).stock-=n
  q.state=next;q.updated=Date.now()
 }
 const today=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
 return {schema,headers,parse,raw,cells,available,reserved,mapping,validate,quote,move,today,key}
})()


;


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


;


// Compact single-sheet XLSX interchange. No workbook scripts, links or formulas are executed.
const Workbook=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
 const fail=m=>{throw Error(m)}
 function csv(s){
  const line=s.split(/\r?\n/)[0]||'',sep=line.includes('\t')?'\t':line.includes(';')&&!line.includes(',')?';':','
  let q=false,cell='',row=[],rows=[]
  for(let i=0;i<s.length;i++){
   const c=s[i]
   if(c==='"'&&q&&s[i+1]==='"'){cell+='"';i++}
   else if(c==='"'&&(q||!cell))q=!q
   else if(!q&&c===sep){row.push(cell);cell=''}
   else if(!q&&/[\n\r]/.test(c)){if(c==='\r'&&s[i+1]==='\n')i++;rows.push([...row,cell]);row=[];cell=''}
   else cell+=c
   if(row.length>150||rows.length>5001)fail('请分批导入，每批最多 5000 行、150 列。')
  }
  if(q)fail('引号没有闭合，请检查表格。')
  if(row.length||cell)rows.push([...row,cell])
  return rows
 }
 const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
 const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i})
 function crc(a){let v=-1;for(const b of a)v=table[(v^b)&255]^(v>>>8);return (v^-1)>>>0}
 async function unzip(a){
  const d=view(a),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true)
  let e=a.length-22
  while(e>=0&&l(e)!==0x06054b50)e--
  if(e<0||u(e+10)>1500)fail('无法读取工作簿，请另存为未加密的 .xlsx 文件。')
  let i=l(e+16),left=24*1024*1024
  const entries=new Map()
  for(let n=u(e+10);n--;){
   if(l(i)!==0x02014b50)fail('工作簿目录已损坏。')
   const name=dec.decode(a.slice(i+46,i+46+u(i+28)))
   entries.set(name,{p:l(i+42),method:u(i+10),size:l(i+20),check:l(i+16)})
   i+=46+u(i+28)+u(i+30)+u(i+32)
  }
  return async name=>{
   if(!entries.has(name))return null
   const {p,method,size,check}=entries.get(name),start=p+30+u(p+26)+u(p+28)
   let raw=a.subarray(start,start+size)
   if(method===8){
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),blocks=[]
    let total=0
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>left){reader.cancel();fail('解压内容过大，请拆分工作表。')}blocks.push(value)}
    raw=new Uint8Array(await new Blob(blocks).arrayBuffer())
   }else if(method!==0)fail('不支持此压缩方式，请另存为 CSV。')
   if((left-=raw.length)<0||crc(raw)!==check)fail('工作表过大或校验失败。')
   return dec.decode(raw)
  }
 }
 const col=i=>i>=26?col(Math.floor(i/26)-1)+String.fromCharCode(65+i%26):String.fromCharCode(65+i)
 async function read(file){
  if(file.size>10*1024*1024)fail('文件超过 10 MB，请分批导入。')
  const a=new Uint8Array(await file.arrayBuffer())
  if(!/\.xlsx$/i.test(file.name)){
   if(!/\.(csv|tsv|txt)$/i.test(file.name))fail('支持 .xlsx、CSV 和制表符文本。请将 .xls 另存为 .xlsx。')
   let str
   try{str=dec.decode(a)}catch{str=new TextDecoder('gb18030').decode(a)}
   return csv(str)
  }
  const get=await unzip(a)
  const xml=async p=>{
   const src=await get(p);if(!src)return null
   if(/<!DOCTYPE|<!ENTITY/i.test(src))fail('工作簿包含不支持的声明。')
   const m=new DOMParser().parseFromString(src,'application/xml')
   if(m.querySelector('parsererror'))fail('无法解析工作表。')
   return m
  }
  const all=(x,n)=>Array.from(x?.getElementsByTagNameNS('*',n)||[])
  const first=all(await xml('xl/workbook.xml'),'sheet')[0],rel=first?.getAttribute('r:id')
  const target=all(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(x=>x.getAttribute('Id')===rel)?.getAttribute('Target')
  const path=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml'
  const sheet=await xml(path);if(!sheet)fail('第一张表无法读取。')
  const text=x=>all(x,'t').map(t=>t.textContent).join('')
  const shared=all(await xml('xl/sharedStrings.xml'),'si').map(text)
  const rows=[]
  for(const row of all(sheet,'row')){
   const idx=+(row.getAttribute('r')||rows.length+1)-1
   if(!Number.isInteger(idx)||idx<0||idx>5000)fail('请将表格限制在 5001 行以内。')
   const out=[]
   for(const c of all(row,'c')){
    const t=c.getAttribute('t'),ref=c.getAttribute('r')||'',raw=all(c,'v')[0]?.textContent
    if(raw==null&&t!=='inlineStr'&&!all(c,'f').length)continue
    const j=ref?Array.from(ref.replace(/\d/g,'')).reduce((v,r)=>26*v+r.charCodeAt(0)-64,0)-1:out.length
    if(j<0||j>=150)fail('请将工作表限制在 150 列以内。')
    if(t==='e'||all(c,'f').length)fail('请将 '+ref+' 的公式或错误单元格粘贴为值再导入。')
    out[j]=t==='inlineStr'?text(c):t==='s'?shared[+raw]:raw
   }
   rows[idx]=out
  }
  return Array.from(rows,r=>r||[])
 }
 function pack(files){
  const parts=[],dirs=[]
  let off=0,dirSize=0
  const header=n=>{const a=new Uint8Array(n),d=view(a);return {a,s:(i,v)=>d.setUint16(i,v,true),l:(i,v)=>d.setUint32(i,v,true)}}
  for(const [k,v] of Object.entries(files)){
   const name=enc.encode(k),b=enc.encode(v),h=header(30),dir=header(46)
   h.l(0,0x04034b50);h.s(4,20);h.s(12,33);h.l(14,crc(b));h.l(18,b.length);h.l(22,b.length);h.s(26,name.length)
   dir.l(0,0x02014b50);dir.s(4,20);dir.a.set(h.a.subarray(4),6);dir.l(42,off)
   parts.push(h.a,name,b);dirs.push(dir.a,name);off+=30+name.length+b.length;dirSize+=46+name.length
  }
  const end=header(22);end.l(0,0x06054b50);end.s(8,dirs.length/2);end.s(10,dirs.length/2);end.l(12,dirSize);end.l(16,off)
  return new Blob([...parts,...dirs,end.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
 const clean=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function write(rows,widths=[]){
  const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main',pkg=ns+'package/2006/relationships'
  const data=rows.map((r,i)=>`<row r="${i+1}" ht="23" customHeight="1">${r.map((v,j)=>`<c r="${col(j)}${i+1}" s="${i?0:1}" ${typeof v==='number'?`t="n"><v>${v}</v>`:`t="inlineStr"><is><t xml:space="preserve">${clean(v)}</t></is>`}</c>`).join('')}</row>`).join('')
  return pack({
   '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
   '_rels/.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
   'xl/workbook.xml':`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
   'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
   'xl/styles.xml':`<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF194735"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
   'xl/worksheets/sheet1.xml':`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${Array.from({length:Math.max(...rows.map(r=>r.length))},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${widths[i]||21}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData></worksheet>`
  })
 }
 return {csv,read,write,unzip}
})()


;

// Sales Desk: one local sales workspace, backed exclusively by the existing TradeLedger.
const SalesDesk=(()=>{
 const G=Goods,L=TradeLedger,key='jbr.sales.v1'
 const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100)
 const blank=()=>({id:'SQ-'+crypto.randomUUID().slice(0,8).toUpperCase(),seller:'',customer:'',project:'',mode:'pickup',country:'',zip:'',lines:[]})
 let draft=null,search='',category='',records=null,loadError=''
 function load(){if(records)return;try{const raw=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(raw))throw Error();records=raw;draft=blank()}catch{loadError='Saved sales drafts could not be read. Back up the browser data before making changes.';records=[];draft=blank()}}
 const destination=d=>({ship:d.mode!=='pickup',drop:d.mode==='drop',country:d.mode==='pickup'?'':d.country.trim(),zip:d.mode==='pickup'?'':d.zip.trim()})
 function find(db,q,cat){const words=q.toLowerCase().trim().split(/\s+/).filter(Boolean);return db.items.filter(a=>L.visible(db,a)&&(!cat||a.category===cat)&&G.available(db,a)>=a.moq&&words.every(w=>[a.name,a.nameEn,a.sku,a.spec,a.category,a.brand,a.barcode,a.wh].join(' ').toLowerCase().includes(w)))}
 function review(db,d){const r=L.review(db,d.lines.map(({key,qty,unit})=>({key,qty,unit})),destination(d));const lines=r.lines.map((l,i)=>{const v=d.lines[i].retail;const cents=/^\d{1,7}(\.\d{1,2})?$/.test(String(v))?Math.round(Number(v)*100):0;const total=cents*l.qty;return {...l,retail:cents,retailTotal:total,saleIssue:(!cents||!Number.isSafeInteger(total))?'Enter a valid customer unit price.':''}});const revenue=lines.reduce((n,l)=>n+l.retailTotal,0);return {lines,ok:r.ok&&lines.every(l=>!l.saleIssue)&&Number.isSafeInteger(revenue),cost:r.total,revenue,margin:revenue-r.total}}
 function publicQuote(db,d){const r=review(db,d);if(!r.ok||!d.seller.trim()||!d.customer.trim())throw Error('Complete seller, customer and valid prices / supply terms.');return {id:d.id,seller:d.seller,customer:d.customer,project:d.project,issued:G.today(),method:({pickup:'Warehouse pickup',ship:'Local delivery',drop:'Direct delivery'})[d.mode],lines:r.lines.map(l=>({name:l.name,spec:l.spec,unit:l.unit,qty:l.qty,retail:l.retail,total:l.retailTotal})),total:r.revenue}}
 function htmlQuote(q){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(q.id)} | Customer estimate</title><style>body{font:16px system-ui;color:#172c22;margin:40px auto;max-width:760px;padding:0 20px}header{border-bottom:2px solid #286349;padding-bottom:18px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:12px 6px;border-bottom:1px solid #ddd;text-align:left}td:last-child,th:last-child{text-align:right}small{display:block;color:#53655b}h2{text-align:right}p{line-height:1.5}</style></head><body><header><small>Customer estimate · ${E(q.id)} · ${E(q.issued)}</small><h1>${E(q.seller)}</h1><p>Prepared for ${E(q.customer)}${q.project?' · '+E(q.project):''}</p></header><table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead><tbody>${q.lines.map(l=>`<tr><td>${E(l.name)}<small>${E(l.spec)}</small></td><td>${E(l.qty)} ${E(l.unit)}</td><td>${money(l.retail)}</td><td>${money(l.total)}</td></tr>`).join('')}</tbody></table><h2>${money(q.total)} USD</h2><p>Fulfillment: ${E(q.method)}. Indicative estimate only; taxes and any customer delivery charges must be confirmed with the seller. Availability and order acceptance are subject to final confirmation. No payment has been made.</p></body></html>`}
 function mount({root,db,onBasket,toast}){
  load();const $=id=>root.querySelector('#'+id),d=draft
  if(loadError){root.textContent=loadError;return}
  root.innerHTML=`<div class="dx-heading"><div><h1>Sales desk</h1><p>Prepare customer estimates using the live local supplier catalog. No AI provider or remote order service is connected.</p></div><div class="dx-actions"><a class="btn" href="#catalog">Wholesale catalog</a><button class="btn" id="sd-new">New estimate</button></div></div>
  <section class="dx-box sd-top"><div><strong>Customer consultation</strong><small>Use your own business name. Customer names stay in this browser unless you export the estimate.</small></div><label>Saved estimates<select id="sd-history"><option value="">Current draft · ${E(d.id)}</option>${records.map(x=>`<option value="${E(x.id)}">${E(x.id)} · ${E(x.customer||'Untitled')}</option>`).join('')}</select></label></section>
  <div class="sd-grid"><section class="dx-box sd-catalog"><header><strong>1. Find products</strong><small>Existing supplier inventory</small></header><div class="sd-pad"><label>Search product, model or barcode<input id="sd-search" type="search" value="${E(search)}" placeholder="Search your catalog"></label><label>Category<select id="sd-cat"><option value="">All categories</option>${[...new Set(db.items.filter(a=>L.visible(db,a)).map(a=>a.category).filter(Boolean))].sort().map(x=>`<option ${x===category?'selected':''} value="${E(x)}">${E(x)}</option>`).join('')}</select></label></div><div id="sd-products"></div></section>
  <section class="dx-box sd-pad sd-work"><h2>2. Customer estimate</h2><div class="two-field"><label>Your business<input id="sd-seller" maxlength="120" value="${E(d.seller)}"></label><label>Customer / company<input id="sd-customer" maxlength="120" value="${E(d.customer)}"></label></div><label>Project or needs<input id="sd-project" maxlength="240" value="${E(d.project)}"></label><div id="sd-lines"></div><label>Supplier fulfillment<select id="sd-mode">${[['pickup','Warehouse pickup'],['ship','Local delivery'],['drop','Neutral dropshipping']].map(([v,t])=>`<option value="${v}" ${d.mode===v?'selected':''}>${t}</option>`).join('')}</select></label><div class="two-field" id="sd-dest"><label>Country<input id="sd-country" maxlength="60" value="${E(d.country)}"></label><label>Postal code<input id="sd-zip" maxlength="16" value="${E(d.zip)}"></label></div><div id="sd-summary" aria-live="polite"></div><div class="dx-actions sd-actions"><button class="btn" id="sd-save">Save estimate</button><button class="btn" id="sd-export">Customer HTML</button><button class="primary" id="sd-basket">Review supply purchase</button></div><p class="sd-note">Customer prices are entered by you. Supplier costs include configured freight and handling, but exclude tax. Export is a file, not a published checkout link. The purchase basket is a separate review step.</p><p role="status" id="sd-error"></p></section></div>`
  function catalog(){const list=find(db,search,category);$('sd-products').innerHTML=list.slice(0,60).map((a,i)=>`<div class="sd-product"><div><b>${E(L.name(a))}</b><small>${E(a.sku)} · ${E(a.wh)} · ${E(a.spec)}</small><small>${money(a.price)} / ${E(a.unit)} · ${G.available(db,a)} available · min. ${a.moq}</small></div><button class="btn" data-add="${i}" ${d.lines.some(l=>l.key===a.key)?'disabled':''}>${d.lines.some(l=>l.key===a.key)?'Added':'Add'}</button></div>`).join('')+(list.length>60?'<p class="sd-note sd-pad">Showing first 60 listings; narrow your search.</p>':'')+(!list.length?'<p class="sd-pad">No matching available products. Add or update inventory in the supplier workspace.</p>':'');root.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const a=list[+b.dataset.add];d.lines.push({key:a.key,unit:a.unit,qty:a.moq,retail:'',name:L.name(a),sku:a.sku,wh:a.wh});lines();catalog()})}
  function lines(){$('sd-lines').innerHTML=d.lines.map((l,i)=>`<div class="sd-line"><div class="dx-flex"><b>${E(l.name)}</b><button class="store-link" data-remove="${i}">Remove</button></div><small>${E(l.sku)} · ${E(l.wh)} · ${E(l.unit)}</small><div class="two-field"><label>Qty<input type="number" min="1" step="1" max="9999999" data-qty="${i}" value="${E(l.qty)}"></label><label>Customer unit price ($)<input type="number" min="0.01" step="0.01" max="9999999" data-retail="${i}" value="${E(l.retail)}" placeholder="Set price"></label></div><small id="sd-line-${i}"></small></div>`).join('')||'<p class="sd-note">Add products from your catalog to start the estimate.</p>';root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{d.lines.splice(+b.dataset.remove,1);lines();catalog()});root.querySelectorAll('[data-qty]').forEach(b=>b.oninput=()=>{d.lines[+b.dataset.qty].qty=Number(b.value);update()});root.querySelectorAll('[data-retail]').forEach(b=>b.oninput=()=>{d.lines[+b.dataset.retail].retail=b.value;update()});update()}
  function update(){const r=review(db,d);$('sd-dest').hidden=d.mode==='pickup';r.lines.forEach((l,i)=>{$('sd-line-'+i).textContent=l.issue||l.saleIssue||'Supply total: '+money(l.total)+' · Customer total: '+money(l.retailTotal)});$('sd-summary').innerHTML=r.ok?`<div class="sd-totals"><div><small>Customer subtotal</small><strong>${money(r.revenue)}</strong></div><div><small>Supply cost</small><strong>${money(r.cost)}</strong></div><div><small>Estimated gross spread</small><strong>${money(r.margin)}</strong></div></div>${r.margin<0?'<p class="shop-warning">Customer prices are below estimated supplier costs.</p>':''}`:'<p class="sd-note">Complete quantities, customer pricing and fulfillment to calculate totals.</p>';$('sd-export').disabled=!r.ok||!d.seller.trim()||!d.customer.trim();$('sd-basket').disabled=$('sd-export').disabled;return r}
  function guard(fn){try{$('sd-error').textContent='';fn()}catch(err){$('sd-error').textContent=err.message}}
  for(const k of ['seller','customer','project','mode','country','zip'])$('sd-'+k).oninput=e=>{d[k]=e.target.value;update()}
  $('sd-search').oninput=e=>{search=e.target.value;catalog()};$('sd-cat').oninput=e=>{category=e.target.value;catalog()}
  $('sd-new').onclick=()=>{if(d.lines.length&&!confirm('Start a new estimate? Save this draft first if needed.'))return;draft=blank();mount({root,db,onBasket,toast})}
  $('sd-history').onchange=e=>{const r=records.find(x=>x.id===e.target.value);if(!r)return;if(d.lines.length&&!confirm('Open saved estimate and replace the current draft?')){e.target.value='';return}draft=structuredClone(r);mount({root,db,onBasket,toast})}
  $('sd-save').onclick=()=>guard(()=>{const current=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(current))throw Error('Cannot read saved estimates.');const copy=structuredClone(d);const next=[copy,...current.filter(x=>x.id!==d.id)];localStorage.setItem(key,JSON.stringify(next));records=next;toast('Estimate saved in this browser.');mount({root,db,onBasket,toast})})
  $('sd-export').onclick=()=>guard(()=>{const live=L.read();if(live.rev!==db.rev)throw Error('Supply changed. Refresh the estimate before exporting.');const q=publicQuote(live,d);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([htmlQuote(q)],{type:'text/html;charset=utf-8'}));a.download=d.id+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)})
  $('sd-basket').onclick=()=>guard(()=>{const live=L.read();if(live.rev!==db.rev)throw Error('Supply changed. Refresh before continuing.');const r=update();if(!r.ok||!d.seller.trim()||!d.customer.trim())throw Error('Complete estimate before continuing.');onBasket(d,r)})
  catalog();lines()
 }
 return {mount,review,find,publicQuote,htmlQuote}
})()

;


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


;
