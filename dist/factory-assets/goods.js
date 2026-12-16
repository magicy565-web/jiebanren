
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

