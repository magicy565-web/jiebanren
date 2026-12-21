import {test} from 'node:test'
import assert from 'node:assert/strict'
import {id,setup} from './test-support/platform.mjs'

const json = async response => {
  const body = await response.json()
  return {response,body}
}

test('hosted Business API serves scoped commerce data and routes QuoteBuilder approval through Space', async t => {
  const {owner,request,ready,sql}=setup(t)
  const page=await ready()
  const business=page.businesses[0]
  const agent=page.agents.find(item=>item.business_ids.includes(business.id))
  assert.ok(agent)
  const spaceId=page.team.space_id
  const productId=id()
  const now=new Date().toISOString()
  const asOf=Math.floor(Date.now()/1000)
  sql(`INSERT INTO jbr_commerce_settings
    (space_id,business_id,company,region,currency,warehouse_name,freight_base_cents,zip_prefixes_json,expires_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,
      spaceId,business.id,'Hosted test supplier','US','USD','Central',500,JSON.stringify(['33']),asOf+3600,now).run()
  sql(`INSERT INTO jbr_commerce_products
    (space_id,business_id,id,sku,name,description,unit,unit_price_cents,shipping_per_unit_cents,currency,moq,lead_days,asset_url,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      spaceId,business.id,productId,'COPING','Pool coping','TEST product','case',6500,800,'USD',1,7,'',now,now).run()
  sql(`INSERT INTO jbr_commerce_inventory
    (space_id,business_id,product_id,warehouse,stock,reserved,as_of,updated_at)
    VALUES(?,?,?,?,?,?,?,?)`,spaceId,business.id,productId,'Central',47,0,asOf,now).run()

  const call=async (suffix='',body) => request(
    `/api/space/${spaceId}${suffix}`,body,
    {origin:'https://platform.example.invalid','x-jbr-space':'1','oai-authenticated-user-id':'owner'})
  const catalog=await json(await call(`?business_id=${encodeURIComponent(business.id)}`))
  assert.equal(catalog.response.status,200)
  assert.equal(catalog.body.products[0].available,47)
  assert.equal(catalog.body.products[0].unit_price_cents,6500)

  const inventory=await json(await call(`/inventory?business_id=${encodeURIComponent(business.id)}`))
  assert.equal(inventory.response.status,200)
  assert.equal(inventory.body.products[0].warehouse,'Central')
  assert.equal(inventory.body.products[0].available,47)

  const importedProduct=await json(await call(
    `/imports/products?business_id=${encodeURIComponent(business.id)}`,
    {request_id:id(),source:'erp:test',products:[{
      id:id(),sku:'IMPORTED',name:'Imported product',description:'API import',unit:'case',
      unit_price_cents:7200,shipping_per_unit_cents:900,currency:'USD',moq:2,lead_days:12,asset_url:'',
    }]}))
  assert.equal(importedProduct.response.status,200,JSON.stringify(importedProduct.body))
  assert.equal(importedProduct.body.created,1)
  assert.equal(importedProduct.body.updated,0)
  assert.equal(importedProduct.body.replayed,undefined)
  const importedInventory=await json(await call(
    `/imports/inventory?business_id=${encodeURIComponent(business.id)}`,
    {request_id:id(),source:'erp:test',as_of:1700000000,
      inventory:[{sku:'IMPORTED',warehouse:'Central',stock:32,reserved:4}]}))
  assert.equal(importedInventory.response.status,200,JSON.stringify(importedInventory.body))
  assert.equal(importedInventory.body.created,1)
  const importedCatalog=await json(await call(`?business_id=${encodeURIComponent(business.id)}`))
  const imported=importedCatalog.body.products.find(item=>item.sku==='IMPORTED')
  assert.equal(imported.stock,32)
  assert.equal(imported.reserved,4)
  assert.equal(imported.available,28)

  const ticket=await json(await call(
    `/quote-ticket?business_id=${encodeURIComponent(business.id)}`,
    {sku:'COPING',quantity:1,retail_price:80,zip:'33602'}))
  assert.equal(ticket.response.status,200,JSON.stringify(ticket.body))
  assert.deepEqual(ticket.body.quote,{goods_cents:6500,freight_cents:1300,total_cents:7800,margin_cents:200})

  const submitted=await json(await call(
    `/checkout?business_id=${encodeURIComponent(business.id)}`,
    {quote_id:ticket.body.id,request_id:id(),reference:'PO-HOSTED-001',neutral:true,consent:true}))
  assert.equal(submitted.response.status,200,JSON.stringify(submitted.body))
  assert.equal(submitted.body.status,'pending_approval')
  assert.equal(typeof submitted.body.approval_id,'string')
  assert.equal(typeof submitted.body.native_task_id,'string')

  const snapshot=await owner.get()
  const approval=snapshot.approvals.find(item=>item.id===submitted.body.approval_id)
  assert.equal(approval.kind,'quote')
  assert.equal(approval.source,'native')
  assert.equal(approval.native_task_id,submitted.body.native_task_id)
  const pendingTask=snapshot.native_tasks.find(item=>item.id===submitted.body.native_task_id)
  assert.equal(pendingTask.status,'needs_approval')
  assert.equal(pendingTask.approval_id,submitted.body.approval_id)
  const decision=await owner.call(`approvals/${submitted.body.approval_id}/decision`,
    {request_id:id(),decision:'approved',note:'Hosted test approval'})
  assert.equal(decision.status,'queued')
  assert.equal(decision.runtime,'native')

  const state=await json(await call(
    `/quote-requests/${encodeURIComponent(submitted.body.id)}?business_id=${encodeURIComponent(business.id)}`))
  assert.equal(state.response.status,200)
  assert.equal(state.body.status,'pending_approval')
  assert.equal(state.body.approval_id,submitted.body.approval_id)
  assert.equal(state.body.native_task_id,submitted.body.native_task_id)
})
