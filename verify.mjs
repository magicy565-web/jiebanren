// No network, no browser required. Exercise the front-end fixture with a memory store.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import vm from 'node:vm'
const read=f=>readFileSync('dist/'+f,'utf8')
const html=read('owner.html'),dealer=read('dealer.html')
const pages=Array.from(html.matchAll(/data-page="([^"]+)"/g),m=>m[1])
assert.equal(pages.length,13)
for(const name of pages)assert.ok(html.includes('data-nav="'+name+'"')&&html.includes('value="'+name+'"'))
for(const page of [html,dealer]){
 assert.ok(!/<img\b|PLACEHOLDER_IMAGE|__PREVIEW_SKU__/.test(page))
 const ids=[...page.matchAll(/\bid="(.*?)"/g)].map(m=>m[1])
 assert.equal(new Set(ids).size,ids.length)
}
const memory=new Map()
function context(search=''){
 const ctx=vm.createContext({structuredClone,Blob,URLSearchParams,location:{search},localStorage:{getItem:key=>memory.get(key),setItem:(key,v)=>memory.set(key,v)},window:{}})
 vm.runInContext(read('review.js')+';window.demo=Demo;window.net=Network',ctx)
 return {net:ctx.window.net,demo:ctx.window.demo,async req(path,v,ok=true){
  const r=await ctx.window.fetch('/api/'+path,v?{body:JSON.stringify(v)}:{})
  const payload=await r.json()
  assert.equal(r.ok,ok,path+': '+payload.error)
  return payload
 }}
}
const {req,demo}=context(),dash=()=>req('admin/dashboard')
let d=await dash()
const [tampa,gulf]=d.offers
assert.notEqual(tampa.subject,gulf.subject)
assert.ok(!demo.mail(gulf).includes('data-preview-sku="coping"'))
assert.ok(demo.mail(tampa).includes('data-preview-sku="coping"'))
assert.deepEqual(d.inventory.map(p=>p.stock),[47,36,72])
const invitation=context('?offer='+tampa.token)
const v={quantity:2,sku:'coping',retail_price:120,zip:'33602',consent:true}
const quote=await invitation.req('card/offline/quote',v)
assert.equal(quote.total_cents,16100);assert.equal(quote.margin_cents,7900)
assert.equal((await invitation.req('card/offline/quote',{...v,zip:'00000'})).total_cents,null)
await invitation.req('card/offline/quote',{...v,quantity:48},false)
await invitation.req('card/offline/intent',{...v,action:'sample',consent:false},false)
await invitation.req('card/offline/intent',{...v,action:'sample'})
assert.equal((await dash()).intents[0].payload.action,'sample')
const latestSample=(await dash()).intents[0]
await req('admin/intents/'+latestSample.id+'/reply',{approved:true,reply:'Which size do you need?'})
assert.equal((await dash()).tasks.find(t=>t.source==='intent:'+latestSample.id).state,'done')
assert.equal((await invitation.req('card/offline')).requests[0].reviewed,'Which size do you need?')
await invitation.req('card/offline/conversation',{body:'stock?',consent:true})
assert.ok((await req('admin/conversations')).threads[0].messages.at(-1).body.includes('47 cases'))
const a='admin/dealers/'+gulf.dealer+'/activate'
await req(a,{identity_verified:true},false)
const s=await req(a,{identity_verified:true,terms_approved:true})
const space=context('?space='+s.token),ticket=await space.req('space/offline/quote-ticket',v)
const t={quote_id:ticket.id,neutral:true,consent:true,reference:'TEST'}
const order=await space.req('space/offline/checkout',t)
await space.req('space/offline/checkout',t,false)
const orderPath='admin/orders/'+order.id
await req(orderPath,{action:'reserve'})
assert.equal((await dash()).inventory[0].stock,45)
await req(orderPath,{action:'reserve'},false)
await req('admin/commerce/orders/'+order.id+'/dispatch',{carrier:'Local',tracking:'TEST',approved:true})
await req(orderPath,{action:'deliver'})
assert.equal((await space.req('space/offline')).orders[0].state,'delivered')
const purchase=await space.req('space/offline/order',v)
await req('admin/orders/'+purchase.id,{action:'reserve'})
await req('admin/orders/'+purchase.id,{action:'cancel'})
assert.equal((await dash()).inventory[0].stock,45)
const hub=(await req('admin/territory')).hubs[0]
await req('admin/territory/hub',{...hub,radius:40})
assert.equal((await req('admin/territory')).zones.filter(z=>z.inside).length,3)
await req('admin/operations/settings',{goal:'Verify the mobile demo',state:'paused',capacity:3,interval_minutes:30})
assert.equal((await req('admin/operations')).policy.state,'paused')
console.log('PASS | 13 routes and mobile options, unique IDs, per-dealer mail, SKU links, margins, ZIP & stock bounds, consent, messages, activation, checkout, duplicate rejection, reservation, shipping, returns to inventory, radius and planning settings.')
const directory=JSON.parse(read('geo/directory.json'))
assert.equal(directory.US[3].FL[3],'佛罗里达州')
assert.ok(directory.CA[3].ON)
assert.ok(JSON.parse(read('geo/us.json')).objects.states.geometries.find(g=>g.code==='FL'))
assert.ok(JSON.parse(read('geo/world.json')).objects.countries.geometries.find(g=>g.code==='BR'))
const cities=JSON.parse(read('geo/places-U.json'))['US-FL']
assert.ok(cities.find(x=>x[0]==='Tampa'&&x[1]>27&&x[2]<-82))
assert.ok(cities.find(x=>x[0]==='Miami'))
assert.ok(html.includes('生意地图'))
console.log('PASS | offline market directory, geography and map routing')

const sc=context('?space='+d.spaces[0].token),n=sc.net,sd=sc.demo
const dealerId=sd.sample().d.id,sku='coping'
n.db().shops.push({dealer:dealerId,id:'store1'},{dealer:dealerId,id:'store2'})
const item={shop:'store1',sku,code:'POOL',live:true,auto:true,margin:25,retail:12500,zip:'33602'}
n.db().listings.push(item)
assert.equal(n.quote(item).status,'Listed')
assert.ok(n.quote(item).retail*.75>=n.quote(item).cost)
const batch=n.parseOrders('"order_id","store_sku","quantity","unit_price","zip"\na1,POOL,1,130,33602\nA1,POOL,1,130,33602\nB2,MISSING,1,130,33602','store1')
assert.ok(batch[1].duplicate)
const sale=batch[0]
n.db().sales.push(sale)
assert.equal(n.check(batch[2]).issue,'Link SKU')
assert.ok(n.parseOrders('a1,POOL,1,130,33602','store1')[0].duplicate)
assert.ok(!n.parseOrders('a1,POOL,1,130,33602','store2')[0].duplicate)
assert.throws(()=>n.parseOrders('bad,POOL,-1,130,33602','store1'))
assert.equal(n.check({...sale,zip:'00000'}).issue,'Check delivery ZIP')
assert.equal(n.check({...sale,retail:2}).issue,'Below cost')
assert.equal(n.check({...sale,qty:900}).issue,'Insufficient stock')
n.db().stock[sku]={buffer:44,enabled:true}
n.db().access[dealerId]=false
assert.equal(n.check(sale).issue,'On hold')
n.db().access[dealerId]=true
assert.equal(n.inventory(sku,dealerId).available,1)
sd.save()
const tk=await sc.req('space/offline/quote-ticket',{...v,quantity:1,retail_price:130})
const body={...t,request_id:sale.id,quote_id:tk.id}
const result=await sc.req('space/offline/checkout',body)
assert.equal(n.db().sales[0].order,result.id)
assert.equal(n.inventory(sku,dealerId).available,0)
await sc.req('space/offline/checkout',body,false)
await sc.req('space/offline/quote-ticket',{...v,quantity:1},false)
await req('admin/orders/'+result.id,{action:'reserve'})
sd.read();assert.equal(n.inventory(sku,dealerId).available,0)
await req('admin/orders/'+result.id,{action:'cancel'})
sd.read();assert.equal(n.inventory(sku,dealerId).available,1)
assert.equal(n.findOrder(result.id).state,'cancelled')
console.log('PASS | CSV, multi-store IDs, margin, holds, stock buffer, checkout binding, reservation, cancellation')

const orderSet=[{...sale,order:null,retail:9000},{...sale,order:null},{...sale,order:null}]
assert.deepEqual(Array.from(n.plan(orderSet,15),a=>a.issue),['Low margin','','Batch stock limit'])
console.log('PASS | batch minimum margin and combined stock gate')
