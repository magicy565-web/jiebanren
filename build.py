"""Compose the private static previews from the supplied frontend and sample records."""
from pathlib import Path
import re, json, sys, shutil
sys.dont_write_bytecode=True
from site_bay import make
P=Path(__file__).parent
D=P/'dist'
D.mkdir(exist_ok=True)
shutil.copytree(P/'geo',D/'geo',dirs_exist_ok=True)
def src(f):return (P/f).read_text(encoding='utf-8')
def put(f,s):(D/f).write_text(s,encoding='utf-8')
def js(f):return '\n'+src(f)+'\n;\n'
def bundle(name,scripts):
 html=src('static/'+name+'.html')
 css=re.findall(r'<link rel="stylesheet" href="/([^"]+)">',html)
 html=re.sub(r'<link rel="stylesheet" href="/[^"]+">|<script src="/[^"]+" defer></script>','',html)
 style='\n'.join(src('static/'+n) for n in css)+'\n'+src('site/shared.css')+'\n'+src('site/'+name+'.css')
 if name=='admin':style+='\n'+src('site/desk.css')+'\n'+src('site/markets.css')+'\n'+src('site/supply.css')
 put(name+'.css',style)
 html=html.replace('</head>',f'<meta name="robots" content="noindex,nofollow"><link rel="icon" href="/brand.svg"><link rel="stylesheet" href="/{name}.css"></head>')
 html=html.replace('</body>',f'<script src="/review.js"></script><script src="/{name}.js"></script></body>')
 code=''.join(js('static/'+n+'.js') for n in scripts)
 if name=='admin':
  html=html.replace('接班人 · 数字经营空间','接班人 · 商业智能体 AI').replace('合作邀请 <small','Agentive Mail <small').replace('value="cards">合作邀请','value="cards">Agentive Mail').replace('市场地图','区域市场').replace('帮客户找新品','品类研究').replace('>合作邀请</h1>','>Agentive Mail</h1>').replace('客户与订单','合作与订单').replace(' ↗','').replace(' →','')
  html=html.replace('id="login" class="login-view"', 'id="login" class="login-view hidden"').replace('按真实状态汇总','按演示记录汇总').replace('可以使用已配置的研究服务查找客户官网，也可以自己添加公开资料。','演示使用已审核的样例资料。可手动添加来源，外部官网查找尚未接入。').replace('查找客户官网资料','如何核验官网资料').replace('到时间时会添加一条内部提醒，不会自动给客户发消息。','演示只记录复核时间，不会在后台提醒或联系客户。').replace('下次自动检查','计划检查时间（演示）')
  html=html.replace('<span class="space-avatar">S</span>','<span class="space-avatar"></span>')
  code=code.replace("territory:'市场地图'","territory:'区域市场'").replace("research:'帮客户找新品'","research:'品类研究'").replace("cards:'合作邀请'","cards:'Agentive Mail'").replace("orders:'客户与订单'","orders:'合作与订单'")
  code=code.replace("let studioPage='overview'","let studioPage='operations'").replace('if(typeof restoreStudio===\'function\')restoreStudio()',"""navigateStudio(Object.hasOwn(pageLabels,location.hash.slice(1))?location.hash.slice(1):'operations')""")
  code=code.replace('studioPage=name;',"""studioPage=name;onMailNavigation(name);if(location.hash!=='#'+name)history.pushState(null,'','#'+name);""")
  code=code[:code.index(" const focus=$('trade-focus');")]+code[code.index(" const stageRoot=$('trade-stages');"):]
  code=code.replace("b.append(avatar,content,opsEl('span','›','trade-arrow'));list.append(b);}","b.append(avatar,content);list.append(b);} paintBrief(items,filtered,goods);")
  code=code.replace("()=>tradeSelect(x.d.id,true)","()=>showStory(x.d.id)")
  code=code.replace("if(typeof renderStudio==='function')renderStudio()","if(typeof renderStudio==='function')renderStudio();paintLibrary()")
  code=code.replace("function msg(text,error=false){","function msg(text,error=false){clearTimeout(window.toastTimer);window.toastTimer=setTimeout(hideMsg,4300);")
  code=code.replace('已安排内部经营复核，系统会在到期时自动唤醒。','已在本机安排演示跟进。').replace('本地客户链接：\'+location.origin+href','私密预览链接：\'+location.origin+\'/dealer.html?offer=\'+o.token')
  code=code.replace(' ↗','').replace(' →\'','\'').replace('调用已配置的 AI 模型（可能产生费用）','请求外部模型（演示未接入）').replace('使用已配置 AI 生成英文提案（可能产生费用）','外部模型生成提案（演示未接入）').replace('已完成经营待办','完成内部跟进').replace('演示合作，并非实际成交','已开通演示采购权限').replace("function localDate(ts){return new Date(ts*1000).toLocaleString()}","function localDate(ts){return new Date(ts*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}").replace("toLocaleString(undefined,{month:","toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:")
  code=code.replace("if(ai.checked&&!confirm('允许将审核后的公开经营证据及商品目录发送到配置的模型？'))return;", "if(ai.checked)throw Error('当前没有接入模型，请取消勾选后使用演示规则。');")
  code=code.replace("if(model.checked&&!confirm('授权将确认资料与选定商品描述发送给已配置的模型？'))return;", "if(model.checked)throw Error('演示仅支持本地规则，请取消模型选项。');")
  code=code.replace("if(ai.checked&&!confirm('允许将审核后的公开经营证据及商品目录发送给配置的模型？'))return;", "if(ai.checked)throw Error('当前没有接入模型，请取消勾选后使用演示规则。');")
  code=code.replace('if(data)renderStudio();','')
  code=code.replace("t.headline+' · '+t.id.slice(-6)","t.headline").replace("new Date(t.due*1000).toLocaleString()","localDate(t.due)").replace("new Date(a.created*1000).toLocaleString()","localDate(a.created)")
  code=code.replace("经审核的回复（发布到查看客户收到的页面）","英文答复（经销商可在申请记录中查看）").replace("系统回复：","自动回执　").replace("确认并发布回复","保存答复").replace("不是实际销售覆盖","已完成演示审核").replace("不代表真实成交","以演示签收为准").replace("查看示例城市","示例城市")
  code=code.replace("if(i.automatic){const reply", "if(i.automatic&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))){const reply")
  code=code.replace("const reply=field(e,'英文答复（经销商可在申请记录中查看）',i.reviewed||''","const reply=field(e,'英文答复（经销商可在申请记录中查看）',i.reviewed||(['sample','quote'].includes(i.payload.action)?inquiryDraft(i):'')")
  code=code.replace("预期毛利 ${journeyMoney(q.margin_cents)}（非实际收入）","按经销商填写的零售价估算毛利 ${journeyMoney(q.margin_cents)}").replace('这家经销商的邀请中选了这些商品（可售库存与单箱供货价）：','邀请中的商品 · 坦帕仓库存及单箱价格').replace("邀请他试卖新品","邀请试销").replace("了解这家店","核实经营品类").replace("邀请页已发布，未证明发送","邀请页已发布，邮件未发送")
  code=code.replace("Gulf Patio (demo)","Gulf Patio").replace("Tampa Outdoor Supply (demo)","Tampa Outdoor Supply")
  code=code.replace("+' · '+o.id);const transitions","+' · #'+orderRef(o));const transitions").replace("opsEl('blockquote',buyerMessages[0].body,","opsEl('blockquote',englishQuote(buyerMessages[0].body),").replace("根据已有业务记录选择下一步，不代表 AI 已经完成工作。","后续进展将记录在这家经销商的合作档案中。")
  code=code.replace("我们能供什么？","可供商品").replace("为什么找这家店？","主营品类与客户需求").replace("体验客户卡片","合作卡片").replace("预览拟发邮件","邮件预览").replace("当前演示库存及单箱经销价","可售库存与单箱供货价")
 else:
  code=code.replace("'Saved '+r.id+'. '+","'Request #'+r.id.slice(-8).toUpperCase()+' saved. '+")
  code=code.replace("'No explicit requests yet.'","'No requests yet.'").replace("'Saved '+r.id+'. Your neutral demo order is awaiting supplier review.'","'Order #'+displayRef(r.id)+' is awaiting supplier review.'")
  code=code.replace("return valid&&z}","drawEconomics(goods,freight,revenue,profit,v.quantity);return valid&&z}")
  code=code.replace("node('p',o.id,'mono')","node('p','Order #'+o.id.slice(-8).toUpperCase(),'mono')").replace("o.state+' · '+money(o.quote.total_cents/100)","orderStatus(o.state)+' · '+money(o.quote.total_cents/100)").replace("r.action+' request'","requestLabel(r.action)").replace("+' · '+r.id,'mono'","+' · #'+r.id.slice(-8).toUpperCase(),'mono'")
  code=code.replace("t.append(node('small','SKU: '+String(p.id).toUpperCase(),'catalog-sku'),node('strong',p.name),node('small',money(p.cost)+' / '+p.unit));b.append(t,node('span',p.stock+' demo cases','stock'));","t.append(node('strong',p.name),node('small',String(p.id).toUpperCase()+' · '+p.unit,'catalog-sku'));const pr=node('span',undefined,'trade-rate');pr.append(node('strong',money(p.cost)),node('small',p.stock+' cases','stock'));b.append(t,pr);")
  html=html.replace('Demonstration only: fictional inventory, prices and delivery assumptions. No real payment, shipment or external message is sent.','Demo only. Sample inventory and pricing. Requests stay in this browser. No payments or shipments.').replace('SELL THESE PRODUCTS','SALES MATERIALS').replace('Get help selling new products','Product copy & launch support').replace('What could you sell?','Available products').replace('See your potential profit','Estimate your profit')
  code=code.replace("location.pathname.split('/')","['',Demo.route,Demo.handler]").replace('demo cases','cases').replace('Server estimate:','Demo estimate:').replace('Checking the server estimate...','Calculating your estimate…').replace('The supplier business space will prepare a next step. No external message was sent.','Request recorded for local review only.').replace('Saved; awaiting business loop.','Awaiting review.').replace("new Date(m.created*1000).toLocaleString()","new Date(m.created*1000).toLocaleString('en-US')").replace('Automated acknowledgment','Supply assistant · demo')
  code=code.replace("new Date(r.created*1000).toLocaleString()","new Date(r.created*1000).toLocaleString('en-US')").replace("new Date(data.expires).toLocaleDateString()","new Date(data.expires).toLocaleDateString('en-US')")
  code=code.replace("b.type='button';b.setAttribute('aria-pressed'","b.type='button';b.disabled=p.stock<1;b.setAttribute('aria-pressed'")
  code=code.replace("!active&&data.products.some(p=>p.id===suggested)?suggested:data.products[0].id","data.products.some(p=>p.id===suggested&&p.stock>0)?suggested:(data.products.find(p=>p.stock>0)||data.products[0]).id")
  code=code.replace("if(active&&typeof loadDealerSupply==='function')loadDealerSupply()", "if(active&&typeof loadDealerSupply==='function')loadDealerSupply();portalReady()")
  code=code.replace("selected().stock}function payload()", "selected().stock;showSpecs()}function payload()")
  code=code.replace("typeof checkoutReady!=='function'||!checkoutReady()","typeof checkoutReady!=='function'||(isNeutral()&&!checkoutReady())")
  code=code.replace("else{$('help').classList.add('hidden')}","else{$('help').classList.remove('hidden')}")
  code=code.replace("o.id.slice(-8).toUpperCase()","displayRef(o.id)").replace("r.id.slice(-8).toUpperCase()","displayRef(r.id)")
 if name=='admin':
  html=html.replace('区域市场','生意地图').replace('商品与库存','商品与供货').replace('<h1>商品与供货</h1><p>当前为本地样例商品。正式上线须接入真实海外仓。</p>','')
  code=code.replace("stock:'商品与库存'","stock:'商品与供货'").replace('studioPage=name;onMailNavigation(name);','studioPage=name;goodsDesk.navigate(name);onMailNavigation(name);')
  code=code.replace("territory:'区域市场'","territory:'生意地图'").replace("renderTerritory()}catch(e){msg(e.message,true)}","renderTerritory();markets.load()}catch(e){msg(e.message,true)}")
 if name=='dealer':
  html=html.replace('<head>','<head><script src="/trade-route.js"></script>')
 put(name+'.js',code+js('site/'+name+'.js')+(js('site/markets.js')+js('site/supply.js')+js('site/sheets.js')+js('site/goods.js')+js('site/ledger.js')+js('site/desk.js') if name=='admin' else ''))
 put('index.html' if name=='admin' else 'dealer.html',html)
put('brand.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#cbea83"/>'+src('static/admin.html').split('<svg viewBox="0 0 40 40">')[1].split('</svg>')[0].replace('currentColor','#142d25')+'</svg>')
put('bay.svg',make())
put('review.js','const SEED='+src('fixtures/data.json')+';\nconst MAIL='+json.dumps(src('fixtures/mail.html'))+';\n'+js('fixtures/quote.js')+js('site/demo.js')+js('site/icons.js')+js('site/network.js'))
bundle('admin',['admin','studio','research','communication','commerce','territory','operations'])
bundle('dealer',['dealer','conversation','checkout'])

put('trade-route.js',src('site/trade-route.js'))
put('store.html',src('site/store.html').replace('<script src="/review.js"></script><script src="/store.js"></script>', '<script src="/trade-route.js"></script>'))
put('trade.js',js('site/icons.js')+js('site/goods.js')+js('site/ledger.js')+js('site/sheets.js')+js('site/sales.js')+js('site/trade.js'))
put('store.js',src('site/store.js'))
put('store.css',src('site/shared.css')+'\n'+src('site/supply.css')+'\n'+src('site/store.css')+'\n'+src('site/trade.css')+'\n'+src('site/sales.css'))

# The owner-private static deployment keeps the operator workspace and its ledger.
put('owner.html',src('dist/index.html').replace('<aside class="sidebar"><div class="identity">','<aside class="sidebar"><a href="/" title="返回工厂生意大厅" class="identity">').replace('</div><div class="space-select">','</a><div class="space-select">',1))
factory=P/'market/web/factory'
# React onboarding is bundled separately so the legacy market shell can keep
# serving the same API and asset contract. Refresh the source asset from the
# latest Vite output before composing the release directory.
react_out=D/'react-space'/'assets'
for name in ('react-space.js','react-space.css'):
 source=react_out/name
 if source.is_file():
  shutil.copy2(source,factory/name)
assets=D/'factory-assets'
assets.mkdir(exist_ok=True)
for f in factory.iterdir():
 if f.is_file() and f.suffix in ('.css','.js','.svg','.webp'):shutil.copy2(f,assets/f.name)
for f in ('goods.js','ledger.js','sheets.js'):shutil.copy2(P/'site'/f,assets/f)
put('index.html',src('market/web/factory/factory.html').replace('<!-- PREVIEW -->','<script src="/factory-assets/examples.js"></script>'))

# The release verifier builds the legacy static subset in a temporary directory.
if (P/'worker/build.py').is_file():
 from worker.build import build as build_worker
 build_worker(P)
