"""Compose the two private static previews from the supplied frontend and sample records."""
from pathlib import Path
import re, json, sys
sys.dont_write_bytecode=True
from site_bay import make
P=Path(__file__).parent
D=P/'dist'
D.mkdir(exist_ok=True)
def src(f):return (P/f).read_text()
def put(f,s):(D/f).write_text(s)
def js(f):return '\n'+src(f)+'\n;\n'
def bundle(name,scripts):
 html=src('static/'+name+'.html')
 css=re.findall(r'<link rel="stylesheet" href="/([^"]+)">',html)
 html=re.sub(r'<link rel="stylesheet" href="/[^"]+">|<script src="/[^"]+" defer></script>','',html)
 style='\n'.join(src('static/'+n) for n in css)+'\n'+src('site/shared.css')+'\n'+src('site/'+name+'.css')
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
  code=code.replace('studioPage=name;',"""studioPage=name;if(location.hash!=='#'+name)history.pushState(null,'','#'+name);""")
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
 else:
  html=html.replace('Demonstration only: fictional inventory, prices and delivery assumptions. No real payment, shipment or external message is sent.','Demo only. Sample inventory and pricing. Requests stay in this browser. No payments or shipments.').replace('SELL THESE PRODUCTS','SALES MATERIALS').replace('Get help selling new products','Product copy & launch support').replace('What could you sell?','Available products').replace('See your potential profit','Estimate your profit')
  code=code.replace("location.pathname.split('/')","['',Demo.route,Demo.handler]").replace('demo cases','cases').replace('Server estimate:','Demo estimate:').replace('Checking the server estimate...','Calculating your estimate…').replace('The supplier business space will prepare a next step. No external message was sent.','Request recorded for local review only.').replace('Saved; awaiting business loop.','Awaiting review.').replace("new Date(m.created*1000).toLocaleString()","new Date(m.created*1000).toLocaleString('en-US')").replace('Automated acknowledgment','Supply assistant · demo')
  code=code.replace("new Date(r.created*1000).toLocaleString()","new Date(r.created*1000).toLocaleString('en-US')").replace("new Date(data.expires).toLocaleDateString()","new Date(data.expires).toLocaleDateString('en-US')")
  code=code.replace("b.type='button';b.setAttribute('aria-pressed'","b.type='button';b.disabled=p.stock<1;b.setAttribute('aria-pressed'")
  code=code.replace("!active&&data.products.some(p=>p.id===suggested)?suggested:data.products[0].id","data.products.some(p=>p.id===suggested&&p.stock>0)?suggested:(data.products.find(p=>p.stock>0)||data.products[0]).id")
  code=code.replace("if(active&&typeof loadDealerSupply==='function')loadDealerSupply()", "if(active&&typeof loadDealerSupply==='function')loadDealerSupply();portalReady()")
  code=code.replace("selected().stock}function payload()", "selected().stock;showSpecs()}function payload()")
  code=code.replace("typeof checkoutReady!=='function'||!checkoutReady()","typeof checkoutReady!=='function'||(isNeutral()&&!checkoutReady())")
  code=code.replace("else{$('help').classList.add('hidden')}","else{$('help').classList.remove('hidden')}")
 put(name+'.js',code+js('site/'+name+'.js'))
 put('index.html' if name=='admin' else 'dealer.html',html)
put('brand.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#cbea83"/>'+src('static/admin.html').split('<svg viewBox="0 0 40 40">')[1].split('</svg>')[0].replace('currentColor','#142d25')+'</svg>')
put('bay.svg',make())
put('review.js','const SEED='+src('fixtures/data.json')+';\nconst MAIL='+json.dumps(src('fixtures/mail.html'))+';\n'+js('fixtures/quote.js')+js('site/demo.js')+js('site/icons.js'))
bundle('admin',['admin','studio','research','communication','commerce','territory','operations'])
bundle('dealer',['dealer','conversation','checkout'])
