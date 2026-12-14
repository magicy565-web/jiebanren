import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const memory=new Map()
function session(){
 const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)}
 return Function('localStorage',readFileSync('site/goods.js','utf8')+';\n'+readFileSync('site/ledger.js','utf8')+';return {G:Goods,L:TradeLedger}')(storage)
}
const {L,G}=session(),owner=session().L
assert.equal(L.read().items.length,0)
const headers=['SKU','品名','仓库','库存','单价','分销价格','阶梯价格','保护库存','其他已占用','销售单位','代发','代发操作费','配送国家','邮编前缀','每单运费','每单位运费','成本价']
const rows=[headers,['AB','A','Central',100,88,55,'10:49;50:42',10,5,'case','是',3,'US','336',15,2,18],['AB','A','West',35,89,60,'',5,0,'case']]
const items=G.validate(L.read(),rows,G.mapping(headers)).out.map(v=>v.a)
assert.equal(items.length,2)
owner.write(owner.read(),'import',d=>d.items=items)
const buyer=L.read(),[a,b]=buyer.items
assert.equal(a.price,5500);assert.equal(b.price,6000)
assert.equal(G.available(buyer,a),85)
const cart=[{key:a.key,qty:10,unit:'case'}],dest={ship:true,drop:true,country:'US',zip:'33601'}
const offer=L.review(buyer,cart,dest)
assert.equal(offer.total,52800)
assert.ok(!JSON.stringify(offer).includes('cost'))
assert.equal(L.review(buyer,[...cart,{key:b.key,qty:1}],{ship:false,drop:false}).total,55000)
assert.ok(!L.review(buyer,cart,{...dest,zip:'92101'}).ok)
assert.ok(!L.review(buyer,[{...cart[0],qty:86}],dest).ok)
const co={company:'QA',reference:'TEST1',notes:''}
const order=L.submit(buyer,cart,dest,co,offer).quotes[0]
assert.throws(()=>L.submit(L.read(),cart,dest,co,offer))
assert.equal(owner.read().quotes[0].id,order.id)
assert.equal(G.available(owner.read(),a),85)
assert.throws(()=>owner.write(buyer,'stale',d=>d.items=[]))
owner.write(owner.read(),'hold',d=>G.move(d,order.id,'held'))
assert.equal(G.available(L.read(),a),75)
assert.equal(G.available(L.read(),b),30)
owner.write(owner.read(),'release',d=>G.move(d,order.id,'draft'))
assert.equal(G.available(L.read(),a),85)
owner.write(owner.read(),'confirm',d=>G.move(d,order.id,'held'))
owner.write(owner.read(),'ship',d=>G.move(d,order.id,'shipped'))
assert.equal(L.read().items[0].stock,90)
assert.equal(G.available(L.read(),L.read().items[0]),75)
assert.throws(()=>owner.write(owner.read(),'duplicate',d=>G.move(d,order.id,'shipped')))
owner.write(owner.read(),'price',d=>d.items[0].steps[0][1]=4800)
assert.equal(L.review(L.read(),cart,dest).total,51800)
assert.equal(L.read().quotes[0].total,52800)
assert.throws(()=>L.submit(L.read(),cart,dest,{...co,reference:'TEST2'},offer))
owner.write(owner.read(),'hide',d=>d.hidden=[a.key])
assert.equal(L.review(L.read(),cart,dest).ok,false)
assert.ok(!readFileSync('dist/trade.js','utf8').includes('Demo.sample'))
console.log('PASS | existing stock, mapped trade price, stock by warehouse, basket, submit, PO uniqueness, stale revisions, hold, release, dispatch, reprice, pause')
