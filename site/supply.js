
// Supplier-side controls for the same catalog, terms, spaces and fulfillment ledger.
const supplyDesk=(()=>{
 const N=Network,root=$('distribution'),book=()=>N.db(),name=p=>journeyProductName(p)
 let section='catalog',filter='',q=''
 const tabs={catalog:'供货商品',channels:'分销商与店铺',orders:'代发履约',requests:'寻品与售后'}
 const open=s=>{section=s;filter='';q='';render()}
 const tag=(t,good=true)=>`<span class="dx-tag ${good?'':'idle'}">${esc(t)}</span>`
 const stores=d=>book().shops.filter(x=>x.dealer===d)
 const shopLink=d=>'/store.html?space='+encodeURIComponent(Demo.approved(d).token)
 const dealer=d=>displayedName(d)||'经销商'
 const method=t=>({'Shopify':'Shopify','WooCommerce':'WooCommerce','Manual':'手工订单','Marketplace':'平台店铺'})[t]||t
 function commit(event){Demo.save(event);closeLayer();render();msg(event+' · 本机演示')}
 let legacy=false
 function render(){
  if(!data)return
  goodsDesk.merchant(legacy,()=>{legacy=true;render()})
  if(!legacy)return
  const authorized=Demo.data.spaces.filter(s=>s.state==='active'),s=authorized[0]
  const drops=Demo.data.orders.filter(o=>o.fulfillment_mode)
  const pending=drops.filter(o=>['requested','reserved','shipped'].includes(o.state)).length
  const listed=book().listings.filter(l=>N.quote(l).status==='Listed').length
  root.innerHTML=`<div class="dx-heading"><div><h1>分销中心</h1><p>此页使用演示库存与模拟店铺。</p></div><div class="dx-actions"><button class="btn" id="dx-stock">${icon('stock',17)}管理我的货盘</button>${s?`<a class="primary" href="${shopLink(s.dealer)}">${icon('distribution',17)}进入分销商店铺</a>`:'<button id="dx-invite" class="primary">选择合作商家</button>'}</div></div>
  <div class="dx-tabs">${Object.entries(tabs).map(([id,t])=>`<button data-dtab="${id}" aria-pressed="${id===section}">${t}${id==='orders'&&pending?`<em>${pending}</em>`:id==='requests'&&book().cases.some(x=>!x.reply)?`<em>${book().cases.filter(x=>!x.reply).length}</em>`:''}</button>`).join('')}</div><div id="dx-body"></div>`
  $('dx-stock').textContent='返回商城管理'
  $('dx-stock').onclick=()=>{legacy=false;render()}
  if(!s)$('dx-invite').onclick=()=>navigateStudio('partners')
  for(const b of root.querySelectorAll('[data-dtab]'))b.onclick=()=>open(b.dataset.dtab)
  const body=$('dx-body')
  if(section==='catalog'){
   const items=Demo.data.inventory
   body.innerHTML=`<section class="dx-banner"><div><small>${icon('warehouse',17)} 坦帕海外仓 · 本地演示</small><h2>${items.filter(p=>N.supply(p)>0).length} 款商品可供分销</h2><p>${authorized.length} 家经销商已开通采购，${book().shops.length} 家演示店铺，${listed} 条在售商品。</p></div><button id="dx-terms" class="btn">查看运费与供货条件</button></section>
   <div class="dx-box"><header><h2>分销货盘</h2><button class="text-action" id="dx-pricing">管理经销折扣</button></header>
   <div class="dx-row dx-cols dx-label"><span>商品 / SKU</span><span>供货价 / 箱</span><span>可分销 / 仓库</span><span>在售店铺</span><span>代发状态</span><span></span></div>
   ${items.map(p=>{
    const pol=N.policy(p.id),available=N.supply(p)
    return `<button class="dx-row dx-cols" data-sku="${esc(p.id)}"><strong>${esc(name(p))}<small>${esc(p.id.toUpperCase())} · ${p.id==='coping'?'4 件 / 箱':'按箱供货'}</small></strong><span>${N.usd(Math.round(p.cost*100))}</span><span>${available} / ${p.stock} 箱</span><span>${book().listings.filter(l=>l.sku===p.id&&N.quote(l).status==='Listed').length} 家店铺</span><span>${tag(!pol.enabled?'暂停分销':available?'可代发':'余量不足',available>0)}</span><b>设置供货</b></button>`
   }).join('')}</div><p class="dx-note">可分销库存已扣除保护库存和待审核代发数量。普通批发采购仍按仓库可售库存办理。店铺上架及同步仅在本机模拟。</p>`
   for(const b of body.querySelectorAll('[data-sku]'))b.onclick=()=>policy(Demo.find(items,b.dataset.sku))
   $('dx-pricing').onclick=()=>open('channels')
   $('dx-terms').onclick=()=>navigateStudio('commerce')
  }else if(section==='channels'){
   body.innerHTML=`<div class="dx-box"><header><h2>分销授权</h2><button class="text-action" id="dx-partners">管理经销商</button></header>${Demo.data.dealers.map(d=>{
    const yes=Demo.approved(d.id),shops=stores(d.id)
    return `<div class="dx-row dx-flex"><div><strong>${esc(dealer(d.id))}</strong><small>${esc(d.region)} · ${yes?'经销折扣 '+N.terms(d.id)/100+'%':'待核验采购身份与条款'}</small></div><div>${tag(!yes?'未开通采购':N.enabled(d.id)?'允许代发':'暂停代发',N.enabled(d.id))}<small>${shops.length} 家店铺 · ${book().listings.filter(l=>shops.some(a=>a.id===l.shop)&&l.live).length} 条已发布</small></div><div class="dx-actions">${yes?`<a class="btn" href="${shopLink(d.id)}">查看店铺</a>`:''}<button class="btn" data-d="${d.id}">${yes?'调整授权':'合作档案'}</button></div></div>`
   }).join('')}</div>
   <div class="dx-box"><header><h2>渠道商品</h2></header>${book().shops.map(a=>`<div class="dx-row dx-flex"><div><strong>${esc(a.name)}</strong><small>${esc(dealer(a.dealer))} · ${esc(method(a.platform))} 演示</small></div><div>${book().listings.filter(l=>l.shop===a.id).map(l=>`<small>${esc(l.code)} 对应 ${esc(l.sku.toUpperCase())} · ${esc(({Listed:'在售',Draft:'草稿','Out of stock':'缺货','Review price':'价格待核对','On hold':'暂停'})[N.quote(l).status])}</small>`).join('')||'尚未添加商品'}</div></div>`).join('')||'<p class="dx-empty">经销商进入店铺工作台后，可添加渠道并关联 SKU。</p>'}</div>`
   $('dx-partners').onclick=()=>navigateStudio('partners')
   for(const b of body.querySelectorAll('[data-d]'))b.onclick=()=>Demo.approved(b.dataset.d)?access(b.dataset.d):showStory(b.dataset.d)
  }else if(section==='orders'){
   body.innerHTML=`<div class="dx-box"><header><h2>代发订单</h2><div class="dx-actions"><input type="search" id="dx-find" aria-label="搜索订单" placeholder="店铺、经销商或单号" value="${esc(q)}"><select id="dx-filter" aria-label="筛选订单"><option value="">全部状态</option>${Object.keys(N.stateLabel).map(k=>`<option value="${k}">${states[k]}</option>`).join('')}</select></div></header><div id="dx-orders"></div></div>`
   const rows=()=>{
    const out=$('dx-orders');out.replaceChildren()
    for(const o of drops){
     const sale=book().sales.find(s=>s.order===o.id),f=N.delivery(o.id)
     const ref=sale?N.shop(sale.shop).name+' · '+sale.ref:f?.reference||orderRef(o)
     if(filter&&o.state!==filter||!([ref,dealer(o.dealer),orderRef(o),o.quote.name,f?.reference,f?.tracking,name(o.quote)].join(' ')).toLowerCase().includes(q.toLowerCase().trim()))continue
     const btn=action('',()=>order(o),'dx-row dx-flex')
     btn.innerHTML=`<div><strong>${esc(ref)}</strong><small>${esc(dealer(o.dealer))} · #${orderRef(o)}</small></div><div>${esc(name(o.quote))} × ${o.quote.quantity} 箱<small>${N.usd(o.quote.total_cents)} · ZIP ${esc(o.quote.zip)}</small></div>${tag(states[o.state],o.state!=='cancelled')}<b>${({requested:'核对订单',reserved:'登记发货',shipped:'核对签收'})[o.state]||'查看详情'}</b>`;out.append(btn)
    }
    if(!out.children.length)out.append(node('p',drops.length?'没有匹配的订单。':'店铺订单经分销商确认供货费用后，会进入这里。','dx-empty'))
   }
   $('dx-find').oninput=e=>{q=e.target.value;rows()};$('dx-filter').value=filter;$('dx-filter').onchange=e=>{filter=e.target.value;rows()};rows()
  }else{
   body.innerHTML=`<div class="dx-box"><header><h2>商家需求</h2></header>${book().cases.map(x=>`<button class="dx-row dx-flex" data-case="${x.id}"><div><strong>${esc(N.shop(x.shop).name)} · ${x.order?'售后 #'+orderRef(N.findOrder(x.order)):'寻品'}</strong><small>${esc(x.body)}</small></div>${tag(x.reply?'已答复':'待跟进',!!x.reply)}<b>查看需求</b></button>`).join('')||'<p class="dx-empty">经销商在店铺提交的寻品申请和售后问题会显示在这里。</p>'}</div>`
   for(const b of body.querySelectorAll('[data-case]'))b.onclick=()=>answer(Demo.find(book().cases,b.dataset.case))
  }
 }
 function policy(p){
  const rule=N.policy(p.id)
  panel('设置供货 · '+name(p),`<form id="dx-policy" class="dx-form"><p>仓库可售 ${p.stock} 箱 · 标准供货价 ${N.usd(p.cost*100)} / 箱</p><label><input type="checkbox" name="enabled" ${rule.enabled?'checked':''}> 允许授权商家上架并申请中性代发</label><label>保护库存（箱）<input type="number" min="0" max="999999" step="1" required name="buffer" value="${rule.buffer}"></label><p>预留给其他渠道的数量不开放分销。暂停后，原有订单仍可继续履约，店铺会停止接收该商品的新代发申请。</p><button class="primary">保存供货规则</button></form>`)
  $('dx-policy').onsubmit=e=>{e.preventDefault();Demo.read();const f=e.target.elements;book().stock[p.id]={enabled:f.enabled.checked,buffer:+f.buffer.value};commit('已更新'+name(p)+'供货规则')}
 }
 function access(d){
  panel(dealer(d)+' · 分销授权',`<form class="dx-form" id="dx-access"><label>经销折扣（0–30%）<input name="rate" required type="number" min="0" max="30" step=".01" value="${N.terms(d)/100}"></label><label><input type="checkbox" name="access" ${N.enabled(d)?'checked':''}> 允许中性代发</label><p>折扣应用于该商家的供货价。按目标毛利定价的商品会重新计算售价。已提交的订单保留原价。</p><label><input type="checkbox" required> 已核对合作条款和折扣</label><button class="primary">确认更新</button></form>`)
  $('dx-access').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;await post('commerce/dealers/'+d+'/terms',{discount_bps:Math.round(+f.rate.value*100),approved:true});Demo.read();book().access[d]=f.access.checked;commit('已更新经销授权');await refresh()}
 }
 function answer(x){
  panel(x.order?'售后跟进':'寻品申请',`<form id="dx-answer" class="dx-form"><strong>${esc(N.shop(x.shop).name)}</strong><p>${esc(x.body)}</p><label>英文答复<textarea name="reply" required maxlength="1600" rows="5">${esc(x.reply||'')}</textarea></label><p>保存在经销商的本机演示记录中。不会退款或补发。</p><button class="primary">保存答复</button></form>`)
  $('dx-answer').onsubmit=e=>{e.preventDefault();const reply=e.target.elements.reply.value.trim();if(!reply)return;Demo.read();Demo.find(book().cases,x.id).reply=reply;commit('已答复商家需求')}
 }
 function order(o){
  const sale=book().sales.find(s=>s.order===o.id)
  const f=N.delivery(o.id),p=Demo.find(Demo.data.inventory,o.quote.sku)
  const op=({requested:'reserve',reserved:'ship',shipped:'deliver'})[o.state]
  panel('代发订单 #'+orderRef(o),`<form id="dx-order" class="dx-form"><strong>${esc(dealer(o.dealer))} · ${esc(f.reference)}</strong>${sale?'<p>店铺订单 '+esc(N.shop(sale.shop).name)+' · '+esc(sale.ref)+' · '+esc(sale.code)+'</p>':''}<div class="dx-paper">${esc(name(o.quote))} × ${o.quote.quantity} 箱 · ZIP ${esc(o.quote.zip)}<br>货款 ${N.usd(o.quote.goods_cents)}　运费 ${N.usd(o.quote.freight_cents)}　合计 ${N.usd(o.quote.total_cents)}<br>仓库可售 ${p.stock} 箱 · 保护库存 ${N.policy(p.id).buffer} 箱</div><div>${[{state:'requested',at:o.created},...o.history||[]].map(h=>`<p>${shortDate(h.at)}　${states[h.state]}</p>`).join('')}</div>${f.tracking?`<p>${esc(f.carrier)} · ${esc(f.tracking)}</p>`:''}
  ${op==='ship'?'<label>模拟承运商<input name="carrier" required maxlength="64"></label><label>模拟物流单号<input name="tracking" required maxlength="64"></label>':''}
  ${op?`<label><input type="checkbox" required> 已核对${({reserve:'供货条件、库存及模拟结算',ship:'中性包装与物流信息',deliver:'签收凭证'})[op]}</label><div class="dx-actions"><button class="primary">${({reserve:'预留库存',ship:'模拟发货',deliver:'确认签收'})[op]}</button>${op!=='deliver'?'<button type="button" id="dx-cancel" class="btn">取消订单</button>':''}</div>`:''}<div role="alert"></div></form>`,'','本机模拟 · 不会实际出库或收付款')
  const form=$('dx-order')
  const update=async action=>{
   try{
    if(action==='ship')await post('commerce/orders/'+o.id+'/dispatch',{approved:true,carrier:form.elements.carrier.value.trim(),tracking:form.elements.tracking.value.trim()})
    else await post('orders/'+o.id,{action})
    closeLayer();await refresh();msg('已更新代发进度，模拟店铺可查看结果。')
   }catch(e){one('[role=alert]',form).textContent=e.message}
  }
  form.onsubmit=e=>{e.preventDefault();if(op)update(op)}
  if($('dx-cancel'))$('dx-cancel').onclick=()=>{if(confirm('确认取消演示订单并释放已预留的库存？'))update('cancel')}
 }
 return {render}
})()

