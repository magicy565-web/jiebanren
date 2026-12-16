import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)}
const {G,L,S}=Function('localStorage',['goods','ledger','sales'].map(x=>readFileSync('site/'+x+'.js','utf8')).join('\n;')+';return {G:Goods,L:TradeLedger,S:SalesDesk}')(storage)
const a=G.parse({sku:'A1',name:'Test headphone',wh:'Test warehouse',stock:30,price:'30',unit:'piece',category:'Audio',cost:'12',region:'US',prefix:'336',base:'10',extra:'2',drop:'yes',fee:'1'})
assert.equal(S.find(L.read(),'headphone','').length,0)
const db=L.write(L.read(),'test',d=>d.items=[a]);assert.equal(S.find(db,'headphone A1','Audio').length,1);assert.equal(S.find(db,'headphone A1','Other').length,0)
const d={id:'SQ-TEST',seller:'My shop',customer:'<script>alert(1)</script>',project:'Quote',mode:'drop',country:'US',zip:'33601',lines:[{key:a.key,qty:2,unit:a.unit,retail:'50'}]}
const r=S.review(db,d);assert.equal(r.cost,7500);assert.equal(r.revenue,10000);assert.equal(r.margin,2500);assert.equal(r.ok,true)
const q=S.publicQuote(db,d),html=S.htmlQuote(q);assert.equal(q.total,10000);assert.ok(!('cost' in q));assert.ok(!('wh' in q.lines[0]));assert.ok(!html.includes('Test warehouse'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'))
assert.equal(S.review(db,{...d,zip:'99999'}).ok,false);assert.equal(S.review(db,{...d,lines:[{...d.lines[0],retail:''}]}).ok,false);assert.equal(S.review(db,{...d,lines:[{...d.lines[0],qty:31}]}).ok,false)
const hidden={...db,hidden:[a.key]};assert.equal(S.find(hidden,'','').length,0);assert.equal(S.review(hidden,d).ok,false)
assert.equal(L.read().quotes.length,0)
console.log('PASS | Sales desk catalog, unit pricing, delivery, margin, hidden/low stock, safe customer quote, no stock mutation')
