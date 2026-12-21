const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
// offer-model.js is shipped as a classic browser script.  The project uses
// package-level ESM, so requiring that .js file from this CommonJS test yields
// an empty namespace in current Node versions.  Evaluate the same source with
// its small CommonJS export shim instead of changing the browser asset format.
const offerModule={exports:{}}
const offerSource=fs.readFileSync(__dirname+'/web/factory/offer-model.js','utf8')
new Function('module','exports',offerSource)(offerModule,offerModule.exports)
const {evaluate,total,lines}=offerModule.exports
const item={qty:600,unit:'件',lead:30}
const bid={qty:'600',unit:'件',moq:100,capacity:1000,days:30,price:'2.15',product:'测试餐盘',currency:'USD',factory:'测试',basis:'出厂价',internal:'不得导出'}
assert.deepEqual(evaluate(bid,item),{amount:'1,290.00',issues:[]})
assert.equal(evaluate({...bid,moq:700,capacity:500,days:35},item).issues.length,3)
assert.equal(evaluate({...bid,unit:'箱'},item).issues.length,1)
assert.equal(evaluate({...bid,qty:550},item).issues.length,1)
assert.equal(total('0.29','3'),'0.87')
assert.equal(total('99999999.99','99999999'),'9,999,999,899,000,000.01')
for(const pair of [['0',1],['-1',1],['0.001',3],['not money',1],['1e9',1],[1,'-1'],[1,0],[1,'']])assert.equal(total(...pair),'')
assert.ok(!JSON.stringify(lines(bid)).includes(bid.internal))
const sandbox={window:{}}
vm.runInNewContext(fs.readFileSync(__dirname+'/web/factory/examples.js','utf8'),sandbox)
const examples=sandbox.window.FACTORY_EXAMPLES
assert.equal(examples.length,6)
for(const o of examples){
 assert.ok(o.example&&o.active&&o.lines.length)
 for(const l of o.lines)assert.ok(l.qty>0 && l.unit && l.spec && l.lead>0 && l.product)
}
console.log('PASS | exact monetary arithmetic, quantity, units, MOQ, capacity, lead time, exported fields and example briefs')
