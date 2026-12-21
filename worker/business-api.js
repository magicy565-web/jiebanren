// Server-side Business App commerce API for the hosted Worker.
// The migration creates no catalog rows. Every read and write is scoped by the
// authenticated Space member and an active business.
class CommerceApprovalError extends Error {
  constructor(message,status=400){ super(message); this.status=status }
}

const COMMERCE_TOKEN=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,159}$/
const COMMERCE_ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const COMMERCE_REQUEST=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$/
const COMMERCE_IMPORT_SOURCE=/^[A-Za-z0-9][A-Za-z0-9._:/@ -]{0,159}$/
const COMMERCE_IMPORT_SECRET=/(?:token|password|secret|credential|authorization|api[_-]?key)\s*[:=]\s*\S+/i
const COMMERCE_IMPORT_MAX=1000
const COMMERCE_QUOTE_LIFETIME=900

const commerceText=(value,name,max,required=true)=>{
  const result=field(value,max,required)
  requireThat(result||!required,`${name} 格式无效`)
  return result
}
const commerceInteger=(value,name,min=0)=>{
  requireThat(Number.isInteger(value)&&value>=min,`${name} 格式无效`)
  return value
}
const commerceMoneyCents=(value,name='retail_price')=>{
  requireThat(typeof value==='number'||typeof value==='string',`${name} 格式无效`)
  const amount=Number(value)
  requireThat(Number.isFinite(amount)&&amount>=0&&amount<=100000,`${name} 格式无效`)
  const cents=Math.round(amount*100)
  requireThat(Number.isSafeInteger(cents)&&Math.abs(amount*100-cents)<1e-7,`${name} 必须精确到分`)
  return cents
}
const commerceEpoch=()=>Math.floor(Date.now()/1000)
const commerceIso=()=>new Date().toISOString()
const commerceJsonHash=value=>sha(JSON.stringify(canonical(value)))
const commerceJsonList=value=>{
  try{const result=JSON.parse(value||'[]');return Array.isArray(result)?result:[]}catch{return []}
}

function commerceImportHeader(payload,kind){
  assertClean(payload)
  requireThat(payload&&typeof payload==='object'&&!Array.isArray(payload),'导入请求必须是 JSON 对象')
  const allowed=new Set(['request_id','source',kind])
  if(kind==='inventory')allowed.add('as_of')
  requireThat(Object.keys(payload).every(key=>allowed.has(key)),'导入请求包含不支持的字段')
  const requestId=commerceText(payload.request_id,'request_id',200)
  requireThat(COMMERCE_REQUEST.test(requestId),'导入 request_id 格式无效')
  const source=commerceText(payload.source,'source',160)
  requireThat(COMMERCE_IMPORT_SOURCE.test(source)&&!COMMERCE_IMPORT_SECRET.test(source),'导入 source 格式无效')
  const rows=payload[kind]
  requireThat(Array.isArray(rows)&&rows.length>0&&rows.length<=COMMERCE_IMPORT_MAX,
    `${kind} 必须包含 1 到 ${COMMERCE_IMPORT_MAX} 条记录`)
  return {requestId,source,rows}
}

async function commerceImportPrior(db,scope,requestId,kind,payloadHash){
  const prior=await one(db,`SELECT * FROM jbr_commerce_imports WHERE space_id=? AND request_id=?`,
    scope.member.space_id,requestId)
  if(!prior)return null
  requireThat(prior.business_id===scope.business.id&&prior.kind===kind&&prior.payload_hash===payloadHash,
    '同一导入 request_id 不可改写业务、类型或内容',409)
  let result={};try{result=JSON.parse(prior.result_json||'{}')}catch{}
  requireThat(result&&typeof result==='object'&&!Array.isArray(result),'导入回执损坏，请重新发起导入',503)
  return {...result,replayed:true}
}

async function commerceScope(db,actor,spaceToken,businessId=''){
  requireThat(COMMERCE_TOKEN.test(spaceToken||''),'spaceToken 格式无效')
  const member=await one(db,`SELECT m.space_id,m.id AS member_id,m.alias,m.role,s.name AS enterprise
    FROM jbr_members m JOIN jbr_spaces s ON s.id=m.space_id
    WHERE m.actor=? AND s.id=?`,actor,spaceToken)
  requireThat(member,'商业空间不存在或当前账号无权访问',404)
  const businesses=await many(db,`SELECT id,name,region,brand,mode,memo,archived
    FROM jbr_businesses WHERE space_id=? AND archived=0 ORDER BY updated DESC,id`,member.space_id)
  let business
  if(businessId){
    requireThat(COMMERCE_ID.test(businessId),'businessId 格式无效')
    business=businesses.find(item=>item.id===businessId)
    requireThat(business,'业务不存在或已归档',404)
  }else if(businesses.length===1)business=businesses[0]
  else if(!businesses.length)requireThat(false,'当前 Space 尚未建立业务',409)
  else requireThat(false,'存在多个业务，请明确 businessId',400)
  return {member,business}
}

async function commerceSettings(db,scope){
  const row=await one(db,`SELECT * FROM jbr_commerce_settings WHERE space_id=? AND business_id=?`,
    scope.member.space_id,scope.business.id)
  return row||{space_id:scope.member.space_id,business_id:scope.business.id,company:scope.business.name,
    region:scope.business.region,currency:'USD',warehouse_name:'',freight_base_cents:null,
    zip_prefixes_json:'[]',expires_at:null,updated_at:''}
}

async function commerceCatalogRows(db,scope){
  return many(db,`SELECT p.id,p.sku,p.name,p.description,p.unit,p.unit_price_cents,
    p.shipping_per_unit_cents,p.currency,p.moq,p.lead_days,p.asset_url,
    coalesce(sum(i.stock),0) AS stock,coalesce(sum(i.reserved),0) AS reserved,
    group_concat(DISTINCT i.warehouse) AS warehouses,max(i.as_of) AS as_of
    FROM jbr_commerce_products p
    LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
      AND i.business_id=p.business_id AND i.product_id=p.id
    WHERE p.space_id=? AND p.business_id=?
    GROUP BY p.space_id,p.business_id,p.id
    ORDER BY p.updated_at DESC,p.id`,scope.member.space_id,scope.business.id)
}

const commerceWarehouse=(settings,rows)=>settings.warehouse_name||
  (rows.find(row=>row.warehouses)?.warehouses||'').split(',')[0]||''
const commerceProduct=(row,currency)=>{
  const stock=Number(row.stock||0),reserved=Number(row.reserved||0)
  return {id:row.id,sku:row.sku,name:row.name,description:row.description,unit:row.unit,
    unit_price_cents:Number(row.unit_price_cents),shipping_per_unit_cents:Number(row.shipping_per_unit_cents),
    currency:row.currency||currency,available:Math.max(stock-reserved,0),stock,reserved,
    moq:Number(row.moq),lead_days:Number(row.lead_days),days:Number(row.lead_days),
    wh:row.warehouses||'',warehouse:row.warehouses||'',asset_url:row.asset_url,as_of:row.as_of}
}

async function commerceCatalog(db,scope){
  const settings=await commerceSettings(db,scope),rows=await commerceCatalogRows(db,scope)
  const currency=settings.currency||(rows[0]?.currency||'USD')
  const products=rows.map(row=>commerceProduct(row,currency))
  const asOf=rows.reduce((max,row)=>row.as_of&&Number(row.as_of)>max?Number(row.as_of):max,0)||null
  return {company:settings.company||scope.business.name,region:settings.region||scope.business.region,
    currency,supply_fresh:Boolean(products.length&&asOf),as_of:asOf,expires:settings.expires_at??null,
    warehouse:{name:commerceWarehouse(settings,rows),as_of:asOf},
    shipping:{base_per_order_cents:settings.freight_base_cents,zip_prefixes:commerceJsonList(settings.zip_prefixes_json)},
    products}
}

async function commerceInventory(db,scope){
  const settings=await commerceSettings(db,scope)
  const rows=await many(db,`SELECT p.id,p.sku,p.name,p.description,p.unit,p.unit_price_cents,
    p.shipping_per_unit_cents,p.currency,p.moq,p.lead_days,p.asset_url,
    i.warehouse,i.stock,i.reserved,i.as_of
    FROM jbr_commerce_products p
    LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
      AND i.business_id=p.business_id AND i.product_id=p.id
    WHERE p.space_id=? AND p.business_id=?
    ORDER BY p.updated_at DESC,p.id,i.warehouse`,scope.member.space_id,scope.business.id)
  const currency=settings.currency||(rows[0]?.currency||'USD')
  const products=rows.map(row=>{
    const stock=Number(row.stock||0),reserved=Number(row.reserved||0)
    return {id:row.id,sku:row.sku,name:row.name,description:row.description,unit:row.unit,
      unit_price_cents:Number(row.unit_price_cents),shipping_per_unit_cents:Number(row.shipping_per_unit_cents),
      currency:row.currency||currency,available:Math.max(stock-reserved,0),stock,reserved,moq:Number(row.moq),
      lead_days:Number(row.lead_days),days:Number(row.lead_days),wh:row.warehouse||'',warehouse:row.warehouse||'',
      asset_url:row.asset_url,as_of:row.as_of}
  })
  const asOf=rows.reduce((max,row)=>row.as_of&&Number(row.as_of)>max?Number(row.as_of):max,0)||null
  return {company:settings.company||scope.business.name,region:settings.region||scope.business.region,currency,
    supply_fresh:Boolean(products.length&&asOf),as_of:asOf,expires:settings.expires_at??null,
    warehouse:{name:settings.warehouse_name||products.find(row=>row.warehouse)?.warehouse||'',as_of:asOf},products}
}

async function commerceSupply(db,scope){
  const catalog=await commerceCatalog(db,scope)
  return {warehouse:catalog.warehouse,fresh:catalog.supply_fresh,as_of:catalog.as_of,
    expires:catalog.expires,assets:[],launches:[]}
}

function commerceImportProductRow(row){
  requireThat(row&&typeof row==='object'&&!Array.isArray(row),'商品记录必须是 JSON 对象')
  const allowed=new Set(['id','sku','name','description','unit','unit_price_cents','shipping_per_unit_cents','currency','moq','lead_days','asset_url'])
  requireThat(Object.keys(row).every(key=>allowed.has(key)),'商品记录包含不支持的字段')
  const id=commerceText(row.id||'','product.id',200,false)
  if(id)requireThat(COMMERCE_ID.test(id),'product.id 格式无效')
  const sku=commerceText(row.sku,'product.sku',200)
  requireThat(COMMERCE_ID.test(sku),'product.sku 格式无效')
  const name=commerceText(row.name,'product.name',240),description=commerceText(row.description||'','product.description',2000,false)
  const unit=commerceText(row.unit,'product.unit',64),unitPrice=commerceInteger(row.unit_price_cents,'product.unit_price_cents')
  const shipping=commerceInteger(row.shipping_per_unit_cents??0,'product.shipping_per_unit_cents')
  const currency=commerceText(row.currency||'USD','product.currency',12).toUpperCase()
  requireThat(/^[A-Z]{3}$/.test(currency),'product.currency 格式无效')
  const moq=commerceInteger(row.moq??1,'product.moq',1),leadDays=commerceInteger(row.lead_days??row.days??0,'product.lead_days')
  const assetUrl=commerceText(row.asset_url||'','product.asset_url',2048,false)
  return {id,sku,name,description,unit,unit_price_cents:unitPrice,shipping_per_unit_cents:shipping,
    currency,moq,lead_days:leadDays,asset_url:assetUrl}
}

function commerceImportInventoryRow(row,defaultAsOf){
  requireThat(row&&typeof row==='object'&&!Array.isArray(row),'库存记录必须是 JSON 对象')
  const allowed=new Set(['product_id','sku','warehouse','stock','reserved','as_of'])
  requireThat(Object.keys(row).every(key=>allowed.has(key)),'库存记录包含不支持的字段')
  const productId=commerceText(row.product_id||'','inventory.product_id',200,false)
  const sku=commerceText(row.sku||'','inventory.sku',200,false)
  requireThat(productId||sku,'库存记录必须提供 sku 或 product_id')
  if(productId)requireThat(COMMERCE_ID.test(productId),'inventory.product_id 格式无效')
  if(sku)requireThat(COMMERCE_ID.test(sku),'inventory.sku 格式无效')
  const warehouse=commerceText(row.warehouse,'inventory.warehouse',200)
  const stock=commerceInteger(row.stock,'inventory.stock'),reserved=commerceInteger(row.reserved??0,'inventory.reserved')
  requireThat(reserved<=stock,'inventory.reserved 不能大于 stock')
  const asOf=commerceInteger(row.as_of??defaultAsOf,'inventory.as_of',1)
  return {product_id:productId,sku,warehouse,stock,reserved,as_of:asOf}
}

async function commerceImportProducts(db,scope,payload){
  const {requestId,source,rows}=commerceImportHeader(payload,'products')
  const normalized=rows.map(commerceImportProductRow)
  requireThat(new Set(normalized.map(row=>row.sku)).size===normalized.length,'商品导入中存在重复 SKU')
  const payloadHash=await commerceJsonHash({kind:'products',source,products:normalized})
  const prior=await commerceImportPrior(db,scope,requestId,'products',payloadHash)
  if(prior)return prior
  const now=commerceIso(),writes=[],created=[],updated=[]
  for(const item of normalized){
    const existing=await one(db,`SELECT id FROM jbr_commerce_products WHERE space_id=? AND business_id=? AND sku=?`,
      scope.member.space_id,scope.business.id,item.sku)
    if(existing){
      requireThat(!item.id||item.id===existing.id,'现有 SKU 的 product.id 不一致',409)
      writes.push(q(db,`UPDATE jbr_commerce_products SET name=?,description=?,unit=?,unit_price_cents=?,
        shipping_per_unit_cents=?,currency=?,moq=?,lead_days=?,asset_url=?,updated_at=?
        WHERE space_id=? AND business_id=? AND sku=?`,item.name,item.description,item.unit,item.unit_price_cents,
        item.shipping_per_unit_cents,item.currency,item.moq,item.lead_days,item.asset_url,now,
        scope.member.space_id,scope.business.id,item.sku))
      updated.push(item.sku)
    }else{
      const productId=item.id||uuid()
      requireThat(!await one(db,`SELECT 1 FROM jbr_commerce_products WHERE id=?`,productId),'product.id 已属于其他商品',409)
      writes.push(q(db,`INSERT INTO jbr_commerce_products
        (space_id,business_id,id,sku,name,description,unit,unit_price_cents,shipping_per_unit_cents,currency,moq,lead_days,asset_url,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,scope.member.space_id,scope.business.id,productId,item.sku,item.name,item.description,
        item.unit,item.unit_price_cents,item.shipping_per_unit_cents,item.currency,item.moq,item.lead_days,item.asset_url,now,now))
      created.push(item.sku)
    }
  }
  const result={kind:'products',status:'imported',row_count:normalized.length,created:created.length,updated:updated.length}
  const importId=uuid()
  const storedResult={...result,import_id:importId}
  writes.push(q(db,`INSERT INTO jbr_commerce_imports
    (id,space_id,business_id,request_id,kind,source,payload_hash,row_count,result_json,created_by,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,importId,scope.member.space_id,scope.business.id,requestId,'products',source,payloadHash,
    normalized.length,JSON.stringify(storedResult),scope.member.member_id,now,now))
  const audit=commerceAuditStatement(scope,'commerce_import_products','commerce_import',importId,
    {business_id:scope.business.id,source,row_count:normalized.length,created:created.length,updated:updated.length},now)
  writes.push(q(db,audit.sql,...audit.params))
  await db.batch(writes)
  return {...result,import_id:importId}
}

async function commerceImportInventory(db,scope,payload){
  const {requestId,source,rows}=commerceImportHeader(payload,'inventory')
  const defaultAsOf=payload.as_of===undefined?null:commerceInteger(payload.as_of,'as_of',1)
  const normalized=rows.map(row=>commerceImportInventoryRow(row,defaultAsOf))
  const resolved=[]
  for(const item of normalized){
    const product=item.product_id
      ? await one(db,`SELECT id,sku FROM jbr_commerce_products WHERE space_id=? AND business_id=? AND id=?`,scope.member.space_id,scope.business.id,item.product_id)
      : await one(db,`SELECT id,sku FROM jbr_commerce_products WHERE space_id=? AND business_id=? AND sku=?`,scope.member.space_id,scope.business.id,item.sku)
    requireThat(product,'库存记录引用了当前业务不存在的商品',404)
    resolved.push({...item,product_id:product.id,sku:product.sku})
  }
  requireThat(new Set(resolved.map(row=>row.product_id+'\0'+row.warehouse)).size===resolved.length,'库存导入中存在重复商品和仓库组合')
  const payloadHash=await commerceJsonHash({kind:'inventory',source,...(defaultAsOf===null?{}:{as_of:defaultAsOf}),inventory:resolved})
  const prior=await commerceImportPrior(db,scope,requestId,'inventory',payloadHash)
  if(prior)return prior
  const now=commerceIso(),writes=[],created=[],updated=[]
  for(const item of resolved){
    const existing=await one(db,`SELECT 1 FROM jbr_commerce_inventory WHERE space_id=? AND business_id=? AND product_id=? AND warehouse=?`,
      scope.member.space_id,scope.business.id,item.product_id,item.warehouse)
    if(existing){
      writes.push(q(db,`UPDATE jbr_commerce_inventory SET stock=?,reserved=?,as_of=?,updated_at=?
        WHERE space_id=? AND business_id=? AND product_id=? AND warehouse=?`,item.stock,item.reserved,item.as_of,now,
        scope.member.space_id,scope.business.id,item.product_id,item.warehouse))
      updated.push(item.product_id+'\0'+item.warehouse)
    }else{
      writes.push(q(db,`INSERT INTO jbr_commerce_inventory
        (space_id,business_id,product_id,warehouse,stock,reserved,as_of,updated_at)
        VALUES(?,?,?,?,?,?,?,?)`,scope.member.space_id,scope.business.id,item.product_id,item.warehouse,item.stock,item.reserved,item.as_of,now))
      created.push(item.product_id+'\0'+item.warehouse)
    }
  }
  const result={kind:'inventory',status:'imported',row_count:resolved.length,created:created.length,updated:updated.length}
  const importId=uuid()
  const storedResult={...result,import_id:importId}
  writes.push(q(db,`INSERT INTO jbr_commerce_imports
    (id,space_id,business_id,request_id,kind,source,payload_hash,row_count,result_json,created_by,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,importId,scope.member.space_id,scope.business.id,requestId,'inventory',source,payloadHash,
    resolved.length,JSON.stringify(storedResult),scope.member.member_id,now,now))
  const audit=commerceAuditStatement(scope,'commerce_import_inventory','commerce_import',importId,
    {business_id:scope.business.id,source,row_count:resolved.length,created:created.length,updated:updated.length},now)
  writes.push(q(db,audit.sql,...audit.params))
  await db.batch(writes)
  return {...result,import_id:importId}
}

function commerceFreight(settings,product,zip,quantity){
  if(settings.freight_base_cents===null||settings.freight_base_cents===undefined)return null
  const prefixes=commerceJsonList(settings.zip_prefixes_json).filter(value=>typeof value==='string'&&value)
  if(!prefixes.some(prefix=>zip.startsWith(prefix)))return null
  return Number(settings.freight_base_cents)+Number(product.shipping_per_unit_cents)*quantity
}

async function commerceQuoteProduct(db,scope,sku){
  const row=await one(db,`SELECT p.id,p.sku,p.name,p.unit,p.unit_price_cents,p.shipping_per_unit_cents,p.moq,
    coalesce(sum(i.stock),0) AS stock,coalesce(sum(i.reserved),0) AS reserved
    FROM jbr_commerce_products p
    LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
      AND i.business_id=p.business_id AND i.product_id=p.id
    WHERE p.space_id=? AND p.business_id=? AND p.sku=?
    GROUP BY p.space_id,p.business_id,p.id`,scope.member.space_id,scope.business.id,sku)
  requireThat(row,'SKU 不存在或不属于当前业务',404)
  return row
}

function commerceAuditStatement(scope,action,type,id,metadata,now){
  return {sql:`INSERT INTO jbr_business_audit
    (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`,params:[uuid(),scope.member.space_id,scope.member.member_id,scope.member.alias,
      action,type,id,JSON.stringify(metadata),now]}
}

async function commerceQuotePreview(db,scope,payload){
  assertClean(payload)
  const sku=commerceText(payload.sku,'sku',200),quantity=commerceInteger(payload.quantity,'quantity',1)
  const retailPriceCents=commerceMoneyCents(payload.retail_price)
  const zip=commerceText(payload.zip,'zip',64)
  const product=await commerceQuoteProduct(db,scope,sku)
  const available=Math.max(Number(product.stock||0)-Number(product.reserved||0),0)
  requireThat(quantity>=Number(product.moq),'数量低于该商品的起订量',409)
  requireThat(quantity<=available,'当前可售库存不足，请重新核对库存',409)
  const goodsCents=Number(product.unit_price_cents)*quantity,settings=await commerceSettings(db,scope)
  const freightCents=commerceFreight(settings,product,zip,quantity)
  const totalCents=freightCents===null?null:goodsCents+freightCents
  const marginCents=totalCents===null?null:retailPriceCents*quantity-totalCents
  const id=uuid(),expires=commerceEpoch()+COMMERCE_QUOTE_LIFETIME,now=commerceIso()
  const audit=commerceAuditStatement(scope,'quote_preview','quote_ticket',id,{business_id:scope.business.id,sku,quantity},now)
  await db.batch([
    q(db,`INSERT INTO jbr_quote_tickets
      (id,space_id,business_id,product_id,sku,quantity,retail_price_cents,zip,goods_cents,freight_cents,
       total_cents,margin_cents,expires_at,status,created_by,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'open',?,?,?)`,id,scope.member.space_id,scope.business.id,product.id,sku,
      quantity,retailPriceCents,zip,goodsCents,freightCents,totalCents,marginCents,expires,
      scope.member.member_id,now,now),
    q(db,audit.sql,...audit.params),
  ])
  return {id,expires,quote:{goods_cents:goodsCents,freight_cents:freightCents,total_cents:totalCents,margin_cents:marginCents}}
}

async function commerceQuoteSubmit(db,scope,payload){
  assertClean(payload)
  const quoteId=commerceText(payload.quote_id??payload.quoteId,'quote_id',200)
  const requestId=commerceText(payload.request_id??payload.requestId,'request_id',200)
  requireThat(COMMERCE_REQUEST.test(requestId),'quote request_id 格式无效')
  const reference=commerceText(payload.reference,'reference',200)
  requireThat(payload.neutral===true&&payload.consent===true,'提交报价前需要明确同意和中性发货条款')
  const requestPayload={quote_id:quoteId,reference,neutral:true,consent:true,business_id:scope.business.id}
  const payloadHash=await commerceJsonHash(requestPayload)
  const prior=await one(db,`SELECT * FROM jbr_quote_requests WHERE space_id=? AND request_id=?`,scope.member.space_id,requestId)
  if(prior){
    requireThat(prior.payload_hash===payloadHash,'同一 request_id 不可提交不同报价',409)
    const nativeTask=await one(db,`SELECT id FROM jbr_native_tasks WHERE space_id=? AND approval_id=?`,
      scope.member.space_id,prior.approval_id)
    return {id:prior.id,status:prior.status,approval_id:prior.approval_id,quote_id:prior.quote_id,
      native_task_id:nativeTask?.id||'',replayed:true}
  }
  const quote=await one(db,`SELECT * FROM jbr_quote_tickets WHERE id=? AND space_id=? AND business_id=?`,
    quoteId,scope.member.space_id,scope.business.id)
  requireThat(quote,'报价票据不存在或不属于当前业务',404)
  const nowEpoch=commerceEpoch(),now=commerceIso()
  requireThat(quote.status==='open','报价票据已经提交或失效',409)
  if(Number(quote.expires_at)<=nowEpoch){
    await q(db,`UPDATE jbr_quote_tickets SET status='expired',updated_at=? WHERE id=?`,now,quoteId).run()
    requireThat(false,'报价票据已过期，请重新计算',409)
  }
  requireThat(quote.total_cents!==null,'当前配送范围无法给出可提交的报价',409)
  const product=await commerceQuoteProduct(db,scope,quote.sku)
  const available=Math.max(Number(product.stock||0)-Number(product.reserved||0),0)
  requireThat(Number(quote.quantity)<=available,'当前可售库存已变化，请重新计算报价',409)
  const run=await runBySpace(db,scope.member.space_id)
  requireThat(run?.status==='ready'&&!run.needs_user_gate,'团队尚未就绪，暂时不能提交报价',409)
  const agent=await one(db,`SELECT a.id FROM jbr_agents a
    JOIN jbr_agent_businesses ab ON ab.space_id=a.space_id AND ab.agent_id=a.id AND ab.business_id=?
    WHERE a.space_id=? AND a.run_id=? AND a.status='active' AND a.greeting<>''
    ORDER BY a.created_at,a.id LIMIT 1`,scope.business.id,scope.member.space_id,run.id)
  requireThat(agent,'当前业务没有可接收报价审批的 Agent',409)
  const requestPk=uuid(),approvalId=uuid(),taskId=uuid(),detail=`SKU ${quote.sku} × ${quote.quantity}，参考号 ${reference}。请核对供货条件后决定是否进入商家处理。`
  const proposed=`quote.submit quote_request_id=${requestPk} business_id=${scope.business.id}`
  const input={quote_request_id:requestPk}
  const plan={reply:'报价申请已准备，等待负责人确认后由原生 Agent 执行。',steps:[{kind:'tool',tool:'quote.submit',reason:detail,input}]}
  const approval={id:approvalId,taskId:taskId,spaceId:scope.member.space_id,agentId:agent.id,businessId:scope.business.id,
    tool:'quote.submit',input,kind:'quote',title:'确认报价提交',detail,reason:detail,proposed_action:proposed,status:'pending',createdAt:now,step:0}
  const taskResult={version:1,runtime:'native',taskId,idempotencyKey:requestId,status:'needs_approval',reply:plan.reply,
    plan,receipts:[],approval,createdAt:now,replayed:false}
  const audit=commerceAuditStatement(scope,'quote_submit','quote_request',requestPk,
    {business_id:scope.business.id,quote_id:quoteId,approval_id:approvalId},now)
  await db.batch([
    q(db,`INSERT INTO jbr_quote_requests
      (id,space_id,business_id,quote_id,request_id,payload_hash,reference,neutral,consent,approval_id,
       status,created_by,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,'pending_approval',?,?,?)`,requestPk,scope.member.space_id,scope.business.id,quoteId,
      requestId,payloadHash,reference,1,1,approvalId,scope.member.member_id,now,now),
    q(db,`INSERT INTO jbr_approvals
      (id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,proposed_action,status,
       decision_note,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?, 'pending','',?,?)`,approvalId,scope.member.space_id,run.id,agent.id,scope.business.id,
      'native:'+taskId+':0','quote','确认报价提交',detail,proposed,now,now),
    q(db,`INSERT INTO jbr_native_tasks
      (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,context_refs_json,
       runtime,status,plan_json,result_json,approval_id,decision_json,lease_token_hash,leased_by,lease_until,attempts,error,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,taskId,scope.member.space_id,run.id,agent.id,scope.business.id,
      requestId,requestId,'核对并提交报价申请','报价申请经负责人批准后完成提交',JSON.stringify(['quote_request:'+requestPk,'quote:'+quoteId]),
      'native','needs_approval',JSON.stringify(plan),JSON.stringify(taskResult),approvalId,'{}','','','',0,'',now,now),
    q(db,`UPDATE jbr_quote_tickets SET status='submitted',updated_at=? WHERE id=?`,now,quoteId),
    q(db,audit.sql,...audit.params),
  ])
  return {id:requestPk,status:'pending_approval',approval_id:approvalId,quote_id:quoteId,native_task_id:taskId}
}

const commerceRequireOwner=scope=>requireThat(scope.member.role==='owner','仅企业负责人可导入商品和库存',403)

async function commerceApplyQuoteApproval(db,{spaceId,approvalId,decision,note,actorAlias,actorId}){
  const row=await one(db,`SELECT r.*,q.sku,q.quantity,q.status AS quote_status
    FROM jbr_quote_requests r JOIN jbr_quote_tickets q ON q.id=r.quote_id
    WHERE r.space_id=? AND r.approval_id=?`,spaceId,approvalId)
  if(!row)return null
  const expected=decision==='approved'?'approved':'rejected'
  if(row.status!== 'pending_approval'){
    if(row.status===expected)return {ok:true,id:approvalId,status:decision,quote_request_id:row.id,quote_id:row.quote_id,replayed:true}
    throw new CommerceApprovalError('该报价审批已经处理',409)
  }
  requireThat(['approved','rejected'].includes(decision),'审批决定无效')
  const now=commerceIso(),audit=commerceAuditStatement(
    {member:{space_id:spaceId,member_id:actorId,alias:actorAlias}},'quote_approval','quote_request',row.id,
    {quote_id:row.quote_id,decision},now)
  await db.batch([
    q(db,`UPDATE jbr_quote_requests SET status=?,updated_at=? WHERE space_id=? AND id=? AND status='pending_approval'`,
      decision,now,spaceId,row.id),
    q(db,`UPDATE jbr_quote_tickets SET status=?,updated_at=? WHERE id=?`,decision,row.quote_id,now),
    q(db,`UPDATE jbr_approvals SET status=?,decision_note=?,updated_at=? WHERE space_id=? AND id=? AND status='pending'`,
      decision,note,now,spaceId,approvalId),
    q(db,audit.sql,...audit.params),
  ])
  return {ok:true,id:approvalId,status:decision,quote_request_id:row.id,quote_id:row.quote_id}
}

async function businessAPI(req,db,url,actor){
  const path=url.pathname
  const match=path.match(/^\/api\/space\/([^/]+)(?:\/(inventory|supply|quote-ticket|checkout|quote-requests\/[^/]+|imports\/(?:products|inventory)))?$/)
  if(!match)return err('操作不存在',404)
  const token=decodeURIComponent(match[1]),operation=match[2]||''
  const businessId=url.searchParams.get('business_id')||''
  const scope=await commerceScope(db,actor,token,businessId)
  if(req.method==='GET'){
    if(!operation)return ok(await commerceCatalog(db,scope))
    if(operation==='inventory')return ok(await commerceInventory(db,scope))
    if(operation==='supply')return ok(await commerceSupply(db,scope))
    if(operation.startsWith('quote-requests/')){
      const id=commerceText(operation.slice('quote-requests/'.length),'quote_request_id',200)
      const row=await one(db,`SELECT r.id,r.quote_id,r.reference,r.status,r.approval_id,n.id AS native_task_id,r.created_at,r.updated_at,
        q.sku,q.quantity,q.goods_cents,q.freight_cents,q.total_cents,q.margin_cents,q.expires_at
        FROM jbr_quote_requests r JOIN jbr_quote_tickets q ON q.id=r.quote_id
        LEFT JOIN jbr_native_tasks n ON n.space_id=r.space_id AND n.approval_id=r.approval_id
        WHERE r.space_id=? AND r.business_id=? AND r.id=?`,scope.member.space_id,scope.business.id,id)
      requireThat(row,'报价申请不存在',404)
      return ok(row)
    }
    return err('操作不存在',404)
  }
  requireThat(['quote-ticket','checkout','imports/products','imports/inventory'].includes(operation),'操作不存在',404)
  requireThat(req.method==='POST','请求方法不支持',405)
  requireThat(/^application\/json\b/i.test(req.headers.get('content-type')||'')&&req.headers.get('x-jbr-space')==='1'&&
    (!req.headers.get('origin')||req.headers.get('origin')===url.origin)&&
    !['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')),'请从本站操作',403)
  const data=await requestObject(req,operation.startsWith('imports/')?512*1024:32*1024)
  if(operation==='imports/products'||operation==='imports/inventory'){
    commerceRequireOwner(scope)
    return operation==='imports/products'
      ?ok(await commerceImportProducts(db,scope,data))
      :ok(await commerceImportInventory(db,scope,data))
  }
  return operation==='quote-ticket'?ok(await commerceQuotePreview(db,scope,data)):ok(await commerceQuoteSubmit(db,scope,data))
}
