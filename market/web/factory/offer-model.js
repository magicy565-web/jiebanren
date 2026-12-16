'use strict';
const OfferModel=(()=>{
  // Exact cents, even for large batches. Internal costs never enter the quote.
  function total(price,qty){
    if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(String(price)) || !/^[1-9]\d{0,7}$/.test(String(qty)))return ''
    const [a,b='']=String(price).split('.')
    const cents=(BigInt(a)*100n+BigInt(b.padEnd(2,'0')))*BigInt(qty)
    return cents>0n?(cents/100n).toLocaleString('en-US')+'.'+String(cents%100n).padStart(2,'0'):''
  }
  function evaluate(d,line={}){
    const issues=[]
    if(d.unit && line.unit && d.unit!==line.unit)issues.push('计价单位不同，请注明换算关系')
    else if(+line.qty && +d.qty && +d.qty!==+line.qty)issues.push('本次报价数量与需求量不同')
    if(+d.moq>+d.qty && +d.qty)issues.push('起订量高于本次报价数量')
    if(+d.capacity && +d.qty>+d.capacity)issues.push('超过一个月产能，请说明分批安排')
    if(+line.lead && +d.days>+line.lead)issues.push('备货时间超出要求 '+(+d.days-line.lead)+' 天')
    return {amount:total(d.price,d.qty),issues}
  }
  function lines(d){
    const rows=[['供货工厂',d.factory],['供货商品',d.product],['规格 / 型号',d.spec],['报价条件',d.basis],['供货单价',d.currency+' '+d.price+' / '+d.unit],['报价数量',d.qty+' '+d.unit],['货款合计',d.currency+' '+total(d.price,d.qty)],['起订量',d.moq+' '+d.unit],['月产能',d.capacity+' '+d.unit],['备货期',d.days+' 天'],['可提供',[d.sample&&'样品',d.custom&&'定制',d.packing&&'定制包装'].filter(Boolean).join('、')||'另议'],['补充说明',d.note]]
    return rows.filter(r=>r[1])
  }
  return {total,evaluate,lines}
})()
if(typeof module!=='undefined')module.exports=OfferModel
