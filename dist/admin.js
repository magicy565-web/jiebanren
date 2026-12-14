
'use strict';

// UI labels only. Keep API data and customer messages unchanged.
const plainActionNames={activation:'开通经销商采购权限',order_review:'审核订单申请',aftercare:'收货后跟进',conversation_review:'回复或检查客户消息',sample:'处理样品申请',quote:'处理报价申请',question:'回复客户问题',manual_review:'检查客户进展',unanswered_request:'检查未回复的申请',after_reply:'回复后跟进',category_launch:'帮助经销商销售新品',research:'了解客户资料',prospect:'寻找当地经销商',card:'准备合作邀请',publish:'确认合作邀请',relationship:'联系潜在客户',first_order:'推进首单',growth:'补货与新品推荐'};
const plainIntentNames={activation:'申请开通经销采购',sample:'申请样品',quote:'申请报价',question:'产品或合作咨询',order:'订单申请'};
const plainDetails={
 'Review card conversation message; verify identity, relevance and actual cooperation intent.':'查看客户消息，确认他的身份、需求和合作意愿。',
 'Check simulated delivery outcome and identify useful replenishment support.':'检查演示订单的收货记录，判断是否需要提供补货帮助。',
 'Verify dealer identity and approve channel terms before opening a space.':'确认经销商身份和合作条件，再开通采购权限。',
};
function plainDetail(value){let s=String(value||'');for(const [a,b] of Object.entries(plainDetails))if(s.includes(a))s=s.replace(a,b);if(s.startsWith('Review simulated order '))return '审核演示订单，再决定是否预留库存。';return s;}
function plainSystem(value){let s=String(value??'');const labels={"AI 经营现场":"今天要做什么","经营现场":"日常工作","经营总览":"生意概况","持续经营与跟进":"客户跟进","持续跟进":"客户跟进","区域经营地图":"市场地图","区域经营":"市场开发","经营版图":"开发市场","区域经销商":"经销商名单","品类研究":"帮客户找新品","经营卡片工作台":"合作邀请","经营卡片":"合作邀请","商业连接":"合作与供货","商业沟通":"客户消息","合作与订单":"客户与订单","库存与供货":"商品与库存","供货与代发":"报价与代发","接入与审计":"系统设置","供应商经营空间":"我的公司","进入数字经营空间":"登录接班人","进入经营空间":"登录","退出空间":"退出登录","渠道拓展 · 海外仓":"海外经销 · 本地供货","本地经营引擎":"本地演示服务","事件驱动 · 仅限模拟":"当前仅模拟业务","执行经营循环":"检查待办","本地试点":"本地演示","LOCAL PILOT":"DEMO","不再逐个管理任务。查看经营目标、当前计划、业务反馈和需要你的决策。":"看看哪些客户需要回复、下一步该做什么，以及什么时候再联系。","刷新现场":"刷新","生成本轮经营计划":"更新待办计划","当前经营目标 / MISSION":"我们正在努力实现的目标","当前经营目标":"当前目标","正在读取经营目标":"正在读取目标","建立区域经销网络，推进已明确的合作请求":"在海外仓附近找到经销商，推进已有客户合作","下一次计划生成":"下次自动检查","本轮经营计划":"接下来该做什么","本轮计划":"当前计划","实时待处理":"全部待办","计划记录":"以前的计划","区域经营进展":"各城市开发进度","经营地图":"查看市场地图","优先处理":"需要优先处理","以已有客户请求、对话和订单为依据。":"这里是根据客户消息和订单列出的优先事项。","即将唤醒":"已安排的下次跟进","经营事件流":"最近发生的事","经营计划设置":"工作安排设置","目标 · 单轮容量 · 自动唤醒":"目标、每次处理数量、检查频率","经营目标（展示与计划记录，不自动解释为任务）":"当前目标（仅供参考，系统暂不会据此自动拆解任务）","每轮最多经营对象":"每次最多安排多少个客户或城市","计划唤醒间隔（分钟）":"每隔多少分钟检查一次","计划生成状态":"自动安排待办","保存配置":"保存设置","暂停只停止此处计划生成，已有客户请求处理和跟进复核继续运行。所有操作均为内部规则计划；不自动发送邮件、下单或履约。进程必须保持运行才会定时生成计划。":"暂停后不再自动更新这里的待办，原有客户跟进仍会继续。本地服务开启时才会自动检查。系统只安排内部工作，不会自行发邮件、下单或发货。","内部计划运行中":"自动检查待办已开启","计划已暂停":"自动安排已暂停","每轮最多 ":"每次最多 "," 个经营对象":" 个客户或城市"," 分钟唤醒":" 分钟检查一次","仅内部规则 · 不自动外发":"只安排待办，不自动发邮件","待处理经营对象":"待处理的客户或城市","按经销商或城市合并":"同一客户或城市只计一次","客户主动互动":"主动联系我们的客户","记录中的独立企业数":"按公司计数，不含邮件打开","已激活经营空间":"已开通采购权限的经销商","试点合作，不等于真实成交":"已开通演示采购权限","模拟签收经销商":"模拟收货的经销商","非真实履约或渠道覆盖":"演示订单，不代表实际销售","本轮选入 ":"本次安排 "," 个对象 · ":" 个客户或城市 · ","后台定时生成":"系统自动安排","手动生成":"手动安排","配置一致":"使用当前设置","配置已更新，等待新计划":"设置已修改，等待更新","历史计划不等于任务执行。":"这是待办计划，不代表工作已经完成。","从现有客户请求、区域行动和跟进记录生成，不复制任务。":"根据现有客户消息、市场开发及跟进安排整理待办。"," 项源记录":" 项待办","区域经营'":"市场开发'","经营推进":"接下来处理","原记录与时间":"查看原因和原始记录","既有经营待办":"客户待办","区域行动":"市场开发待办","查看原事项":"去处理","进入原工作台":"去处理"," 个对象":" 项（按客户或城市）","暂无高优先级客户事项。":"暂时没有需要优先处理的事项。","尚无经营计划。先建立区域和企业，运行本轮计划。":"还没有待办计划。先添加目标城市和客户，再更新计划。","当前没有符合条件的到期事项。":"目前没有到期的待办。","内部复核":"到期检查","激活目标":"合作家数 / 目标","计划范围内":"计划开发范围内","超出计划范围":"超出计划开发范围"," 家候选":" 家潜在客户","显示前 12 个区域，完整区域请打开地图。":"显示前12个城市，更多请查看市场地图。","暂无记录事件。":"还没有业务记录。","从区域合作机会到长期的经销网络，一处掌握经营进展。":"查看客户数量、合作进度、订单与近期工作。","本轮计划 · 经营决策 · 持续唤醒 · 真实记录":"查看待办、客户反馈和下次跟进时间","进入现场":"查看待办","V1.5 · 从海外仓出发，建立城市分销网络":"查看海外仓周边的经销商和待开发城市","每一个商业连接，":"每个潜在客户，","都有下一步。":"都有下一步安排。","接班人持续维护经营状态。只有客户主动请求才成为真实经营信号。":"记录客户沟通、合作请求和订单。仅浏览邮件不代表客户有采购意向。","近期商业动态":"最近的业务记录","区域客户":"目标经销商","主动合作请求":"客户主动申请","有效合作空间":"已开通采购权限","主动请求 ":"主动申请 ","合作空间激活比例":"采购权限开通比例","已激活合作空间":"已开通采购权限"," 项经营待办":" 项待办","最近唤醒：":"最近跟进：","围绕海外仓，逐个城市建立可持续的本地分销网络。":"查看海外仓附近有哪些城市、哪些经销商还需要开发。","载入示例区域":"示例城市","运行经营计划":"更新市场待办","适应范围":"显示全图","已激活合作":"已开通采购","直线距离筛查 · 非道路配送承诺 · 非实际地理底图":"示意图按直线距离绘制，不代表实际道路和配送范围。","仓库计划筛查半径":"计划开发半径","区域开发队列":"各城市开发情况","下一步经营行动":"接下来要做什么","规则驱动内部计划 · 无自动外发":"只安排内部工作，不自动联系客户","区域与海外仓配置":"添加城市和海外仓","添加真实经营区域、设置目标、管理归属":"设置每个城市的合作目标","目标合作空间数":"计划合作多少家经销商","规划城市":"计划开发的城市","计划半径内":"开发半径内城市","模拟有签收经销商":"模拟收货的经销商","不代表实际渠道覆盖":"已完成演示审核","有主动互动":"主动联系我们","模拟签收伙伴":"模拟收货客户","区域经营目标":"本城市合作目标","待核验企业":"待了解客户","待生成经营卡片":"待准备合作邀请","卡片待审核":"邀请待确认","待建立商业对话":"尚未建立沟通","已有主动互动":"客户已主动联系","合作已激活 · 待首单":"已开通采购 · 等首单","模拟已签收 · 增长":"模拟已收货 · 待跟进","补充区域候选":"寻找更多经销商","核验企业与品类证据":"了解客户在卖什么","准备专属经营卡片":"为客户准备合作邀请","审核并发布卡片":"确认并发布合作邀请","评估触达与合作路径":"想办法联系客户","处理主动合作需求":"回复客户提出的需求","推进首单与销售支持":"帮助客户完成首单","复购与品类扩张":"补货和增加新品","补充区域候选经销商":"寻找当地经销商","REGIONAL COVERAGE / PLANNING":"海外仓周边市场","N ↑  ·  illustrative coordinate projection":"北 ↑ · 距离示意","筛查范围 ":"计划开发半径 ","候选经销商":"潜在经销商","分配经销商":"把客户归入城市","选择未分配企业":"选择尚未归入城市的客户","尚无归属企业。先建立企业档案，再分配到此城市。":"这个城市还没有客户，请先添加经销商。","从真实企业证据出发，建立经销关系与专属经营卡片。":"找到当地经销商，了解他们卖什么、联系谁，以及合作进展。","新建经销商":"添加经销商","新增区域客户":"添加潜在经销商","当前经营品类 / 已知情况":"现在卖哪些商品 / 已知信息","建立客户档案":"保存客户","客户经营档案":"客户资料与合作进展","选择企业或先载入示例。":"请从左侧选择客户，或查看示例。","证据已审核":"客户资料已确认","卡片草稿":"合作邀请待确认","邀请已发布（未必发送）":"邀请页面已发布（不代表邮件已发送）","主动互动":"客户已主动联系","合作空间已激活":"已开通采购权限","证据摘录":"官网或目录原文","我已核验来源和内容":"我已确认资料真实、来源可靠","保存证据":"保存资料","Parallel 研究（需 API）":"在线查找客户资料（需配置研究服务）","01 / 研究证据":"01 / 客户资料","02 / 品类拓展卡片":"02 / 新品合作邀请","仅使用已审核证据与仓库 SKU。模型方案仍须审核后发布。":"根据已确认的客户资料和仓库商品准备邀请，确认后才发布。","已审核卡片内容、真实供货条件及演示声明":"我已检查邀请内容、供货条件和演示说明","发布卡片":"发布邀请页面","客户卡片":"查看客户收到的页面","导出 EML":"下载邮件草稿 (.eml)","撤销后，客户无法访问卡片。继续？":"关闭后客户无法打开邀请页面，确定关闭？","03 / 经销合作空间":"03 / 经销商采购权限","激活合作空间":"开通采购权限","撤销空间访问":"关闭采购权限","重新签发访问链接":"更新采购链接","打开经销空间":"打开经销商采购页","仅向已核验的经销商交付此访问链接。当前状态：":"只将采购链接交给身份已确认的经销商。当前状态：","用经销商的公开经营证据，构建适合其业务的经营卡片。没有证据，就不推荐。":"先看看客户现在卖什么，再推荐适合他销售的新品。资料不足时不推荐。","官网资料、商品目录、供应能力与客户主动反馈分别记录。所有品类机会都是待验证的假设。":"根据客户官网和商品目录，找到可能适合他的新品。还需要客户确认是否感兴趣。","01 收集证据":"01 找资料","02 审核来源":"02 确认资料","03 品类分析":"03 推荐新品","04 生成卡片":"04 准备邀请","经营对象":"为哪家客户推荐新品","证据优先":"根据真实资料","01 / 来源与证据":"01 / 客户官网与商品资料","通过 Parallel 研究官网，或导入已取得的公开摘录。不自动访问任意 URL；不抓取私密资料。":"可以使用已配置的研究服务查找客户官网，也可以自己添加公开资料。","研究企业官网（Parallel）":"查找客户官网资料","手动导入公开经营证据":"自己添加客户资料","来源 URL":"资料来源网址","公开摘录":"网页中的相关内容","导入待审核证据":"保存资料（待确认）","02 / 品类机会":"02 / 推荐哪些新品","分析已审核证据":"看看适合卖什么","03 / 专属经营卡片":"03 / 为客户准备合作邀请","使用已选品类与对应证据":"根据选中的商品和已确认资料","04 / 运行历史":"04 / 之前的研究记录","刷新研究记录":"刷新记录","相邻品类机会":"适合一起销售的新品（待客户确认）","同类商品已被提及":"客户资料中已有同类商品","证据不足":"资料不足","品类分析":"新品推荐","审核证据":"确认资料","生成专属卡片":"生成合作邀请","生成卡片":"准备邀请","已审核证据":"已确认资料","待审核证据":"待确认资料","研究证据":"客户资料","一企一策，将真实供货能力交付为可交互的商业邀请。":"让经销商查看新品、算利润、了解本地代发，并主动申请合作。","创建经营卡片":"准备新的合作邀请","AGENTIVE BUSINESS CARD":"新品合作邀请","进入卡片工作台":"编辑合作邀请","经销商卡片":"看看客户收到什么","每一次主动商业对话都有上下文、审核答复与后续经营动作。":"查看客户的问题，准备回复，并安排下一次联系。","合作对话":"客户会话","选择一张已发布经营卡片。":"选择左侧客户，查看他的消息。","尚无主动商业消息。浏览卡片不会建立会话。":"客户还没有发消息。只打开邀请页面不会产生会话。","自动确认":"自动收件确认","审核答复":"已审核的回复","审核商业答复":"准备回复客户","英文答复":"给客户的英文回复","生成答复建议":"帮我写回复","AI 辅助草稿":"让 AI 写回复草稿","批准并保存答复":"确认回复","建议仅供审核，不会自动发布。":"先检查内容，再确认回复。","导入经核验的邮件回复（EML）":"高级选项：导入已确认的邮件回复 (.eml)","显式客户请求、自动经营计划与需要处理的异常，重启后继续。":"查看客户的申请、待办事项和下次联系时间。","客户请求与待办":"客户申请和待办","定时唤醒只创建内部复核事项，不自动外发消息。":"到时间时会添加一条内部提醒，不会自动给客户发消息。","目标经销商":"选择客户","复核目的":"下次要确认什么","例如：复核采购负责人反馈与样品需求":"例如：问客户是否收到样品","下次唤醒时间":"下次检查时间","安排持续跟进":"安排跟进","调整唤醒时间":"修改下次检查时间","已唤醒":"已到提醒时间","人工安排复核":"手动安排的跟进","商业对话复核":"检查客户消息","未答复请求复核":"检查未回复的申请","答复后经营复核":"回复后再次检查","暂无待办。客户主动提交请求后，经营循环自动生成行动。":"暂时没有待办。客户提交申请后，系统会安排处理事项。","客户主动请求 / ":"客户申请：","待经营循环处理":"等待处理","发布经营答复":"保存答复","经营循环已执行；没有向外发送消息。":"已检查待办，没有向客户发消息。","管理已激活的经销空间、库存预留、模拟履约与复购。":"查看已开通采购的经销商、订单及模拟发货进度。","经销商经营空间":"已开通采购的经销商","订单履约":"订单和发货","尚无模拟订单。客户激活后可在经销空间发起订单请求。":"还没有演示订单。经销商开通采购权限后可以提交订单申请。","尚未激活合作空间。客户主动申请后，确认身份与条款即可激活。":"还没有开通采购的经销商。确认客户身份和合作条件后即可开通。","已激活 / 模拟":"已开通（演示）","已激活":"已开通采购","合作管理":"查看合作详情","一个库存源，一套经销价格，从经营卡片到本地履约。所有操作仍为试点模拟。":"管理海外仓商品、经销折扣、配送和代发订单。当前只演示，不实际发货。","海外仓快照接入":"更新海外仓库存和价格","导入 WMS 可售库存、基础经销价与 ZIP3 运费规则。先预览审核，不直接覆盖现有库存。":"导入仓库提供的商品数量、价格和邮编运费。先检查，再更新库存。","读取已配置 WMS":"从仓库系统读取","生成示例快照":"查看示例库存文件","标准 JSON 快照":"仓库数据（JSON 格式）","校验并暂存":"检查文件并等待确认","经销商供货政策":"经销商价格与折扣","对指定企业配置折扣，自动应用到卡片与经销空间。价格变动后旧报价须重新核验。":"给不同经销商设置折扣，邀请和采购页自动使用对应价格。价格变化后需要重新报价。","代发订单履约":"代发订单和发货","客户以匿名项目编号发起模拟代发。预留库存后才允许录入模拟物流单号。":"经销商用项目编号提交演示订单。确认并预留库存后，可登记模拟物流单号。","品类经营激活":"经销商申请销售新品","经销商主动申请新品类销售支持，进入现有持续经营待办。":"经销商申请商品资料或新品销售帮助后，在这里处理。","快照已过期":"库存数据已过期","应用供货快照":"确认更新库存与价格","暂无仓库快照。":"还没有导入仓库数据。"," 个 SKU · 不含已预留数量":" 种商品 · 不含已预留库存","配送区域":"配送邮编范围","未配置真实 WMS；可使用示例或导入标准 JSON。":"还没有连接真实仓库系统。可以查看示例或导入仓库文件。","经销价格政策":"经销价格与折扣","中性代发演练":"不显示供应商身份的模拟代发","外部能力、运行边界与实际经营事件可追溯。":"查看哪些服务已连接、哪些功能仍是模拟，以及操作记录。","能力接入状态":"服务连接情况","审计日志":"详细操作记录","研究服务 Parallel":"客户官网研究服务（Parallel）","持久化内部复核计划；不自动外发消息":"保存内部跟进提醒，不自动发消息","标准仓库快照、经销价与模拟配送规则；未连接真实 WMS":"已支持导入仓库文件；尚未连接真实库存和物流","处理商业对话":"回复客户消息","已记录客户主动消息或对话复核；不能仅凭打开邮件认定意向。":"客户发来了消息，或到了检查对话的时间。先查看消息，再决定怎样回复。","复核模拟履约与销售支持":"检查模拟收货情况，准备补货建议","已记录模拟签收；不是实际销售证明。":"演示订单已标记收货，尚无真实销售记录。","复核已激活合作的待办结案":"确认已开通采购，关闭旧待办","合作空间已经激活；不要重复开通，复核原待办。":"经销商已开通采购权限，不需要重复开通。","复核订单待办结案":"检查旧订单待办是否可以关闭","订单状态已变化；不要重复提交、预留或发货。":"订单进度已更新，请勿重复下单、预留库存或发货。","核验目标企业":"了解这家经销商","现有企业资料尚不足以确定合作意向。":"还不清楚对方是否愿意合作，需要先了解他的业务。","补充区域候选企业":"寻找更多当地经销商","区域尚有规划缺口；需要真实公开来源。":"这个城市还没达到合作目标，需要寻找并核实更多当地企业。","发布经营卡片":"发布合作邀请","生成经营卡片":"准备合作邀请","导入研究证据":"添加客户资料","分配区域客户":"为客户设置所属城市","建立经销商档案":"添加经销商","经营循环处理请求":"检查客户申请","接班人 · 完整前端预览":"接班人 · 产品体验","邮件体验":"查看客户邮件","经销商体验":"查看客户采购页","Agentive Mail · 邮件预览":"客户收到的合作邮件","Agentive Card · 经销商视角":"客户打开的合作邀请","经销商数字经营空间":"经销商采购页","模拟数据 · 所有写入与外部操作关闭":"演示数据 · 不发邮件、不下单"};return labels[s]||s;}

const $=id=>document.getElementById(id);let data=null,selected=null,busy=false;const stageNames={discovered:'待研究',researched:'客户资料已确认',offer_ready:'合作邀请待确认',invited:'邀请页面已发布（不代表邮件已发送）',engaged:'客户已主动联系',active:'已开通采购权限',first_order:'模拟首单完成',repeat:'模拟复购完成'};const states={draft:'草稿',published:'已发布',revoked:'已撤销',ready:'待导出',exported:'已导出（未发送）',sent_test:'本地测试邮件已提交',sending:'发送处理中',unknown:'发送结果待核查',cancelled:'已取消',requested:'待审核',reserved:'已预留库存',shipped:'模拟已发货',delivered:'模拟已签收',pending:'待处理',done:'已完成'};
function node(tag,content,cls){const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e}function btn(label,fn,cls='btn small'){const e=node('button',label,cls);e.type='button';e.addEventListener('click',()=>act(fn));return e}function link(label,url){const a=node('a',label,'btn small');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}function msg(text,error=false){clearTimeout(window.toastTimer);window.toastTimer=setTimeout(hideMsg,4300);$('notice').textContent=text;$('notice').classList.remove('hidden');$('notice').classList.toggle('error',error)}function hideMsg(){$('notice').classList.add('hidden')}
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let result;try{result=await r.json()}catch{throw new Error('Invalid response')}if(!r.ok)throw new Error(result.error||'Request failed');return result}const post=(path,v={})=>api('/api/admin/'+path,v);
async function act(fn){if(busy)return;busy=true;$('app').setAttribute('aria-busy','true');hideMsg();try{await fn()}catch(e){msg(e.message,true)}finally{busy=false;$('app').removeAttribute('aria-busy')}}async function refresh(){data=await api('/api/admin/dashboard');if(selected&&!data.dealers.some(d=>d.id===selected))selected=null;if(!selected&&data.dealers.length)selected=data.dealers[0].id;render();if(typeof studioPage!=='undefined'&&studioPage==='territory'&&typeof loadTerritory==='function')await loadTerritory();if(typeof studioPage!=='undefined'&&studioPage==='operations'&&typeof loadOperations==='function')await loadOperations()}
function loginState(ok){$('login').classList.toggle('hidden',ok);$('app').classList.toggle('hidden',!ok);$('logout').classList.toggle('hidden',!ok)}$('login-form').addEventListener('submit',e=>{e.preventDefault();act(async()=>{await api('/api/login',{key:$('key').value});$('key').value='';loginState(true);await refresh();if(typeof navigateStudio==='function')navigateStudio('operations')})});$('logout').onclick=()=>act(async()=>{await api('/api/logout',{});data=null;selected=null;loginState(false)});$('refresh').onclick=()=>act(refresh);$('seed').onclick=()=>act(async()=>{selected=(await post('seed')).id;await refresh();if(typeof navigateStudio==='function')navigateStudio('partners');msg('示例企业及模拟证据已载入。')});$('tick').onclick=()=>act(async()=>{await post('tick');await refresh();msg('已检查待办，没有向客户发消息。')});$('add-dealer').addEventListener('submit',e=>{e.preventDefault();const form=e.currentTarget;const p=Object.fromEntries(new FormData(form));act(async()=>{selected=(await post('dealers',p)).id;form.reset();await refresh();$('new-dealer-panel').classList.add('hidden');msg('客户档案已创建。')})});
function entry(parent){const e=node('div',undefined,'entry');parent.append(e);return e}function field(parent,label,value='',type='text'){const w=node('div',undefined,'field'),l=node('label',label),i=node(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;i.value=value;l.append(i);w.append(l);parent.append(w);return i}function checkField(parent,label){const l=node('label',undefined,'inlinecheck');const i=node('input');i.type='checkbox';l.append(i,node('span',label));parent.append(l);return i}function tool(parent,...xs){const t=node('div',undefined,'toolbar');t.append(...xs);parent.append(t);return t}function line(parent,t){parent.append(node('p',t,'muted'))}function badge(parent,t){parent.append(node('span',t,'badge'))}function render(){const m=data.metrics;const stats=$('stats');stats.replaceChildren();for(const [label,n] of [['目标经销商',data.dealers.length],['客户主动申请',m.explicit_requests],['已开通采购权限的经销商',m.active_spaces],['模拟已交付订单',m.delivered_orders]]){const x=node('div',undefined,'stat');x.append(node('strong',n),node('span',label));stats.append(x)}const dl=$('dealers');dl.replaceChildren();if(!data.dealers.length)line(dl,'暂无客户。');for(const d of data.dealers.filter(d=>!$('dealer-filter').value||[d.name,d.region,d.profile].join(' ').toLowerCase().includes($('dealer-filter').value.toLowerCase()))){const c=node('div',undefined,'contact-card'+(d.id===selected?' active':''));const b=node('button');b.type='button';b.append(node('strong',d.name),node('span',d.region+' · '+(d.suppressed?'已退订':stageNames[d.stage]||d.stage),'muted'));b.onclick=()=>{selected=d.id;render()};c.append(b);dl.append(c)}renderDetail();renderTasks();renderOrders();renderInventory();$('audit').replaceChildren(...data.audit.map(a=>node('div',localDate(a.created)+'  '+a.kind+'  '+a.detail)));if(typeof renderStudio==='function')renderStudio();paintLibrary()}
function renderDetail(){const p=$('dealer-detail');p.replaceChildren(node('h2','客户资料与合作进展'));const d=data.dealers.find(x=>x.id===selected);if(!d){line(p,'选择左侧企业，或载入示例。');return}p.append(node('h3',d.name));badge(p,d.suppressed?'已退订':stageNames[d.stage]||d.stage);line(p,[d.region,d.website,d.contact,d.email].filter(Boolean).join(' · '));line(p,d.profile||'暂无企业经营资料');tool(p,btn('进入帮客户找新品',()=>navigateStudio('research'),'primary small'));const ev=entry(p);ev.append(node('h3','01 / 客户资料'));for(const e of d.evidence){const x=entry(ev);line(x,e.url);x.append(node('p',e.excerpt));badge(x,e.verified?'已人工审核':'待审核');if(!e.verified)tool(x,btn('确认来源与内容',async()=>{await post('dealers/'+d.id+'/evidence/'+e.id+'/verify',{verified:true});await refresh()}))}const u=field(ev,'资料来源网址','','url'),ex=field(ev,'官网或目录原文','','textarea'),ver=checkField(ev,'我已确认资料真实、来源可靠');tool(ev,btn('保存资料',async()=>{await post('dealers/'+d.id+'/evidence',{url:u.value,excerpt:ex.value,verified:ver.checked});await refresh()}),btn('在线查找客户资料（需配置研究服务）',async()=>{if(!confirm('允许向 Parallel 发送企业名称、地区和官网并使用 API 额度？'))return;await post('dealers/'+d.id+'/research',{confirm:true});await refresh();msg('研究结果已导入，尚待人工审核。')}));const cards=entry(p);cards.append(node('h3','02 / 新品合作邀请'));line(cards,'根据已确认的客户资料和仓库商品准备邀请，确认后才发布。');const ai=checkField(cards,'请求外部模型（演示未接入）');tool(cards,btn('准备合作邀请',async()=>{if(ai.checked)throw Error('当前没有接入模型，请取消勾选后使用演示规则。');await post('dealers/'+d.id+'/offer',{use_ai:ai.checked});await refresh()},'primary small'));for(const o of data.offers.filter(x=>x.dealer===d.id)){const c=entry(cards);c.append(node('h3',o.proposal.headline));badge(c,states[o.state]||o.state);line(c,o.proposal.rationale);if(o.proposal.assessment_id)line(c,'新品推荐记录：'+o.proposal.assessment_id+' · 客户意向未确认');line(c,'SKU: '+o.proposal.skus.join(', ')+' · '+o.proposal.generator+' · 邮件：'+(states[o.mail_state]||o.mail_state||'未发布'));if(o.state==='draft'){const ok=checkField(c,'我已检查邀请内容、供货条件和演示说明');tool(c,btn('发布邀请页面',async()=>{await post('offers/'+o.id+'/publish',{approved:ok.checked});await refresh()}))}if(o.state==='published'){const href='/c/'+o.token;tool(c,link('查看客户收到的页面',href),link('邮件预览','/api/admin/offers/'+o.id+'/preview'),btn('下载邮件草稿 (.eml)',async()=>{const r=await fetch('/api/admin/offers/'+o.id+'/export',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw new Error((await r.json()).error);const b=await r.blob(),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='agentive-invitation.eml';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);await refresh();msg('EML 草稿已导出，未实际发送。')}),btn('撤销',async()=>{if(confirm('关闭后客户无法打开邀请页面，确定关闭？')){await post('offers/'+o.id+'/revoke');await refresh()}},'btn small danger'));line(c,'私密预览链接：'+location.origin+'/dealer.html?offer='+o.token);if(['ready','exported'].includes(o.mail_state))tool(c,btn('发送到本地测试收件箱',async()=>{if(!confirm('只发送至本机 SMTP 捕获服务的虚构邮箱；请先运行 capture_mail.py。继续？'))return;await post('offers/'+o.id+'/send-test',{confirm:true});await refresh();msg('本机 SMTP 捕获服务已接收测试邮件。')}))}}const space=entry(p);space.append(node('h3','03 / 经销商采购权限'));const s=data.spaces.find(s=>s.dealer===d.id);if(s){badge(space,s.state==='active'?'已开通（演示）':'已撤销');if(s.state==='active')tool(space,link('打开经销商采购页','/s/'+s.token));line(space,'只将采购链接交给身份已确认的经销商。当前状态：'+s.state);tool(space,btn('关闭采购权限',async()=>{if(confirm('关闭采购权限？')){await post('spaces/'+s.id,{action:'revoke',approved:true});await refresh()}}),btn('更新采购链接',async()=>{if(confirm('旧链接将立即失效。继续？')){await post('spaces/'+s.id,{action:'rotate',approved:true});await refresh()}}))}else{const identity=checkField(space,'已核验经销商身份及授权代表'),terms=checkField(space,'已审核经销合作与客户保护条款');tool(space,btn('开通采购权限',async()=>{await post('dealers/'+d.id+'/activate',{identity_verified:identity.checked,terms_approved:terms.checked});await refresh()}))}}
function renderTasks(){const p=$('tasks');p.replaceChildren();const intents=data.intents.filter(i=>$('task-filter').value!=='selected'||!selected||i.dealer===selected);for(const i of intents){const e=entry(p);e.append(node('h3','客户申请：'+(plainIntentNames[i.payload.action]||i.payload.action)));line(e,i.quote.name+' × '+i.quote.quantity+' · ZIP '+i.quote.zip+' · '+(i.quote.total_cents===null?'需人工核算配送':'估算 $'+(i.quote.total_cents/100).toFixed(2)));if(i.payload.question)line(e,'客户提问：'+i.payload.question);line(e,'自动回执　'+(i.automatic||'等待处理'));if(i.reviewed)line(e,'已发布回复：'+i.reviewed);if(i.automatic&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))){const reply=field(e,'英文答复（经销商可在申请记录中查看）',i.reviewed||(['sample','quote'].includes(i.payload.action)?inquiryDraft(i):''),'textarea'),ok=checkField(e,'已核实答复内容及权限');tool(e,btn('保存答复',async()=>{await post('intents/'+i.id+'/reply',{reply:reply.value,approved:ok.checked});await refresh()}))}}const tasks=data.tasks.filter(t=>$('task-filter').value!=='selected'||!selected||t.dealer===selected);if(!tasks.length)line(p,'暂时没有待办。客户提交申请后，系统会安排处理事项。');for(const t of tasks){const e=entry(p);e.append(node('h3',plainActionNames[t.kind]||t.kind));badge(e,states[t.state]||t.state);line(e,plainDetail(t.detail));if(plainDetail(t.detail)!==t.detail){const raw=node('details');raw.append(node('summary','原始记录'),node('p',t.detail));e.append(raw)}line(e,'到期：'+localDate(t.due));if(t.state==='pending'){const note=field(e,'处理结果','','textarea');tool(e,btn('完成待办',async()=>{await post('tasks/'+t.id+'/resolve',{note:note.value});await refresh()}))}}}
function renderOrders(){const p=$('orders');p.replaceChildren();const orders=data.orders;if(!orders.length)line(p,'还没有演示订单。经销商开通采购权限后可以提交订单申请。');for(const o of orders){const e=entry(p),q=o.quote;e.append(node('h3',q.name+' × '+q.quantity));badge(e,states[o.state]||o.state);line(e,'ZIP '+q.zip+' · 供货及配送估算 $'+(q.total_cents/100).toFixed(2)+' · #'+orderRef(o));const transitions={requested:[['预留库存','reserve'],['取消','cancel']],reserved:[['模拟发货','ship'],['取消并释放库存','cancel']],shipped:[['模拟签收','deliver']]};if(o.fulfillment_mode){tool(e,btn('在报价与代发处理',()=>navigateStudio('commerce')));continue}if(transitions[o.state])tool(e,...transitions[o.state].map(([label,action])=>btn(label,async()=>{await post('orders/'+o.id,{action});await refresh()})))}}
function renderInventory(){const p=$('inventory');p.replaceChildren();for(const x of data.inventory){const e=entry(p);e.append(node('h3',x.name));const n=field(e,'可售箱数',x.stock,'number'),price=field(e,'经销价 / 箱 USD',x.cost,'number');price.step='.01';n.min='0';tool(e,btn('保存模拟库存',async()=>{await post('inventory/'+x.id,{stock:Number(n.value),cost:price.value});await refresh()}))}}
(async()=>{try{const s=await api('/api/session');loginState(s.authenticated);if(s.authenticated){await refresh();navigateStudio(Object.hasOwn(pageLabels,location.hash.slice(1))?location.hash.slice(1):'operations')}}catch(e){msg(e.message,true)}})();

;

'use strict';
const pageLabels={distribution:'分销中心',operations:'我的生意',overview:'生意概况',territory:'生意地图',partners:'经销商名单',research:'品类研究',cards:'Agentive Mail',conversations:'客户消息',followups:'客户跟进',orders:'合作与订单',stock:'商品与供货',commerce:'报价与代发',system:'系统设置'};
const followState={scheduled:'已安排',queued:'已到提醒时间',done:'已完成',cancelled:'已取消'};
const followKind={manual_review:'手动安排的跟进',conversation_review:'检查客户消息',unanswered_request:'检查未回复的申请',after_reply:'回复后再次检查'};
let studioPage='operations',readiness=null,manualRequest=null;
const workspaceGroups={distribution:'合作与供货',operations:'日常工作',overview:'日常工作',followups:'日常工作',territory:'开发市场',partners:'开发市场',research:'开发市场',cards:'合作与供货',conversations:'合作与供货',orders:'合作与供货',stock:'合作与供货',commerce:'合作与供货',system:'设置'};
function rememberStudio(name){try{sessionStorage.setItem('jiebanren.currentView',name)}catch{}}
function restoreStudio(){try{const name=sessionStorage.getItem('jiebanren.currentView');if(pageLabels[name])navigateStudio(name)}catch{}}
function navigateStudio(name){if(!pageLabels[name])return;studioPage=name;goodsDesk.navigate(name);onMailNavigation(name);if(location.hash!=='#'+name)history.pushState(null,'','#'+name);for(const page of document.querySelectorAll('[data-page]'))page.classList.toggle('hidden',page.dataset.page!==name);for(const b of document.querySelectorAll('[data-nav]')){if(b.dataset.nav===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}$('current-view').textContent=pageLabels[name];const group=$('workspace-group'),mobile=$('mobile-nav');if(group)group.textContent=workspaceGroups[name];if(mobile)mobile.value=name;rememberStudio(name);if(name==='distribution')supplyDesk.render();if(name==='operations'&&typeof loadOperations==='function')loadOperations();if(name==='territory'&&typeof loadTerritory==='function')loadTerritory();if(name==='system')loadReadiness();if(name==='commerce'&&typeof loadCommerce==='function')loadCommerce();if(name==='conversations'&&typeof loadConversations==='function')loadConversations();if(name==='research'&&typeof loadResearch==='function')loadResearch();window.scrollTo(0,0)}
if($('mobile-nav')){$('mobile-nav').value=studioPage;$('mobile-nav').addEventListener('change',e=>navigateStudio(e.target.value))}
for(const b of document.querySelectorAll('[data-nav],[data-go]'))b.addEventListener('click',()=>navigateStudio(b.dataset.nav||b.dataset.go));
$('dealer-filter').addEventListener('input',()=>{if(data)render()});$('task-filter').addEventListener('change',()=>{if(data)renderTasks()});$('new-dealer').onclick=()=>{$('new-dealer-panel').classList.toggle('hidden');if(!$('new-dealer-panel').classList.contains('hidden'))$('add-dealer').querySelector('input').focus()};
function empty(parent,text){parent.append(node('div',text,'empty-state'))}
function pickDealer(id,section='partners'){selected=id;$('dealer-filter').value='';render();navigateStudio(section)}
function dealerName(id){return data.dealers.find(d=>d.id===id)?.name||'未知客户'}
function localDate(ts){return new Date(ts*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}
function inputTime(ts){const d=new Date(ts*1000);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function attention(parent,title,detail,icon,action){const item=node('div',undefined,'attention-item'),content=node('div');content.append(node('strong',title),node('p',detail));if(action)content.append(btn('查看',action));item.append(node('span',icon,'attention-icon'),content);parent.append(item)}
function renderStudio(){if(!data)return;$('dealer-count').textContent=data.dealers.length+' 家';$('nav-cards').textContent=data.offers.length||'';$('nav-tasks').textContent=data.tasks.filter(t=>t.state==='pending').length||'';
 const regions=$('regions');regions.replaceChildren();const groups=new Map();for(const d of data.dealers){const r=groups.get(d.region)||{count:0,engaged:0,active:0};r.count++;if(data.intents.some(i=>i.dealer===d.id))r.engaged++;if(data.spaces.some(s=>s.dealer===d.id&&s.state==='active'))r.active++;groups.set(d.region,r)}
 if(!groups.size)empty(regions,'尚未建立区域。载入示例或新增企业即可开始。');for(const [region,r] of groups){const e=node('div',undefined,'region-row'),head=node('div',undefined,'region-row-head');head.append(node('strong',region),node('span',r.count+' 家目标企业','muted'));const stats=node('div',undefined,'region-stats');stats.append(node('span','主动申请 '+r.engaged+' 家'),node('span','已开通采购权限 '+r.active+' 家'));const track=node('div',undefined,'progress-track'),part=node('span');part.style.width=(r.active/r.count*100)+'%';track.setAttribute('role','progressbar');track.setAttribute('aria-label','采购权限开通比例');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(r.count));track.setAttribute('aria-valuenow',String(r.active));track.append(part);e.append(head,stats,track);regions.append(e)}
 const att=$('attention');att.replaceChildren();const pending=data.tasks.filter(t=>t.state==='pending');const drafts=data.offers.filter(o=>o.state==='draft');const planned=(data.followups||[]).filter(f=>f.state==='scheduled');if(drafts.length)attention(att,drafts.length+' 张邀请待确认','发布前确认产品与合作条件。','▤',()=>navigateStudio('cards'));if(pending.length)attention(att,pending.length+' 项待办','客户请求、订单或到期检查。','◷',()=>navigateStudio('followups'));if(planned.length)attention(att,planned.length+' 项已安排跟进','最近跟进：'+localDate(planned[0].due),'↻',()=>navigateStudio('followups'));if(!att.children.length)empty(att,'当前没有待处理事项。');
 const recent=$('recent-events');recent.replaceChildren();if(!data.audit.length)empty(recent,'暂无记录。经营动作会在此处出现。');const eventNames={'dealer.created':'建立企业档案','evidence.imported':'添加客户资料','evidence.reviewed':'审核客户资料','offer.drafted':'准备合作邀请','offer.published':'发布合作邀请','email.exported':'导出邮件草稿','email.test_submitted':'本地测试投递','intent.explicit':'客户主动提交请求','agent.planned':'经营循环生成行动','followup.scheduled':'安排跟进','followup.awakened':'唤醒经营跟进','reply.published_in_card':'发布经审核的答复','space.activated':'开通采购权限','order.requested':'提交模拟订单','task.resolved':'完成经营待办'};for(const a of data.audit.slice(0,5)){const row=node('div',undefined,'readiness-row');row.append(node('strong',eventNames[a.kind]||a.kind),node('span',localDate(a.created)));recent.append(row)}
 renderLibrary();renderSchedule();renderSpaces();if(studioPage==='system')renderReadiness();if(typeof refreshResearchPicker==='function')refreshResearchPicker();}
function renderLibrary(){const parent=$('card-library');parent.replaceChildren();if(!data.offers.length){empty(parent,'暂无合作邀请。先选择经销商并审核企业证据，再生成合作邀请。');return}for(const o of data.offers){const c=node('article',undefined,'library-card'),art=node('div',undefined,'library-art');art.append(node('div','新品合作邀请','eyebrow'),node('h3',o.proposal.headline));const body=node('div',undefined,'library-body');body.append(node('strong',dealerName(o.dealer)),node('p',o.proposal.rationale));badge(body,states[o.state]||o.state);line(body,'邮件：'+(states[o.mail_state]||o.mail_state||'尚未发布')+' · SKU '+o.proposal.skus.join(', '));const buttons=[btn('编辑合作邀请',()=>pickDealer(o.dealer))];if(o.state==='published'&&o.expires>Date.now()/1000){buttons.push(link('邮件预览','/api/admin/offers/'+o.id+'/preview'),link('看看客户收到什么','/c/'+o.token))}tool(body,...buttons);c.append(art,body);parent.append(c)}}
function renderSchedule(){const sel=$('schedule-dealer'),last=sel.value;sel.replaceChildren();const eligible=data.dealers.filter(d=>!d.suppressed);for(const d of eligible){const o=node('option',d.name+' · '+d.region);o.value=d.id;sel.append(o)}if(eligible.some(d=>d.id===last))sel.value=last;else if(eligible.some(d=>d.id===selected))sel.value=selected;$('schedule-form').querySelector('button').disabled=!eligible.length;if(!$('schedule-due').value)$('schedule-due').value=inputTime(Math.floor(Date.now()/1000)+86400);const parent=$('scheduled');parent.replaceChildren();const fs=data.followups||[];if(!fs.length)empty(parent,'尚未安排跟进。客户主动请求后会自动建立复核计划。');for(const f of fs){const e=node('div',undefined,'scheduled-card');e.append(node('strong',dealerName(f.dealer)));badge(e,followState[f.state]||f.state);e.append(node('p',(followKind[f.kind]||f.kind)+' · '+localDate(f.due)),node('p',f.detail));if(f.state==='scheduled'){const dt=field(e,'修改下次检查时间',inputTime(f.due),'datetime-local');tool(e,btn('调整时间',async()=>{await post('followups/'+f.id,{action:'reschedule',due:Math.floor(new Date(dt.value).getTime()/1000)});await refresh();msg('跟进时间已更新。')}),btn('取消计划',async()=>{if(confirm('取消这一项到期检查计划？')){await post('followups/'+f.id,{action:'cancel'});await refresh()}}))}parent.append(e)}}
$('schedule-form').addEventListener('submit',e=>{e.preventDefault();const dealer=$('schedule-dealer').value,detail=$('schedule-detail').value.trim(),due=Math.floor(new Date($('schedule-due').value).getTime()/1000);if(!dealer||!detail||!Number.isFinite(due)){msg('请选择客户、下次要确认什么和时间。',true);return}const sig=JSON.stringify({dealer,detail,due});if(!manualRequest||manualRequest.sig!==sig)manualRequest={sig,id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};act(async()=>{await post('dealers/'+dealer+'/followups',{detail,due,request_id:manualRequest.id});manualRequest=null;$('schedule-detail').value='';await refresh();msg('已在本机安排演示跟进。')})});
function renderSpaces(){const parent=$('space-list');parent.replaceChildren();if(!data.spaces.length)empty(parent,'还没有开通采购的经销商。确认客户身份和合作条件后即可开通。');for(const s of data.spaces){const e=entry(parent);e.append(node('h3',dealerName(s.dealer)));badge(e,s.state==='active'?'已开通采购':'已撤销');const actions=[btn('查看合作详情',()=>pickDealer(s.dealer))];if(s.state==='active')actions.push(link('打开经销商采购页','/s/'+s.token));tool(e,...actions)}}
async function loadReadiness(){try{readiness=await api('/api/admin/readiness');renderReadiness()}catch(e){msg(e.message,true)}}function renderReadiness(){const p=$('readiness');p.replaceChildren();if(!readiness){empty(p,'点击本页以读取接入状态。');return}for(const [name,status] of [['客户官网研究服务（Parallel）',readiness.research_configured?'已配置密钥，尚需真实调用验证':'未配置'],['AI 模型',readiness.model_configured?'已配置，尚需真实调用验证':'未配置'],['邮件交付','仅本机 SMTP 捕获测试'],['库存、价格与物流','已支持导入仓库文件；尚未连接真实库存和物流'],['支付与真实履约','关闭'],['持续经营','保存内部跟进提醒，不自动发消息']]){const r=node('div',undefined,'readiness-row');r.append(node('strong',name),node('span',status));p.append(r)}}


;

'use strict';
let researchData=null,researchLoadSerial=0,researchSelection=new Set(),researchKey=null;
const categoryState={adjacent_hypothesis:'适合一起销售的新品（待客户确认）',overlap_signal:'客户资料中已有同类商品',insufficient:'资料不足',unavailable:'暂不可供货'};
const sourceState={official_domain:'官网同域（待验证归属）',third_party:'第三方来源',demo:'演示来源'};
const runState={running:'执行中',completed:'已完成',failed:'失败',interrupted:'中断，需人工复核'};
function researchId(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function researchPath(action){return 'dealers/'+$('research-dealer').value+'/'+action}
function refreshResearchPicker(){const sel=$('research-dealer');const last=studioPage==='research'?sel.value:selected;sel.replaceChildren();for(const d of data?.dealers||[]){const option=node('option',d.name+' · '+d.region+(d.suppressed?' · 已退订':''));option.value=d.id;sel.append(option)}if((data?.dealers||[]).some(d=>d.id===last))sel.value=last;else if(selected)sel.value=selected;$('research-content').classList.toggle('hidden',!sel.value);if(!sel.value)$('research-context').textContent='尚无企业，先在经销商名单中创建客户档案。'}
async function loadResearch(){refreshResearchPicker();if(selected&&studioPage==='research'&&[...$('research-dealer').options].some(o=>o.value===selected))$('research-dealer').value=selected;await fetchResearch()}
async function fetchResearch(){const id=$('research-dealer').value,serial=++researchLoadSerial;if(!id){researchData=null;return}const d=data.dealers.find(x=>x.id===id);$('research-context').textContent=[d.region,d.website,d.suppressed?'已退订：停止新研究与发布':'采购意向：不由资料推断'].filter(Boolean).join(' · ');$('research-provider').disabled=!!d.suppressed;$('research-assess').disabled=!!d.suppressed;try{const r=await api('/api/admin/'+researchPath('category-workspace'));if(serial!==researchLoadSerial)return;const key=r.assessment?.id||null;if(researchKey!==key){researchSelection=new Set(r.assessment?.report.candidates.filter(c=>c.eligible).map(c=>c.sku)||[]);researchKey=key}researchData=r;renderResearch(d)}catch(e){if(serial===researchLoadSerial)msg(e.message,true)}}
$('research-dealer').onchange=()=>{selected=$('research-dealer').value;researchData=null;researchKey=null;researchSelection.clear();$('research-analysis').replaceChildren(node('p','读取经营证据…','muted'));fetchResearch()};
$('research-refresh').onclick=()=>act(async()=>{await refresh();await fetchResearch()});
$('research-fixture').onclick=()=>act(async()=>{selected=(await post('seed')).id;await refresh();$('research-dealer').value=selected;await fetchResearch();msg('已载入虚构演示企业与已审核样例证据。')});
$('research-provider').onclick=()=>act(async()=>{if(!confirm('授权将公开企业名称、官网及区域发送到 Parallel，并使用当前 API 额度？'))return;const result=await post(researchPath('research-run'),{mode:'parallel',confirm:true,request_id:researchId()});await refresh();await fetchResearch();msg('研究完成：新增 '+result.result.imported+' 条待审核来源。')});
$('research-import').onsubmit=e=>{e.preventDefault();act(async()=>{await post(researchPath('research-run'),{mode:'manual',request_id:researchId(),sources:[{url:$('research-url').value,excerpt:$('research-excerpt').value}]});$('research-import').reset();await refresh();await fetchResearch();msg('证据已导入，等待来源与内容审核。')})};
$('research-assess').onclick=()=>act(async()=>{await post(researchPath('assess-category'));await fetchResearch();msg('新品推荐已保存。适合一起销售的新品（待客户确认）不代表采购意向。')});
function sourceCard(parent,e,d){const x=node('article',undefined,'research-source');const head=node('div',undefined,'research-head');head.append(node('strong',sourceState[e.kind]||e.kind),node('span',e.verified?'已审核':'待审核',e.verified?'research-tag good':'research-tag'));const a=node('a',e.url,'research-url');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';x.append(head,a,node('p',e.excerpt,'research-excerpt'));if(!e.verified&&!d.suppressed)x.append(btn('确认来源与摘录',async()=>{await post(researchPath('evidence/'+e.id+'/verify'),{verified:true});await refresh();await fetchResearch();msg('来源已人工审核。重新分析后方可生成草稿。')}));parent.append(x)}
function renderResearch(d){const r=researchData,sourceBox=$('research-sources');sourceBox.replaceChildren();$('research-source-count').textContent=r.sources.filter(e=>e.verified).length+'/'+r.sources.length+' 已审核';if(!r.sources.length)empty(sourceBox,'暂无公开证据。可发起官网研究或导入已核验来源。');for(const e of r.sources)sourceCard(sourceBox,e,d);
 const analysis=$('research-analysis');analysis.replaceChildren();const a=r.assessment;if(!a){empty(analysis,'尚无新品推荐。先审核来源，然后点击分析。')}else{const counts=node('div',undefined,'research-counts');for(const [label,n] of [['可探索',a.report.candidates.filter(x=>x.eligible).length],['已提及同类',a.report.candidates.filter(x=>x.state==='overlap_signal').length],['证据已审',a.report.reviewed_count]]){const v=node('div');v.append(node('strong',String(n)),node('span',label));counts.append(v)}analysis.append(counts,node('p',a.stale?'证据或供货能力已变化，请重新分析。':'分析版本 '+a.id.slice(0,8)+' · '+localDate(a.created),a.stale?'research-warning':'muted'));for(const c of a.report.candidates){const x=node('article',undefined,'research-candidate'),h=node('div',undefined,'research-head');h.append(node('strong',c.name),node('span',categoryState[c.state]||c.state,c.eligible?'research-tag good':'research-tag'));x.append(h,node('p',c.category+' · '+(c.available?'模拟可供货':'无可用库存')+' · 采购意向未知','muted'));for(const [label,refs] of [['相关证据',c.related],['同类提及',c.overlap],['待审核线索',c.pending]])for(const ref of refs){const v=node('div',undefined,'research-citation');v.append(node('span',label+' · '+ref.terms.join(', ')),node('small',sourceState[ref.kind]+' · '+ref.url));x.append(v)}if(!c.related.length&&!c.overlap.length&&!c.pending.length)line(x,'没有足够的证据支持该品类；不自动推荐。');if(c.eligible&&!a.stale&&!d.suppressed){const check=checkField(x,'纳入卡片');check.checked=researchSelection.has(c.sku);check.onchange=()=>{if(check.checked)researchSelection.add(c.sku);else researchSelection.delete(c.sku);renderDraftPanel(d)}}analysis.append(x)}line(analysis,'词汇命中仅用于提出合作假设，不代表客户实际在售、缺货或希望采购。')}
 renderDraftPanel(d);const history=$('research-history');history.replaceChildren();for(const run of r.runs){const x=node('div',undefined,'readiness-row');x.append(node('strong',(run.mode==='parallel'?'Parallel 官网研究':'手动资料导入')+' · '+runState[run.state]),node('span',localDate(run.created)+' · '+(run.result.error||('新增来源 '+(run.result.imported??'—')))));history.append(x)}for(const run of r.drafts){const x=node('div',undefined,'readiness-row');x.append(node('strong','卡片生成 · '+runState[run.state]),node('span',localDate(run.created)+' · '+(run.error||run.offer||'待完成')));history.append(x)}if(!history.children.length)empty(history,'尚无运行历史。')}
function renderDraftPanel(d){const p=$('research-draft');p.replaceChildren();const a=researchData?.assessment;if(!a||a.stale||!researchSelection.size||d.suppressed){empty(p,'需要有效的新品推荐与至少一个有依据的可供货候选项。');return}const chosen=a.report.candidates.filter(c=>researchSelection.has(c.sku));p.append(node('p','拟交付新品类：'+chosen.map(c=>c.name).join(' / ')));const confirmBox=checkField(p,'已审核支持证据与品类拓展假设（未确认客户采购意向）');const model=checkField(p,'外部模型生成提案（演示未接入）');p.append(btn('生成专属合作邀请',async()=>{if(!confirmBox.checked)throw new Error('请先确认资料与品类拓展假设。');if(model.checked&&!confirm('授权将确认资料与选定商品描述发送给已配置的 AI 模型？'))return;const r=await post(researchPath('assessed-draft'),{assessment_id:a.id,skus:[...researchSelection],confirmed:true,use_ai:model.checked,provider_confirm:model.checked,request_id:researchId()});await refresh();await fetchResearch();msg('卡片 '+r.id.slice(0,8)+' 已生成，尚未发布。')},'primary'));const drafts=data.offers.filter(o=>o.dealer===d.id&&o.proposal.assessment_id===a.id);for(const o of drafts){const x=node('article',undefined,'research-offer');x.append(node('h3',o.proposal.headline),node('p',o.proposal.rationale),node('p','SKU: '+o.proposal.skus.join(', '),'muted'));badge(x,states[o.state]||o.state);if(o.state==='draft'){const yes=checkField(x,'已审核英文提案、供货条件和演示声明');x.append(btn('审核并发布',async()=>{await post('offers/'+o.id+'/publish',{approved:yes.checked});await refresh();await fetchResearch();msg('合作邀请已发布，未对外发信。')}))}else if(o.state==='published'){tool(x,link('打开看看客户收到什么','/c/'+o.token),link('邮件预览','/api/admin/offers/'+o.id+'/preview'),btn('进入客户档案 / 邮件导出',()=>pickDealer(d.id)))}p.append(x)}}

;

'use strict';
let conversationData=null,conversationSelected=null,conversationGeneration=0;
async function loadConversations(){const gen=++conversationGeneration;try{const result=await api('/api/admin/conversations');if(gen!==conversationGeneration)return;conversationData=result;if(!result.threads.some(t=>t.id===conversationSelected))conversationSelected=result.threads[0]?.id||null;renderConversations()}catch(e){msg(e.message,true)}}
$('conversation-reload').onclick=()=>act(loadConversations);
function renderConversations(){const root=$('conversation-list'),detail=$('conversation-detail');root.replaceChildren();if(!conversationData.threads.length){empty(root,'暂无已发布的合作邀请。');detail.replaceChildren(node('p','先在合作邀请发布专属卡片。','muted'));return}for(const t of conversationData.threads){const b=node('button',undefined,'thread-item');b.type='button';b.setAttribute('aria-current',String(t.id===conversationSelected));b.append(node('strong',t.name),node('span',t.headline,'chat-label'),node('span',(t.available?'合作邀请开放':'卡片不可访问')+' · '+t.messages.length+' 条消息','muted'),node('span',t.pending.length?t.pending.length+' 条待审核':'暂无待审核','pending'));b.onclick=()=>{conversationSelected=t.id;renderConversations()};root.append(b)}const t=conversationData.threads.find(x=>x.id===conversationSelected);if(!t)return;detail.replaceChildren();const head=node('div',undefined,'thread-head');const title=node('div');title.append(node('h2',t.name),node('p',t.headline,'muted'));head.append(title,node('span',t.available?'卡片开放':'已关闭','badge'));detail.append(head);const log=node('div',undefined,'chat-log');for(const m of t.messages){const box=node('div',undefined,'chat-message '+m.author);box.append(node('small',({buyer:'经销商',assistant:'自动收件确认',supplier:'已审核的回复'})[m.author]+' · '+(m.channel==='email'?'邮件（仅供应商可见）':'合作邀请')+' · '+localDate(m.created)),node('p',m.body));log.append(box)}if(!t.messages.length)line(log,'客户还没有发消息。只打开邀请页面不会产生会话。');detail.append(log);if(t.available&&t.pending.length){const composer=node('div',undefined,'chat-controls');const select=node('select');select.setAttribute('aria-label','选择待答复消息');for(const id of t.pending){const m=t.messages.find(x=>x.id===id),opt=node('option',(m.channel==='card'?'卡片':'邮件')+' · '+m.body.slice(0,100));opt.value=id;select.append(opt)}composer.append(node('h3','准备回复客户'),select);const text=field(composer,'给客户的英文回复','','textarea');text.maxLength=3000;const suggestion=node('p','先检查内容，再确认回复。','muted');const suggest=async(mode)=>{if(mode==='model'&&!confirm('允许向已配置的模型发送当前选中的客户消息及示例商品描述？请先确认消息不含敏感或未经授权的信息。'))return;const draft=await post('conversations/'+t.id+'/draft',{parent:select.value,mode,allow_external:mode==='model',request_id:researchId()});if(draft.state!=='ready')throw new Error('答复草稿尚未完成');text.value=draft.body;suggestion.textContent='已生成 '+(mode==='model'?'AI':'规则')+' 草稿，请检查并编辑后审核。';approval.checked=false};const saved=t.drafts?.find(d=>d.parent===select.value&&d.state==='ready');if(saved)text.value=saved.body;tool(composer,btn('帮我写回复',()=>suggest('rule')),...(conversationData.model_configured?[btn('让 AI 写回复草稿',()=>suggest('model'))]:[]));composer.append(suggestion);select.onchange=()=>{text.value=t.drafts?.find(d=>d.parent===select.value&&d.state==='ready')?.body||'';approval.checked=false};const approval=checkField(composer,'已核验事实、供货条件及沟通权限');const send=btn('确认回复',async()=>{if(!approval.checked)throw new Error('请先已审核的回复。');await post('conversations/'+t.id+'/reply',{parent:select.value,body:text.value,approved:true,request_id:researchId()});await loadConversations();await refresh();msg('答复已保存。卡片消息可由客户查看；邮件答复尚未对外发送。')},'primary');composer.append(send);detail.append(composer)}
const imp=node('details',undefined,'chat-details');imp.append(node('summary','高级选项：导入已确认的邮件回复 (.eml)'));const raw=field(imp,'粘贴原始 EML（包括邮件头）','','textarea');raw.maxLength=45000;const result=node('pre',undefined,'chat-status');let preview=null;const verified=checkField(imp,'已通过可信邮箱核验发件人和内容；邮件头本身不证明身份');const prevBtn=btn('解析并预览',async()=>{preview=await post('conversations/'+t.id+'/preview-email',{raw:raw.value});result.textContent=preview.sender+'\n'+preview.subject+'\n\n'+preview.body;verified.checked=false});const importBtn=btn('确认导入邮件',async()=>{if(!preview||!verified.checked)throw new Error('请先预览并确认邮件来源。');await post('conversations/'+t.id+'/import-email',{raw:raw.value,fingerprint:preview.fingerprint,verified:true});await loadConversations();await refresh();msg('邮件已关联到该商业对话，未自动判定购买意向。')},'primary small');tool(imp,prevBtn,importBtn);imp.append(result);if(t.available)detail.append(imp);const delivery=node('div',undefined,'chat-details');delivery.append(node('h3','邮件答复测试与投递记录'));line(delivery,'本地 SMTP 仅使用虚构地址；外部 SMTP 只允许认证邮箱自测，不传客户内容。未接入生产发信。');for(const m of t.messages.filter(m=>m.author==='supplier'&&m.channel==='email')){const r=entry(delivery);r.append(node('p',m.body));for(const mode of ['local','qa_smtp']){const existing=t.deliveries.find(x=>x.message===m.id&&x.mode===mode);if(existing)line(r,mode+' · '+existing.state+' · '+existing.recipient);else if(t.available&&(mode==='local'||conversationData.smtp_configured)){tool(r,btn(mode==='local'?'发送本地测试答复':'认证邮箱 SMTP 自测',async()=>{if(!confirm('仅进行测试投递，不发送给真实客户，继续？'))return;try{await post('conversations/'+t.id+'/send-test',{message:m.id,mode,confirm:true});msg('SMTP 已接受测试消息，不代表收件箱送达。')}finally{await loadConversations()}}))}}}detail.append(delivery)}

;

'use strict';
let supplyWorkspace=null;
const dollars=n=>'$'+Number(n).toFixed(2);
async function loadCommerce(){try{supplyWorkspace=await api('/api/admin/commerce');renderCommerce()}catch(e){msg(e.message,true)}}
function renderCommerce(){if(!data||!supplyWorkspace)return;const w=supplyWorkspace,root=$('warehouse-overview');root.replaceChildren();for(const [name,value,detail] of [['当前仓库',w.warehouse.name,w.warehouse.source],['可售库存',w.inventory.reduce((n,p)=>n+p.stock,0)+' 箱',w.inventory.length+' 种商品 · 不含已预留库存'],['供货状态',w.fresh?'可用于试点报价':'库存数据已过期',w.warehouse.as_of?localDate(w.warehouse.as_of):'初始样例目录'],['配送邮编范围',w.warehouse.shipping.demo_zip_prefixes.length+' 个 ZIP3','基础运费 '+dollars(w.warehouse.shipping.base_per_order)]]){const card=node('div',undefined,'supply-stat');card.append(node('small',name),node('strong',value),node('span',detail));root.append(card)}
$('provider-status').textContent=w.provider_configured?'已配置只读 HTTPS 快照接口；仍需实际验证。':'还没有连接真实仓库系统。可以查看示例或导入仓库文件。';$('snapshot-fetch').disabled=!w.provider_configured;
const list=$('snapshot-list');list.replaceChildren();for(const r of w.imports){const box=entry(list);box.append(node('h3',r.snapshot.warehouse),node('span',r.state==='applied'?'已生效':'待审核','badge'));line(box,r.snapshot.source+' · '+localDate(r.snapshot.as_of));const table=node('div',undefined,'supply-lines');for(const p of r.snapshot.products){const old=w.inventory.find(x=>x.id===p.sku);table.append(node('div',p.sku+' · '+(r.state==='staged'?'当前 '+old.stock+' → 拟导入 '+p.available+' 箱 · '+dollars(old.cost)+' → '+dollars(p.dealer_price):'导入时 '+p.available+' 箱 · '+dollars(p.dealer_price))))}box.append(table);line(box,'ZIP3: '+r.snapshot.shipping.demo_zip_prefixes.join(', ')+' · 基础运费 '+dollars(r.snapshot.shipping.base_per_order));if(r.state==='staged'){const checked=checkField(box,'已与仓库核对可售库存及未完成订单，批准应用');tool(box,btn('确认更新库存与价格',async()=>{await post('commerce/imports/'+r.id+'/apply',{approved:checked.checked,reconciled:checked.checked});await refresh();await loadCommerce();msg('快照已生效。过时的订单报价必须重新检查。')},'primary small'))}}
if(!w.imports.length)empty(list,'还没有导入仓库数据。');const ed=$('terms-editor');ed.replaceChildren();const dealerSelect=node('select');dealerSelect.setAttribute('aria-label','经销商');for(const d of data.dealers){if(d.suppressed)continue;const op=node('option',d.name);op.value=d.id;dealerSelect.append(op)}ed.append(dealerSelect);const discount=field(ed,'经销折扣 (%)','0','number');discount.min='0';discount.max='30';discount.step='.01';function pick(){discount.value=(w.terms.find(t=>t.dealer===dealerSelect.value)?.discount_bps||0)/100}dealerSelect.onchange=pick;pick();const ok=checkField(ed,'已批准此企业的经销价格与折扣');const save=btn('保存经销政策',async()=>{const value=Number(discount.value);if(discount.value===''||!Number.isFinite(value)||Math.abs(value*100-Math.round(value*100))>1e-6)throw new Error('请输入最多两位小数的折扣');await post('commerce/dealers/'+dealerSelect.value+'/terms',{discount_bps:Math.round(value*100),approved:ok.checked});await refresh();await loadCommerce();msg('经销价格与折扣已保存。')},'primary small');save.disabled=!dealerSelect.options.length;ed.append(save);const tl=$('terms-list');tl.replaceChildren();for(const r of w.terms){const e=entry(tl);e.append(node('strong',dealerName(r.dealer)),node('p','基础价折扣 '+(r.discount_bps/100).toFixed(2)+'%','muted'))}
const f=$('fulfillment-list');f.replaceChildren();if(!w.fulfillments.length)empty(f,'等待经销商通过限时报价发起代发订单。');for(const r of w.fulfillments){const o=data.orders.find(o=>o.id===r.order_id);if(!o)continue;const e=entry(f);e.append(node('h3',o.quote.name+' × '+o.quote.quantity),node('span',states[r.state]||r.state,'badge'));line(e,dealerName(r.dealer)+' · '+r.reference+' · '+dollars(o.quote.total_cents/100)+' · ZIP '+o.quote.zip);line(e,'不显示供应商身份的模拟代发 · '+(r.tracking?r.carrier+' / '+r.tracking:'暂无物流单号'));const change=async action=>{await post('orders/'+r.order_id,{action});await refresh();await loadCommerce()};if(r.state==='requested')tool(e,btn('预留库存',()=>change('reserve'),'primary small'),btn('取消订单',()=>change('cancel')));if(r.state==='reserved'){const carrier=field(e,'模拟承运商','Demo Carrier'),track=field(e,'模拟追踪编号','DEMO-'+r.order_id.slice(-8));const approve=checkField(e,'确认仅记录模拟发货，不调用真实物流');tool(e,btn('登记模拟发货',async()=>{await post('commerce/orders/'+r.order_id+'/dispatch',{carrier:carrier.value,tracking:track.value,approved:approve.checked});await refresh();await loadCommerce()},'primary small'),btn('取消并释放库存',()=>change('cancel')))}if(r.state==='shipped')tool(e,btn('确认模拟签收',()=>change('deliver'),'primary small'))}
const l=$('launch-list');l.replaceChildren();if(!w.launches.length)empty(l,'经销商主动申请销售支持后将出现在这里。');for(const r of w.launches){const e=entry(l);e.append(node('strong',dealerName(r.dealer)+' · '+r.sku),node('p',localDate(r.created)+' · 销售支持申请已建立','muted'));tool(e,btn('查看客户跟进',()=>pickDealer(r.dealer,'followups')))}}
$('commerce-refresh').onclick=()=>act(async()=>{await refresh();await loadCommerce()});$('snapshot-example').onclick=()=>act(async()=>{$('snapshot-json').value=JSON.stringify(await api('/api/admin/commerce/example'),null,2);$('snapshot-advanced').open=true;$('snapshot-json').scrollTop=0});$('snapshot-stage').onclick=()=>act(async()=>{let v;try{v=JSON.parse($('snapshot-json').value)}catch{throw new Error('JSON 格式无效')}await post('commerce/stage',v);$('snapshot-advanced').open=false;await loadCommerce();msg('仓库快照已暂存，库存尚未修改。')});$('snapshot-fetch').onclick=()=>act(async()=>{if(!confirm('允许读取已配置的外部 WMS 快照？仅 GET，不修改仓库。'))return;await post('commerce/fetch',{confirm:true});await loadCommerce();msg('已暂存只读快照，尚未应用。')});

$('snapshot-file-button').onclick=()=>$('snapshot-file').click();$('snapshot-file').onchange=()=>act(async()=>{const f=$('snapshot-file').files[0];if(!f)return;try{if(f.size>65536)throw new Error('文件超过 64 KB；请导出单仓库标准快照');let v;try{v=JSON.parse(await f.text())}catch{throw new Error('仓库文件不是有效 JSON')}await post('commerce/stage',v);await loadCommerce();msg('仓库文件已暂存，请审核后应用。')}finally{$('snapshot-file').value=''}});

;

'use strict';
let territoryData=null,territoryHub=null,territorySelected=null,territoryZoom=1,territoryRadius=null;
const territoryStages={research:'待了解客户',card:'待准备合作邀请',publish:'邀请待确认',relationship:'尚未建立沟通',conversation:'客户已主动联系',first_order:'已开通采购 · 等首单',growth:'模拟已收货 · 待跟进',excluded:'已退订',prospect:'寻找更多经销商'};
const territoryKinds={research:'了解客户在卖什么',card:'为客户准备合作邀请',publish:'确认并发布合作邀请',relationship:'想办法联系客户',conversation:'回复客户提出的需求',first_order:'帮助客户完成首单',growth:'补货和增加新品',prospect:'寻找当地经销商'};
const territoryNS='http://www.w3.org/2000/svg';
function territorySvg(tag,attrs,parent){const el=document.createElementNS(territoryNS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));if(parent)parent.append(el);return el}
function territoryTxt(parent,x,y,t,attrs={}){const el=territorySvg('text',{x,y,...attrs},parent);el.textContent=t;return el}
function territoryCurrent(){return territoryData?.hubs.find(h=>h.id===territoryHub)}
function territoryZones(){return (territoryData?.zones||[]).filter(z=>z.hub===territoryHub)}
function territoryButton(text,fn,cls='btn'){const b=node('button',text,cls);b.type='button';b.onclick=fn;return b}
function territoryPreview(){return globalThis.TERRITORY_PREVIEW===true}
function territoryWrite(fn){if(territoryPreview()){msg('离线预览只展示交互，正式版启动后可保存设置与经营任务。');return}act(async()=>{await fn();await refresh();msg('市场开发状态已更新。')})}
async function loadTerritory(){try{territoryData=await api('/api/admin/territory');if(!territoryData.hubs.some(h=>h.id===territoryHub)){territoryHub=territoryData.hubs[0]?.id||null;territoryRadius=null;territoryZoom=1}if(!territoryZones().some(z=>z.id===territorySelected))territorySelected=territoryZones()[0]?.id||null;renderTerritory();markets.load()}catch(e){msg(e.message,true)}}
function territorySelect(id){territorySelected=id;renderTerritory()}
function territoryDistance(h,z){return z.distance_km}
function territoryIn(z){return z.distance_km<=(territoryRadius??territoryCurrent()?.radius??0)}
function territoryDraw(){const p=$('territory-map');p.replaceChildren();const h=territoryCurrent(),zs=visibleZones();if(!h){p.append(node('span','尚未配置海外仓，载入示例或添加真实区域。'));return}
 const svg=territorySvg('svg',{viewBox:p.clientWidth<500?'95 0 490 390':'0 0 700 390',role:'group','aria-label':'市场开发覆盖规划图'},p),defs=territorySvg('defs',{},svg);const pattern=territorySvg('pattern',{id:'territory-grid',width:35,height:35,patternUnits:'userSpaceOnUse'},defs);territorySvg('path',{d:'M35 0H0V35',fill:'none',stroke:'#c4d6cb','stroke-width':.6},pattern);territorySvg('rect',{width:700,height:390,fill:'url(#territory-grid)'},svg);
 const r=territoryRadius??h.radius;const max=Math.max(h.radius,r,...zs.map(z=>z.distance_km),40);const factor=155/max*territoryZoom,cx=340,cy=190;
 // Gulf shoreline for the sample warehouse. Scale the schematic in kilometres with the city points.
 if(h.lat===27.95&&h.lon===-82.46){
  const shore=territorySvg('g',{transform:'translate('+cx+' '+cy+') scale('+factor+')'},svg)
  territorySvg('path',{d:'M-800 -800H-110L-90 -190 -70 -157 -38 -115 -28 -90 -19 -75 -26 -53 -31 -42 -34 -22 -35 -2 -30 14 -20 23 -16 25 -15 18 -18 13 -22 6 -23 -2 -15 -7 -10 -3 -11 2 -7 5 -2 1 3 1 4 13 0 20 -4 31 -12 39 -20 42 -17 52 -9 67 8 99 21 126 60 175 100 230 100 800H-800Z',fill:'#bedde8',stroke:'#9ec8d9','vector-effect':'non-scaling-stroke','stroke-width':1.5},shore)
 }
 const project=z=>({x:cx+(z.lon-h.lon)*111.195*Math.cos(h.lat*Math.PI/180)*factor,y:cy-(z.lat-h.lat)*111.195*factor});
 for(const n of [r/2,r])territorySvg('circle',{cx,cy,r:n*factor,fill:n===r?'#96c1a1':'none','fill-opacity':.16,stroke:'#588769','stroke-width':1,'stroke-dasharray':n===r?'6 5':'2 5'},svg);
 territoryTxt(svg,18,23,'城市开发规划',{fill:'#537067','font-size':10,'letter-spacing':1.8});territoryTxt(svg,18,40,'北 ↑ · 直线距离示意',{fill:'#537067','font-size':10});
 const plot=territorySvg('g',{},svg);for(const z of zs){const {x,y}=project(z);if(x<5||x>695||y<10||y>380)continue;territorySvg('line',{x1:cx,y1:cy,x2:x,y2:y,stroke:territoryIn(z)?'#60907d':'#7c938b','stroke-width':1,'stroke-dasharray':'3 5'},plot)}
 // Plot the warehouse first; a co-located city is offset for clickability, with a leader line.
 territorySvg('rect',{x:cx-8,y:cy-8,width:16,height:16,rx:3,fill:'#123e35',stroke:'#fff','stroke-width':2},plot);
 territoryTxt(plot,cx+3,cy-21,'仓库',{fill:'#123e35','font-size':14,'text-anchor':'middle'});
 let occupied=[];for(const z of zs){let {x,y}=project(z);if(x<5||x>695||y<10||y>380)continue;const ax=x,ay=y;if(Math.hypot(x-cx,y-cy)<10){x+=19;y+=17}const selected=z.id===territorySelected,col=!territoryIn(z)?'#879790':z.active_count?'#17875b':'#cf862e';const g=territorySvg('g',{class:'territory-point',role:'button',tabindex:0,'aria-label':z.name+' '+z.distance_km+' km','aria-pressed':selected},plot);if(x!==ax||y!==ay)territorySvg('line',{x1:ax,y1:ay,x2:x,y2:y,stroke:'#9ab4a6'},g);territorySvg('circle',{cx:x,cy:y,r:18,fill:'transparent',class:'focus-ring',stroke:selected?'#997337':'transparent','stroke-width':1.5},g);territorySvg('circle',{cx:x,cy:y,r:selected?8:6,fill:col,stroke:'#fff','stroke-width':2},g);
 const left=x<cx||x>555,anchor=left?'end':'start',lx=x+(left?-17:17)
 let ly=y+(y<cy?-3:16);while(occupied.some(o=>o.anchor===anchor&&Math.abs(o.x-lx)<105&&Math.abs(o.y-ly)<19))ly+=20
 occupied.push({x:lx,y:ly,anchor});territoryTxt(g,lx,ly,z.name,{fill:selected?'#132f24':'#2b483b','font-size':selected?16:14,'font-weight':selected?700:500,'text-anchor':anchor,stroke:'#fff','stroke-width':4,'paint-order':'stroke'});
 g.addEventListener('click',()=>territorySelect(z.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();territorySelect(z.id)}})}
 if(p.clientWidth<500)svg.querySelectorAll(':scope>text').forEach(t=>t.remove());const scale=50*factor;territorySvg('path',{d:`M${p.clientWidth<500?108:18} 321v5h${scale}v-5`,stroke:'#506c61',fill:'none','stroke-width':1.4},svg);territoryTxt(svg,p.clientWidth<500?108:18,314,'50 km',{fill:'#506c61','font-size':10});
 $('territory-radius-label').textContent=`计划开发半径 ${r} km`;
}
function territoryMetric(parent,value,label,sub){const c=node('div',undefined,'territory-kpi');c.append(node('span',label),node('strong',value),node('small',sub));parent.append(c)}
function renderTerritory(){if(!territoryData)return;const visible=visibleZones();if(!visible.some(z=>z.id===territorySelected))territorySelected=visible[0]?.id||null;const h=territoryCurrent(),zs=territoryZones(),p=$('territory-kpis');p.replaceChildren();const active=zs.reduce((n,z)=>n+z.active_count,0),delivered=zs.reduce((n,z)=>n+z.delivered_demo_count,0),inScope=zs.filter(territoryIn).length;territoryMetric(p,zs.length,'计划开发的城市','当前海外仓');territoryMetric(p,inScope,'开发半径内城市','仅按直线距离');territoryMetric(p,active,'已开通采购权限','已完成演示审核');territoryMetric(p,delivered,'模拟收货的经销商','以演示签收为准');const hs=$('territory-hub-select');hs.replaceChildren();for(const x of territoryData.hubs){const o=node('option',x.name);o.value=x.id;hs.append(o)}if(h)hs.value=h.id;hs.disabled=!h;const r=territoryRadius??h?.radius??100;$('territory-radius').value=r;$('territory-radius-value').textContent=r+' km';$('territory-radius').disabled=!h;$('territory-save-radius').disabled=!h||territoryPreview()||territoryRadius===null;$('territory-zone-form').querySelector('button').disabled=!h||territoryPreview();one('.territory-map-foot span').textContent='直线距离示意 · 可估算运费的邮编前缀 '+Demo.state.db['/api/admin/commerce'].warehouse.shipping.demo_zip_prefixes.join('、');territoryDraw();renderTerritoryDetail();renderTerritoryTable();renderTerritoryActions();}
function renderTerritoryDetail(){const p=$('territory-detail');p.replaceChildren();const z=territoryZones().find(z=>z.id===territorySelected);if(!z){p.append(node('h3','没有匹配的城市'),node('p','请更改区域筛选，或在下方添加经营城市。'));return}p.append(node('h3',z.name),node('p',z.distance_km+' km · 仓库至城市中心直线距离'),node('span',!territoryIn(z)?'超出计划开发范围':z.state==='paused'?'经营已暂停':'计划开发范围内','territory-tag'+(!territoryIn(z)?' out':'')));const k=node('div',undefined,'territory-mini-grid');for(const [n,label] of [[z.candidate_count,'潜在经销商'],[z.explicit_count,'主动联系我们'],[z.active_count+' / '+z.goal,'合作目标'],[z.delivered_demo_count,'模拟收货客户']]){const b=node('div');b.append(node('strong',n),node('span',label));k.append(b)}p.append(k,node('h4','本城市合作目标'));const goal=node('input');goal.type='number';goal.min=1;goal.max=100;goal.value=z.goal;goal.setAttribute('aria-label','计划合作多少家经销商');const row=node('div',undefined,'territory-inline');row.append(goal,territoryButton('保存目标',()=>territoryWrite(()=>post('territory/zones/'+z.id+'/settings',{state:z.state,goal:Number(goal.value)}))),territoryButton(z.state==='paused'?'恢复经营':'暂停经营',()=>territoryWrite(()=>post('territory/zones/'+z.id+'/settings',{state:z.state==='paused'?'running':'paused',goal:z.goal}))));p.append(row,node('h4','经销商名单'));
 if(!z.dealers.length)p.append(node('p','这个城市还没有客户，请先添加经销商。'));
 for(const d of z.dealers){const q=node('div',undefined,'territory-dealer');q.append(node('strong',d.name),node('span',territoryStages[d.stage]||d.stage));if(!territoryPreview())q.append(territoryButton('查看企业档案',()=>pickDealer(d.id,'partners')));p.append(q)}
 const sel=node('select');sel.setAttribute('aria-label','把客户归入城市');const first=node('option','选择尚未归入城市的客户');first.value='';sel.append(first);for(const d of territoryData.unassigned){const op=node('option',d.name);op.value=d.id;sel.append(op)}const a=node('div',undefined,'territory-inline'),ab=territoryButton('分配',()=>{if(!sel.value){msg('请先选择企业。',true);return}territoryWrite(()=>post('territory/zones/'+z.id+'/assign',{dealer:sel.value}))});ab.disabled=territoryPreview()||!territoryData.unassigned.length;a.append(sel,ab);p.append(a);if(!territoryPreview())p.append(territoryButton('新增经销商',()=>navigateStudio('partners')));
}
function renderTerritoryTable(){const p=$('territory-table');p.replaceChildren();const f=$('territory-filter').value,zs=territoryZones().filter(z=>f==='all'||f==='inside'&&territoryIn(z)||f==='outside'&&!territoryIn(z)||f==='active'&&z.active_count);if(!zs.length){p.append(node('div','没有符合条件的区域。','territory-empty'));return}const table=node('table',undefined,'territory-table'),th=node('thead'),tr=node('tr');for(const t of ['城市','距仓库','候选','合作 / 目标','状态'])tr.append(node('th',t));th.append(tr);table.append(th);const body=node('tbody');for(const z of zs){const row=node('tr',undefined,z.id===territorySelected?'selected':'');const n=node('td');n.append(territoryButton(z.name,()=>territorySelect(z.id),'territory-city'));row.append(n,node('td',z.distance_km+' km'),node('td',z.candidate_count),node('td',z.active_count+' / '+z.goal),node('td',!territoryIn(z)?'范围外':z.state==='paused'?'暂停':z.active_count?'已开通采购':'待开发'));body.append(row)}table.append(body);p.append(table)}
function renderTerritoryActions(){const p=$('territory-actions');p.replaceChildren();const zoneIds=new Set(visibleZones().map(z=>z.id));const xs=territoryData.actions.filter(a=>zoneIds.has(a.territory)&&a.state==='pending');$('territory-action-count').textContent=xs.length+' 项待处理';const ordered=xs.slice().sort((a,b)=>Number(b.territory===territorySelected)-Number(a.territory===territorySelected));for(const a of ordered.slice(0,12)){const z=territoryZones().find(z=>z.id===a.territory);const el=node('div',undefined,'territory-action');el.append(node('span',z.name,'territory-tag'),node('strong',territoryKinds[a.kind]||a.kind),node('p',a.detail));const row=node('div',undefined,'territory-inline');if(a.subject!=='region'&&!territoryPreview())row.append(territoryButton('打开关联档案',()=>pickDealer(a.subject,a.kind==='research'||a.kind==='card'?'research':a.kind==='conversation'?'conversations':'partners')));if(!territoryPreview())row.append(territoryButton('记录处理结果',()=>{const note=prompt('输入真实处理结果（不会自动发送消息）');if(note?.trim())territoryWrite(()=>post('territory/actions/'+a.id+'/resolve',{note:note.trim()}))}));el.append(row);p.append(el)}if(!xs.length)p.append(node('div','暂无待处理经营行动。运行计划后会根据当前业务状态生成。','territory-empty'));if(xs.length>12)p.append(node('div','仅展示前 12 项，处理后可查看后续行动。','territory-empty'))}
$('territory-hub-select').onchange=e=>{territoryHub=e.target.value;territorySelected=territoryZones()[0]?.id;territoryRadius=null;territoryZoom=1;renderTerritory()};$('territory-filter').onchange=renderTerritoryTable;$('territory-radius').oninput=e=>{territoryRadius=Number(e.target.value);renderTerritory()};$('territory-fit').onclick=()=>{territoryZoom=1;territoryDraw()};$('territory-plus').onclick=()=>{territoryZoom=Math.min(3,territoryZoom*1.25);territoryDraw()};$('territory-minus').onclick=()=>{territoryZoom=Math.max(.5,territoryZoom/1.25);territoryDraw()};$('territory-save-radius').onclick=()=>{const h=territoryCurrent();if(h)territoryWrite(async()=>{await post('territory/hub',{...h,radius:territoryRadius});territoryRadius=null;await post('territory/run')})};$('territory-demo').onclick=()=>{if(territoryPreview()){territoryRadius=null;territoryZoom=1;territorySelected=territoryZones()[0]?.id;renderTerritory();return}if(confirm('载入虚构 Tampa 仓库与城市规划样例？不会创建真实订单。'))territoryWrite(async()=>{await post('territory/demo',{confirm:true});territoryHub=null;territoryRadius=null})};$('territory-run').onclick=()=>territoryWrite(()=>post('territory/run'));
$('territory-hub-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,v=Object.fromEntries(new FormData(f));territoryWrite(async()=>{const h=await post('territory/hub',{name:v.name,lat:Number(v.lat),lon:Number(v.lon),radius:Number(v.radius)});territoryHub=h.id;territoryRadius=null;f.reset()})};$('territory-zone-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,v=Object.fromEntries(new FormData(f));if(!territoryHub)return;territoryWrite(async()=>{const z=await post('territory/zone',{hub:territoryHub,name:v.name,lat:Number(v.lat),lon:Number(v.lon),goal:Number(v.goal)});territorySelected=z.id;await post('territory/run');f.reset()})};

;

'use strict';
const opsPlain=typeof plainSystem==='function'?plainSystem:(x=>x),opsDetail=typeof plainDetail==='function'?plainDetail:(x=>x);
let opsData=null,opsTab='plan',opsLoading=false,opsDirty=false,opsEditRevision=null;
const opsPreview=globalThis.OPERATIONS_PREVIEW===true;
const opsTime=ts=>ts?new Date(ts*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
function opsEl(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=String(txt);if(cls)e.className=cls;return e}
function opsEmpty(p,t){p.append(opsEl('div',t,'ops-empty'))}
function opsButton(txt,fn){const b=opsEl('button',txt,'btn small');b.type='button';b.onclick=fn;return b}
function opsNotify(t,bad=false){if(opsPreview){const n=$('ops-preview-notice');if(n)n.textContent=t}else msg(t,bad)}
async function opsNavigate(page,dealer,territory,action){if(opsPreview){opsNotify('离线预览 · 正式版将打开原经营工作台：'+page+'。不会执行外部操作。');return}if(dealer&&data?.dealers.some(d=>d.id===dealer)){selected=dealer;$('dealer-filter').value='';render();if(page==='followups'){$('task-filter').value='selected';renderTasks()}}navigateStudio(page);if(page==='territory'&&territory&&typeof loadTerritory==='function'){await loadTerritory();if(studioPage!==page)return;const z=territoryData?.zones.find(x=>x.id===territory);if(z){territoryHub=z.hub;territoryRadius=null;territoryZoom=1;territorySelect(z.id)}}if(page==='conversations'&&dealer&&typeof loadConversations==='function'){await loadConversations();if(studioPage!==page)return;const threads=conversationData?.threads.filter(t=>t.dealer===dealer)||[];const source=data?.tasks.find(t=>t.id===action?.id)?.source||'';const message=source.startsWith('conversation:')?source.slice(13):null;const t=threads.find(t=>message&&t.messages.some(m=>m.id===message))||threads.find(t=>t.pending.length)||threads[0];if(t){conversationSelected=t.id;renderConversations()}}}

// A single customer story, rendered from the existing read-only dashboard and conversation APIs.
let journeyDealerId=null,journeyThreads=[],journeyMessagesKnown=false;
const journeySkuNames={coping:'泳池压顶石',pavers:'天然石材铺路砖',tiles:'户外石材地砖'};
function journeyMoney(c){return Number.isFinite(c)?'$'+(c/100).toFixed(2):'待确认'}
function journeyProductName(x){return journeySkuNames[x?.id||x?.sku]||x?.name||'商品'}
function journeyOpen(page,dealer,group,action){if(page==='cards'&&dealer){pickDealer(dealer,'cards');return}if(page==='stock'||page==='orders'){navigateStudio(page);return}opsNavigate(page,dealer,group?.territory,action)}
function journeyStory(){const root=$('journey-content'),picker=$('journey-dealer');if(!root||!picker||!data)return;const ds=data.dealers||[],eligible=ds.filter(d=>!d.suppressed);const prior=opsData?.queue?.find(g=>g.dealer&&eligible.some(d=>d.id===g.dealer));if(!eligible.some(d=>d.id===journeyDealerId))journeyDealerId=prior?.dealer||eligible[0]?.id||null;picker.replaceChildren();if(!eligible.length){picker.disabled=true;const e=opsEl('option','暂时没有可联系的经销商');picker.append(e);root.replaceChildren();const b=opsEl('div',undefined,'journey-box');b.append(opsEl('strong','先选准备在本地销售的商品，再建立经销商名单。'),opsEl('p','还没有经销商，不会凭空产生合作。'),opsButton('查看商品与库存',()=>navigateStudio('stock')),opsButton('添加经销商',()=>navigateStudio('partners')));root.append(b);return}picker.disabled=false;for(const d of eligible){const o=opsEl('option',d.name);o.value=d.id;picker.append(o)}picker.value=journeyDealerId;const d=eligible.find(x=>x.id===journeyDealerId),id=d.id;const offers=(data.offers||[]).filter(o=>o.dealer===id).sort((a,b)=>b.created-a.created),published=offers.find(o=>o.state==='published'&&o.expires>Date.now()/1000),offer=published||offers.find(o=>o.state==='draft'),products=(offer?.proposal?.skus||[]).map(sku=>(data.inventory||[]).find(x=>x.id===sku)).filter(Boolean);const intents=(data.intents||[]).filter(i=>i.dealer===id),threads=journeyThreads.filter(t=>t.dealer===id),buyerMessages=threads.flatMap(t=>(t.messages||[]).filter(m=>m.author==='buyer')).sort((a,b)=>b.created-a.created);const tasks=(data.tasks||[]).filter(t=>t.dealer===id&&t.state==='pending'),space=(data.spaces||[]).find(x=>x.dealer===id&&x.state==='active'),orders=(data.orders||[]).filter(x=>x.dealer===id||space&&x.space===space.id).sort((a,b)=>b.created-a.created),order=orders[0],verified=(d.evidence||[]).some(e=>e.verified===1||e.verified===true),group=opsData?.queue?.find(g=>g.dealer===id),next=group?.actions?.[0],contacted=buyerMessages.length>0||intents.length>0;const now=Date.now()/1000;root.replaceChildren();const summary=opsEl('div',undefined,'journey-summary'),left=opsEl('div',undefined,'journey-box'),right=opsEl('div',undefined,'journey-box');left.append(opsEl('strong','可供商品'),opsEl('p',products.length?'这家经销商的邀请中选了这些商品（可售库存与单箱供货价）：':'还没有为这家经销商选定新品。先核对他的业务，再从库存选择。'));for(const x of products){const r=opsEl('div',undefined,'journey-product');r.append(opsEl('span',journeyProductName(x)),opsEl('span',`${x.stock} 箱 · $${x.cost}/箱`));left.append(r)}const links=opsEl('div',undefined,'journey-links');links.append(opsButton(products.length?'查看商品库存':'帮客户选新品',()=>journeyOpen(products.length?'stock':'research',id,group)));if(published){links.append(link('邮件预览','/api/admin/offers/'+published.id+'/preview'),link('合作卡片','/c/'+published.token))}left.append(links);right.append(opsEl('strong','主营品类与客户需求'),opsEl('p',d.name+' · '+d.region));if(d.name==='Gulf Patio')right.append(opsEl('p','演示资料：经营庭院家具及户外生活用品，可以研究是否适合增加石材品类。'));else if(d.name==='Tampa Outdoor Supply')right.append(opsEl('p','演示资料：经营泳池设备及庭院用品，可评估按箱销售泳池压顶石。'));else right.append(opsEl('p',verified?'有已审核的业务资料；仍需确认新品匹配和实际合作意愿。':'尚未确认主营产品和合作能力，先做客户研究。'));right.append(opsEl('p',d.contact&&d.email?'已有登记的联系人与邮箱，仍需确认采购职责。':'尚无完整采购联系人信息。'));if(buyerMessages[0]){right.append(opsEl('small','客户原话'+(d.name.includes('(demo)')?'（模拟）':'')+'：'),opsEl('blockquote',englishQuote(buyerMessages[0].body),'journey-quote'));if(buyerMessages[0].body==='Demo inquiry: can we sell pool coping without stock?')right.append(opsEl('p','他问：我们能不能不囤货，就开始卖泳池压顶石？'))}else if(intents.length){right.append(opsEl('p','客户已主动提交：'+(plainIntentNames[intents[0].payload?.action]||'合作申请')+'。'))}else if(!journeyMessagesKnown)right.append(opsEl('p','消息记录尚未读取，不判断客户是否已回复。'));else right.append(opsEl('p','尚未记录客户主动咨询或申请，不能认定有采购意向。'));right.append(opsButton('查看客户资料',()=>pickDealer(id,'partners')));summary.append(left,right);root.append(summary);
 const steps=opsEl('div',undefined,'journey-steps');const orderLabel=order?({'requested':'订单待审核','reserved':'库存已预留','shipped':'模拟发货','delivered':'模拟签收','cancelled':'订单已取消'}[order.state]||'已有订单记录'):'暂无订单';const mailLabel=published?(published.mail_state==='exported'?'邮件已导出，未证明发送':published.mail_state==='test_sent'?'仅测试投递':'邀请页已发布，邮件未发送'):offer?'邀请草稿待审核':'还没准备邀请';const stepsData=[['核实经营品类',verified?'有审核过的资料':'还要核验主营业务',verified,'partners'],['邀请试销',mailLabel,!!published,'cards'],['客户主动联系',contacted?'已有消息或合作申请':journeyMessagesKnown?'尚无主动联系':'消息待读取',contacted,'conversations'],['开通采购',space?'已开通模拟采购权限':'尚未开通',!!space,'orders'],['首单与代发',orderLabel,order?.state==='delivered','commerce']];let current=stepsData.findIndex(x=>!x[2]);stepsData.forEach(([title,desc,done,page],i)=>{const b=opsEl('button',undefined,'journey-step'+(done?' done':current===i?' current':''));b.type='button';b.append(opsEl('em',String(i+1).padStart(2,'0')+' · '+(done?'已有记录':current===i?'待推进':'查看详情')),opsEl('strong',title),opsEl('small',desc));b.onclick=()=>journeyOpen(page,id,group,page==='conversations'?next:undefined);steps.append(b)});root.append(steps);
 const action=opsEl('div',undefined,'journey-next'),text=opsEl('div');let title=next?opsPlain(next.label):space&&order?.state==='delivered'?'检查收货反馈，了解后续补货需求':space?'查看采购与订单进度':contacted?'查看客户主动提出的需求':published?'核对联系渠道和合作邀请':'确认客户经营品类及新品匹配';const copingAsked=buyerMessages.some(m=>/\bpool coping\b/i.test(m.body)),copingInOffer=products.some(x=>x.id==='coping'),copingInStock=(data.inventory||[]).find(x=>x.id==='coping'&&x.stock>0),productGap=copingAsked&&!copingInOffer&&copingInStock;if(next?.kind==='conversation_review')title=productGap?'客户问泳池压顶石，原邀请还没包含它':'先弄清客户想卖什么、怎样供货';text.append(opsEl('small','接下来做什么'),opsEl('h3',title));if(next?.kind==='conversation_review')text.append(opsEl('p',productGap?`当前演示库存有 ${copingInStock.stock} 箱。先确认客户想卖的规格、收货区域及代发条件，再决定是否调整合作邀请。`:'查看客户原话，确认他实际想经营的品类、配送和供货条件，再准备答复。'));else if(next)text.append(opsEl('p',opsPlain(next.reason)));else text.append(opsEl('p','后续进展将记录在这家经销商的合作档案中。'));if(order?.quote){const q=order.quote;text.append(opsEl('p',`订单样例：${journeyProductName(q)} × ${q.quantity}，商品及配送估算 ${journeyMoney(q.total_cents)}；按经销商填写的零售价估算毛利 ${journeyMoney(q.margin_cents)}。`))}const follow=(data.followups||[]).filter(f=>f.dealer===id&&f.state==='scheduled').sort((a,b)=>a.due-b.due)[0];if(follow)text.append(opsEl('small','下次检查：'+opsTime(follow.due)));action.append(text);const goto=next?.page||(space?'orders':contacted?'conversations':published?'cards':'research'),button=opsEl('button',goto==='conversations'?'查看客户消息与回复':goto==='commerce'?'查看代发和收货':goto==='research'?'查看新品建议':'查看下一步','primary');button.type='button';button.onclick=()=>journeyOpen(goto,id,group,next);action.append(button);root.append(action);root.append(opsEl('p','本地试点：这里展示已有模拟记录。不会自动发送邮件、产生真实订单或发货；请核对未完成事项，避免重复执行。','journey-note'));
}
$('journey-dealer').addEventListener('change',e=>{journeyDealerId=e.target.value;journeyStory()});

async function loadOperations(){if(opsLoading)return;opsLoading=true;try{const n=await api('/api/admin/operations');if(!opsPreview&&(!$('app')||$('app').classList.contains('hidden')))return;opsData=n;journeyMessagesKnown=false;journeyThreads=[];try{const conversations=await api('/api/admin/conversations');journeyThreads=conversations.threads||[];journeyMessagesKnown=true}catch{}renderOperations()}catch(e){opsNotify('日常工作读取失败：'+e.message,true)}finally{opsLoading=false}}
function opsSwitch(tab){opsTab=tab;for(const [key,id] of [['plan','ops-plan-tab'],['queue','ops-queue-tab'],['history','ops-history-tab']])$(id).setAttribute('aria-pressed',String(tab===key));if(opsData)renderOpsList()}
function opsPackage(parent,g,i,history=false){const e=opsEl('article',undefined,'ops-package'),head=opsEl('div',undefined,'ops-package-head'),who=opsEl('div');who.append(opsEl('strong',String(i+1).padStart(2,'0')+'  '+g.name),opsEl('small',(g.dealer?'经销商 · '+g.region:'市场开发')+' · '+g.actions.length+' 项待办'));head.append(who,opsEl('span',g.priority>=89?'需要优先处理':'接下来处理','ops-rank'+(g.priority>=89?' urgent':'')));e.append(head);for(const a of g.actions){const stale=history&&(!a.current||opsData.policy.state==='paused'||opsData.latest?.revision!==opsData.policy.revision),r=opsEl('div',undefined,'ops-action'+(stale?' stale':'')),left=opsEl('div');left.append(opsEl('strong',opsPlain(a.label)),opsEl('p',opsPlain(a.reason)));const det=opsEl('details');det.append(opsEl('summary','查看原因和原始记录'),opsEl('p',opsDetail(a.detail)),...(opsDetail(a.detail)!==a.detail?[opsEl('small','原文：'+a.detail,'muted')]:[]),opsEl('p','到期：'+opsTime(a.due)+' · '+(a.source==='task'?'客户待办':'市场开发待办')));left.append(det);r.append(left);if(stale)r.append(opsEl('small',opsData.policy.state==='paused'?'自动安排已暂停':opsData.latest?.revision!==opsData.policy.revision?'配置已更新':'已变化或已处理','muted'));else r.append(opsButton('去处理',()=>opsNavigate(a.page,g.dealer,g.territory,a)));e.append(r)}parent.append(e)}
function renderOpsList(){const s=opsData,p=$('ops-plan');p.replaceChildren();if(opsTab==='history'){if(!s.history.length)opsEmpty(p,'暂无计划历史。');for(const r of s.history){const e=opsEl('div',undefined,'ops-compact');e.append(opsEl('strong',(r.trigger==='scheduled'?'自动唤醒':'手动安排')+' · '+opsTime(r.created)),opsEl('p','选入 '+r.selected+' / '+r.available+' 个客户或城市 · 容量 '+r.capacity+' · 配置版本 '+r.revision),opsEl('p',r.goal));p.append(e)}return}const ls=opsTab==='queue'?s.queue:s.plan;if(!ls.length){opsEmpty(p,opsTab==='plan'?'还没有待办计划。先添加目标城市和客户，再更新计划。':'目前没有到期的待办。');return}for(const [i,g] of ls.entries())opsPackage(p,g,i,opsTab==='plan');if(opsTab==='queue'&&s.queue_total>ls.length)p.append(opsEl('p','仅显示前 '+ls.length+' 项（按客户或城市），完整数量 '+s.queue_total+'。','ops-note'))}
function renderOperations(){journeyStory();renderTradeHome();const s=opsData,p=s.policy,m=s.metrics;const live=$('ops-live');live.textContent=p.state==='running'?'自动检查待办已开启':'自动安排已暂停';live.classList.toggle('paused',p.state!=='running');$('ops-goal').textContent=opsPlain(p.goal);$('ops-mission-meta').replaceChildren(opsEl('span','每次最多 '+p.capacity+' 个客户或城市'),opsEl('span','每 '+p.interval_minutes+' 分钟检查一次'),opsEl('span','只安排待办，不自动发邮件'));$('ops-next').textContent=p.state==='running'?opsTime(p.next_run):'已暂停';$('ops-run').disabled=p.state!=='running';const k=$('ops-kpis');k.replaceChildren();for(const [label,value,detail] of [['待处理的客户或城市',m.due_packages,'同一客户或城市只计一次'],['主动联系我们的客户',m.explicit_dealers,'按公司计数，不含邮件打开'],['已开通采购权限的经销商',m.active_spaces,'已开通演示采购权限'],['模拟收货的经销商',m.delivered_demo_dealers,'演示订单，不代表实际销售']]){const a=opsEl('div',undefined,'ops-kpi');a.append(opsEl('small',label),opsEl('strong',value),opsEl('span',detail));k.append(a)}$('ops-run-state').textContent=s.latest?'最近计划 · '+opsTime(s.latest.created):'尚无计划';$('ops-run-note').textContent=s.latest?'本次安排 '+s.plan.length+' / '+s.latest.available+' 个客户或城市 · '+(s.latest.trigger==='scheduled'?'系统自动安排':'手动安排')+' · '+(s.latest.revision===p.revision?'使用当前设置':'设置已修改，等待更新')+'。这是待办计划，不代表工作已经完成。':'根据现有客户消息、市场开发及跟进安排整理待办。';renderOpsList();const inbox=$('ops-priority');inbox.replaceChildren();$('ops-priority-count').textContent=m.priority_packages+' 项（按客户或城市）';const urgent=s.queue.filter(g=>g.priority>=89);if(!urgent.length)opsEmpty(inbox,'暂时没有需要优先处理的事项。');for(const g of urgent.slice(0,5)){const a=g.actions[0],e=opsEl('div',undefined,'ops-compact');e.append(opsEl('strong',g.name),opsEl('p',opsPlain(a.label)),opsButton('去处理',()=>opsNavigate(a.page,g.dealer,g.territory,a)));inbox.append(e)}const z=$('ops-zones');z.replaceChildren();if(!s.zones.length)opsEmpty(z,'尚无区域规划，可进入经营地图创建。');for(const t of s.zones.slice(0,12)){const e=opsEl('div',undefined,'ops-zone'),n=opsEl('div'),meter=opsEl('div',undefined,'ops-zone-meter'),bar=opsEl('span');bar.style.width=Math.min(100,t.active_count/t.goal*100)+'%';meter.append(bar);n.append(opsEl('strong',t.name),opsEl('small',(t.state==='paused'?'已暂停':t.inside?'计划开发范围内':'超出计划开发范围')+' · '+t.candidate_count+' 家潜在客户'));const count=opsEl('div');count.append(opsEl('strong',t.active_count+' / '+t.goal),opsEl('small','合作家数 / 目标'));e.append(n,meter,count);z.append(e)}if(s.zones.length>12)z.append(opsEl('p','显示前12个城市，更多请查看市场地图。','ops-note'));const up=$('ops-upcoming');up.replaceChildren();if(!s.upcoming.length)opsEmpty(up,'没有已安排的跟进。');for(const f of s.upcoming.slice(0,5)){const e=opsEl('div',undefined,'ops-compact');e.append(opsEl('strong',f.name),opsEl('p',opsTime(f.due)+' · 到期检查'),opsButton('查看跟进',()=>opsNavigate('followups',f.dealer)));up.append(e)}const ev=$('ops-events');ev.replaceChildren();if(!s.events.length)opsEmpty(ev,'还没有业务记录。');for(const a of s.events.slice(0,8)){const e=opsEl('div',undefined,'ops-event'),v=opsEl('div');v.append(opsEl('strong',opsPlain(a.label)),opsEl('time',opsTime(a.created)));e.append(opsEl('i'),v);ev.append(e)}if(!opsDirty){$('ops-goal-input').value=p.goal;$('ops-capacity').value=p.capacity;$('ops-interval').value=p.interval_minutes;$('ops-policy-state').value=p.state}}
for(const [key,id] of [['plan','ops-plan-tab'],['queue','ops-queue-tab'],['history','ops-history-tab']])$(id).onclick=()=>opsSwitch(key);
$('ops-refresh').onclick=()=>loadOperations();$('ops-run').onclick=async()=>{if(opsPreview){opsNotify('离线交互预览 · 经营计划由样例真实规则运行生成。在线本地演示可重新生成。');return}await act(async()=>{opsData=await post('operations/run',{confirm:true});renderOperations();opsSwitch('plan');msg('经营计划已生成，没有执行外部操作。')})};
$('ops-config-form').addEventListener('input',()=>{if(!opsDirty)opsEditRevision=opsData?.policy.revision;opsDirty=true});$('ops-config-form').addEventListener('submit',e=>{e.preventDefault();if(!opsData)return;if(opsPreview){opsNotify('离线预览 · 不保存设置。');return}act(async()=>{await post('operations/settings',{goal:$('ops-goal-input').value,capacity:Number($('ops-capacity').value),interval_minutes:Number($('ops-interval').value),state:$('ops-policy-state').value,revision:opsEditRevision??opsData.policy.revision});opsDirty=false;opsEditRevision=null;await loadOperations();msg('配置已保存。暂停不会取消原始客户跟进。')})});
if(opsPreview){for(const b of document.querySelectorAll('[data-go]'))b.onclick=()=>opsNavigate(b.dataset.go);loadOperations()}else{setInterval(()=>{if(typeof studioPage!=='undefined'&&studioPage==='operations'&&!document.hidden&&!busy&&!$('app').classList.contains('hidden')&&!opsDirty)loadOperations()},15000)}

// V2 frontend only. Business stages are a projection of existing records,
// never a second task system or an assumption that an email was sent.
let tradeFilter='all',tradeQuery='';
const tradeStages=[['prospect','待了解'],['invite','合作邀请'],['talk','正在沟通'],['active','可以采购'],['order','订单与代发']];
function tradeStatus(d){
  const offers=(data.offers||[]).filter(x=>x.dealer===d.id),offer=offers.find(x=>x.state==='published'&&x.expires>Date.now()/1000),draft=offers.find(x=>x.state==='draft'),
    messages=journeyThreads.filter(x=>x.dealer===d.id).flatMap(x=>(x.messages||[]).filter(m=>m.author==='buyer')).sort((a,b)=>b.created-a.created),
    intents=(data.intents||[]).filter(x=>x.dealer===d.id),space=(data.spaces||[]).find(x=>x.dealer===d.id&&x.state==='active'),
    orders=(data.orders||[]).filter(x=>x.dealer===d.id&&x.state!=='cancelled').sort((a,b)=>b.created-a.created),order=orders[0],verified=(d.evidence||[]).some(e=>e.verified===1||e.verified===true),group=opsData?.queue?.find(g=>g.dealer===d.id);
  let stage='prospect',status=verified?'已有客户资料，待准备邀请':'还要核实经营品类',desc=verified?'主营业务已有审核记录，尚未确认采购意向。':'需要确认主营品类、销售对象和合作负责人。',page='research';
  if(draft||offer){stage='invite';status=offer?'邀请页已发布':'邀请草稿待确认';desc=offer?'发布页面不代表邮件已经送达。':'需要确认商品与合作条件。';page='cards';}
  if(messages.length||intents.length){stage='talk';status=messages.length?'客户有主动消息':'客户提交合作申请';desc=messages[0]?.body||'已收到明确的合作申请，待处理。';page=messages.length?'conversations':'followups';}
  if(space){stage='active';status='已开通模拟采购';desc='已记录采购权限，尚不代表真实交易。';page='orders';}
  if(order){stage='order';status=({requested:'订单待审核',reserved:'已预留库存',shipped:'模拟发货',delivered:'模拟签收'})[order.state]||'已有订单记录';desc=order.quote?`${journeyProductName(order.quote)} × ${order.quote.quantity} · ${journeyMoney(order.quote.total_cents)}（演示）`:'有订单记录，金额待核对。';page='commerce';}
  if(!journeyMessagesKnown&&stage!=='active'&&stage!=='order'&&!intents.length)desc+=' 消息尚未读取。';
  return {d,stage,status,desc,page,group,offer:offer||draft,order};
}
function tradeSelect(id,scroll=false){journeyDealerId=id;journeyStory();renderTradeHome();if(scroll&&matchMedia('(max-width:900px)').matches)$('business-journey').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
function tradeButton(text,fn,cls='btn small'){const b=opsEl('button',text,cls);b.type='button';b.onclick=fn;return b}
function tradeMoney(n){return Number.isFinite(Number(n))&&n!==null&&n!==''?'$'+Number(n).toFixed(2):'待确认'}
function renderTradeHome(){
 if(!data||!$('trade-home'))return;
 const items=(data.dealers||[]).filter(d=>!d.suppressed).map(tradeStatus),stock=$('trade-stock-grid');stock.replaceChildren();
 const goods=(data.inventory||[]).filter(x=>Number(x.stock)>0);for(const x of goods.slice(0,6)){const tile=opsEl('article',undefined,'trade-product'),copy=opsEl('div');copy.append(opsEl('strong',journeyProductName(x)),opsEl('small',x.name),opsEl('p',`${x.stock} ${x.unit==='case'||String(x.unit).startsWith('case')?'箱':x.unit||'单位'}可售 · ${tradeMoney(x.cost)} / ${String(x.unit||'').startsWith('case')?'箱':'单位'}`));copy.prepend(opsEl('span','SKU: '+String(x.id).toUpperCase(),'trade-sku'));tile.append(copy);stock.append(tile)}if(!goods.length)stock.append(opsEl('p','暂时没有可售商品。先到商品与库存确认供货能力。','trade-empty'));
 if(goods.length>6)stock.append(tradeButton(`查看全部 ${goods.length} 种商品`,()=>navigateStudio('stock')));
 const stageRoot=$('trade-stages');stageRoot.replaceChildren();for(const [id,title] of [['all','全部经销商'],...tradeStages]){const n=id==='all'?items.length:items.filter(x=>x.stage===id).length;const b=tradeButton('',()=>{tradeFilter=id;renderTradeHome();const active=$('trade-stages').querySelector('[aria-pressed=true]');if(active)active.focus({preventScroll:true})},'trade-stage');b.setAttribute('aria-pressed',String(tradeFilter===id));b.append(opsEl('span',title),opsEl('strong',n));stageRoot.append(b)}
 const filtered=items.filter(x=>(tradeFilter==='all'||x.stage===tradeFilter)&&(!tradeQuery||`${x.d.name} ${x.d.region}`.toLowerCase().includes(tradeQuery.toLowerCase()))).sort((a,b)=>(b.group?.priority||0)-(a.group?.priority||0));
 const detail=$('business-journey'),blank=$('trade-no-selection');if(filtered.length&&!filtered.some(x=>x.d.id===journeyDealerId)){journeyDealerId=filtered[0].d.id;journeyStory()}
 detail.classList.toggle('hidden',!filtered.length&&items.length>0);blank.classList.toggle('hidden',!!filtered.length||!items.length);
 $('trade-list-count').textContent=`${filtered.length} 家`;const list=$('trade-list');list.replaceChildren();if(!filtered.length)list.append(opsEl('p','这个阶段没有符合条件的经销商。','trade-empty'));
 for(const x of filtered){const b=tradeButton('',()=>showStory(x.d.id),'trade-dealer-row');b.setAttribute('aria-pressed',String(journeyDealerId===x.d.id));b.dataset.dealer=x.d.id;const avatar=opsEl('span',x.d.name.slice(0,1).toUpperCase(),'trade-avatar');const content=opsEl('span',undefined,'trade-dealer-copy');content.append(opsEl('strong',x.d.name),opsEl('small',x.d.region),opsEl('span',x.status,'trade-state '+x.stage));b.append(avatar,content);list.append(b);} paintBrief(items,filtered,goods);
}
$('trade-search')?.addEventListener('input',e=>{tradeQuery=e.target.value.trim();renderTradeHome()});
$('journey-dealer')?.addEventListener('change',()=>{tradeFilter='all';tradeQuery='';$('trade-search').value='';renderTradeHome()});

;


// Complement the supplier workspace without changing data-page IDs.
const esc=Demo.escape,clean=s=>String(s||'').replace(' (demo)',''),one=(q,el=document)=>el.querySelector(q)
const home=one('[data-page="operations"]'),sidebar=one('.sidebar'),header=one('.workspace-top')
const displayedName=id=>clean(data?.dealers.find(d=>d.id===id)?.name)
const openPage=p=>{closeLayer();navigateStudio(p)}
let closeHook=()=>{}
const layer=document.createElement('dialog')
layer.id='review-layer'
document.body.append(layer)
function closeLayer(){if(layer.open)layer.close();closeHook();closeHook=()=>{}}
function panel(title,body,cls='',subtitle=''){
 closeLayer();layer.className=cls
 layer.innerHTML='<header class="modal-head"><div><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div><button type="button" class="icon-btn" aria-label="关闭" id="preview-close">'+icon('close',21)+'</button></header><div class="modal-body">'+body+'</div>'
 $('preview-close').onclick=closeLayer;layer.showModal();one('.modal-body',layer).scrollTop=0
}
layer.oncancel=e=>{e.preventDefault();closeLayer()}
layer.addEventListener('click',e=>{if(e.target===layer){const r=layer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeLayer()}})
const action=(s,fn,c='text-action')=>{const b=node('button',s,c);b.type='button';b.onclick=fn;return b}
const dateStr=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date())
for(const b of sidebar.querySelectorAll('[data-nav]'))one('span',b).innerHTML=icon(b.dataset.nav)
one('.space-select').remove()
one('.sidebar-foot').prepend(one('[data-nav=system]'))
one('.sidebar nav .nav-label:last-child')?.remove()
one('.runtime').remove()
$('logout').textContent='退出演示'
$('logout').onclick=()=>{panel('退出演示','<p>本机的经营项目与演示记录会保留。</p><button id="exit-review" class="primary">确认退出</button>');$('exit-review').onclick=()=>{closeLayer();loginState(false)}}
const login=one('.login-content')
login.innerHTML='<h2>接班人 · 商业智能体 AI</h2><p>私密演示，仅使用此浏览器内的样例记录。</p><button id="enter" class="primary">进入经营空间</button>'
$('enter').onclick=()=>{loginState(true);navigateStudio('operations')}
const profile=action('',()=>projectMenu(),'space-profile')
one('.sidebar-foot').append(profile)
function profileLabel(){
 const name=Demo.state.project?.company||'示例石材公司'
 profile.innerHTML='<span class="company-icon">'+icon('building')+'</span><span><strong>'+esc(name)+'</strong><small>企业负责人</small></span>'+icon('more',19)
}
profileLabel()
const topTools=one('.toolbar',header)
one('div',header).insertAdjacentHTML('afterbegin','<button class="icon-btn collapse" aria-label="收起或展开侧栏">'+icon('panel')+'</button><i class="divider"></i>')
one('.collapse').onclick=()=>document.body.classList.toggle('folded')
topTools.innerHTML='<button id="mode-info" class="mode-flag"><i></i>演示模式</button><i class="divider"></i><a class="portal-link" href="/dealer.html" target="_blank" rel="noopener">'+icon('earth',17)+'经销商端</a><button id="alerts" aria-label="待处理消息" class="icon-btn">'+icon('bell',20)+'</button>'
$('mode-info').onclick=projectMenu
$('alerts').onclick=notifications
one('.ops-heading').innerHTML='<div class="heading-title"><h1>我的生意</h1><span>'+dateStr+'</span></div><div class="heading-actions"><button class="ai-state" id="state-show"></button><button class="primary" id="start-project">'+icon('add',17)+'新建经营项目</button></div>'
$('start-project').onclick=()=>wizard({})
$('state-show').onclick=()=>workLog()
const hero=one('.trade-intro')
hero.className='casework'
hero.setAttribute('aria-label','优先合作与区域进展')
hero.innerHTML='<article id="trade-focus"></article><aside id="market-lens" aria-label="坦帕湾市场示意图"></aside>'
const stocks=one('.trade-stock'),deals=one('.trade-dealers')
stocks.classList.add('sheet');deals.classList.add('sheet')
one('.trade-section-head',stocks).innerHTML='<div><h2 id="trade-stock-title">可售商品</h2><span class="location">'+icon('warehouse',15)+'坦帕海外仓</span></div><button id="all-stock" class="text-action">管理库存</button>'
$('all-stock').onclick=()=>navigateStudio('stock')
$('trade-stock-grid').insertAdjacentHTML('beforebegin','<div class="stock-label"><span>商品 / SKU</span><span>可售库存</span><span>经销价 / 箱</span></div>')
stocks.insertAdjacentHTML('afterend','<section class="sheet activity"><div class="trade-section-head"><h2>经营动态</h2><button class="text-action" id="more-activity">全部记录</button></div><div id="event-list"></div></section>')
$('more-activity').onclick=()=>workLog(true)
const search=$('trade-search')
one('.trade-section-head',deals).innerHTML='<h2 id="trade-dealer-title">经销商合作进展</h2><div class="deal-tools"><label class="company-query">'+icon('search',16)+'</label><button class="text-action" id="all-partners">全部经销商</button></div>'
search.setAttribute('aria-label','搜索经销商');one('.company-query').append(search)
$('all-partners').onclick=()=>navigateStudio('partners')
one('.trade-list-head').hidden=true
$('trade-list').insertAdjacentHTML('beforebegin','<div class="company-head"><span>经销商</span><span>所在城市</span><span>合作阶段</span><span>最新进展</span><span></span></div>')
const detailSlot=one('.trade-detail-slot'),story=$('business-journey')
story.hidden=true
$('business-journey-title').textContent='合作记录与下一步'
one('.journey-head p').textContent='查看选品依据、客户原话与采购进度'

const toolbar=node('div',undefined,'toolbar')
toolbar.innerHTML='<span class="ops-live" id="ops-live"></span><button class="btn" id="ops-refresh">刷新记录</button><button class="btn" id="ops-run">更新跟进计划</button>'
$('trade-work-details').insertBefore(toolbar,one('.ops-mission'))
$('ops-refresh').onclick=()=>act(async()=>{await refresh();msg('已读取最新演示记录。')})
$('ops-run').onclick=()=>act(async()=>{await post('operations/run',{confirm:true});await refresh();opsSwitch('plan');msg('已更新本机计划，没有对外联系。')})
$('trade-work-details').ontoggle=()=>one('.trade-expand').textContent=$('trade-work-details').open?'收起':'展开'
function workLog(history=false){
 closeLayer();if(studioPage!=='operations')navigateStudio('operations')
 $('trade-work-details').open=true
 requestAnimationFrame(()=>$('trade-work-details').scrollIntoView({block:'start'}))
 if(history)showEvents()
}
function projectMenu(){
 const p=Demo.state.project
 panel('经营空间','<div class="intro-note">'+icon('building',23)+'<div><strong>'+esc(p?.company||'示例石材公司')+'</strong><p>'+(p?'当前经营目标 · '+esc(p.goal):'坦帕海外仓 · 当地经销商开发')+'</p></div></div><p class="explain">演示中的客户、商品、报价与订单均为样例。修改只保存在当前浏览器。不会发送邮件、执行付款、自动联系客户或调用真实仓库。</p><div class="menu-list"><button id="setup">'+icon('edit')+(p?'查看项目与经营授权':'首次使用 · 介绍你的生意')+'</button><button id="sync">'+icon('reload')+'刷新经营记录</button><button id="settings">'+icon('system')+'系统设置与审计</button><button id="clear">重置演示数据</button><button id="leave">退出演示</button></div>')
 $('setup').onclick=()=>wizard(p||{});if(p)$('setup').after(action('切换经营项目',listProjects))
 $('sync').onclick=async()=>{closeLayer();await refresh();navigateStudio(studioPage);msg('已读取本机最新记录。')}
 $('settings').onclick=()=>openPage('system')
 $('clear').onclick=()=>{panel('重置演示数据','<p>将清除这台设备上保存的项目资料和操作记录，恢复原始演示样例。</p><button class="primary" id="reset-all">确认重置</button>');$('reset-all').onclick=Demo.reset}
 $('leave').onclick=$('logout').onclick
}
function wizard(base){
 let p={...base},step=0
 const fields=[
 [['company','你的企业叫什么？','公司名称'],['products','你们主要做哪些产品？','描述商品、应用场景与供货优势']],
 [['warehouse','货在哪里？当地有多少库存？','写下仓库城市、配送范围和现有数量'],['sale','哪些商品可以马上供货？','写下商品、规格、经销价和可售数量']],
 [['market','希望在哪些地方找到什么样的合作伙伴？','国家、城市、客户类型'],['terms','经销商可以怎样与你合作？','例如按箱起订、样品政策、中性代发条件'],['goal','你想实现什么经营目标？','例如让首家本地门店完成试单']]
 ]
 function render(){
  const body=step<3?fields[step].map(([key,label,ph])=>'<label class="form-label">'+label+(key==='company'?'<input name="company" maxlength="55" required placeholder="公司名称" value="'+esc(p.company)+'">':'<textarea required maxlength="'+(key==='goal'?160:800)+'" name="'+key+'" placeholder="'+ph+'">'+esc(p[key])+'</textarea>')+'</label>').join(''):'<div class="summary-list">'+fields.flat().map(([key,label])=>'<div><small>'+label+'</small><p>'+esc(p[key])+'</p></div>').join('')+'</div><label class="check-me"><input type="checkbox" name="allow" '+(p.allow?'checked':'')+'>允许按目标整理客户资料、核对库存和起草合作邀请</label><label class="check-me"><input type="checkbox" name="schedule" '+(p.schedule?'checked':'')+'>允许在授权范围内安排内部跟进提醒</label><p class="explain">发送邀请、改价、开通采购和发货都要你确认。演示仅在本机保存项目和授权，不会后台运行。库存与经销商仍沿用示例数据。</p>'
  panel(['先介绍一下你的生意','告诉我有哪些货','你想和谁做生意？','确认目标与经营授权'][step],'<div class="steps">'+[0,1,2,3].map(i=>'<i class="'+(i<=step?'done':'')+'"></i>').join('')+'</div><form id="onboard">'+body+'<div class="form-foot">'+(step?'<button type="button" class="btn" id="prev">上一步</button>':'<button class="btn" type="button" id="fill">填入示例</button>')+'<button class="primary">'+(step===3?'启动演示项目':'继续')+'</button></div></form>','wizard', '第 '+(step+1)+' 步，共 4 步 · 用平常介绍业务的方式填写即可')
  const form=$('onboard')
  const values=()=>{for(const [k,v] of new FormData(form))p[k]=v.trim();if(step===3){p.allow=form.elements.allow.checked;p.schedule=form.elements.schedule.checked}}
  if(!step)$('fill').onclick=()=>{p={company:'示例石材公司',products:'泳池压顶石、庭院铺路砖和户外地砖',warehouse:'美国坦帕仓，计划开发半径 100 公里。配送按邮编确认。',sale:Demo.data.inventory.map(x=>journeyProductName(x)+' '+x.stock+' 箱，$'+x.cost+'/箱').join('，'),market:'美国佛州坦帕湾的泳池用品商和庭院零售商',terms:'一箱起订，审核后提供中性代发，样品按需确认。',goal:'在坦帕湾找到愿意按箱试销泳池压顶石的经销商',allow:true,schedule:true};render()}
  else $('prev').onclick=()=>{values();step--;render()}
  form.onsubmit=async e=>{
   e.preventDefault();values()
   if(step<3){for(const [key] of fields[step])if(!p[key]){form.elements[key].value='';form.elements[key].reportValidity();return}step++;render();return}
   projectSwitch(p);openPage('territory');await refresh();msg('已保存经营项目。可在生意地图选择具体国家和地区。')
  }
 }
 render()
}
function pendingTrial(){
 const g=data.dealers.find(d=>Demo.threads.some(t=>t.dealer===d.id&&t.pending.includes('ops-ui-message-1')))
 return g&&!g.suppressed&&!Demo.approved(g.id)&&!data.offers.some(o=>o.dealer===g.id&&o.state==='published'&&o.proposal.skus.includes('coping'))&&Demo.threads.some(t=>t.dealer===g.id&&t.available&&t.pending.includes('ops-ui-message-1'))&&!Demo.state.decisions[g.id]?g:null
}
function notices(){
 const list=[],g=pendingTrial()
 if(g)list.push(['确认是否向 '+clean(g.name)+' 开放试销',()=>{closeLayer();navigateStudio('operations');selectCase('trial') }])
 for(const t of Demo.threads.filter(t=>t.available&&t.pending.length&&t.dealer!==g?.id))list.push([clean(t.name)+' · 有客户消息待答复',()=>messages(t.dealer)])
 for(const o of data.orders.filter(o=>['requested','reserved','shipped'].includes(o.state)))list.push([displayedName(o.dealer)+' · '+states[o.state],()=>openPage(o.fulfillment_mode?'commerce':'orders')])
 for(const i of data.intents.filter(i=>!i.reviewed&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))))list.push([displayedName(i.dealer)+' · '+(plainIntentNames[i.payload.action]||'合作申请'),()=>showStory(i.dealer)])
 return list
}
function notifications(){
 const list=notices()
 panel('需要你决定','<div class="menu-list" id="todo-list"></div><p class="explain">这里只展示需要核对的客户申请、消息和订单。</p>')
 if(!list.length)$('todo-list').textContent='暂时没有需要决定的事项。'
 list.forEach(([name,fn])=>$('todo-list').append(action(name,fn)))
}
function messages(id){closeLayer();conversationSelected=Demo.threads.find(t=>t.dealer===id&&t.pending.length)?.id||Demo.threads.find(t=>t.dealer===id)?.id;navigateStudio('conversations')}
const findStock=id=>data.inventory.find(p=>p.id===id)
function timeline(){
 const events=Demo.state.events.map(e=>['check',e.label,e.dealer?displayedName(e.dealer):'本机演示记录',()=>e.dealer?showStory(e.dealer):openPage('overview')])
 const gulf=data.dealers.find(d=>d.name.startsWith('Gulf Patio')),tampa=data.dealers.find(d=>d.name.startsWith('Tampa Outdoor Supply')),count=Demo.map.zones.filter(z=>z.inside&&z.state==='running').length
 return events.concat([
 ['conversations','Gulf Patio 发来合作咨询','希望零库存销售泳池压顶石',()=>messages(gulf.id)],
 ['commerce','Tampa Outdoor Supply 已签收','泳池压顶石 · 1 箱 · 模拟订单',()=>showStory(tampa.id)],
 ['territory','已梳理坦帕仓周边市场',count+' 座城市在计划开发范围内',()=>openPage('territory')],
 ['cards','已准备两份专属合作邀请','邀请页已生成，邮件未发送',()=>openPage('cards')]])
}
function feedItem([type,title,info,fn]){
 const b=action('',fn,'event')
 b.innerHTML='<span class="event-icon '+type+'">'+icon(type,18)+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(info)+'</small></span>'
 return b
}
function showEvents(){
 panel('经营动态','<div id="history-list"></div><button class="btn" id="plan-link">查看 AI 工作安排</button>','', '按最新记录排序 · 仅展示本机演示进展')
 $('history-list').append(...timeline().map(feedItem));$('plan-link').onclick=()=>workLog()
}
function paintBrief(items,filtered,goods){
 const count=notices().length
 $('alerts').classList.toggle('unseen',!!count)
 narrative()
 $('state-show').innerHTML=icon('sparkle',16)+'经营计划'
 paintCase(items,goods)
 $('event-list').replaceChildren(...timeline().slice(0,3).map(feedItem))
 const max=Math.max(...goods.map(p=>p.stock))
 const grid=$('trade-stock-grid')
 for(const [n,b] of Array.from(grid.querySelectorAll('.trade-product')).entries()){
  const x=goods[n],name=journeyProductName(x)
  b.innerHTML='<span><strong>'+esc(name)+'</strong><small>'+esc(x.id.toUpperCase())+'</small></span><span class="avail"><strong>'+x.stock+' <small>箱</small></strong><span class="scale"><i style="width:'+x.stock/max*100+'%"></i></span></span><strong>$'+x.cost.toFixed(2)+'</strong>'
  b.tabIndex=0;b.setAttribute('role','button');b.onclick=()=>stockPanel(x);b.onkeydown=e=>{if(e.key==='Enter')b.click()}
 }
 ledgerRows(items,filtered,goods)
 if(!story.hidden&&layer.classList.contains('story-layer'))extendStory()
 if(Demo.state.project){
  let p=$('goal-strip')
  if(!p){p=action('',projectMenu,'goal-strip');p.id='goal-strip';hero.before(p)}
  p.textContent='经营目标 · '+Demo.state.project.goal+'　/　坦帕样例数据'
 }
}
function stockPanel(p){
 panel(journeyProductName(p),'<p class="explain">'+esc(p.name)+' · '+esc(p.id.toUpperCase())+'</p><div class="summary-list"><div>包装　'+(p.id==='coping'?'4 件 / 箱':'按箱供货，件数待核验')+'</div><div>可售　'+p.stock+' 箱</div><div>经销价　$'+p.cost.toFixed(2)+' / 箱</div><div>配送　基础运费 $'+Demo.state.db['/api/admin/commerce'].warehouse.shipping.base_per_order+'，每箱加 $'+p.shipping_per_unit+'</div></div><p>尚未提供尺寸、表面处理和实拍图，报价前请核对。</p><button id="manage-one" class="primary">管理库存</button>','', '坦帕海外仓 · 演示商品')
 $('manage-one').onclick=()=>openPage('stock')
}
function showStory(id){
 closeLayer()
 if(!data.dealers.find(d=>d.id===id&&!d.suppressed)){pickDealer(id);msg('该客户已退订，邀请已停止。');return}journeyThreads=Demo.threads;journeyMessagesKnown=true;opsData=Demo.ops
 journeyDealerId=id;journeyStory()
 panel(displayedName(id),'<div id="story-place"></div>','story-layer',data.dealers.find(x=>x.id===id).region+'  ·  经销商合作记录')
 story.hidden=false;story.classList.remove('hidden');$('story-place').append(story)
 closeHook=()=>{story.hidden=true;detailSlot.append(story)}
 extendStory()
}
function extendStory(){
 const id=journeyDealerId,d=data.dealers.find(d=>d.id===id)
 if(!d)return
 const s=Demo.approved(id),inbox=data.intents.filter(i=>i.dealer===id),log=node('section',undefined,'record-log')
 $('extra-log')?.remove()
 log.id='extra-log'
 log.innerHTML='<h3>采购联系人与合作记录</h3><p>'+esc([(d.contact==='Category buyer (fictional)'?'品类采购（演示）':d.contact)||'采购负责人待补充',d.email,s?'采购已开通（演示）':d.verified?'采购身份已核验（演示）':'采购身份待核验'].filter(Boolean).join(' · '))+'</p>'
 for(const r of inbox)log.append(node('p',(plainIntentNames[r.payload.action]||r.payload.action)+' · '+r.quote.name+' × '+r.quote.quantity+' · '+(r.quote.total_cents===null?'运费待确认':journeyMoney(r.quote.total_cents))+' · '+(r.reviewed?'已答复 '+r.reviewed:((s&&r.payload.action==='activation')?'已开通':'待复核'))))
 for(const o of data.orders.filter(o=>o.dealer===id))log.append(node('p',states[o.state]+' · '+o.quote.name+' × '+o.quote.quantity+' · '+journeyMoney(o.quote.total_cents)))
 const t=Demo.threads.filter(t=>t.dealer===id&&t.messages.length)
 const follow=data.followups.filter(f=>f.dealer===id&&f.state==='scheduled')
 for(const f of follow)log.append(node('p','跟进安排 · '+localDate(f.due)+' · '+(f.kind==='manual_review'?f.detail:followKind[f.kind]||'客户复核')))
 for(const f of data.tasks.filter(t=>t.dealer===id&&t.note))log.append(node('p','处理结果 · '+f.note))
 const active=activeCases().find(a=>a.dealer===id)
 const plan=one('.journey-next h3',story)
 if(plan&&active?.o)plan.textContent=orderContext(active.o)
 else if(plan&&active?.i)plan.textContent=inquiryHint(active.i)
 else if(plan&&!active&&inbox[0]?.reviewed&&!s)plan.textContent='已答复客户，等待确认采购数量及交付条件'
 else if(plan&&!active&&!s&&Demo.state.decisions[id]==='trial')plan.textContent='已开放试销，等待客户提供邮编和首单数量'
 if(t.length){
  const thread=node('details'),list=t.flatMap(t=>t.messages)
  thread.append(node('summary','全部客户消息与答复（'+list.length+'）'))
  for(const m of list)thread.append(node('p',({buyer:'客户',supplier:'供货方',assistant:'演示助手'})[m.author]+' · '+englishQuote(m.body)))
  log.append(thread)
 }
 const row=node('div',undefined,'toolbar')
 if(s)row.append(action('进入采购空间',()=>portal(s.token,true),'primary small'))
 else row.append(action('核验并开通采购',()=>confirmSpace(d),'primary small'))
 if(t.length)row.append(action(t.some(a=>a.pending.length)?'回复客户':'查看对话',()=>messages(id),'btn small'))
 if(inbox.length)row.append(action(inbox.some(a=>!a.reviewed&&!(s&&a.payload.action==='activation'))?'处理客户申请':'查看申请记录',()=>{closeLayer();pickDealer(id,'followups');$('task-filter').value='selected';renderTasks()},'btn small'))
 if(pendingTrial()?.id===id)row.append(action('查看试销建议',()=>{closeLayer();navigateStudio('operations');selectCase('trial')},'btn small'))
 log.append(row);$('journey-content').append(log)
 layer.querySelector('h2').textContent=displayedName(id)
 const sub=one('.modal-head p',layer)
 if(sub)sub.textContent=d.region+' · 经销商合作记录'
 if(active){
  const step=one('.journey-next button',story)
  if(step){
   step.textContent=active.o?'处理这笔订单':active.i?'处理申请':active.type==='trial'?'核对试销条件':'回复这条消息'
   step.onclick=()=>{closeLayer();navigateStudio('operations');selectCase(active.id)}
  }
 }
 const note=one('.journey-note',story)
 if(note)note.textContent='本机演示 · 邀请、消息与订单均为样例，未向外部发送。'
}
story.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#extra-log')&&layer.open)closeLayer()},true)
function confirmSpace(d){
 panel('开通数字经营空间','<p>'+esc(clean(d.name))+' 将可以获取经销价格、销售资料，申请采购和中性代发。</p><label class="check-me"><input type="checkbox" id="v-identity">模拟核验企业身份与采购授权</label><label class="check-me"><input type="checkbox" id="v-terms">模拟确认经销价、配送及客户保护条款</label><div class="form-foot"><button class="btn" id="back-story">返回档案</button><button class="primary" disabled id="activate">确认开通</button></div>','', '仅本机演示，不授予任何真实权限')
 for(const e of layer.querySelectorAll('input'))e.onchange=()=>{$('activate').disabled=!$('v-identity').checked||!$('v-terms').checked}
 $('back-story').onclick=()=>showStory(d.id)
 $('activate').onclick=async()=>{const s=await post('dealers/'+d.id+'/activate',{identity_verified:true,terms_approved:true});await refresh();portal(s.token,true)}
}
function portal(token,space=false,sku=''){
 const url='/dealer.html?'+(space?'space':'offer')+'='+encodeURIComponent(token)+'&sku='+encodeURIComponent(sku)
 panel(space?'数字经营空间':'经销商合作卡片','<iframe title="Dealer Direct" src="'+url+'"></iframe>','portal-modal','Dealer Direct · 英文演示')
 one('.modal-head',layer).insertBefore(Object.assign(document.createElement('a'),{className:'btn small',href:url,target:'_blank',rel:'noopener',textContent:'独立打开'}),$('preview-close'))
 closeHook=()=>{one('iframe',layer)?.remove();refresh().then(()=>{if(studioPage==='conversations')loadConversations();if(studioPage==='commerce')loadCommerce()})}
}
function mailPreview(id){
 const o=data.offers.find(x=>x.id===id)
 if(!o)return
 panel('英文合作邀请','<iframe title="邮件预览" sandbox="allow-scripts"></iframe>','portal-modal mail-modal',displayedName(o.dealer)+' · 尚未发出')
 const frame=one('iframe',layer)
 frame.srcdoc=Demo.mail(o).replace('</body>',"<script>document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();parent.postMessage({type:a.dataset.optout?'optout':'card',sku:a.dataset.previewSku},'*')})<\/script></body>")
 const onmessage=e=>{if(e.source!==frame.contentWindow)return;if(e.data?.type==='card')portal(o.token,false,e.data.sku);if(e.data?.type==='optout')panel('停止邀请','<p>这是供应商的邮件预览。经销商可以在合作卡片底部确认退订。</p>')}
 addEventListener('message',onmessage);closeHook=()=>removeEventListener('message',onmessage)
}
function mailEditor(id){
 const o=data.offers.find(x=>x.id===id),d=data.dealers.find(x=>x.id===o.dealer)
 panel('编辑英文合作邀请','<form id="edit-mail"><p class="explain">收件方　'+esc(clean(d.name))+' · '+esc(d.email||'邮箱待核验')+'</p><label class="form-label">邮件主题<input name="subject" value="'+esc(o.subject)+'" required maxlength="180"></label><label class="form-label">合作标题<input name="headline" value="'+esc(o.proposal.headline)+'" required maxlength="180"></label><label class="form-label">结合客户品类介绍新机会<textarea name="copy" maxlength="1500" required>'+esc(o.proposal.rationale)+'</textarea></label><strong>邀请中的商品</strong>'+data.inventory.map(x=>'<label class="check-me"><input type="checkbox" name="sku" value="'+esc(x.id)+'" '+(o.proposal.skus.includes(x.id)?'checked':'')+'>'+esc(x.name)+' · '+x.stock+' 箱</label>').join('')+'<p class="explain" id="mail-warning">修改只影响本机演示邮件和合作卡片。</p><div class="form-foot"><button type="button" class="btn" id="to-story">合作档案</button><button class="primary">保存并预览</button></div></form>','wizard','Agentive Mail · '+clean(d.name))
 $('to-story').onclick=()=>showStory(d.id)
 $('edit-mail').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);const skus=f.getAll('sku')
  if(!skus.length||!f.get('subject').trim()||!f.get('headline').trim()||!f.get('copy').trim()){$('mail-warning').textContent='请完善邮件并至少选择一种商品。';return}
  Demo.read();const x=Demo.find(Demo.data.offers,id);x.subject=f.get('subject').trim();Object.assign(x.proposal,{headline:f.get('headline'),rationale:f.get('copy'),skus})
  const t=Demo.find(Demo.threads,id);if(t)t.headline=x.proposal.headline
  Demo.save('更新了专属邀请草稿',d.id);await refresh();mailPreview(id)
 }
}
function paintLibrary(){
 if(studioPage==='distribution')supplyDesk.render()
 const lib=$('card-library');if(!data||!lib)return
 lib.className='mail-library'
 const first=one('.library-card',lib)
 if(first) for(const [i,card] of Array.from(lib.children).entries()){
  const o=data.offers[i],d=data.dealers.find(q=>q.id===o.dealer),enabled=o.state==='published'&&o.expires>Demo.now()
  const actions=node('div',undefined,'toolbar')
  card.className='mail-entry'
  card.innerHTML='<div class="recipient"><i class="avatar shade'+(i%4)+'">'+esc(d.name[0])+'</i><div><strong>'+esc(clean(d.name))+'</strong><small>'+esc(d.email||'采购邮箱待核验')+'</small></div><span class="trade-state '+(enabled?'active':'')+'">'+(enabled?o.mail_state==='exported'?'已导出 · 未发送':'邀请页已发布 · 未发送':o.state==='published'?'已过期':states[o.state])+'</span></div><div class="mail-copy"><small>新品合作邀请　/　'+esc(o.proposal.skus.join(' · ').toUpperCase())+'</small><h3>'+esc(o.subject)+'</h3><p>'+esc(o.proposal.rationale)+'</p></div>'
  if(enabled)actions.append(action('邮件预览',()=>mailPreview(o.id),'primary small'),action('体验合作卡片',()=>portal(o.token),'btn small'),action('导出草稿',async()=>{
   const r=await fetch('/api/admin/offers/'+o.id+'/export',{method:'POST',body:'{}'})
   if(!r.ok){msg((await r.json()).error,true);return}
   const file=document.createElement('a');file.href=URL.createObjectURL(await r.blob());file.download='invitation-'+o.id+'.eml';file.click()
   setTimeout(()=>URL.revokeObjectURL(file.href),2000);await refresh();msg('已导出邮件草稿，没有发送。')
  },'btn small'))
  if(o.state!=='revoked')actions.append(action('编辑邀请',()=>mailEditor(o.id),'btn small'))
  actions.append(action(o.state==='draft'?'审核与发布':'查看合作档案',()=>o.state==='draft'?pickDealer(d.id):showStory(d.id),'text-action'))
  card.append(actions)
 }
 if(first&&studioPage==='cards')buildMailDesk(lib)
 const detail=$('dealer-detail')
 if(selected&&detail&&detail.children[1]&&!$('story-link')){
  const b=action('查看完整合作记录',()=>showStory(selected),'btn small');b.id='story-link';detail.children[1].after(b)
 }
 for(const [n,x] of Array.from($('orders').children).entries())if(data.orders[n]&&!one('.order-name',x))x.prepend(node('strong',displayedName(data.orders[n].dealer),'order-name'))
 paintTaskNames()
 const link=data.offers.find(o=>o.state==='published'&&o.expires>Demo.now())
 one('.portal-link').href='/store.html'
 if(studioPage!=='operations')$('alerts').classList.toggle('unseen',!!notices().length)
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(!a)return
 const h=a.getAttribute('href')
 if(h.startsWith('blob:')||h.startsWith('/dealer.html')||h.startsWith('/store.html')||h.startsWith('#'))return
 e.preventDefault()
 if(h.startsWith('/api/admin/offers/')&&h.endsWith('/preview'))mailPreview(h.split('/')[4])
 else if(/^\/[sc]\//.test(h))portal(h.slice(3),h.startsWith('/s/'))
 else msg('演示资料不会打开外部网站。')
},true)
addEventListener('popstate',()=>{closeLayer();navigateStudio(pageLabels[location.hash.slice(1)]?location.hash.slice(1):'operations')})
addEventListener('storage',e=>{if(e.key==='jbr.local.v3'&&!layer.open&&!busy){Demo.read();if(studioPage==='cards'&&letterMode==='card'&&one('.mail-surface iframe')){mailDirty=true;return}refresh().then(()=>{if(studioPage==='conversations')loadConversations();if(studioPage==='commerce')loadCommerce()})}})
$('notice').onclick=hideMsg
one('[data-page="system"]').insertAdjacentHTML('afterbegin','<button id="own-settings" class="btn">企业资料与经营授权</button>')
$('own-settings').onclick=projectMenu
one('[data-page="territory"] .territory-header p').textContent='开发半径用于选定城市。实际配送须按邮编核算，开通采购不代表已成交。'
one('.territory-map-foot span').textContent='示意图按直线距离绘制。演示运费支持邮编前缀 335、336、337、346。'
one('.nav-label').textContent='日常工作'
one('.ops-home-banner').addEventListener('click',()=>workLog())
one('.ops-home-banner strong').textContent='AI 工作安排'
one('.ops-home-banner b').textContent='查看计划'
const scheduleNote=node('div',undefined,'plan-explainer')
toolbar.after(scheduleNote)
function narrative(){
 const p=Demo.state.project
 const coverage=Demo.map.zones.filter(z=>z.inside&&z.state==='running')
 const unsupported=data.dealers.filter(d=>!d.suppressed&&(!d.email||!d.contact))
 const pending=notices()
 const opts=[['目前进展','已核对 '+data.inventory.length+' 种库存商品，整理出 '+coverage.length+' 个计划开发城市。'+(data.offers.filter(o=>o.state==='published').length)+' 个合作邀请页在演示中开放，未对外发信。'],['下一步',pending.length?'优先处理「'+pending[0][0]+'」。核对客户要求后，再确认供货与配送方案。':'复核企业经营品类，向有合作意愿的经销商准备下一批选品。'],['需要核验',unsupported.length?unsupported.length+' 家客户尚缺采购联系人或邮箱，不能直接发信。':'发信前仍需确认真实身份和沟通权限。'],['经营授权',(p&&!p.allow?'未授权自动整理资料与起草邀请。':'可以整理客户资料并准备草稿。')+(Demo.ops.policy.state==='paused'?'已暂停跟进安排。':'可安排内部跟进。')+'发信、改价、开通采购及发货需另行确认。演示不会在后台执行。']]
 scheduleNote.innerHTML=opts.map(([k,v])=>'<div><strong>'+k+'</strong><span>'+esc(v)+'</span></div>').join('')
 scheduleNote.append(action('查看经营授权',projectMenu),action('查看所需决策',notifications))
}
$('task-filter').addEventListener('change',()=>paintTaskNames())
function paintTaskNames(){
 const list=[...data.intents,...data.tasks].filter(i=>$('task-filter').value!=='selected'||!selected||i.dealer===selected)
 for(const [i,x] of Array.from($('tasks').children).entries()){
 const r=list[i];if(r&&!one('.text-action',x)&&x.classList.contains('entry'))x.prepend(action(displayedName(r.dealer)+' · 合作记录',()=>showStory(r.dealer)))}
}



// Keep selection, list and map synchronized. Counts above the map cover the full warehouse.
function visibleZones(){
 const f=$('territory-filter').value
 return territoryZones().filter(z=>f==='inside'?territoryIn(z):f==='outside'?!territoryIn(z):f==='active'?!!z.active_count:true)
}
$('territory-filter').onchange=()=>{territoryZoom=1;renderTerritory()}
const geoFilter=$('territory-filter').parentElement
one('.territory-buttons').prepend(geoFilter)
one('.territory-panel-title').append(action('重置区域筛选',()=>{$('territory-filter').value='all';renderTerritory()}))
one('.network-art').replaceChildren()
const oldHero=one('.overview-hero'),overview=one('[data-page="overview"]')
const summaryNav=node('div',undefined,'summary-links')
summaryNav.append(one('.ops-home-banner'),one('.territory-home-banner'))
$('stats').after(summaryNav)
$('seed').textContent='查看示例企业'
$('seed').className='btn'
one('.page-heading',overview).append($('seed'))
oldHero.remove()
one('.research-hero h2').remove()
one('.research-hero p').remove()
one('.research-hero .eyebrow').remove()
one('[data-page="research"] .pilot-tag').textContent='仅使用已核验的资料'
one('.territory-home-icon').innerHTML=icon('territory',24)
$('research-provider').onclick=()=>{
 panel('手动核对客户资料','<p>演示未接入官网检索。你可以从客户网站复制经营品类原文，连同来源网址一起审核。系统仅在已核验的资料中匹配试点石材品类。</p><button id="manual-import" class="primary">添加公开资料</button>')
 $('manual-import').onclick=()=>{closeLayer();one('.research-import').open=true;$('research-url').focus()}
}
function projectSwitch(p){
 Demo.read()
 const saved=Demo.state.projects||[]
 if(!p.id)p.id=Demo.uid()
 Demo.state.projects=[p,...saved.filter(x=>x.id!==p.id)]
 Demo.state.project=p
 Object.assign(Demo.ops.policy,{goal:p.goal,state:p.schedule?'running':'paused'})
 Demo.plan();Demo.save('已在本机保存经营项目与授权');profileLabel()
}
function listProjects(){
 panel('切换经营项目','<div id="projects-menu" class="menu-list"></div><p class="explain">经营目标与授权分别保存。所有演示项目共用坦帕样例仓库和经销商记录。</p><button class="primary" id="add-another">新建经营项目</button>')
 for(const p of Demo.state.projects||[])$('projects-menu').append(action(p.company+' · '+p.goal,async()=>{projectSwitch(p);openPage('operations');await refresh()}))
 $('add-another').onclick=()=>wizard({})
}


// The first view follows the outstanding business record, not the fixture's default dealer.
Object.assign(symbols,{
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 back:'M15 5l-7 7 7 7',forward:'M9 5l7 7-7 7',
 filter:'M3 6h18M6 12h12m-9 6h6',
 file:'M6 3h8l5 5v13H5V3h1M14 3v6h5M9 13h6m-6 4h5',
 shield:'M12 2L4 6v6q0 6 8 10 8-4 8-10V6ZM8 12l3 3 5-6',
 sort:'M6 4v16m-3-3 3 3 3-3M18 20V4m-3 3 3-3 3 3',
 location:'M12 2v3m0 14v3M2 12h3m14 0h3M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4'
})
const marketName='坦帕湾本地分销'
const ledger=one('#trade-home')
let caseKey='',caseSignature='',areaSelected='',areaManual=false,ledgerView='partners',mailSelection='',letterMode='mail'
const selectedCity=id=>Demo.map.zones.find(z=>z.dealers.some(d=>d.id===id))
const amount=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n)
const shortDate=ts=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(ts*1000)
const englishQuote=t=>String(t||'').replace(/^Demo inquiry: /i,'').replace(/^\w/,c=>c.toUpperCase())
const activeOffer=id=>data.offers.find(o=>o.dealer===id&&o.expires>Demo.now()&&o.state==='published')
const toolbarClock=node('span',undefined,'market-time')
topTools.prepend(toolbarClock)
function setClock(){
 const local=new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/New_York'})
 toolbarClock.innerHTML=icon('clock',15)+' 坦帕 '+local
}
setClock();setInterval(setClock,30000)
one('.heading-title').innerHTML='<h1>我的生意</h1><button id="project-menu">'+icon('pin',16)+'<span>'+marketName+'</span>'+icon('down',14)+'</button>'
$('project-menu').onclick=()=>Demo.state.project?listProjects():projectMenu()
$('start-project').innerHTML=icon('add',17)+'新建项目'
$('state-show').className='btn'
one('.heading-actions').insertBefore(action('经营授权',projectMenu,'btn auth-options'),$('start-project'))
one('.auth-options').innerHTML=icon('shield',16)+'经营授权'
one('.portal-link').innerHTML=icon('earth',16)+'经销商城'
one('.sidebar .identity small').textContent='商业智能体 AI'
one('.sidebar .identity').onclick=()=>navigateStudio('operations')
one('.sidebar .identity').style.cursor='pointer'
const listTabs=node('div',undefined,'record-tabs')
listTabs.innerHTML='<div class="tabs-core" role="group" aria-label="经营记录类型"></div><div id="list-controls"></div>'
const records=node('section',undefined,'ledger')
const notes=one('.activity'),orderTable=node('section',undefined,'queue-orders')
ledger.append(records)
records.append(listTabs,deals,stocks,orderTable,notes)
const filters=node('div',undefined,'ledger-filters')
const statusChoice=node('select')
statusChoice.setAttribute('aria-label','筛选合作阶段')
for(const [key,name] of [['all','全部阶段'],...tradeStages])statusChoice.add(new Option(name,key))
statusChoice.onchange=()=>{tradeFilter=statusChoice.value;renderTradeHome()}
const filterBox=node('label',undefined,'status-filter');filterBox.innerHTML=icon('filter',16);filterBox.append(statusChoice)
filters.append(one('.company-query'),filterBox)
$('list-controls').append(filters)
const recordGroups={partners:deals,stock:stocks,orders:orderTable,events:notes}
function switchLedger(key){
 ledgerView=key
 for(const [id,p] of Object.entries(recordGroups)){
  p.hidden=key!==id
  $('tab-'+id).setAttribute('aria-pressed',String(id===key))
 }
 filters.hidden=key!=='partners'
 $('ledger-alt').hidden=key==='partners'
 if(key!=='partners')$('ledger-alt').textContent={stock:'管理商品库存',orders:'全部订单',events:'查看经营计划'}[key]
}
for(const [id,title] of [['partners','经销商'],['stock','可售商品'],['orders','订单履约'],['events','经营动态']]){
 const b=action('',()=>switchLedger(id),'ledger-tab')
 b.id='tab-'+id;b.innerHTML=title+'<span></span>';one('.tabs-core').append(b)
}
const alt=action('',()=>ledgerView==='events'?workLog():navigateStudio(ledgerView),'text-action')
alt.id='ledger-alt';$('list-controls').append(alt)
switchLedger('partners')
one('.company-head').innerHTML='<span>经销商</span><span>所在城市</span><span>合作阶段</span><span>最新进展</span><span>下一步</span><span></span>'
const restoreFollower=id=>{selected=id;render();navigateStudio('followups');$('task-filter').value='selected';renderTasks();paintTaskNames()}
function openCity(z){
 markets.showWarehouse()
 $('territory-filter').value='all'
 territoryHub=z.hub;territorySelected=z.id;territoryRadius=null;territoryZoom=1
 navigateStudio('territory')
}
function paintMap(dealerId){
 const area=$('market-lens'),city=selectedCity(dealerId)
 const marks=[['Clearwater',198,116],['St. Petersburg',273,212],['Tampa',351,124],['Lakeland',564,83]]
 const areas=Demo.map.zones.filter(z=>z.hub===Demo.map.hubs[0].id&&marks.some(([n])=>n===z.name))
 const focused=(areaManual&&areas.find(z=>z.name===areaSelected))||areas.find(z=>z.id===city?.id)||areas.find(z=>z.name==='Tampa')
 if(!focused)return
 areaSelected=focused.name
 const px=x=>(x-102)*100/536,py=y=>(y+51)*100/383
 const [,cx,cy]=marks.find(([n])=>n===areaSelected)
 const mapView='<svg class="market-line" viewBox="102 -51 536 383" preserveAspectRatio="none" aria-hidden="true"><path d="M351 124L'+cx+' '+cy+'" stroke-width="3.8" stroke="white" fill="none"/><path d="M351 124L'+cx+' '+cy+'" stroke-width="2.4" stroke="#155643" stroke-dasharray="6 3" fill="none"/></svg>'
 area.innerHTML='<div class="map-cap">坦帕湾 · 仓库示意图</div><button class="enlarge" id="all-market" title="打开仓库与配送" aria-label="打开仓库与配送">'+icon('expand',18)+'</button>'+mapView
 for(const [n,x,y] of marks){
  const z=areas.find(q=>q.name===n);if(!z)continue
  const point=action('',()=>{
   if(focused.name===n){openCity(z);return}
   areaManual=true;areaSelected=n;paintMap(dealerId)
  },'geo-point '+(n==='Tampa'?'warehouse-point':'')+(areaSelected===n?' current':''))
  point.style.left=px(x)+'%';point.style.top=py(y)+'%'
  point.innerHTML=(n==='Tampa'?'<b>'+icon('warehouse',21)+'</b>':'<b></b>')+'<span>'+esc(n)+'</span>'
  point.setAttribute('aria-pressed',String(focused.name===n));point.title='查看 '+n+' 区域'
  area.append(point)
 }
 $('all-market').onclick=()=>openCity(focused)
 const about=action('',()=>openCity(focused),'map-footnote')
 about.innerHTML=icon('location',17)+'<span><strong>'+esc(areaSelected)+'</strong>'+(focused.distance_km?'距坦帕仓 '+focused.distance_km+' km':'仓库所在地')+'</span><i></i><span>'+focused.candidate_count+' 家经销商</span>'+icon('forward',15)
 area.append(about)
}
function activeCases(){
 const items=[],g=pendingTrial()
 for(const t of Demo.threads.filter(t=>t.available)){
  for(const parent of t.pending){
   const m=t.messages.find(x=>x.id===parent)
   if(!m)continue
   const isTrial=g?.id===t.dealer&&m.id==='ops-ui-message-1'
   items.push({type:isTrial?'trial':'reply',id:isTrial?'trial':m.id,ts:m.created,dealer:t.dealer,t,m})
  }
 }
 for(const i of data.intents.filter(i=>!i.reviewed&&!(i.payload.action==='activation'&&Demo.approved(i.dealer))))items.push({type:'intent',id:i.id,dealer:i.dealer,ts:i.created,i})
 for(const o of data.orders.filter(o=>['requested','reserved','shipped'].includes(o.state)))items.push({type:'order',id:o.id,dealer:o.dealer,ts:o.created,o})
 return items.sort((a,b)=>b.ts-a.ts)
}
function selectCase(key){caseKey=key;areaManual=false;caseSignature='';paintCase()}
function paintCase(){
 const p=findStock('coping'),list=activeCases()
 const k=list.findIndex(i=>i.id===caseKey),i=k<0?0:k
 const item=list[i]||{id:'clear',type:'clear',dealer:data.orders[0]?.dealer}
 const signature=JSON.stringify([item,p,list.map(x=>x.id),Demo.state.decisions[item.dealer],Demo.state.events[0]])
 if(signature===caseSignature)return
 if(caseKey!==item.id)areaManual=false
 caseKey=item.id;caseSignature=signature
 const j=item.dealer,d=data.dealers.find(x=>x.id===j),o=item.o,r=item.i,offer=activeOffer(j)
 const full=displayedName(j),isTrial=item.type==='trial',done=item.type==='clear'
 const unit=selectedCity(j)
 const title=done?'暂无待确认的客户请求':isTrial?'Gulf Patio 想零库存试销泳池压顶石':r?full+' · '+(plainIntentNames[r.payload.action]||'合作申请'):o?full+' · '+states[o.state]:full+' 的消息待回复'
 const quote=item.m?englishQuote(item.m.body):r?.payload.question||''
 const hint=done?'可查看已签收订单，安排经销商回访。':isTrial?'原邀请只含铺路砖和地砖。建议补充压顶石，收到邮编后再确认代发条件。':o?orderContext(o):r?inquiryHint(r):Demo.state.decisions[j]==='trial'?'压顶石已加入合作卡片，尚未回复客户。请确认首批数量、收货邮编和代发要求。':'核对供货条件后，编辑英文回复。'
 const f=$('trade-focus'),q=o?.quote||r?.quote
 f.classList.toggle('has-quote',!!q)
 const specs=q?[['商品',journeyProductName(q)],['数量',q.quantity+' 箱'],['含运费估算',q.total_cents===null?'待核算':journeyMoney(q.total_cents)],['邮编',q.zip]]:isTrial||item.m?.id==='ops-ui-message-1'?[['坦帕仓可售',p.stock+' 箱'],['经销价 / 箱',amount(p.cost)],['包装','4 件 / 箱'],['当地运费','待确认']]:[['可售品类',data.inventory.filter(x=>x.stock).length+' 款'],['跟进经销商',data.dealers.filter(d=>!d.suppressed).length+' 家'],['已开通采购',data.metrics.active_spaces+' 家'],['模拟签收',data.metrics.delivered_orders+' 单']]
 f.innerHTML='<div class="case-meta"><span class="priority '+(done?'clear':'')+'"><i></i>'+(done?'已处理':isTrial?'待你决策':o?o.fulfillment_mode?'中性代发':'经销采购':'待处理')+'</span><span class="case-place">'+(done?'坦帕海外仓':icon('pin',14)+esc(unit?.name||d?.region))+'</span><div class="case-pages">'+(list.length>1?'<button aria-label="上一条" id="case-prev">'+icon('back',15)+'</button><span>'+(i+1)+' / '+list.length+'</span><button aria-label="下一条" id="case-next">'+icon('forward',15)+'</button>':(item.ts?shortDate(item.ts):''))+'</div></div><h2>'+esc(title)+'</h2>'+(quote?'<blockquote lang="en">“'+esc(quote)+'”</blockquote>':'')+'<div class="case-specs">'+specs.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div><div class="insight">'+icon('sparkle',18)+'<span>'+esc(hint)+'</span></div><div class="case-controls"></div><div id="case-response"></div>'
 if(list.length>1){$('case-prev').onclick=()=>selectCase(list[(i+list.length-1)%list.length].id);$('case-next').onclick=()=>selectCase(list[(i+1)%list.length].id)}
 const buttons=one('.case-controls',f)
 if(done)buttons.append(action('查看经营计划',()=>workLog(),'primary'),action('安排回访',()=>navigateStudio('followups'),'btn'))
 else{
  if(isTrial){
   const accept=action('同意试销',()=>prepareResponse(item,true),'primary')
   accept.disabled=!p.stock||!offer;accept.id='decide'
   buttons.append(accept,action('先询问条件',()=>prepareResponse(item,false),'btn'))
  }else if(item.m)buttons.append(action('起草回复',()=>prepareResponse(item,false),'primary'),action('完整对话',()=>messages(j),'btn'))
  else if(r){
   if(r.payload.action==='activation')buttons.append(action('核验并开通',()=>confirmSpace(d),'primary'))
   else buttons.append(action(r.payload.action==='quote'?'核对并报价':'答复申请',()=>prepareResponse(item,false),'primary'))
   buttons.append(action('跟进记录',()=>restoreFollower(j),'btn'))
  }else{
   const primary=action(({requested:'核对并预留',reserved:'登记发货',shipped:'核对签收'})[o.state],()=>prepareOrder(o),'primary')
   primary.disabled=o.state==='requested'&&findStock(o.quote.sku).stock<o.quote.quantity
   buttons.append(primary,action('订单详情',()=>navigateStudio(o.fulfillment_mode?'commerce':'orders'),'btn'))
  }
  buttons.append(action('合作档案',()=>showStory(j)))
 }
 paintMap(j)
}
function prepareResponse(item,allow){
 const holder=$('case-response')
 if(holder.dataset.choice===String(allow)){holder.replaceChildren();delete holder.dataset.choice;return}
 const o=Demo.find(data.offers,item.i?.offer||item.t.id),p=findStock('coping')
 const name=displayedName(item.dealer)
 const updated=allow||Demo.state.decisions[item.dealer]==='trial'
 const text=item.i?inquiryDraft(item.i):item.m.id==='ops-ui-message-1'?(updated?'We can offer limestone pool coping by the case from our Tampa warehouse. Each case contains four pieces at '+amount(p.cost)+' per case, before freight. Could you share the delivery ZIP and your expected first order quantity? We’ll confirm neutral shipping terms before you commit.':'Thanks for asking about pool coping. Could you share your delivery ZIP, expected first order quantity and any packaging requirements? We’ll check local delivery and confirm whether we can ship directly to your customers.'):'Thank you for your note. Could you confirm the product, quantity and delivery ZIP? We’ll check availability and follow up with the terms.'
 const dest=item.i?'申请记录':item.m.channel==='email'?'邮件草稿':'合作卡片'
 holder.dataset.choice=String(allow)
 holder.innerHTML='<form id="response-form"><div><strong>'+esc(name)+' · '+dest+'</strong><button id="cancel-case" type="button" class="icon-btn" aria-label="取消编辑">'+icon('close',17)+'</button></div><textarea maxlength="2400" required aria-label="英文回复"></textarea><label class="check-me"><input type="checkbox" required>'+ (allow?'同意将压顶石加入邀请，确认这份回复。采购和代发另行审批。':'已核对内容，同意将回复保存到'+dest+'。')+'</label><div><small>仅本机演示，不对外发送</small><button class="primary">'+(allow?'更新邀请并回复':'确认回复')+'</button></div><div class="reply-error" role="status"></div></form>'
 const box=one('textarea',holder)
 box.value=text;box.focus()
 $('cancel-case').onclick=()=>{holder.replaceChildren();delete holder.dataset.choice}
 $('response-form').onsubmit=async e=>{
  e.preventDefault();const button=one('button.primary',holder)
  if(!box.value.trim()||item.i?.payload.action==='question'&&box.value.trim()===text.trim()){one('.reply-error',holder).textContent='请填写对客户问题的答复。';return}
  button.disabled=true
  try{
   Demo.read()
   if(item.i){
    const latest=Demo.find(Demo.data.intents,item.id),available=Demo.find(Demo.data.inventory,item.i.quote.sku),seen=findStock(item.i.quote.sku)
    if(!latest||latest.reviewed||available?.cost!==seen?.cost||available?.stock!==seen?.stock)throw Error('申请或库存已更新，请刷新后再核对。')
    await post('intents/'+item.id+'/reply',{reply:box.value.trim(),approved:true})
    await refresh()
    const confirm=node('div',undefined,'done-strip')
    confirm.append(node('strong','已回复 '+name),node('span','仅本机演示 · 未预留库存'),action('查看合作记录',()=>showStory(item.dealer)))
    $('case-response')?.append(confirm)
    return
   }
   const record=Demo.find(Demo.data.offers,o.id)
   if(!Demo.find(Demo.threads,item.t.id)?.pending.includes(item.m.id)||record.state!=='published')throw Error('合作进展已变化，请刷新后再处理。')
   if(allow){
    const product=Demo.find(Demo.data.inventory,'coping')
    if(!product.stock||product.cost!==p.cost)throw Error('库存或价格已变化，请重新核对。')
    if(!record.proposal.skus.includes('coping'))record.proposal.skus.unshift('coping')
    record.subject='Pool coping by the case for '+name;record.proposal.headline='Offer pool coping without stocking it first'
    record.proposal.rationale='Your patio customers can now explore limestone coping alongside paving and tile. Check the delivered price by ZIP. Direct shipping is subject to account approval.'
    Demo.find(Demo.threads,record.id).headline=record.proposal.headline
    Demo.state.decisions[item.dealer]='trial';Demo.save('已将泳池压顶石加入试销邀请',item.dealer)
   }
   await post('conversations/'+item.t.id+'/reply',{parent:item.m.id,body:box.value.trim(),approved:true,request_id:researchId()})
   Demo.read();const x=Demo.data.dealers.find(d=>d.id===item.dealer)
   if(x&&!Demo.approved(x.id))x.stage='engaged'
   Demo.save();await refresh()
   const confirm=node('div',undefined,'done-strip')
   confirm.append(node('strong',allow?'已开放试销并保存卡片答复':'答复已保存'),node('span','本机演示 · 未发送邮件'),action('查看合作卡片',()=>portal(o.token,false,allow?'coping':'')))
   $('case-response')?.append(confirm)
  }catch(err){button.disabled=false;one('.reply-error',holder).textContent=err.message}
 }
}
function ledgerRows(items,filtered,goods){
 const byStage={prospect:'待核验',talk:'洽谈中',invite:'已备邀请',active:'已开通',order:'已合作'}
 $('nav-cards').textContent=data.offers.filter(o=>o.state==='draft').length||''
 $('nav-tasks').textContent=data.tasks.filter(t=>t.state==='pending').length||''
 one('#project-menu span').textContent=Demo.state.project?.company||marketName
 statusChoice.value=tradeFilter
 for(const [key,n] of [['partners',items.length],['stock',goods.length],['orders',data.orders.length],['events',timeline().length]])one('#tab-'+key+' span').textContent=n
 for(const [n,b] of Array.from($('trade-list').querySelectorAll('.trade-dealer-row')).entries()){
  const x=filtered[n],d=x.d,name=clean(d.name),o=x.order
  const z=selectedCity(d.id),unread=Demo.threads.find(t=>t.dealer===d.id&&t.pending.length)
  let note=x.desc,next='核验资料',status=byStage[x.stage]
  if(o){note=journeyProductName(o.quote)+' × '+o.quote.quantity+' 箱 · '+states[o.state].replace('模拟','');next=({delivered:'跟进补货',requested:'确认库存',reserved:'安排发货',shipped:'跟踪配送'})[o.state]||'查看订单'}
  else if(x.stage==='prospect'){note=d.evidence.some(e=>e.verified)?'已核对经营品类':'尚未核验主营品类';next=d.evidence.some(e=>e.verified)?'准备选品':'核验资料'}
  else if(x.stage==='invite'){note=x.offer?.state==='draft'?'待审核邀请内容':'已生成邀请页，邮件未发出';next=x.offer?.state==='draft'?'审核邀请':'确认触达方式'}
  else if(x.stage==='active'){note='采购权限已开通';next='确认首单'}
  else if(x.stage==='talk'){note='已保存答复，等待客户确认';next='跟进客户'}
  if(Demo.state.decisions[d.id]==='trial'&&!o){note='已加入压顶石，等待客户确认';next='确认配送条件'}
  if(unread){const m=unread.messages.find(m=>m.id===unread.pending[0]);note=m?.id==='ops-ui-message-1'?'咨询压顶石按单代发':m?.body||'客户发来新消息';next=pendingTrial()?.id===d.id?'确认试销条件':'回复客户'}
  const request=data.intents.find(r=>r.dealer===d.id&&!r.reviewed&&!(r.payload.action==='activation'&&Demo.approved(d.id)))
  if(!request&&!unread&&!o&&data.intents.some(i=>i.dealer===d.id&&i.reviewed)){note='已回复客户申请';next='跟进客户'}
  if(request&&!unread){note=plainIntentNames[request.payload.action]||'合作申请';next='审核申请'}
  const avatar=name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  b.innerHTML='<strong><i class="avatar shade'+(data.dealers.indexOf(d)%4)+'">'+esc(avatar)+'</i>'+esc(name)+'</strong><span>'+esc(z?.name||d.region)+'</span><span class="trade-state '+x.stage+'"><i></i>'+esc(status)+'</span><small title="'+esc(note)+'">'+esc(note)+'</small><span class="row-next">'+esc(next)+'</span>'+icon('forward',15)
  b.removeAttribute('aria-pressed')
 }
 orderTable.replaceChildren()
 if(!data.orders.length)orderTable.textContent='暂无订单。'
 for(const o of data.orders){
  const b=action('',()=>{if(['requested','reserved','shipped'].includes(o.state)){selectCase(o.id);hero.scrollIntoView({block:'center'})}else showStory(o.dealer)},'fulfill-row')
  b.innerHTML='<strong>'+esc(displayedName(o.dealer))+'</strong><span>'+esc(journeyProductName(o.quote))+' × '+o.quote.quantity+' 箱</span><span>'+esc(o.fulfillment_mode?'中性代发':'经销采购')+'</span><span>'+journeyMoney(o.quote.total_cents)+'</span><span>'+esc(states[o.state])+'</span>'+icon('forward',15)
  orderTable.append(b)
 }
 $('event-list').replaceChildren(...timeline().map(feedItem))
}


let mailDirty=false
function onMailNavigation(name){
 if(name!=='territory')markets.leave()
 if(!data)return
 if(name==='cards'){
  if(!one('.mail-desk')){renderLibrary();paintLibrary()}
 }else if(one('.mail-desk')){
  $('card-library').replaceChildren();$('card-library').className='mail-library'
  letterMode='mail'
  if(mailDirty){mailDirty=false;refresh()}
 }
}
function buildMailDesk(lib){
 const cards=Array.from(lib.children)
 lib.className='mail-desk'
 const rail=node('aside',undefined,'mail-rail'),read=node('section',undefined,'mail-read')
 lib.replaceChildren(rail,read)
 const quick=node('input');quick.type='search';quick.placeholder='搜索公司或邮件主题';quick.setAttribute('aria-label',quick.placeholder)
 const recipients=node('div',undefined,'recipients')
 const mask=node('select');mask.setAttribute('aria-label','筛选邀请')
 for(const [value,s] of [['all','全部邀请'],['draft','待审核'],['published','已发布邀请页'],['revoked','已撤销']])mask.add(new Option(s,value))
 rail.append(quick,mask,recipients)
 function list(){
  recipients.replaceChildren()
  const visible=data.offers.filter(o=>(mask.value==='all'||o.state===mask.value)&&(displayedName(o.dealer)+' '+o.subject).toLowerCase().includes(quick.value.toLowerCase().trim()))
  if(!visible.length){read.replaceChildren(node('p','没有匹配的合作邀请。','muted'));return}
  if(!visible.some(o=>o.id===mailSelection))mailSelection=visible[0].id
  for(const o of visible){
   const b=action('',()=>{mailSelection=o.id;letterMode='mail';list()},'mail-line')
   b.setAttribute('aria-pressed',String(o.id===mailSelection))
   b.innerHTML='<strong>'+esc(displayedName(o.dealer))+'</strong><span>'+esc(o.subject)+'</span><small>'+esc(o.state==='published'?'邀请页已发布':states[o.state])+' · '+o.proposal.skus.length+' 款商品</small>'
   recipients.append(b)
  }
  display()
 }
 function display(){
  const i=data.offers.findIndex(o=>o.id===mailSelection),o=data.offers[i],d=Demo.find(data.dealers,o.dealer)
  if(!o)return
  const ready=o.state==='published'&&o.expires>Demo.now()
  const card=cards[i]
  const header=node('div',undefined,'mail-info')
  header.innerHTML='<div><b>'+esc(displayedName(o.dealer))+'</b><span>'+esc(d.email||'采购邮箱未核验')+'</span></div><h2>'+esc(o.subject)+'</h2>'
  const menu=node('div',undefined,'mail-menu'),surface=node('div',undefined,'mail-surface')
  const stages=[['mail','英文邮件'],['card','经销商卡片'],['terms','商品与条件']]
  if(!ready&&letterMode==='card')letterMode='mail'
  stages.forEach(([k,label])=>{
   if(k==='card'&&!ready)return
   const b=action(label,()=>{letterMode=k;display()},'ledger-tab');b.setAttribute('aria-pressed',String(k===letterMode));menu.append(b)
  })
  const badge=one('.trade-state',card).cloneNode(true);menu.append(badge)
  if(letterMode==='card'){
   const space=node('iframe');space.title='经销商合作卡片';space.src='/dealer.html?offer='+o.token;surface.append(space)
  }else if(letterMode==='mail'){
   const preview=node('iframe')
   preview.title='英文合作邀请';preview.setAttribute('sandbox','allow-same-origin')
   preview.onload=()=>{
    for(const a of preview.contentDocument?.querySelectorAll('a')||[]){
     a.onclick=e=>{e.preventDefault();if(a.dataset.optout){msg('退订需由经销商在邀请页确认。');return}
      if(!ready){msg('审核并发布邀请页后才可打开。');return}
      portal(o.token,false,a.dataset.previewSku||'')}
    }
   }
   preview.srcdoc=Demo.mail(o)
   surface.append(preview)
  }else{
   const body=node('div',undefined,'terms-view')
   body.innerHTML='<h3>坦帕仓 · 按箱供货</h3><p>邀请页按邮编估算运费。最终交付条件和中性包装需双方确认。</p>'
   for(const id of o.proposal.skus){
    const p=findStock(id);if(!p)continue
    body.append(action(p.name+'   ·   '+p.stock+' 箱   ·   '+amount(p.cost)+' / 箱',()=>stockPanel(p),'terms-row'))
   }
   surface.append(body)
  }
  const actions=one('.toolbar',card)
  read.replaceChildren(header,actions||card.savedActions,menu,surface)
  if(actions)card.savedActions=actions
 }
 quick.oninput=list;mask.onchange=list;list()
}


// An inquiry carries the dealer's original estimate. Never silently recompute an edited price.
function inquiryDraft(r){
 const q=r.quote,sku=findStock(q.sku),unit=q.quantity===1?'case':'cases'
 const request=q.quantity+' '+unit+' of '+q.name+' to ZIP '+q.zip
 if(!sku||sku.stock<q.quantity||Math.round(sku.cost*100)*q.quantity!==q.goods_cents)
  return 'Thank you for your interest in '+request+'. We need to recheck the available quantity and trade price before confirming a quote. What delivery date do you have in mind?'
 if(r.payload.action==='sample')return 'Thanks for your interest in a sample of '+q.name+'. Could you confirm the finish and size you would like to review? We’ll check sample availability and shipping to '+q.zip+' before you commit.'
 if(r.payload.action==='question')return 'Thank you for asking about '+q.name+'. '
 if(q.total_cents===null)return 'Thanks for your inquiry about '+request+'. We need to check freight for your area. Could you confirm the delivery site type and whether you have unloading equipment?'
 return 'For '+request+', the estimated delivered cost is '+journeyMoney(q.total_cents)+' ('+journeyMoney(q.goods_cents)+' for the stone and '+journeyMoney(q.freight_cents)+' for freight), before tax. Please confirm your delivery date and unloading requirements so we can verify final availability and freight.'
}
function inquiryHint(r){
 const q=r.quote,sku=findStock(q.sku)
 if(!sku||sku.stock<q.quantity||Math.round(sku.cost*100)*q.quantity!==q.goods_cents)return '申请时的供货条件已经变化。请先复核库存和价格，再答复客户。'
 if(r.payload.action==='activation')return '先核验采购人身份及经销条款。开通采购后才可申请中性代发。'
 if(r.payload.action==='sample')return '核对客户想看的规格和表面处理，再确认样品库存与邮费。'
 if(r.payload.action==='question')return '请根据客户原话补全英文答复。'
 if(q.total_cents===null)return '邮编超出演示配送范围。仅提供货价，运费需要单独核实。'
 return '货款 '+journeyMoney(q.goods_cents)+'，预计运费 '+journeyMoney(q.freight_cents)+'。答复会保存在经销商的申请记录中，库存暂不预留。'
}


function orderRef(o){
 return o.id==='territory-fixture-order'?'DEMO-01':o.id.slice(-8).toUpperCase()
}
function orderContext(o){
 const q=o.quote, stock=findStock(q.sku), delivery=Demo.state.db['/api/admin/commerce'].fulfillments.find(r=>r.order_id===o.id)
 const lead=(delivery?'中性代发 · '+delivery.reference:'经销商采购')+' · #'+orderRef(o)
 if(o.state==='requested')return lead+'。仓库可售 '+stock.stock+' 箱，'+(stock.stock>=q.quantity?'预留后剩余 '+(stock.stock-q.quantity)+' 箱。':'库存不足，请联系客户调整数量。')
 if(o.state==='reserved')return lead+'。已预留 '+q.quantity+' 箱。'+(delivery?'核对中性包装，登记承运商和物流单号。':'请确认已安排仓库出货。')
 return lead+'。'+(delivery?.tracking?delivery.carrier+' · '+delivery.tracking+'。':'')+'核对签收凭证后再确认收货。'
}
function prepareOrder(o){
 const root=$('case-response'),q=o.quote
 const ship=o.state==='reserved'&&o.fulfillment_mode
 const [op,label]=({requested:['reserve','预留库存'],reserved:['ship','登记发货'],shipped:['deliver','确认签收']})[o.state]
 if(one('#response-form',root)){root.replaceChildren();return}
 root.innerHTML='<form id="response-form"><div><strong>'+esc(label)+' · #'+esc(orderRef(o))+'</strong><button class="icon-btn" id="cancel-case" type="button" aria-label="取消编辑">'+icon('close',17)+'</button></div><div class="order-check"><span>商品小计　'+journeyMoney(q.goods_cents)+'</span><span>预估运费　'+journeyMoney(q.freight_cents)+'</span></div>'+(ship?'<label class="form-label">模拟承运商<input required maxlength="72" name="carrier" autocomplete="off"></label><label class="form-label">模拟物流单号<input required maxlength="76" name="tracking" autocomplete="off"></label>':'')+'<label class="check-me"><input required type="checkbox">已核对'+esc(({reserve:'余量、价格及配送条件',ship:'出库与包装信息',deliver:'收货记录'})[op])+'，确认'+label+'。</label><div><small>仅本机演示，不调用仓库</small><button class="primary">确认'+(op==='deliver'?'签收':label)+'</button></div><div class="reply-error" role="status"></div></form>'
 $('cancel-case').onclick=()=>root.replaceChildren()
 const form=$('response-form')
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=one('button.primary',form)
  button.disabled=true
  try{
   Demo.read()
   const latest=Demo.find(Demo.data.orders,o.id)
   if(!latest||latest.state!==o.state)throw Error('订单状态有变化，请刷新后重新核对。')
   if(op==='reserve'&&Demo.find(Demo.data.inventory,q.sku)?.stock!==findStock(q.sku)?.stock)throw Error('可售库存已变化，请刷新后重新核对。')
   if(ship)await post('commerce/orders/'+o.id+'/dispatch',{carrier:form.elements.carrier.value.trim(),tracking:form.elements.tracking.value.trim(),approved:true})
   else await post('orders/'+o.id,{action:op})
   await refresh();msg('订单 #'+orderRef(o)+' 已完成模拟'+label+'。')
  }catch(err){button.disabled=false;one('.reply-error',form).textContent=err.message}
 }
}


addEventListener('pageshow',e=>{if(e.persisted){closeLayer();Demo.read();refresh()}})

;


// Target markets belong to a project. Supply zones stay in the existing warehouse workflow.
const markets=(()=>{
 const page=one('[data-page="territory"]'),head=one('.territory-header',page),tools=one('.territory-buttons',page)
 const warehouse=node('div',undefined,'supply-map'),main=node('div',undefined,'target-map')
 for(const child of Array.from(page.children))if(child!==head)warehouse.append(child)
 const tabs=node('div',undefined,'market-switch')
 tabs.innerHTML='<button id="target-tab">目标地区</button><button id="warehouse-tab">海外仓与配送</button>'
 const add=action('',()=>editor(),'primary')
 add.innerHTML=icon('add',18)+'设置目标地区'
 head.append(add);page.append(tabs,main,warehouse)
 const oldTools=node('div',undefined,'supply-tools')
 oldTools.append(node('strong','仓库周边开发计划'),tools);warehouse.prepend(oldTools)
 one('.territory-map-head h2').textContent='开发半径'
 one('.territory-config summary').innerHTML='手动添加城市和海外仓 <span>使用已知经纬度</span>'
 $('territory-demo').textContent='查看示例仓'
 main.innerHTML='<div class="mp-grid"><section class="mp-scene"><div class="geo-canvas"><canvas aria-label="目标地区地理示意图"></canvas><div class="mp-pins"></div><div class="mp-mapbar"><div><button id="mp-local">当前地区</button><button id="mp-world">全球</button></div><div><button id="mp-minus" aria-label="缩小">−</button><button id="mp-fit" aria-label="还原地图">'+icon('expand',17)+'</button><button id="mp-plus" aria-label="放大">+</button></div></div><div id="mp-tip" hidden></div><div class="mp-legend"><span>目标位置</span><span>已开通采购</span><span>供货仓</span></div><button id="mp-source">地图说明</button></div></section><aside id="mp-summary"></aside></div><section class="mp-list"><div class="mp-list-head"><h2>我的目标地区</h2><div><select aria-label="筛选目标国家" id="mp-country-filter"></select><select id="mp-state-filter" aria-label="筛选计划状态"><option value="">全部状态</option><option value="on">计划中</option><option value="off">已暂停</option></select></div></div><div id="mp-rows"></div></section>'
 const assets=new Map(),displayNames=new Intl.DisplayNames(['zh-CN'],{type:'region'})
 function asset(key){
  if(!assets.has(key))assets.set(key,new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest()
   xhr.open('GET','/geo/'+key+'.json');xhr.responseType='json'
   xhr.onload=()=>xhr.response?resolve(xhr.response):reject(Error('未能读取地理目录'))
   xhr.onerror=()=>reject(Error('未能读取地理目录'));xhr.send()
  }).catch(e=>{assets.delete(key);throw e}))
  return assets.get(key)
 }
 const names={'Tampa':'坦帕','Clearwater':'克利尔沃特','St. Petersburg':'圣彼得堡','Sarasota':'萨拉索塔','Lakeland':'莱克兰','Orlando':'奥兰多','Miami':'迈阿密','Jacksonville':'杰克逊维尔','Fort Lauderdale':'劳德代尔堡','Naples':'那不勒斯','Tallahassee':'塔拉哈西','Tampa Bay':'坦帕湾','Los Angeles':'洛杉矶','San Diego':'圣迭戈','San Francisco':'旧金山','San Jose':'圣何塞','Sacramento':'萨克拉门托','New York City':'纽约','New York':'纽约','Houston':'休斯敦','Austin':'奥斯汀','Chicago':'芝加哥','Dallas':'达拉斯','Las Vegas':'拉斯维加斯','Seattle':'西雅图','Atlanta':'亚特兰大','Toronto':'多伦多','Vancouver':'温哥华','London':'伦敦','Sydney':'悉尼','Tokyo':'东京','Osaka':'大阪','Dubai':'迪拜','Paris':'巴黎','Berlin':'柏林','Melbourne':'墨尔本','Munich':'慕尼黑','Hamburg':'汉堡','Madrid':'马德里','Barcelona':'巴塞罗那','Frankfurt am Main':'法兰克福','Montréal':'蒙特利尔'}
 const types=['经销商','零售门店','工程服务商','独立站卖家']
 const country=c=>{try{return displayNames.of(c)||directory[c][0]}catch{return directory[c]?.[0]||c}}
 const region=(c,s)=>directory[c]?.[3][s]
 const rname=(c,s)=>s?(region(c,s)?.[3]||region(c,s)?.[0]||s):'全国'
 const cityName=n=>names[n]||n
 const title=p=>country(p.c)+' · '+rname(p.c,p.s)
 const scope=p=>p.cities.length?p.cities.map(x=>cityName(x[0])).join('、'):p.s?'整个地区':'全国范围'
 const key=()=>Demo.state.project?.id||'default'
 const area=()=>Demo.map
 let directory,activeId='',inWarehouse=false,selectedCity='',regionsFilter='',statusFilter='',world=false,loadId=0
 function plans(){
  const saved=Demo.state.markets?.[key()]
  if(saved)return saved
  if(key()!=='default')return []
  const h=area().hubs[0],zs=area().zones.filter(z=>z.hub===h.id&&['Tampa','Clearwater','St. Petersburg','Lakeland','Sarasota'].includes(z.name))
  return [{id:'sample',c:'US',s:'FL',cities:zs.sort((a,b)=>Number(b.name==='Tampa')-Number(a.name==='Tampa')).map(z=>[z.name,z.lat,z.lon]),goal:zs.reduce((n,z)=>n+z.goal,0),types:['经销商','零售门店'],hub:h.id,notes:'从坦帕仓周边开始，优先了解经营泳池和庭院建材的商家。',paused:false}]
 }
 const shown=()=>plans().filter(p=>(!regionsFilter||p.c===regionsFilter)&&(!statusFilter||(p.paused?'off':'on')===statusFilter))
 const active=()=>shown().find(p=>p.id===activeId)||shown()[0]
 const hub=p=>area().hubs.find(h=>h.id===p.hub)
 function setView(w){
  inWarehouse=w;warehouse.hidden=!w;main.hidden=w
  $('warehouse-tab').setAttribute('aria-pressed',w);$('target-tab').setAttribute('aria-pressed',!w)
  one('p',head).textContent=w?'开发半径按直线距离计算。实际配送需另行核对邮编、运费与库存。':(Demo.state.project?.company||'示例石材公司')+' · 选择要开发的国家、州省或城市，按地区跟进合作。'
  if(w&&territoryData)renderTerritory()
  else if(directory&&territoryData)render()
 }
 $('target-tab').onclick=()=>setView(false);$('warehouse-tab').onclick=()=>setView(true)
 $('mp-source').onclick=()=>panel('地图说明','<p>地图用于规划市场。标记代表目标中心或已知城市，边界和城市坐标仅供参考。仓库距离取两点间的地表直线距离。实际送达与运费仍需按订单核算。</p><p>国家边界来自 Natural Earth，美国州县边界来自美国人口普查局。地名使用 country-state-city 整理的离线目录，名称和区划可能有更新或缺漏。</p><pre class="mp-notice" id="geo-credits"></pre>')
 $('mp-source').addEventListener('click',()=>{$('geo-credits').textContent='World Atlas · US Atlas © Michael Bostock\nCountries States Cities Database · @dr5hn\nCC BY-SA 4.0 · 本地化地名目录\n详细许可文件 /geo/NOTICE.txt'})
 $('mp-country-filter').onchange=e=>{regionsFilter=e.target.value;choose('')}
 $('mp-state-filter').onchange=e=>{statusFilter=e.target.value;choose('')}
 function choose(id){activeId=id;selectedCity='';world=false;render()}
 async function load(){
  const id=++loadId
  try{directory=await asset('directory');if(id===loadId)setView(inWarehouse)}
  catch{one('#mp-summary').replaceChildren(node('p','地区目录加载失败'),action('重试',load))}
 }
 function persist(items,event,id){
  Demo.read();Demo.state.markets??={};Demo.state.markets[key()]=items
  Demo.save(event);closeLayer();regionsFilter='';statusFilter='';activeId=id;selectedCity='';world=false;setView(false)
  msg(event+' · 已保存到本机演示项目')
 }
 function distance(h,x){
  if(!h||!x||x[1]==null||x[2]==null)return null
  const r=Math.PI/180,a=Math.sin((x[1]-h.lat)*r/2)**2+Math.cos(x[1]*r)*Math.cos(h.lat*r)*Math.sin((x[2]-h.lon)*r/2)**2
  return 12742*Math.asin(Math.min(1,Math.sqrt(a)))
 }
 function zones(p){
  return area().zones.filter(z=>{
   if(p.hub&&p.hub!==z.hub)return false
   if(!p.cities.length&&Demo.state.zoneAreas?.[z.id]){const [c,s]=Demo.state.zoneAreas[z.id];return c===p.c&&(!p.s||s===p.s)}
   if(!p.cities.length)return p.c==='US'&&(!p.s||p.s==='FL')&&z.hub===area().hubs[0].id&&['Tampa','Orlando','St. Petersburg','Clearwater','Lakeland','Sarasota'].includes(z.name)
   return p.cities.some(x=>x[0]===z.name&&distance(z,x)!==null&&distance(z,x)<10)
  })
 }
 const contacts=p=>new Map(zones(p).flatMap(z=>z.dealers.filter(d=>!d.suppressed).map(d=>[d.id,d])))
 const progress=p=>Array.from(contacts(p).values()).filter(d=>d.active).length
 function reach(p){
  const h=hub(p);if(!h)return '供货仓待定'
  const d=p.cities.map(x=>distance(h,x)).filter(x=>x!==null)
  if(!d.length)return '需按具体城市核对'
  const n=d.filter(k=>k<=h.radius).length
  return n+' / '+p.cities.length+' 城在 '+h.radius+' km 开发半径内'
 }
 function render(){
  if(!directory||inWarehouse)return
  const list=shown(),p=active()
  activeId=p?.id||''
  const c=$('mp-country-filter')
  c.replaceChildren(new Option('全部国家和地区',''))
  for(const cc of new Set(plans().map(a=>a.c)))c.add(new Option(country(cc),cc))
  c.value=regionsFilter;$('mp-state-filter').value=statusFilter
  const rows=$('mp-rows')
  rows.innerHTML='<div class="mp-row mp-row-heading"><span>国家 / 地区</span><span>目标范围</span><span>供货仓</span><span>开通采购 / 目标</span><span>状态</span></div>'
  if(!list.length)rows.replaceChildren(node('p',plans().length?'没有符合筛选条件的目标地区。':'点击「设置目标地区」建立第一个开发计划。','mp-empty'))
  for(const item of list){
   const b=action('',()=>{choose(item.id);main.scrollIntoView({block:'start'})},'mp-row')
   b.setAttribute('aria-pressed',item.id===activeId)
   b.innerHTML='<strong>'+esc(title(item))+'</strong><span>'+esc(scope(item))+'</span><span>'+esc(hub(item)?.name||'待定')+'</span><span>'+progress(item)+' / '+item.goal+' 家</span><span class="mp-status">'+(item.paused?'已暂停':'计划中')+'</span>'
   rows.append(b)
  }
  summary(p);drawMap(p)
 }
 function summary(p){
  const el=$('mp-summary')
  if(!p){
   el.replaceChildren(node('h2',plans().length?'没有匹配的计划':'从哪里开始做生意？'),node('p','可以先选整个国家或一个州省，等确定供货条件后，再细化到具体城市。'),action(plans().length?'清除筛选':'选择国家和地区',()=>{if(plans().length){regionsFilter=statusFilter='';choose('')}else editor()},'primary'))
   return
  }
  const h=hub(p),n=progress(p),count=contacts(p).size
  el.innerHTML='<div class="mp-heading"><small>'+(p.id==='sample'?'样例计划':p.paused?'已暂停':'目标地区')+'</small><button id="mp-edit" class="text-action">'+icon('edit',15)+'编辑目标</button></div><h2>'+esc(title(p))+'</h2><div class="mp-goal"><span>模拟开通采购 / 目标</span><b>'+n+' <em>/ '+p.goal+' 家</em></b></div><div class="mp-track"><div style="width:'+Math.min(100,n*100/p.goal)+'%"></div></div><p class="mp-muted">已关联 '+count+' 家演示商家 · 开通采购不代表成交</p><div class="mp-kv"><span>合作对象</span><strong>'+esc(p.types.join('、'))+'</strong></div><div class="mp-kv"><span>供货安排</span><strong>'+esc(h?.name||'供货仓待定')+(h?'<small>'+esc(reach(p))+'</small>':'')+'</strong></div><div class="mp-kv"><span>经营范围</span><strong>'+esc(p.cities.length?p.cities.length+' 个城市':scope(p))+'</strong></div><div class="mp-cities"></div><div class="mp-last"></div><div class="mp-actions"></div>'
  $('mp-edit').onclick=()=>editor(p)
  const cityList=one('.mp-cities',el),last=one('.mp-last',el)
  for(const x of p.cities){
   const b=action(cityName(x[0]),()=>pin(p,x),'mp-chip')
   b.title=x[0];b.setAttribute('aria-pressed',x[0]===selectedCity);cityList.append(b)
  }
  const x=p.cities.find(a=>a[0]===selectedCity)
  if(x){
   const z=zones(p).find(z=>z.name===x[0]),d=distance(h,x)
   last.append(node('b',x[0]+(d!==null?' · 距仓约 '+d.toFixed(1)+' km':'')),node('p',d==null?'供货仓或坐标待定。':(d<=h.radius?'在计划开发半径内':'在计划开发半径外')+'，实际配送需核对邮编。'))
   for(const dealer of z?.dealers||[])last.append(action(dealer.name,()=>showStory(dealer.id)))
   if(z)last.append(action('查看仓库与城市进展',()=>openCity(z)))
   else if(h&&d!==null)last.append(action('加入仓库开发城市',()=>linkCity(p,x,h)))
   else last.append(action('设置供货仓',()=>editor(p,2)))
  }else if(p.notes)last.append(node('p',p.notes))
  else last.append(node('p',p.paused?'计划暂停中。':!h?'下一步先确认供货仓与配送条件。':!p.cities.length?'细化到城市后可核对仓库距离。':'选择城市查看配送条件和已关联商家。'))
  const controls=one('.mp-actions',el)
  controls.append(action(p.paused?'恢复计划':'暂停计划',()=>persist(plans().map(i=>i.id===p.id?{...i,paused:!i.paused}:i),p.paused?'已恢复计划':'已暂停计划',p.id),'text-action'),action('移除目标',()=>remove(p),'text-action'))
 }
 function remove(p){
  panel('移除目标地区','<p>'+esc(title(p))+' · '+esc(scope(p))+'</p><p>仅从当前项目移除这份计划。原有仓库、经销商和订单均会保留。</p><div class="form-foot"><button class="btn" id="mp-cancel">取消</button><button class="primary" id="mp-remove">确认移除</button></div>')
  $('mp-cancel').onclick=closeLayer;$('mp-remove').onclick=()=>persist(plans().filter(a=>a.id!==p.id),'已移除目标地区','')
 }
 function linkCity(p,x,h){
  if(p.paused){msg('请先恢复目标计划。');return}
  panel('加入仓库开发城市','<p>'+esc(x[0])+' · '+esc(h.name)+'</p><p>将这座城市加入海外仓开发计划，配送条件仍需单独核实。暂停或移除目标不会删除仓库记录。</p><form id="mp-link"><label class="form-label">这座城市计划合作多少家<input type="number" min="1" max="100" required value="1" name="goal"></label><button class="primary">加入开发计划</button></form>')
  $('mp-link').onsubmit=async e=>{
   e.preventDefault();one('#mp-link button').disabled=true
   try{const z=await post('territory/zone',{hub:h.id,name:x[0],lat:x[1],lon:x[2],goal:+e.target.elements.goal.value});Demo.read();Demo.state.zoneAreas??={};Demo.state.zoneAreas[z.id]=[p.c,p.s];Demo.save();closeLayer();openCity(z)}
   catch(err){one('#mp-link button').disabled=false;msg(err.message,true)}
  }
 }
 function pin(p,x){selectedCity=selectedCity===x[0]?'':x[0];summary(p);drawMap(p,true)}


 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f .'-]/g,'').toLowerCase()
 const fav=['US','CA','AU','GB','DE','JP','FR','AE','MX','SG','NL','CN']
 const stateAlias={CA:'加州',TX:'德州 德克萨斯',FL:'佛州',NY:'纽约'}
 function selector(label,items,value,change,placeholder){
  const wrap=node('div',undefined,'mp-picker'),select=node('select'),q=node('input')
  q.type='search';q.placeholder=placeholder;q.autocomplete='off';q.setAttribute('aria-label',placeholder)
  select.setAttribute('aria-label',label)
  const draw=()=>{
   const term=norm(q.value),visible=items.filter(i=>!term||norm(i.join(' ')).includes(term))
   select.replaceChildren(new Option(term&&!visible.length?'没有找到匹配项':term?'选择匹配项（'+visible.length+'）':'请选择'+label,''))
   for(const [code,name] of visible)select.add(new Option(name,code))
   select.value=visible.some(i=>i[0]===value)?value:''
   matches.replaceChildren()
   if(term)for(const [code,name] of visible.slice().sort((a,b)=>Number(norm(b[0])===term)-Number(norm(a[0])===term)).slice(0,8))matches.append(action(name,()=>change(code),'mp-match'))
   matches.hidden=!term||!visible.length
  }
  const matches=node('div',undefined,'mp-matches')
  q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();matches.firstElementChild?.click()}}
  select.onchange=()=>{if(select.value)change(select.value);else draw()}
  wrap.append(node('span',label),select,q,matches);draw();return wrap
 }
 async function editor(original,step=1,place=null){
  if(!directory){await load();if(!directory)return}
  const p=original?structuredClone(original):{id:Demo.uid(),c:'',s:'',cities:[],types:[types[0]],goal:1,hub:'',notes:'',paused:false}
  if(place){p.c=place.c;p.s=place.s||''}
  let mode=p.cities.length?'cities':p.s?'region':'country',renderIndex=0
  const countries=Object.keys(directory).sort((a,b)=>(fav.includes(a)?fav.indexOf(a):100)-(fav.includes(b)?fav.indexOf(b):100)||country(a).localeCompare(country(b),'zh')).map(c=>[c,country(c)+' · '+directory[c][0],c==='US'?'USA 美利坚':c==='GB'?'UK':''])
  function show(){
   const ix=++renderIndex
   panel(original?'编辑目标地区':'设置目标地区','<form id="mp-form"><div id="mp-step"></div><div class="mp-form-error" role="alert"></div><div class="mp-footer"><button type="button" id="mp-back" class="btn">'+(step===1?'取消':'上一步')+'</button><button type="submit" class="primary">'+(step===1?'设置经营目标':'保存目标地区')+'</button></div></form>','mp-editor',step===1?'选择经营范围 · 1 / 2':'合作目标与供货条件 · 2 / 2')
   const body=$('mp-step'),form=$('mp-form'),error=one('.mp-form-error',form)
   $('mp-back').onclick=()=>{if(step===1)return closeLayer();step=1;show()}
   const sections=()=>Object.entries(directory[p.c]?.[3]||{}).map(([s,r])=>[s,(r[3]?r[3]+' · ':'')+r[0]+' ('+s+')',p.c==='US'?stateAlias[s]||'':''])
   const hasRegions=sections().length>0
   if(step===1){
    const row=node('div',undefined,'mp-select-pair')
    row.append(selector('国家或地区',countries,p.c,c=>{if(p.c!==c){p.c=c;p.s='';p.cities=[];mode='country'}show()},'搜索国家、中英文或代码'))
    if(p.c&&hasRegions)row.append(selector('州 / 省 / 行政区',sections(),p.s,s=>{if(s!==p.s){p.s=s;p.cities=[]}mode=p.cities.length?'cities':'region';show()},'搜索州省或代码'))
    else if(!p.c){
     const hot=node('div',undefined,'mp-hot')
     hot.append(node('span','常用市场'))
     for(const code of fav.slice(0,6))hot.append(action(country(code),()=>{p.c=code;mode='country';show()},'mp-chip'))
     row.append(hot)
    }
    body.append(row)
    if(p.c){
     const modes=node('div',undefined,'mp-modes')
     for(const [k,label] of [['country','全国'],['region','整个州省 / 区域'],['cities','指定城市']]){
      if(!hasRegions&&k==='region')continue
      const b=action(label,()=>{mode=k;show()},'')
      b.setAttribute('aria-pressed',mode===k);modes.append(b)
     }
     body.append(modes)
     if(mode!=='country'&&hasRegions&&!p.s)body.append(node('p','请先选择州、省或行政区。','mp-muted'))
     else if(mode==='cities'){
      const cityBox=node('div',undefined,'mp-search-cities')
      cityBox.innerHTML='<input type="search" id="mp-query" placeholder="输入城市英文名或常用中文名，可多选" aria-label="搜索城市"><div id="mp-choices"></div><div id="mp-suggestions">正在读取城市目录…</div>'
      body.append(cityBox)
      const query=$('mp-query'),chips=$('mp-choices'),results=$('mp-suggestions')
      let cities=[]
      function paint(){
       const term=norm(query.value),found=cities.filter(x=>!term||norm(x[0]+' '+(names[x[0]]||'')).includes(term))
       chips.replaceChildren();results.replaceChildren()
       function toggle(x){
        const idx=p.cities.findIndex(c=>x[0]===c[0])
        if(idx<0)p.cities.push(x);else p.cities.splice(idx,1)
        paint();preview()
       }
       for(const x of p.cities)chips.append(action(cityName(x[0])+' ×',()=>toggle(x),'mp-chip picked'))
       const showCity=x=>{
        const chip=action('',()=>toggle(x),'mp-city-row')
        const checked=p.cities.some(c=>c[0]===x[0])
        chip.setAttribute('aria-pressed',checked)
        chip.innerHTML='<span>'+(checked?icon('check',15):'')+'</span>'+esc((names[x[0]]?names[x[0]]+' · ':'')+x[0])
        results.append(chip)
       }
       let cursor=0
       function more(){
        found.slice(cursor,cursor+60).forEach(showCity);cursor+=60
        if(cursor<found.length){const b=action('显示更多城市',()=>{b.remove();more()});results.append(b)}
       }
       more()
       if(!found.length)results.append(node('p','目录暂无匹配城市。可输入完整地名，先保存为待定位目标。','mp-muted'))
       if(query.value.trim()&&!cities.some(x=>norm(x[0])===term)&&!p.cities.some(x=>norm(x[0])===term))results.append(action('手动添加「'+query.value.trim()+'」 · 待定位',()=>{toggle([query.value.trim(),null,null]);query.value='';paint()}))
      }
      query.maxLength=75;query.oninput=paint;query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}}
      asset('places-'+p.c[0]).then(group=>{
       if(ix!==renderIndex||!query.isConnected)return
       cities=(group[p.c+'-'+p.s]||[]).slice().sort((a,b)=>Number(!!names[b[0]])-Number(!!names[a[0]])||a[0].localeCompare(b[0]))
       paint()
      }).catch(()=>paint())
     }
    }
    function preview(){
     const all=mode==='country',selected={...p,s:all?'':p.s,cities:mode==='cities'?p.cities:[]}
     hint.textContent=!p.c?'先选择国家。可按整个国家、州省或具体城市开展规划。':!all&&hasRegions&&!p.s?'尚未选择州省':title(selected)+(mode==='cities'?' · 已选 '+p.cities.length+' 个城市':all?'':' · 覆盖整个行政区')
     error.textContent=''
    }
    const hint=node('div',undefined,'mp-preview');body.append(hint);preview()
    form.onsubmit=e=>{
     e.preventDefault()
     if(!p.c)return error.textContent='请选择国家或地区。'
     if(mode!=='country'&&hasRegions&&!p.s)return error.textContent='请选择州、省或行政区。'
     if(mode==='cities'&&!p.cities.length)return error.textContent='请至少选择一个城市。'
     if(mode==='country')p.s=''
     if(mode!=='cities')p.cities=[]
     const sig=x=>JSON.stringify([x.c,x.s,x.cities.map(a=>norm(a[0])).sort()])
     if(plans().some(t=>t.id!==p.id&&sig(t)===sig(p)))return error.textContent='已有相同范围的目标。请编辑现有计划，或调整城市范围。'
     step=2;show()
    }
   }else{
    body.innerHTML='<div class="mp-chosen"><strong>'+esc(title(p))+'</strong><p>'+esc(scope(p))+'</p></div><fieldset><legend>想和哪类商家合作？</legend><div id="mp-types"></div></fieldset><div class="mp-select-pair"><label>计划开通采购的商家数<input name="goal" type="number" min="1" max="1000000" step="1" required value="'+p.goal+'"></label><label>计划供货仓<select id="mp-hub"></select></label></div><div class="mp-preview" id="reach-preview"></div><label>经营要求（可选）<textarea name="notes" maxlength="400" rows="3" placeholder="例如，优先有展厅的泳池建材经销商，先从按箱试销开始。"></textarea></label><p class="mp-muted">保存为本项目的开发计划。不会自动联系商家，也不会改变仓库配送范围。</p>'
    const overlap=plans().some(x=>x.id!==original?.id&&x.c===p.c&&(!p.s||!x.s||x.s===p.s&&(!x.cities.length||!p.cities.length||x.cities.some(y=>p.cities.some(z=>z[0]===y[0])))))
    if(overlap)one('.mp-chosen',body).append(node('small','与已有计划存在重叠。相同商家会在各自计划内显示，不能直接累加。'))
    const wh=$('mp-hub')
    wh.add(new Option('暂不指定，先研究市场',''))
    for(const h of area().hubs)wh.add(new Option(h.name,h.id))
    wh.value=p.hub
    const update=()=>{
     p.hub=wh.value
     $('reach-preview').textContent=reach(p)+(p.hub?'。直线距离仅作开发参考，配送需要核价。':'。可随时补充海外仓。')
    }
    wh.onchange=update;update()
    const notes=form.elements.notes
    notes.value=p.notes;notes.oninput=()=>p.notes=notes.value
    form.elements.goal.oninput=e=>p.goal=Number(e.target.value)
    for(const label of types){
     const b=action(label,()=>{
      if(p.types.includes(label))p.types=p.types.filter(t=>t!==label);else p.types.push(label)
      b.setAttribute('aria-pressed',p.types.includes(label));error.textContent=''
     },'mp-chip')
     b.setAttribute('aria-pressed',p.types.includes(label));$('mp-types').append(b)
    }
    form.onsubmit=e=>{
     e.preventDefault()
     if(!p.types.length)return error.textContent='请至少选择一类合作商家。'
     if(p.id==='sample')p.id=Demo.uid()
     const list=[p,...plans().filter(x=>x.id!==original?.id)]
     persist(list,(original?'已更新':'已添加')+title(p),p.id)
    }
   }
  }
  show()
 }


 // Decode the local topology only when the map is visible. Project all layers alike.
 const canvas=one('.geo-canvas canvas'),frame=canvas.parentElement,pins=one('.mp-pins')
 const loadedAtlas=new Map()
 let view,drawId=0,drag,hitTest=null,moveDistance=0
 const merc=y=>Math.log(Math.tan(Math.PI/4+Math.max(-84,Math.min(84,y))*Math.PI/360))*180/Math.PI
 function decode(src,key){
  const {translate:t,scale:s}=src.transform
  const paths=src.arcs.map(a=>{let x=0,y=0;return a.map(([i,j])=>[(x+=i)*s[0]+t[0],-merc((y+=j)*s[1]+t[1])])})
  return src.objects[key].geometries.filter(g=>g.code!=='AQ').map(g=>{
   const path=new Path2D(),box=[180,180,-180,-180]
   const rings=g.type==='Polygon'?g.arcs:g.arcs.flat(1)
   for(const ring of rings){
    let start=true,prev=null
    for(const n of ring){
     const points=paths[n<0?~n:n]
     for(let i=0;i<points.length;i++){
      let [x,y]=points[n<0?points.length-1-i:i]
      if(prev!==null){while(x-prev>180)x-=360;while(x-prev< -180)x+=360}
      prev=x
      if(start)path.moveTo(x,y);else path.lineTo(x,y)
      start=false
      box[0]=Math.min(x,box[0]);box[1]=Math.min(y,box[1]);box[2]=Math.max(x,box[2]);box[3]=Math.max(y,box[3])
     }
    }
    path.closePath()
   }
   return {path,box,code:g.code}
  })
 }
 async function boundaries(usa){
  if(!loadedAtlas.has('world'))loadedAtlas.set('world',decode(await asset('world'),'countries'))
  if(usa&&!loadedAtlas.has('states')){
   const us=await asset('us')
   for(const k of ['states','counties'])loadedAtlas.set(k,decode(us,k))
  }
 }
 const coords=x=>x?.[1]!=null&&x[2]!=null?[x[2],-merc(x[1])]:null
 const centerOf=p=>coords(region(p.c,p.s))||coords(directory[p.c])
 const validCities=p=>p.cities.filter(x=>coords(x))
 function focus(p,w,h){
  if(!p||world)return {x:0,y:-31,s:Math.min(w/375,h/255)}
  let positions=validCities(p).map(coords),minSpan=1.25
  const shape=loadedAtlas.get(p.s?'states':'world')?.find(g=>g.code===(p.s||p.c))
  if(!positions.length&&shape&&(!p.s||p.c==='US')&&shape.box[2]-shape.box[0]<160)positions=[shape.box.slice(0,2),shape.box.slice(2)]
  if(!positions.length){
   positions=[centerOf(p)||[0,0]];minSpan=p.s?7:26
   if(p.c==='US'&&!p.s)positions=[[-125,-merc(24)],[-66,-merc(49)]]
   if(p.c==='US'&&p.s==='AK')minSpan=50
  }
  if(!p.s&&p.c==='US')positions=[[-125,-merc(24)],[-66,-merc(49)]]
  const xs=positions.map(q=>q[0]),ys=positions.map(q=>q[1])
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
  return {x:(a+b)/2,y:(c+d)/2,s:Math.min((w-128)/Math.max(minSpan,b-a),(h-165)/Math.max(minSpan*.65,d-c))}
 }
 async function drawMap(p,same=false){
  const ix=++drawId
  if(!directory||inWarehouse||!frame.clientWidth)return
  $('mp-local').setAttribute('aria-pressed',!world);$('mp-world').setAttribute('aria-pressed',world)
  try{await boundaries(p?.c==='US'&&!world)}catch{pins.textContent='暂时无法读取底图。仍可在下方选择目标地区。';return}
  if(drawId!==ix||inWarehouse)return
  const w=frame.clientWidth,h=frame.clientHeight,dpr=Math.min(devicePixelRatio||1,2)
  if(!same||!view)view=focus(p,w,h)
  const {x,y,s}=view,ox=w/2-x*s,oy=h/2-y*s
  canvas.width=w*dpr;canvas.height=h*dpr
  const ctx=canvas.getContext('2d')
  ctx.setTransform(dpr*s,0,0,dpr*s,dpr*ox,dpr*oy);ctx.lineJoin='round'
  const us=p?.c==='US'&&!world,countries=new Set((world?shown():p?[p]:[]).map(a=>a.c))
  function layer(name,fill,stroke,width){
   for(const g of loadedAtlas.get(name)){
    const [a,b,c,d]=g.box
    if(a*s+ox>w||b*s+oy>h||c*s+ox<0||d*s+oy<0)continue
    const color=fill(g)
    if(color){ctx.fillStyle=color;ctx.fill(g.path,'evenodd')}
    ctx.strokeStyle=stroke;ctx.lineWidth=width/s;ctx.stroke(g.path)
   }
  }
  layer('world',g=>us&&g.code==='US'?null:countries.has(g.code)?p?.s&&!world?'#dee9da':'#b0d8c0':'#ecefe6','#aebfb9',.85)
  if(us){
   layer('states',g=>p.s===g.code?'#dcebd7':'#edf1e9','#aabfb8',1.1)
   if(s>10)layer('counties',()=>null,'#ffffff',1.1)
   layer('states',()=>null,'#8eaea5',1.05)
  }
  // Hit-testing uses the same projected paths as the visible basemap.
  hitTest=(a,b)=>{
   const test=(key)=>loadedAtlas.get(key)?.find(g=>g.code&&a>=g.box[0]&&a<=g.box[2]&&b>=g.box[1]&&b<=g.box[3]&&ctx.isPointInPath(g.path,(a*s+ox)*dpr,(b*s+oy)*dpr,'evenodd'))
   const state=us&&test('states')
   if(state&&region('US',state.code))return {c:'US',s:state.code}
   const c=test('world')?.code
   return c&&directory[c]?{c}:null
  }
  const tip=$('mp-tip')
  tip.hidden=false;tip.textContent=us?'点击州界内设置目标':'点选国家设置目标'
  pins.replaceChildren()
  const occupied=[]
  const point=([a,b])=>[a*s+ox,b*s+oy]
  const checksForCollision=p&&!world?validCities(p).map(c=>point(coords(c))):[]
  function mark(pos,label,kind,handler,chosen=false){
   if(!pos)return
   const [x,y]=point(pos)
   if(x<0||y<0||x>w||y>h)return
   const b=handler?action('',handler,'mp-pin '+kind):node('div',undefined,'mp-pin '+kind)
   if(handler)b.setAttribute('aria-pressed',chosen)
   b.innerHTML='<i>'+(kind==='depot'?icon('warehouse',17):'')+'</i><span>'+esc(label)+'</span>'
   b.style.left=x+'px';b.style.top=y+'px';pins.append(b)
   const text=one('span',b),width=text.offsetWidth
   const places=[[17,-11],[-width-17,-11],[-width/2,17],[-width/2,-37],[12,13],[-width-12,13]]
   let ok=false
   for(const [a,b] of places){
    const l=x+a,t=y+b
    if(checksForCollision.some(([mx,my])=>Math.hypot(mx-x,my-y)>2&&mx>=l-11&&mx<=l+width+11&&my>=t-11&&my<=t+33))continue
    if(l<2||l+width>w-3||t<42||t>h-46||occupied.some(o=>o[0]<l+width+4&&o[2]>l-4&&o[1]<t+21&&o[3]>t))continue
    text.style.left=a+'px';text.style.top=b+'px';occupied.push([l,t,l+width,t+21]);ok=true;break
   }
   if(!ok){text.hidden=true;b.setAttribute('aria-label',label);b.title=label}
  }
  if(world||!p){
   for(const item of shown())mark(centerOf(item),title(item),'plan',()=>choose(item.id))
   return
  }
  const selected=validCities(p).find(a=>a[0]===selectedCity)
  const zs=zones(p),h1=hub(p)
  const checks=validCities(p).sort((a,b)=>Number(b===selected)-Number(a===selected))
  const overlap=h1&&checks.some(x=>distance(h1,x)*s/100<15)
  if(h1){
   const [a,b]=point([h1.lon,-merc(h1.lat)])
   ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0)
   const scale=s/(111.195*Math.cos(h1.lat*Math.PI/180))
   if(Number.isFinite(scale)&&scale>0&&scale*h1.radius>5&&Math.hypot(a-w/2,b-h/2)<Math.max(w,h)){
    ctx.beginPath();ctx.arc(a,b,scale*h1.radius,0,Math.PI*2);ctx.fillStyle='#1c866608';ctx.fill()
    ctx.strokeStyle='#438168ac';ctx.lineWidth=1.5;ctx.setLineDash([6,5]);ctx.stroke()
    if(selected){
     const [ex,ey]=point(coords(selected))
     ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(ex,ey);ctx.strokeStyle='#1a5948';ctx.lineWidth=2;ctx.stroke()
    }
   }
   ctx.restore()
  }
  if(h1&&!overlap)mark([h1.lon,-merc(h1.lat)],'供货仓','depot',()=>{territoryHub=h1.id;territoryRadius=null;setView(true)})
  for(const x of checks){
   const z=zs.find(z=>z.name===x[0])
   const same=overlap&&distance(h1,x)*s/100<15
   mark(coords(x),x[0]+(same?' · 仓':'')+(z?.active_count&&w>480?' · '+z.active_count+' 家已开通':''),same?'depot':z?.active_count?'partner':'plan',()=>pin(p,x),x===selected)
  }
  if(!checks.length)mark(centerOf(p),title(p)+(p.cities.length?' · 待定位':''),'plan')
  if(!selected&&p.c==='US'&&p.s==='FL'&&checks.length>1&&w>520){
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#547582';ctx.font='italic 15px Georgia';ctx.textAlign='center'
   const [cx,cy]=point([-83.06,-merc(27.64)]);if(cx>58&&cx<w-50)ctx.fillText('Gulf of Mexico',cx,cy)
  }
 }
 function zoomBy(n){if(!view)return;view.s=Math.min(750,Math.max(.5,view.s*n));drawMap(active(),true)}
 $('mp-minus').onclick=()=>zoomBy(.72);$('mp-plus').onclick=()=>zoomBy(1.4)
 $('mp-fit').onclick=()=>drawMap(active())
 $('mp-local').onclick=()=>{world=false;drawMap(active())}
 $('mp-world').onclick=()=>{world=true;drawMap(active())}
 canvas.onpointerdown=e=>{if(view){moveDistance=0;drag=[e.clientX,e.clientY,view.x,view.y];canvas.setPointerCapture(e.pointerId)}}
 canvas.onpointermove=e=>{
  if(!drag){if(hitTest&&view){
   const a=(e.offsetX-frame.clientWidth/2)/view.s+view.x,b=(e.offsetY-frame.clientHeight/2)/view.s+view.y
   const place=hitTest(a,b)
   canvas.style.cursor=place?'pointer':'grab'
   if(place)$('mp-tip').textContent=(place.s?rname(place.c,place.s):country(place.c))+' · 点选设为目标'
   else $('mp-tip').textContent='拖动查看周边市场'
  }return}
  moveDistance=Math.max(moveDistance,Math.hypot(e.clientX-drag[0],e.clientY-drag[1]))
  if(moveDistance<5)return
  view.x=Math.max(-180,Math.min(180,drag[2]-(e.clientX-drag[0])/view.s));view.y=Math.max(-170,Math.min(170,drag[3]-(e.clientY-drag[1])/view.s));drawMap(active(),true)
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
  if(drag&&moveDistance<5&&hitTest&&e.button===0){
   const place=hitTest((e.offsetX-frame.clientWidth/2)/view.s+view.x,(e.offsetY-frame.clientHeight/2)/view.s+view.y)
   if(place)editor(null,1,place)
  }
  drag=null
 }
 new ResizeObserver(()=>{if(directory&&!inWarehouse)drawMap(active())}).observe(frame)
 setView(false)
 return {load,leave(){inWarehouse=false},showWarehouse(){inWarehouse=true}}
})()


;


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


;


// Compact single-sheet XLSX interchange. No workbook scripts, links or formulas are executed.
const Workbook=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
 const fail=m=>{throw Error(m)}
 function csv(s){
  const line=s.split(/\r?\n/)[0]||'',sep=line.includes('\t')?'\t':line.includes(';')&&!line.includes(',')?';':','
  let q=false,cell='',row=[],rows=[]
  for(let i=0;i<s.length;i++){
   const c=s[i]
   if(c==='"'&&q&&s[i+1]==='"'){cell+='"';i++}
   else if(c==='"'&&(q||!cell))q=!q
   else if(!q&&c===sep){row.push(cell);cell=''}
   else if(!q&&/[\n\r]/.test(c)){if(c==='\r'&&s[i+1]==='\n')i++;rows.push([...row,cell]);row=[];cell=''}
   else cell+=c
   if(row.length>150||rows.length>5001)fail('请分批导入，每批最多 5000 行、150 列。')
  }
  if(q)fail('引号没有闭合，请检查表格。')
  if(row.length||cell)rows.push([...row,cell])
  return rows
 }
 const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
 const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i})
 function crc(a){let v=-1;for(const b of a)v=table[(v^b)&255]^(v>>>8);return (v^-1)>>>0}
 async function unzip(a){
  const d=view(a),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true)
  let e=a.length-22
  while(e>=0&&l(e)!==0x06054b50)e--
  if(e<0||u(e+10)>1500)fail('无法读取工作簿，请另存为未加密的 .xlsx 文件。')
  let i=l(e+16),left=24*1024*1024
  const entries=new Map()
  for(let n=u(e+10);n--;){
   if(l(i)!==0x02014b50)fail('工作簿目录已损坏。')
   const name=dec.decode(a.slice(i+46,i+46+u(i+28)))
   entries.set(name,{p:l(i+42),method:u(i+10),size:l(i+20),check:l(i+16)})
   i+=46+u(i+28)+u(i+30)+u(i+32)
  }
  return async name=>{
   if(!entries.has(name))return null
   const {p,method,size,check}=entries.get(name),start=p+30+u(p+26)+u(p+28)
   let raw=a.subarray(start,start+size)
   if(method===8){
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),blocks=[]
    let total=0
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>left){reader.cancel();fail('解压内容过大，请拆分工作表。')}blocks.push(value)}
    raw=new Uint8Array(await new Blob(blocks).arrayBuffer())
   }else if(method!==0)fail('不支持此压缩方式，请另存为 CSV。')
   if((left-=raw.length)<0||crc(raw)!==check)fail('工作表过大或校验失败。')
   return dec.decode(raw)
  }
 }
 const col=i=>i>=26?col(Math.floor(i/26)-1)+String.fromCharCode(65+i%26):String.fromCharCode(65+i)
 async function read(file){
  if(file.size>10*1024*1024)fail('文件超过 10 MB，请分批导入。')
  const a=new Uint8Array(await file.arrayBuffer())
  if(!/\.xlsx$/i.test(file.name)){
   if(!/\.(csv|tsv|txt)$/i.test(file.name))fail('支持 .xlsx、CSV 和制表符文本。请将 .xls 另存为 .xlsx。')
   let str
   try{str=dec.decode(a)}catch{str=new TextDecoder('gb18030').decode(a)}
   return csv(str)
  }
  const get=await unzip(a)
  const xml=async p=>{
   const src=await get(p);if(!src)return null
   if(/<!DOCTYPE|<!ENTITY/i.test(src))fail('工作簿包含不支持的声明。')
   const m=new DOMParser().parseFromString(src,'application/xml')
   if(m.querySelector('parsererror'))fail('无法解析工作表。')
   return m
  }
  const all=(x,n)=>Array.from(x?.getElementsByTagNameNS('*',n)||[])
  const first=all(await xml('xl/workbook.xml'),'sheet')[0],rel=first?.getAttribute('r:id')
  const target=all(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(x=>x.getAttribute('Id')===rel)?.getAttribute('Target')
  const path=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml'
  const sheet=await xml(path);if(!sheet)fail('第一张表无法读取。')
  const text=x=>all(x,'t').map(t=>t.textContent).join('')
  const shared=all(await xml('xl/sharedStrings.xml'),'si').map(text)
  const rows=[]
  for(const row of all(sheet,'row')){
   const idx=+(row.getAttribute('r')||rows.length+1)-1
   if(!Number.isInteger(idx)||idx<0||idx>5000)fail('请将表格限制在 5001 行以内。')
   const out=[]
   for(const c of all(row,'c')){
    const t=c.getAttribute('t'),ref=c.getAttribute('r')||'',raw=all(c,'v')[0]?.textContent
    if(raw==null&&t!=='inlineStr'&&!all(c,'f').length)continue
    const j=ref?Array.from(ref.replace(/\d/g,'')).reduce((v,r)=>26*v+r.charCodeAt(0)-64,0)-1:out.length
    if(j<0||j>=150)fail('请将工作表限制在 150 列以内。')
    if(t==='e'||all(c,'f').length)fail('请将 '+ref+' 的公式或错误单元格粘贴为值再导入。')
    out[j]=t==='inlineStr'?text(c):t==='s'?shared[+raw]:raw
   }
   rows[idx]=out
  }
  return Array.from(rows,r=>r||[])
 }
 function pack(files){
  const parts=[],dirs=[]
  let off=0,dirSize=0
  const header=n=>{const a=new Uint8Array(n),d=view(a);return {a,s:(i,v)=>d.setUint16(i,v,true),l:(i,v)=>d.setUint32(i,v,true)}}
  for(const [k,v] of Object.entries(files)){
   const name=enc.encode(k),b=enc.encode(v),h=header(30),dir=header(46)
   h.l(0,0x04034b50);h.s(4,20);h.s(12,33);h.l(14,crc(b));h.l(18,b.length);h.l(22,b.length);h.s(26,name.length)
   dir.l(0,0x02014b50);dir.s(4,20);dir.a.set(h.a.subarray(4),6);dir.l(42,off)
   parts.push(h.a,name,b);dirs.push(dir.a,name);off+=30+name.length+b.length;dirSize+=46+name.length
  }
  const end=header(22);end.l(0,0x06054b50);end.s(8,dirs.length/2);end.s(10,dirs.length/2);end.l(12,dirSize);end.l(16,off)
  return new Blob([...parts,...dirs,end.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
 const clean=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function write(rows,widths=[]){
  const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main',pkg=ns+'package/2006/relationships'
  const data=rows.map((r,i)=>`<row r="${i+1}" ht="23" customHeight="1">${r.map((v,j)=>`<c r="${col(j)}${i+1}" s="${i?0:1}" ${typeof v==='number'?`t="n"><v>${v}</v>`:`t="inlineStr"><is><t xml:space="preserve">${clean(v)}</t></is>`}</c>`).join('')}</row>`).join('')
  return pack({
   '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
   '_rels/.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
   'xl/workbook.xml':`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
   'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
   'xl/styles.xml':`<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF194735"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
   'xl/worksheets/sheet1.xml':`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${Array.from({length:Math.max(...rows.map(r=>r.length))},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${widths[i]||21}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData></worksheet>`
  })
 }
 return {csv,read,write,unzip}
})()


;


// A separate, user-owned inventory ledger. Each row is one SKU at one warehouse.
// All prices in records and quote snapshots use integer cents.
const Goods=(()=>{
 const schema=[
 ['sku','SKU','text','商品编码|货号|编码|product sku|item no|产品编号'],
 ['name','商品名称','text','品名|商品|名称|产品名称|name|title|product name|product'],
 ['wh','发货仓','text','仓库|仓库名称|海外仓|warehouse|location'],
 ['stock','实物库存','count','库存|现存量|库存数量|stock|on hand|quantity|qty'],
 ['price','供货价','cash','分销价|分销单价|分销价格|经销价|经销价格|供货价格|分销价usd|分销价格usd|批发价|供货价usd|price|wholesale price|unit price|dealer price|trade price|trade price usd|distribution price|单价'],
 ['unit','销售单位','text','单位|unit'],
 ['nameEn','英文品名','text','英文名称|英文商品名|英文商品名称|english name|product name en'],
 ['spec','规格型号','text','规格|型号|variant|spec'],
 ['brand','品牌','text','brand'],['category','品类','text','分类|category'],['barcode','条码','text','barcode|upc'],
 ['pack','每箱件数','positive','装箱数|pcs per carton'],['weight','单位毛重 kg','weight','重量|毛重|weight|kg'],
 ['size','包装尺寸 cm','text','包装尺寸|尺寸|dimensions'],
 ['locked','其他已占用','count','已锁库存|锁定库存|reserved'],['buffer','保护库存','count','安全库存|buffer'],
 ['moq','起订量','positive','moq'],['cost','单位成本','cash','成本价|成本|cost'],
 ['tiers','阶梯价','text','tiers|阶梯价格|数量折扣|volume pricing|tiered pricing'],['drop','中性代发','bool','代发|dropship|dropshipping'],
 ['fee','代发操作费','cash','handling'],['region','配送国家','text','国家|country'],
 ['prefix','邮编前缀','text','邮编|zip prefix'],['base','每单运费','cash','运费|base freight'],
 ['extra','每单位运费','cash','每件运费'],['days','备货天数','count','lead days'],
 ['returns','售后条款','text','returns'],['asset','素材网址','text','assets|url']
 ]
 const byKey=Object.fromEntries(schema.map(r=>[r[0],r])),headers=schema.map(r=>r[1])
 const key=(sku,wh)=>JSON.stringify([sku.trim().toUpperCase(),wh.trim().toUpperCase()])
 const trim=v=>String(v??'').trim()
 const fail=s=>{throw Error(s)}
 const cents=v=>{
  const s=trim(v).replace(/^\$|^USD\s*/i,'')
  if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))fail('请输入非负美元金额，最多两位小数')
  return Math.round(+s*100)
 }
 function tiers(text,price,min){
  let n=min,p=price
  if(!text)return []
  return text.split(/[;；\n]/).map(v=>{
   const [qty,val,...rest]=v.trim().split(/[:：]/)
   if(rest.length||!/^\d+$/.test(qty)||+qty<=n||+qty>9999999)fail('阶梯数量应大于起订量并逐级增加，如 10:48;50:45')
   const rate=cents(val)
   if(!rate||rate>=p)fail('阶梯单价应大于零并逐级降低')
   n=+qty;p=rate;return [n,p]
  })
 }
 function parse(row){
  const a={}
  for(const [k,label,t] of schema){
   let v=trim(row[k])
   if(!v&&['moq','buffer','locked','unit','drop'].includes(k))v=({moq:'1',buffer:'0',locked:'0',unit:'件',drop:'否'})[k]
   if(!v&&['sku','name','wh','stock','price'].includes(k))fail(label+'必填')
   if(v.length>(k==='returns'||k==='asset'?800:150))fail(label+'过长')
   if(!v){a[k]=t==='text'?'':null;continue}
   if(t==='cash'){try{a[k]=cents(v)}catch(err){fail(label+' · '+err.message)}}
   else if(t==='weight'){if(!/^\d{1,5}(\.\d{1,3})?$/.test(v)||+v<=0)fail('单位毛重需大于零，最多三位小数');a[k]=+v}
   else if(t==='count'||t==='positive'){if(!/^\d{1,7}$/.test(v)||t==='positive'&&!+v)fail(label+'需填写'+(t==='count'?'非负':'正')+'整数');a[k]=+v}
   else if(t==='bool'){if(!/^(是|否|允许|不允许|yes|no|true|false|0|1)$/i.test(v))fail('中性代发请填写是或否');a[k]=/^(是|允许|yes|true|1)$/i.test(v)}
   else a[k]=v
  }
  if(!a.price)fail('供货价须大于零')
  if(a.locked>a.stock)fail('其他已占用超过实物库存')
  if(a.asset&&!/^https:\/\/[^\s]+$/i.test(a.asset))fail('素材网址请使用 HTTPS')
  if(a.prefix&&!a.region)fail('指定邮编前缀时需填写配送国家')
  if(a.prefix&&!/^[a-z0-9]{1,10}([,，][a-z0-9]{1,10})*$/i.test(a.prefix))fail('邮编前缀用英文逗号分开，不含空格')
  a.key=key(a.sku,a.wh);a.steps=tiers(a.tiers,a.price,a.moq)
  return a
 }
 const raw=a=>Object.fromEntries(schema.map(([k,,t])=>[k,a?.[k]==null?'':t==='cash'?a[k]/100:t==='bool'?(a[k]?'是':'否'):a[k]]))
 const cells=a=>Object.values(raw(a))
 function reserved(db,k){return db.quotes.reduce((n,q)=>n+(q.state==='held'?q.lines.reduce((m,l)=>m+(l.key===k?l.qty:0),0):0),0)}
 const available=(db,a)=>Math.max(0,a.stock-a.buffer-a.locked-reserved(db,a.key))
 const normalize=x=>trim(x).toLowerCase().replace(/[\s_()（）/$.-]/g,'')
 function mapping(header){
  return Object.fromEntries(schema.map(([k,label,,alias])=>[k,[label,...alias.split('|')].map(h=>header.findIndex(c=>normalize(c)===normalize(h))).find(i=>i>=0)??-1]))
 }
 function validate(db,rows,map){
  const seen=new Set(),cols=new Set(),out=[],errors=[],existing=new Map(db.items.map(a=>[a.key,a]))
  for(const [k,i] of Object.entries(map)){
   if(i<0)continue
   if(cols.has(i))fail('重复匹配列，请检查 '+byKey[k][1])
   cols.add(i)
  }
  for(const [k,label] of schema.slice(0,5))if(!(map[k]>=0))fail('请选择「'+label+'」对应列')
  if(rows.length>5001)fail('每批最多 5000 行。')
  rows.slice(1).forEach((r,i)=>{
   if(!r.some(c=>trim(c)))return
   try{
    const patch=Object.fromEntries(Object.entries(map).filter(([,j])=>j>=0).map(([k,j])=>[k,trim(r[j])]))
    const old=existing.get(key(patch.sku,patch.wh))
    const a=parse({...raw(old),...patch})
    if(seen.has(a.key))fail('此 SKU 在同一仓库重复出现')
    seen.add(a.key)
    if(old&&old.unit!==a.unit&&reserved(db,a.key))fail('已有预留的商品不能变更销售单位')
    if(a.stock-a.locked<reserved(db,a.key))fail('库存低于报价已预留数量')
    out.push({a,old,no:i+2})
   }catch(e){errors.push([i+2,e.message])}
  })
  if(!out.length&&!errors.length)fail('未找到商品行，请在表头下方填写数据。')
  return {out,errors}
 }
 function quote(db,a,qty,dest){
  const rate=a.steps.reduce((p,[n,v])=>qty>=n?v:p,a.price),goods=rate*qty
  const zip=trim(dest.zip).replace(/\s/g,'').toUpperCase()
  let issue=''
  if(!Number.isInteger(qty)||qty<a.moq||qty>9999999)issue='起订量为 '+a.moq+' '+a.unit
  else if(qty>available(db,a))issue='可分销数量不足'
  else if(dest.drop&&!a.drop)issue='该商品未开通中性代发'
  else if(dest.drop&&a.fee==null)issue='请确认代发操作费，免收填 0'
  else if(dest.ship&&(!a.region||normalize(a.region)!==normalize(dest.country)))issue='配送国家未设置或不匹配'
  else if(dest.ship&&(!zip||!a.prefix||!a.prefix.toUpperCase().split(/[,，]/).some(p=>zip.startsWith(p))))issue='邮编未匹配配送规则'
  else if(dest.ship&&(a.base==null||a.extra==null))issue='请补全运费，免收填 0'
  const freight=dest.ship?a.base+qty*a.extra:0,fee=dest.drop?a.fee:0
  if(!Number.isSafeInteger(goods+freight+fee))issue='金额超出范围'
  return {key:a.key,sku:a.sku,name:a.nameEn||a.name,wh:a.wh,unit:a.unit,spec:a.spec,qty,rate,goods,fee,freight,total:goods+fee+freight,days:a.days,terms:a.returns,issue}
 }
 function move(db,id,next){
  const q=db.quotes.find(x=>x.id===id)
  if(!q||!({draft:['held','void'],held:['draft','shipped']}[q.state]||[]).includes(next))fail('请刷新报价状态')
  const counts=new Map()
  for(const l of q.lines)counts.set(l.key,(counts.get(l.key)||0)+l.qty)
  for(const [k,n] of counts){
   const a=db.items.find(x=>x.key===k)
   if(next==='held'&&(!a||available(db,a)<n))fail('可分销库存已变化，无法预留')
   if(next==='shipped'&&(!a||a.stock<n))fail('实物库存不足')
  }
  if(next==='held'&&q.lines.some(l=>db.items.find(a=>a.key===l.key)?.unit!==l.unit))fail('销售单位已变化，请重新报价')
  if(next==='held'&&q.origin==='store'&&q.lines.some(l=>db.hidden?.includes(l.key)))fail('包含已下架商品，无法确认采购。')
  if(next==='held'&&q.valid<today())fail('报价已过有效期，请重新报价')
  if(next==='shipped')for(const [k,n] of counts)db.items.find(a=>a.key===k).stock-=n
  q.state=next;q.updated=Date.now()
 }
 const today=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
 return {schema,headers,parse,raw,cells,available,reserved,mapping,validate,quote,move,today,key}
})()


;


// Sole data source for owner catalog, dealer pricing, purchase requests and holds.
const TradeLedger=(()=>{
 const G=Goods,key='jbr.goods.v1',init=()=>({items:[],quotes:[],supplier:'',rev:'',history:[]})
 function read(){
  const db=JSON.parse(localStorage.getItem(key)||'null')||init()
  if(!Array.isArray(db.items)||!Array.isArray(db.quotes))throw Error('Invalid ledger')
  return db
 }
 function write(prev,label,update){
  const current=read()
  if(current.rev!==prev.rev)throw Error('另一窗口已更新货盘，请刷新后重试。')
  const next=structuredClone(current)
  update(next)
  next.rev=crypto.randomUUID()
  next.history=[{at:Date.now(),label},...(next.history||[])].slice(0,150)
  if(read().rev!==prev.rev)throw Error('货盘刚刚发生变化，请刷新后重试。')
  try{localStorage.setItem(key,JSON.stringify(next))}catch{throw Error('本机存储不足，未保存。请先备份。')}
  return next
 }
 const visible=(db,a)=>!db.hidden?.includes(a.key)
 const name=a=>a.nameEn||a.name
 const mode=q=>q.dest.drop?'Neutral dropshipping':q.dest.ship?'Local delivery':'Warehouse pickup'
 const translate=(m,a)=>m?(m.startsWith('起订量')?'Minimum '+a.moq+' '+a.unit+'. Enter whole units.':({
  '可分销数量不足':'Not enough stock at this warehouse.',
  '该商品未开通中性代发':'Neutral shipping is unavailable for this item.',
  '请确认代发操作费，免收填 0':'Handling fee needs confirmation.',
  '配送国家未设置或不匹配':'Choose a supported country or warehouse pickup.',
  '邮编未匹配配送规则':'No delivery rate for this postal code.',
  '请补全运费，免收填 0':'Freight needs confirmation.'
 })[m]||'Check the quantity and delivery terms.'):''
 function review(db,cart,dest){
  const index=new Map(db.items.map(a=>[a.key,a]))
  const seen=new Set()
  const lines=cart.map(c=>{
   const a=index.get(c.key)
   if(!a||!visible(db,a))return {...c,issue:'Removed from the catalog. Remove this line.'}
   if(seen.has(c.key))throw Error('Duplicate item. Refresh the basket.')
   seen.add(c.key)
   const l=G.quote(db,a,c.qty,dest)
   l.issue=translate(l.issue,a)
   if(c.unit&&c.unit!==a.unit)l.issue='Unit changed. Remove this line and add it again.'
   return l
  })
  const total=lines.reduce((v,l)=>v+l.total,0)
  return {lines,total,ok:!!lines.length&&lines.every(l=>!l.issue)&&Number.isSafeInteger(total)}
 }
 function submit(db,cart,dest,contact,reviewed){
  const dealer=contact.company.trim(),ref=contact.reference.trim(),notes=contact.notes.trim()
  if(!dealer||!ref)throw Error('Enter your company and purchase reference.')
  if(db.quotes.some(q=>q.origin==='store'&&q.state!=='void'&&q.dealer.toLowerCase()===dealer.toLowerCase()&&q.reference.toLowerCase()===ref.toLowerCase()))throw Error('This reference already exists for your company. Check your requests.')
  const r=review(db,cart,dest)
  if(!r.ok||JSON.stringify(r)!==JSON.stringify(reviewed))throw Error('Supply changed. Review the latest quantities and prices.')
  const q={id:'PO-'+G.today().replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8).toUpperCase(),origin:'store',dealer,reference:ref,notes,supplier:db.supplier||'Dealer Direct',dest,lines:r.lines,total:r.total,state:'draft',created:Date.now(),valid:G.today(7)}
  return write(db,'商城收到采购申请 '+q.id+' · '+dealer,d=>d.quotes.unshift(q))
 }
 return {key,init,read,write,name,mode,visible,translate,review,submit}
})()


;


const goodsDesk=(()=>{
 const G=Goods,W=Workbook,E=esc,el=$,money=Network.usd,key=TradeLedger.key
 const original=one('[data-page=stock]'),old=document.createElement('div'),home=document.createElement('div')
 old.append(...original.childNodes);home.id='goods-desk';original.append(home,old)
 const initial=TradeLedger.init
 let db=initial(),tab='items',query='',wh='',state='',page=0,basket=new Map(),unavailable=false
 const portal=()=>'<a href="/store.html" target="_blank" rel="noopener" class="btn">'+icon('distribution',17)+'经销商城</a>'
 const header=()=>one('.workspace-footer span')
 const read=()=>{
  try{
   const saved=TradeLedger.read()
   if(!Array.isArray(saved.items)||!Array.isArray(saved.quotes))throw Error()
   db=saved;unavailable=false
  }catch{unavailable=true}
 }
 const uid=()=>crypto.randomUUID()
 function write(label,update){
  if(unavailable)throw Error('无法读取本机货盘，已停止写入。')
  db=TradeLedger.write(db,label,update)

 }
 const bind=(id,fn)=>{if(el(id))el(id).onclick=fn}
 const on=(sel,fn,at=home)=>at.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b))
 const download=(name,blob)=>{
  const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 const xls=(name,rows,widths)=>download(name+'.xlsx',W.write(rows,widths))
 const button=(id,t,cl='btn',ic='')=>`<button type="button" class="${cl}" id="${id}">${ic?icon(ic,17):''}${t}</button>`
 const option=(k,s,v)=>`<option value="${E(k)}" ${k===v?'selected':''}>${E(s)}</option>`
 const when=n=>new Date(n).toLocaleString('zh-CN',{hour12:false})
 const status=a=>G.available(db,a)<a.moq?'不足起订量':a.cost!=null&&a.cost>=a.price?'检查售价':'可供货'

 const alertRow='<div class="gd-alert" role="alert"></div>'
 function alertMsg(m){const box=layer.open?one('.gd-alert',layer):one('.gd-alert',home);if(box){box.textContent=m;box.scrollIntoView({block:'nearest'})}else msg(m,true)}
 function done(s,next=tab){closeLayer();tab=next;render();msg(s)}
 function form(title,inner,fn,cl=''){
  panel(title,`<form class="gd-form" id="gd-form">${inner}</form>`,'gd-modal '+cl)
  const f=el('gd-form')
  f.onsubmit=e=>{
   e.preventDefault()
   try{fn(Object.fromEntries(new FormData(f)),e.submitter?.value)}
   catch(err){alertMsg(err.message)}
  }
  return f
 }
 const emptyNotice='货盘保存在当前浏览器，跨经营项目共用。清除网站数据会丢失记录，请定期导出。'

 const work=one('[data-page=operations]'),live=document.createElement('div')
 live.id='gd-live';work.prepend(live)
 let example=false
 function openDesk(section='items'){tab=section;example=false;clear();navigateStudio('stock')}
 function situation(){
  const active=!example&&(db.items.length||db.quotes.length)
  document.body.classList.toggle('gd-real',!!active)
  if(!active){
   live.innerHTML=`<div class="gd-access"><span>${icon('stock',18)} 当前为示例经营记录</span>${button('gd-return',db.items.length||db.quotes.length?'查看我的供货记录':'导入我的商品','text-action')}</div>`
   bind('gd-return',()=>{if(db.items.length||db.quotes.length){example=false;navigate('operations')}else openDesk()})
   return
  }
  document.body.classList.add('gd-active','gd-private')
  header().textContent='本机供货记录 · 已连接本机经销商城'
  el('mode-info').innerHTML=icon('stock',16)+' 本机记录'
  el('mode-info').onclick=()=>openDesk('history')
  const held=db.quotes.filter(q=>q.state==='held'),exp=held.filter(q=>q.valid<G.today())
  const low=db.items.filter(a=>G.available(db,a)<a.moq)
  const ready=new Set(db.items.filter(a=>G.available(db,a)>=a.moq).map(a=>a.sku.toUpperCase())).size
  const places=[...new Set(db.items.map(a=>a.wh))]
  const incoming=db.quotes.filter(q=>q.origin==='store'&&q.state==='draft'&&q.valid>=G.today()).length
  const n=db.quotes.filter(q=>q.state==='draft'&&q.valid>=G.today()&&q.origin!=='store').length
  live.innerHTML=`<div class="dx-heading"><div><h1>我的生意</h1><p>${E(db.supplier||'本机货盘')} · ${places.length} 个发货仓</p></div><div class="dx-actions">${portal()}${button('gd-demo','查看演示流程') }${button('gd-work','管理商品与报价','primary','stock')}</div></div>
  <div class="gd-overview gd-focus"><div><h2>${ready} 款商品可供货，${held.length} 份报价已预留库存</h2>
  <p>${incoming?incoming+' 份经销商城采购申请待确认。':exp.length?'有 '+exp.length+' 份报价已到期，库存仍在预留，请核实后释放。':low.length?'有 '+low.length+' 条仓库库存不足起订量，请核对可售数量。':''+(n?'还有 '+n+' 份有效报价未预留库存。':'当前没有待预留的有效报价。')}</p></div>${button('gd-attn',incoming?'处理采购':exp.length?'核对到期报价':low.length?'查看缺货':n?'核对报价':'选品报价')}</div>
  <div class="gd-columns"><section class="dx-box"><header><strong>近期报价与采购</strong>${button('gd-see','全部报价','text-action')}</header>
  ${db.quotes.slice(0,6).map((q,i)=>`<button class="dx-row dx-flex" data-recent="${i}"><div><strong>${E(q.dealer)}</strong><small>${E(q.id)} · ${E(q.valid)} 到期</small></div><b>${money(q.total)}</b><span class="dx-tag">${statusLabel(q)}</span></button>`).join('')||'<div class="dx-empty">在货盘勾选商品，为经销商创建报价。</div>'}</section>
  <section class="dx-box"><header><strong>各仓供货情况</strong></header>
  ${places.map((v,i)=>{const all=db.items.filter(a=>a.wh===v),short=all.filter(a=>G.available(db,a)<a.moq).length;return `<button class="dx-row dx-flex" data-place="${i}"><div><strong>${E(v)}</strong><small>${all.length} 款 · ${short} 款不足起订量</small></div><b>查看货盘</b></button>`}).join('')}</section></div>
  <p class="dx-note">这里只统计当前浏览器里的商品和报价。报价金额未计为收入。商城采购申请与货盘共用本机记录。</p>`
  bind('gd-demo',()=>{example=true;navigate('operations')})
  bind('gd-work',()=>openDesk());bind('gd-see',()=>openDesk('quotes'))
  bind('gd-attn',()=>{if(incoming){view='requests';navigateStudio('distribution');return}if(exp.length||!low.length)return openDesk(exp.length||n?'quotes':'items');openDesk();state='不足起订量';render()})
  on('[data-place]',b=>{openDesk();wh=places[b.dataset.place];render()},live)
  on('[data-recent]',b=>{openDesk('quotes');viewQuote(db.quotes[b.dataset.recent])},live)
 }
 function pricelist(){
  const selected=basket.size?db.items.filter(a=>basket.has(a.key)):filtered(),available=selected.filter(a=>G.available(db,a)>=a.moq)
  if(!available.length)return msg('没有满足起订量的商品。请先检查可分销数量。',true)
  form('生成经销商价目表',`<div class="gd-tip">导出${basket.size?'已勾选的商品（含跨页勾选）':(wh||query||state?'当前筛选结果':'所有仓库')}中满足起订量的 ${available.length} 条商品。使用英文表头与原始商品资料，隐藏成本、库存底数和内部预留。</div>
  <label>供货方英文名称<input name="company" maxlength="120" required value="${E(db.supplier)}"></label><label class="gd-check"><input type="checkbox" name="qty"> 向客户显示当前可分销数量</label>
  <label class="gd-check"><input type="checkbox" name="assets"> 包含素材网址，已核对分享范围</label>
  <div class="gd-scroll">${available.slice(0,30).map(a=>`<div class="gd-item"><strong>${E(a.nameEn||a.name)} · ${E(a.sku)}</strong><span>${E(a.wh)} · ${money(a.price)} / ${E(a.unit)} · ${a.moq} 起订</span></div>`).join('')}</div>${available.length>30?'<p>仅预览前 30 条。</p>':''}${alertRow}<button class="primary">下载经销价目表 Excel</button>`,v=>{
   if(!v.company.trim())throw Error('请填写供货方。')
   const rows=[['Supplier','As of','SKU','Product','Variant','Brand','Warehouse','Unit','MOQ','Trade price USD','Volume rates (qty:USD)','Neutral shipping','Delivery country','Postal prefixes','Base freight USD','Per unit USD','Handling USD','Lead days','Returns',...v.qty?['Available']:[],...v.assets?['Sales assets']:[]]]
   for(const a of available)rows.push([v.company.trim(),G.today(),a.sku,a.nameEn||a.name,a.spec,a.brand,a.wh,a.unit,a.moq,a.price/100,a.tiers,a.drop?'Yes':'No',a.region,a.prefix,...[a.base,a.extra,a.drop?a.fee:null].map(c=>c==null?'TBC':c/100),a.days??'TBC',a.returns,...v.qty?[G.available(db,a)]:[],...v.assets?[a.asset]:[]])
   xls('Trade-price-list-'+G.today(),rows,[31,16,22,35,28,20,20,15,10,20,32]);closeLayer()
  })
 }


 function navigate(name){
  document.body.classList.remove('gd-real','gd-private')
  const inStock=name==='stock'
  if(inStock)example=false
  document.body.classList.toggle('gd-active',inStock)
  if(name==='distribution'){read();return}
  if(!inStock){tab='items';el('mode-info').innerHTML='<i></i>演示模式';el('mode-info').onclick=projectMenu;header().textContent='本地演示 · 所有库存、交易及邮件为模拟';if(name==='operations'){read();situation()}return}
  read();render()
 }
 function render(){
  if(studioPage==='distribution'){supplyDesk.render();return}
  const sample=tab==='sample'
  old.hidden=!sample
  document.body.classList.toggle('gd-private',!sample&&studioPage==='stock')
  el('mode-info').innerHTML=sample?'<i></i>演示模式':icon('stock',16)+' 本机货盘'
  el('mode-info').onclick=sample?projectMenu:history
  header().textContent=sample?'本地演示 · 所有库存、交易及邮件为模拟':'本机保存 · 已连接本机经销商城'
  if(unavailable){home.innerHTML='<h1>无法读取本机商品资料</h1><p>请检查浏览器是否允许保存网站数据。现有资料没有被覆盖。</p>';return}
  for(const k of basket.keys())if(!db.items.some(a=>a.key===k))basket.delete(k)
  const tabs={items:'我的货盘',quotes:'报价与采购',history:'变更记录',sample:'示例库存'}
  home.innerHTML=`<div class="dx-heading"><div><h1>商品与供货</h1><p>${sample?'原站样品仅供演练，不会计入你的货盘。':db.supplier?E(db.supplier)+' · 本机独立账本 · USD':'管理各仓可供数量，按经销商需求生成英文报价。'}</p></div><div class="dx-actions">${portal()}${db.items.length?button('gd-export','内部货盘','btn','export'):''}${button('gd-import','批量导入','btn','stock')}${button('gd-new','新增商品','primary','add')}</div></div>
  <nav class="dx-tabs">${Object.entries(tabs).map(([k,v])=>`<button data-gt="${k}" aria-pressed="${k===tab}">${v}${k==='quotes'&&db.quotes.length?'<em>'+db.quotes.length+'</em>':''}</button>`).join('')}</nav>
  <div id="gd-main"></div>`
  on('[data-gt]',b=>{tab=b.dataset.gt;render()})
  if(sample)one('.dx-heading .dx-actions',home).hidden=true
  bind('gd-import',importer);bind('gd-new',()=>edit())
  bind('gd-export',()=>xls(db.items.length?'内部货盘-'+G.today():'供货导入模板',[G.headers,...db.items.map(G.cells)],[23,32,22]))
  if(tab==='items')items()
  if(tab==='quotes')quotes()
  if(tab==='history')history()
 }
 function history(){
  if(tab!=='history'){tab='history';render();return}
  el('gd-main').innerHTML=`<div class="gd-tip">${emptyNotice} Excel 仅导出商品资料，不含报价和预留。完整备份包含成本和客户信息，请妥善保管。</div>
   <section class="dx-box"><header><strong>最近 150 次本机变更</strong><div class="dx-actions">${button('gd-backup','完整备份','btn','export')}${button('gd-restore','恢复备份')}</div></header>
   ${db.history.map(r=>`<div class="dx-row dx-flex"><span>${E(r.label)}</span><time>${when(r.at)}</time></div>`).join('')||'<p class="dx-empty">保存商品或报价后会在这里记录变更。</p>'}</section>`
  bind('gd-backup',()=>download('接班人-本机货盘-'+G.today()+'.json',new Blob([JSON.stringify({format:'jbr.goods.1',data:db})],{type:'application/json'})))
  bind('gd-restore',restore)
 }
 function restore(){
  let data
  form('恢复本机货盘',`<p>恢复会替换当前货盘、报价和预留记录。请先完整备份。</p><input type="file" id="gd-json" accept=".json" required><p id="gd-binfo"></p><label class="gd-check"><input type="checkbox" required> 确认替换本机货盘</label>${alertRow}<button class="primary" disabled id="gd-load">恢复</button>`,()=>{
   if(!data)throw Error('请先选择有效备份。')
   write('从完整备份恢复',d=>Object.assign(d,data));basket.clear();clear();done('已恢复本机货盘','items')
  })
  el('gd-json').onchange=async e=>{
   el('gd-load').disabled=true;data=null;one('.gd-alert',layer).textContent='';el('gd-binfo').textContent=''
   try{
    const f=e.target.files[0];if(!f||f.size>10*1024*1024)throw Error()
    const {format,data:x}=JSON.parse(await f.text())
    if(format!=='jbr.goods.1'||![x.items,x.quotes,x.history].every(Array.isArray)||typeof x.supplier!=='string')throw Error()
    x.items=x.items.map(a=>G.parse(G.raw(a)))
    if(new Set(x.items.map(a=>a.key)).size!==x.items.length)throw Error()
    for(const q of x.quotes){
     if(!['draft','void','held','shipped'].includes(q.state)||!Array.isArray(q.lines)||!q.lines.length||!/^[A-Z0-9-]+$/.test(q.id)||!Number.isSafeInteger(q.total)||!q.dest||!q.lines.every(l=>Number.isSafeInteger(l.qty)&&l.qty>0&&Number.isSafeInteger(l.total)&&typeof l.key==='string'&&(q.state!=='held'||x.items.some(a=>a.key===l.key))))throw Error()
    }
    if(x.items.some(a=>G.reserved(x,a.key)+a.locked>a.stock))throw Error()
    data={items:x.items,quotes:x.quotes,history:x.history,supplier:x.supplier,hidden:Array.isArray(x.hidden)?x.hidden:[],shareAssets:x.shareAssets===true}
    el('gd-binfo').textContent=x.items.length+' 条仓库商品 · '+x.quotes.length+' 份报价';el('gd-load').disabled=false
   }catch{alertMsg('无法校验备份，请选择本模块导出的完整 JSON。')}
  }
 }
 const clear=()=>{page=0;query='';wh='';state=''}
 function items(){
  const main=el('gd-main')
  if(!db.items.length){
   main.innerHTML=`<section class="gd-start"><div><div class="gd-kicker">${icon('warehouse',20)} 我的货盘</div><h2>从第一张供货表开始</h2><p>准备好 SKU、商品名称、发货仓、实物库存和供货价，就能核对可售数量，开出第一份报价。</p><div class="dx-actions">${button('gd-first','导入 Excel 或 CSV','primary','stock')}${button('gd-template','下载 Excel 模板','btn','export')}</div></div>
   <div class="gd-paste"><label for="gd-quick">从 Excel 直接粘贴</label><textarea rows="5" id="gd-quick" placeholder="复制表头和商品行，粘贴到这里。"></textarea><div class="dx-flex"><small>含表头 · 最多 5000 行</small>${button('gd-check','检查数据')}</div>${alertRow}</div></section>
   <div class="gd-guide"><h3>同一 SKU 分仓填写，每个仓库一行</h3><p>实际可分销数量会扣除已占用、保护库存和报价预留。未填写配送规则的商品可按仓库自提报价。</p></div>`
   bind('gd-check',()=>{try{mapSheet(W.csv(el('gd-quick').value))}catch(e){alertMsg(e.message)}})
   bind('gd-first',importer);bind('gd-template',template)
  }else{
   const warehouses=[...new Set(db.items.map(a=>a.wh))]
   const good=db.items.filter(a=>G.available(db,a)>=a.moq)
   main.innerHTML=`<div class="gd-overview"><div>${icon('warehouse',23)}<strong>${new Set(good.map(a=>a.sku.toUpperCase())).size} 款商品满足起订量</strong></div><span>${warehouses.length} 个仓库 · ${db.items.length} 条仓库商品 · ${db.quotes.filter(q=>q.state==='held').length} 份报价占用库存</span></div>
    <section class="dx-box"><header class="gd-filter"><input id="gd-search" type="search" placeholder="搜索品名、SKU、条码" aria-label="搜索货盘" value="${E(query)}"><select id="gd-wh" aria-label="仓库">${option('','全部仓库',wh)+warehouses.map(v=>option(v,v,wh)).join('')}</select><select id="gd-state" aria-label="供货状态">${['','可供货','不足起订量','检查售价','支持代发'].map(v=>option(v,v||'供货状态',state)).join('')}</select><div class="dx-actions">${button('gd-reset','清空选择','text-action')}${button('gd-prices','经销价目表','btn')+button('gd-quote','创建报价','primary')}</div></header>
    <div id="gd-list"></div></section>`
   for(const [id,fn] of [['gd-search',v=>query=v],['gd-wh',v=>wh=v],['gd-state',v=>state=v]])el(id).oninput=e=>{fn(e.target.value);page=0;draw()}
   bind('gd-prices',pricelist);bind('gd-quote',compose);bind('gd-reset',()=>{basket.clear();draw()})
   draw()
  }
  main.insertAdjacentHTML('beforeend',`<div class="gd-foot">${icon('stock',16)}<span>${emptyNotice}</span>${button('gd-history','备份与恢复','text-action')}</div>`)
  bind('gd-history',history)
 }
 const filtered=()=>db.items.filter(a=>(!wh||a.wh===wh)&&(!state||(state==='支持代发'?a.drop:status(a)===state))&&[a.sku,a.name,a.barcode,a.nameEn,a.category,a.spec,a.brand].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function draw(){
  const list=filtered()
  const pages=Math.max(1,Math.ceil(list.length/30));page=Math.min(page,pages-1)
  const shown=list.slice(page*30,page*30+30)
  el('gd-list').innerHTML=`<div class="gd-line gd-head"><input id="gd-all" aria-label="选择本页可报价商品" type="checkbox"><span>商品 / SKU</span><span>发货仓</span><span>可分销 / 实物</span><span>供货价 / 单位</span><span>供货状态</span><span></span></div>
   ${shown.map((a,i)=>`<div class="gd-line"><input type="checkbox" data-sel="${i}" aria-label="选择 ${E(a.name+' '+a.wh)}" ${basket.has(a.key)?'checked':''} ${G.available(db,a)<a.moq?'disabled':''}>
   <button class="gd-name" data-edit="${i}">${E(a.name)}<small>${E([a.sku,a.spec].filter(Boolean).join(' · '))}</small></button>
   <div>${E(a.wh)}<small>${a.drop?'中性代发':'批发采购'}</small></div><div><b>${G.available(db,a)}</b> / ${a.stock} ${E(a.unit)}<small>预留 ${G.reserved(db,a.key)} · 保护 ${a.buffer}</small></div>
   <div>${money(a.price)}<small>${a.moq} ${E(a.unit)}起订${a.steps.length?' · 阶梯价':''}</small></div>
   <div><span class="dx-tag ${status(a)==='可供货'?'':'idle'}">${status(a)}</span></div><button class="text-action" data-edit="${i}">管理</button></div>`).join('')||'<div class="dx-empty">没有符合条件的商品。</div>'}
   <div class="gd-pager"><span>共 ${list.length} 条 · 第 ${page+1} / ${pages} 页</span><div class="dx-actions">${button('gd-prev','上一页')}${button('gd-next','下一页')}</div></div>`
  const checks=()=>Array.from(home.querySelectorAll('[data-sel]:enabled'))
  function sync(){
   el('gd-all').checked=!!checks().length&&checks().every(x=>x.checked)
   el('gd-all').disabled=!checks().length
   el('gd-quote').textContent=basket.size?'创建报价（'+basket.size+'）':'创建报价'
   el('gd-reset').hidden=!basket.size
  }
  const add=b=>{const a=shown[b.dataset.sel];if(b.checked)basket.set(a.key,a.moq);else basket.delete(a.key)}
  on('[data-sel]',b=>{add(b);sync()});on('[data-edit]',b=>edit(shown[b.dataset.edit]))
  bind('gd-all',()=>{for(const b of checks()){b.checked=el('gd-all').checked;add(b)}sync()})
  bind('gd-prev',()=>{page--;draw()});bind('gd-next',()=>{page++;draw()})
  el('gd-prev').disabled=!page;el('gd-next').disabled=page+1>=pages;sync()
 }
 const template=()=>xls('接班人-供货模板',[G.headers],[23,34,20])
 function importer(){
  panel('批量导入商品',`<div class="gd-form"><div class="gd-tip">读取第一张表。首行请保留列名，条码和邮编建议设为文本。供货价与成本均以美元计。${button('gd-tpl','下载 Excel 模板','text-action')}</div>
   <label>选择 Excel 或 CSV 文件<input id="gd-file" type="file" accept=".xlsx,.csv,.tsv,.txt"></label>
   <label>或粘贴表格<textarea id="gd-raw" rows="7" placeholder="粘贴包含表头的数据"></textarea></label>${alertRow}${button('gd-read','检查并匹配列','primary')}</div>`,'gd-modal')
  bind('gd-tpl',template)
  bind('gd-read',async()=>{
   const file=el('gd-file').files[0],raw=el('gd-raw').value,b=el('gd-read');b.disabled=true
   try{
    if(file&&raw.trim())throw Error('请选择文件或粘贴数据中的一种。')
    const rows=file?await W.read(file):W.csv(raw)
    if(b.isConnected&&layer.open)mapSheet(rows)
   }catch(e){alertMsg(e.message||'无法读取文件。')}finally{b.disabled=false}
  })
 }
 function mapSheet(rows,map){
  if(rows.length<=1||!rows[0]?.length)throw Error('请粘贴列名和至少一行商品。')
  const head=Array.from(rows[0],x=>String(x??'').trim());map??=G.mapping(head)
  const line=([k,label],i)=>`<label>${label}${i<5?' *':''}<select name="${k}">${option(-1,'不导入',map[k])+head.map((v,j)=>option(j,(j+1)+' · '+(v||'无列名'),map[k])).join('')}</select></label>`
  form('核对表格列',`<div class="gd-tip">读取到 ${rows.length-1} 行，按 SKU 和发货仓匹配。未选择的列保留旧值，已选择列的空白会清空原值或恢复默认值。</div><div class="gd-fields">${G.schema.slice(0,5).map(line).join('')}</div>
  <details><summary>更多字段 · 已匹配 ${Object.values(map).slice(5).filter(i=>i>=0).length} 列</summary><div class="gd-fields">${G.schema.slice(5).map((x,i)=>line(x,i+5)).join('')}</div></details>
  <p>销售单位默认件，起订量默认 1，保护与占用库存默认 0，中性代发默认关闭。请确认数量与价格使用同一单位。</p>${alertRow}<button class="primary">校验并预览</button>`,v=>{
   const mapping=Object.fromEntries(Object.entries(v).map(([k,i])=>[k,+i]))
   const {out,errors}=G.validate(db,rows,mapping),n=out.filter(r=>r.old).length
   const overview=`<div class="gd-overview"><strong>新增 ${out.length-n} · 更新 ${n} · 错误 ${errors.length}</strong></div>`
   form('导入预览',overview+(errors.length?`<div class="gd-tip bad">请修复错误后重新导入。本次不会写入任何行。${button('gd-errors','导出错误清单','text-action')}</div>${errors.slice(0,30).map(([i,t])=>`<div>第 ${i} 行 · ${E(t)}</div>`).join('')}`:
    `<div class="gd-scroll">${out.slice(0,100).map(({a,old})=>`<div class="gd-item"><strong>${E(a.name)} · ${E(a.sku)} · ${E(a.wh)}</strong><span>${old?'原库存 '+old.stock+'，原价 '+money(old.price)+' · 更新':'新增'} ${a.stock} ${E(a.unit)} · ${money(a.price)} · 可分销 ${G.available(db,a)}</span></div>`).join('')}</div>${out.length>100?'<p>仅预览前 100 行，确认后写入所有通过校验的行。</p>':''}`)+
    `${alertRow}<div class="dx-actions">${button('gd-back','重新匹配')}${errors.length?button('gd-again','重新导入','primary'):'<button class="primary">确认写入 '+out.length+' 行</button>'}</div>`,()=>{
     if(errors.length)return
     write('导入商品 · 新增 '+(out.length-n)+' 条，更新 '+n+' 条',d=>{const merged=new Map(d.items.map(a=>[a.key,a]));for(const {a} of out)merged.set(a.key,a);d.items=Array.from(merged.values())})
     clear();done('已保存 '+out.length+' 条商品','items')
    })
   bind('gd-back',()=>mapSheet(rows,mapping));bind('gd-again',importer);bind('gd-errors',()=>xls('导入错误',[['原表行号','原因'],...errors],[15,70]))
  })
 }


 function edit(oldItem,copy){
  const raw=oldItem?G.raw(oldItem):copy?{...G.raw(copy),wh:'',stock:'',locked:0,buffer:0,prefix:'',region:'',base:'',extra:''}:{unit:'件',moq:1,locked:0,buffer:0,drop:'否'}
  const held=oldItem?G.reserved(db,oldItem.key):0
  const fields=keys=>`<div class="gd-fields">${keys.split(' ').map(k=>{
   const [,label,t]=G.schema.find(x=>x[0]===k),v=raw[k]??'',required=['sku','name','wh','stock','price','unit','moq'].includes(k),ro=oldItem&&(['sku','wh'].includes(k)||held&&k==='unit')
   const hint={tiers:'例 10:48;50:45',region:'例 US',prefix:'例 336,337',size:'长 × 宽 × 高',asset:'https://',unit:'件 / 箱 / 托',fee:'每单，免收填 0',base:'免收填 0',extra:'免收填 0'}[k]||''
   return `<label>${label}${t==='cash'?' ($)':''}${required?' *':''}${t==='bool'?`<select name="${k}">${['否','是'].map(x=>option(x,x,v)).join('')}</select>`:`<input name="${k}" value="${E(v)}" placeholder="${hint}" ${required?'required':''} ${ro?'readonly':''} ${['positive','count','weight','cash'].includes(t)?'inputmode="decimal"':''}>`}</label>`
  }).join('')}</div>`
  const f=form(oldItem?'管理商品 · '+oldItem.sku:copy?'同款增加发货仓':'新增商品',
   `<h3>商品与包装</h3>${fields('sku name wh unit stock price')}
   <details><summary>规格、条码与销售素材</summary>${fields('nameEn category brand spec barcode pack weight size asset returns')}</details>
   <h3>可分销数量与定价</h3>${fields('locked buffer moq cost tiers days')}<p>同一销售单位按数量分档，填写数量和单价，如 10:48;50:45。预留 ${held}，由已确认报价自动扣除。</p>
   <div id="gd-math" class="gd-tip" aria-live="polite"></div>
   <details ${oldItem?.region||oldItem?.drop?'open':''}><summary>本地配送与中性代发</summary>${fields('drop fee region prefix base extra')}<p>按配送国家和邮编前缀匹配。每行独立发货，基础运费加数量乘每单位运费。代发操作费每票另计。</p></details>
   ${alertRow}<div class="gd-bottom">${oldItem?button('gd-copy','增加发货仓')+button('gd-delete','移除','text-action'):''}<button class="primary">保存商品</button></div>`,v=>{
    const a=G.parse(v)
    if(!oldItem&&db.items.some(x=>x.key===a.key))throw Error('该 SKU 在此仓库已有记录，请编辑已有商品。')
    if(a.stock<a.locked+held)throw Error('实物库存不能低于已占用与已预留之和。')
    write((oldItem?'更新':'新增')+' '+a.sku+' · '+a.wh+' · 实物 '+a.stock+' '+a.unit,d=>d.items=[a,...d.items.filter(x=>x.key!==a.key)])
    clear();done('已保存 '+a.name,'items')
   })
  function update(){
   try{
    const a=G.parse(Object.fromEntries(new FormData(f)))
    el('gd-math').textContent='可分销 '+G.available(db,a)+' '+a.unit+' · '+(a.cost==null?'填写单位成本可试算毛利':('标准价下单位毛利 '+money(a.price-a.cost)+' · 毛利率 '+((1-a.cost/a.price)*100).toFixed(1)+'%'+(a.steps.some(x=>x[1]<a.cost)?' · 有阶梯价低于成本':'')))
   }catch(e){el('gd-math').textContent=e.message}
  }
  f.oninput=update;update()
  bind('gd-copy',()=>edit(null,oldItem))
  bind('gd-delete',()=>{
   if(held)return alertMsg('这款商品有预留库存，请先处理预留。')
   if(!confirm('从本机货盘移除 '+oldItem.sku+' · '+oldItem.wh+'？历史报价仍会保留。'))return
   try{write('移除商品 '+oldItem.sku+' · '+oldItem.wh,d=>d.items=d.items.filter(x=>x.key!==oldItem.key));clear();done('已移除商品')}catch(e){alertMsg(e.message)}
  })
 }
 function compose(){
  if(!basket.size){msg('请先勾选需要报价的商品。');return}
  const items=Array.from(basket.keys()).map(k=>db.items.find(a=>a.key===k))
  const f=form('创建经销报价',`<div class="gd-fields">
   <label>供货方英文名称<input name="supplier" required maxlength="120" value="${E(db.supplier)}"></label>
   <label>经销商名称<input name="dealer" required maxlength="120"></label>
   <label>交付方式<select name="mode"><option value="pickup">仓库自提</option><option value="ship">本地配送</option><option value="drop">中性代发</option></select></label>
   <label>报价有效期至<input name="valid" type="date" required min="${G.today()}" value="${G.today(7)}"></label>
   <label class="gd-dest" hidden>配送国家<input name="country" maxlength="48" value="${E(items[0].region)}"></label>
   <label class="gd-dest" hidden>收货邮编<input name="zip" maxlength="16"></label></div>
   <p>按仓库商品分别计费，每行一票。报价以美元计，未含税。客户版不包含成本、毛利及库存底数。</p>
   <div>${items.map((a,i)=>`<div class="gd-qrow"><div><strong>${E(a.name)} · ${E(a.wh)}</strong><small>${E(a.sku)} · 可供 ${G.available(db,a)} ${E(a.unit)} · 起订 ${a.moq}</small></div><label>数量<input name="qty${i}" type="number" min="${a.moq}" step="1" required value="${basket.get(a.key)}"></label><div id="gd-l${i}"></div></div>`).join('')}</div>
   <div id="gd-totals" aria-live="polite"></div><label>英文备注及交易条件<textarea name="notes" rows="2" maxlength="900"></textarea></label>
   ${alertRow}<div class="gd-bottom"><button class="primary" id="gd-create">保存并预览英文报价</button></div>`,v=>{
    const {lines,dest,total}=calc()
    if(lines.some(l=>l.issue)||!v.supplier.trim()||!v.dealer.trim()||!Number.isSafeInteger(total))throw Error('请检查报价资料和金额。')
    const q={id:'Q-'+G.today().replaceAll('-','')+'-'+uid().slice(0,6).toUpperCase(),created:Date.now(),valid:v.valid,lines,total,dest,notes:v.notes,state:'draft',supplier:v.supplier.trim(),dealer:v.dealer.trim()}
    write('创建报价 '+q.id+' · '+q.dealer,d=>{d.supplier=q.supplier;d.quotes.unshift(q)})
    basket.clear();done('报价已保存，尚未预留库存。','quotes');viewQuote(q)
   })
  function calc(){
   const v=Object.fromEntries(new FormData(f)),dest={drop:v.mode==='drop',ship:v.mode!=='pickup',country:v.country.trim(),zip:v.zip.trim()}
   f.querySelectorAll('.gd-dest').forEach(l=>{l.hidden=!dest.ship;l.querySelector('input').required=dest.ship})
   const lines=items.map((a,i)=>G.quote(db,a,+v['qty'+i],dest))
   let total=0,goods=0,freight=0,cost=0,known=true
   lines.forEach((l,i)=>{
    const a=items[i]
    el('gd-l'+i).innerHTML=l.issue?`<b class="gd-err">${E(l.issue)}</b>`:`<b>${money(l.total)}</b><small>${money(l.rate)} / ${E(a.unit)} · 配送及代发 ${money(l.freight+l.fee)}</small>`
    total+=l.total;goods+=l.goods;freight+=l.freight+l.fee;cost+=l.qty*a.cost;if(a.cost==null)known=false
   })
   const blocked=lines.some(l=>l.issue)||!Number.isSafeInteger(total)
   el('gd-create').disabled=blocked
   el('gd-totals').innerHTML=blocked?'<div class="gd-tip bad">请先处理商品行中的问题。</div>':`<div class="gd-overview"><strong>合计 ${money(total)}</strong><span>货款 ${money(goods)} · 配送及代发 ${money(freight)}</span></div><p>${known?'内部商品毛利 '+money(goods-cost)+' · '+((1-cost/goods)*100).toFixed(1)+'% · 不含配送、税费及其他费用':'部分商品未填成本，不估算毛利。'}</p>`
   return {lines,total,dest}
  }
  f.oninput=calc;calc()
 }
 const labels={draft:'已报价',held:'已预留',shipped:'已登记出库',void:'已作废'}
 const statusLabel=q=>q.origin==='store'?(q.state==='draft'?q.valid<G.today()?'已过期':'待确认':q.state==='void'?'已取消':labels[q.state]):labels[q.state]
 const delivery=q=>q.dest.ship?(q.dest.drop?'Neutral dropshipping':'Local delivery')+' · '+q.dest.country+' '+q.dest.zip:'Warehouse pickup'
 const date=n=>new Date(n).toLocaleDateString('sv-SE')
 function quotes(){
  el('gd-main').innerHTML=`<section class="dx-box"><header><strong>报价记录</strong>${button('gd-pick','去货盘选品','primary')}</header>
   ${db.quotes.map((q,i)=>`<button class="dx-row dx-flex" data-view="${i}"><div><strong>${E(q.dealer)}</strong><small>${E(q.id)} · ${date(q.created)}</small></div><div>${money(q.total)} · ${q.lines.length} 行<small>有效期至 ${E(q.valid)}</small></div><span class="dx-tag ${q.state==='void'?'idle':''}">${statusLabel(q)}${q.valid<G.today()&&['held','draft'].includes(q.state)?' · 已到期':''}</span><b>查看报价</b></button>`).join('')||'<div class="dx-empty">在我的货盘中勾选商品，按采购数量生成阶梯报价。</div>'}</section><p class="dx-note">保存报价后，价格按开单时的条件保留。预留会减少可分销数量，到期需手动释放。出库登记仅更新本机台账。</p>`
  bind('gd-pick',()=>{tab='items';render()});on('[data-view]',b=>viewQuote(db.quotes[b.dataset.view]))
 }
 function viewQuote(q){
  const order=q.origin==='store',title=order?'Purchase request':'Trade quotation'
  const rows=[[title,q.id,q.state==='void'?'VOID':'USD · Excluding tax'],['Supplier',q.supplier],['Prepared for',q.dealer],['Issued',date(q.created),'Valid through',q.valid],['Fulfillment',delivery(q)],[],['SKU','Product','Specification','Warehouse','Unit','Qty','Unit price','Goods','Freight','Handling','Total USD','Lead days','Return terms'],
  ...q.lines.map(l=>[l.sku,l.name,l.spec,l.wh,l.unit,l.qty,l.rate/100,l.goods/100,l.freight/100,l.fee/100,l.total/100,l.days??'TBC',l.terms]),[],['Total USD',q.total/100],['Terms',q.notes],['Availability and delivery are subject to confirmation.']]
  const ops={draft:[['held',order?'确认并预留':'预留库存'],['void',order?'拒绝申请':'作废报价']],held:[['shipped','登记出库'],['draft','释放预留']]}[q.state]||[]
  panel((order?'商城采购 · ':'报价详情 · ')+statusLabel(q),`<div class="gd-form"><div class="gd-print" lang="en"><div class="dx-flex"><strong>${E(q.supplier)}</strong><b>${E(q.id)}</b></div>
   <h2>${q.state==='void'?'VOID · ':''}${title}</h2>${order?'<p>Buyer reference · '+E(q.reference)+'</p>':''}<p>Prepared for ${E(q.dealer)}<br>Issued ${date(q.created)} · Valid through ${E(q.valid)}<br>${E(delivery(q))} · USD, excluding tax</p>
   ${q.lines.map(l=>`<div class="gd-item"><div class="dx-flex"><strong>${E(l.name)} · ${E(l.sku)}</strong><b>${money(l.total)}</b></div>
    <p>${E([l.wh,l.spec].filter(Boolean).join(' · '))} · ${l.qty} × ${money(l.rate)} / ${E(l.unit)}<br>Freight ${money(l.freight)} · Handling ${money(l.fee)} · Lead time ${l.days==null?'to be confirmed':l.days+' days'}${l.terms?'<br>Returns · '+E(l.terms):''}</p></div>`).join('')}
   <h2>Total USD ${money(q.total)}</h2><p>${E(q.notes)}<br>Availability and delivery are subject to confirmation.</p></div>
   <div class="dx-actions">${button('gd-xquote','下载客户版 Excel','btn','export')}${button('gd-print','打印 / PDF')}</div>
   ${order&&q.state==='held'?'<div class="gd-fields"><label>承运商（可选）<input id="mc-carrier" maxlength="80"></label><label>物流单号（可选）<input id="mc-track" maxlength="100"></label></div>':''}${order&&q.tracking?'<p>'+E(q.carrier)+' · '+E(q.tracking)+'</p>':''}${alertRow}<p>预留与出库仅更新本机账本，不通知客户或仓库。</p><div class="dx-actions">${ops.map(([op,t],i)=>`<button data-move="${op}" class="${i?'btn':'primary'}">${t}</button>`).join('')}</div></div>`,'gd-modal')
  bind('gd-xquote',()=>xls(q.id,rows,[30,42,25,24,15,10,16,16,16,16,16,15,48]))
  bind('gd-print',()=>{const p=one('.gd-print',layer).cloneNode(true);p.id='gd-printout';document.body.append(p);try{window.print()}finally{p.remove()}})
  on('[data-move]',b=>{
   const op=b.dataset.move
   if(!confirm(b.textContent+' · '+q.id+'？'+(op==='shipped'?'将从实物库存扣减，操作不可撤销。':'仅记录在当前浏览器。')))return
   try{write(b.textContent+' · '+q.id,d=>{G.move(d,q.id,op);if(order&&op==='shipped'){const row=d.quotes.find(x=>x.id===q.id);row.tracking=el('mc-track').value.trim();row.carrier=el('mc-carrier').value.trim()}});done('已更新本机库存','quotes')}
   catch(e){alertMsg(e.message)}
  },layer)
 }
 layer.addEventListener('close',()=>{
  if(layer.open||!['stock','operations','distribution'].includes(studioPage))return
  try{if(TradeLedger.read().rev!==db.rev){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}}catch{}
 })
 addEventListener('storage',e=>{if(e.key===key&&!layer.open&&['stock','operations','distribution'].includes(studioPage)){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}})
 addEventListener('pageshow',e=>{if(e.persisted&&['stock','operations','distribution'].includes(studioPage)){if(studioPage==='distribution')supplyDesk.render();else navigate(studioPage)}})

 let view='items',filterWh='',filterText=''
 function merchant(sample,change){
  read()
  const root=el('distribution')
  const local=!sample
  document.body.classList.toggle('gd-active',local)
  document.body.classList.toggle('gd-private',local)
  el('mode-info').innerHTML=local?icon('stock',16)+' 本机商城':'<i></i>演示模式'
  el('mode-info').onclick=local?()=>openDesk('history'):projectMenu
  header().textContent=local?'经销商城与货盘共用本机记录 · 未连接外部仓库':'本地演示 · 模拟店铺'
  if(sample)return
  if(unavailable){root.textContent='货盘无法读取，请检查浏览器存储。';return}
  const req=db.quotes.filter(q=>q.origin==='store')
  const pending=req.filter(q=>q.state==='draft'&&q.valid>=G.today())
  root.innerHTML=`<div class="dx-heading"><div><h1>分销中心</h1><p>管理英文商城的供货范围，处理经销商采购申请。</p></div><div class="dx-actions">${button('mc-stock','商品与供货','btn','stock')}<a class="primary" href="/store.html" target="_blank" rel="noopener">${icon('distribution',17)}打开经销商城</a></div></div>
   <div class="dx-tabs">${[['items','商城商品'],['requests','采购申请'],['config','商城设置'],['legacy','原店铺演示']].map(([k,t])=>`<button data-mc="${k}" aria-pressed="${view===k}">${t}${k==='requests'&&pending.length?'<em>'+pending.length+'</em>':''}</button>`).join('')}</div><div id="mc-body"></div>`
  bind('mc-stock',()=>openDesk())
  on('[data-mc]',b=>{if(b.dataset.mc==='legacy')return change();view=b.dataset.mc;merchant(false,change)},root)
  const box=el('mc-body')
  if(view==='config'){
   box.innerHTML=`<section class="dx-box"><form class="gd-form mc-settings" id="mc-settings"><h3>商城供货信息</h3><label>供货方英文名称<input maxlength="120" name="supplier" value="${E(db.supplier)}" placeholder="Dealer Direct"></label>
   <label class="gd-check"><input type="checkbox" name="share" ${db.shareAssets?'checked':''}> 在商品详情中显示已录入的 HTTPS 素材网址</label>
   <p>现有货盘及后续新增商品自动进入商城，可按仓库商品下架。商城展示可分销数量、供货价与阶梯价。未填写英文品名时使用原商品名称。</p>
   <p>仅限当前浏览器，其他设备打开链接不能读取此货盘。正式对外开放前仍需接入共享数据与账户权限。</p>${alertRow}<button class="primary">保存设置</button></form></section>`
   el('mc-settings').onsubmit=e=>{
    e.preventDefault();const v=new FormData(e.target)
    try{write('更新经销商城设置',d=>{d.supplier=v.get('supplier').trim();d.shareAssets=v.has('share')});msg('已保存商城设置。')}catch(e){one('.gd-alert',box).textContent=e.message}
   };return
  }
  if(view==='requests'){
   box.innerHTML=`<section class="dx-box"><header><strong>商城采购申请</strong><select id="mc-state" aria-label="处理进度"><option value="">全部进度</option><option value="draft">待确认</option><option value="held">已预留</option><option value="shipped">已登记出库</option><option value="void">已取消</option></select></header><div id="mc-records"></div></section><p class="dx-note">确认前不会占用库存。登记出库只更新本机记录，不会通知承运商或自动扣款。</p>`
   function entries(){
    el('mc-records').innerHTML=req.map((q,i)=>el('mc-state').value&&el('mc-state').value!==q.state?'':`<button class="dx-row dx-flex" data-request="${i}"><div><strong>${E(q.dealer)} · ${E(q.reference)}</strong><small>${E(q.id)} · ${when(q.created)}</small></div><div>${E(q.lines[0].sku)} · ${q.lines.length} 项 · ${money(q.total)}<small>${E(delivery(q))}</small></div><span class="dx-tag ${q.state==='draft'?'idle':''}">${E(statusLabel(q))}</span><b>查看申请</b></button>`).join('')||'<p class="dx-empty">没有符合条件的采购申请。</p>'
    on('[data-request]',b=>viewQuote(req[b.dataset.request]),box)
   }
   el('mc-state').onchange=entries;entries();return
  }
  const places=Array.from(new Set(db.items.map(a=>a.wh)))
  if(!places.includes(filterWh))filterWh=''
  const online=db.items.filter(a=>TradeLedger.visible(db,a))
  box.innerHTML=`<section class="gd-overview"><div>${icon('distribution',22)}<strong>${online.length} 条仓库商品在架 · ${online.filter(a=>G.available(db,a)>=a.moq).length} 条可供货</strong></div><span>直接读取「我的货盘」 · 同一浏览器同步</span></section>
  <section class="dx-box"><header><strong>商城供货清单</strong><div class="dx-actions"><input id="mc-search" type="search" aria-label="搜索商品" placeholder="品名或 SKU" value="${E(filterText)}"><select id="mc-wh" aria-label="筛选仓库">${option('','全部仓库',filterWh)+places.map(w=>option(w,w,filterWh)).join('')}</select></div></header><div id="mc-lines"></div></section>
  <p class="dx-note">下架后停止接受新采购，原有货盘及已预留订单保留。库存不足的商品仍展示，无法提交采购。</p>`
  function list(){
   el('mc-lines').innerHTML=db.items.map((a,i)=>{
    if(filterWh&&a.wh!==filterWh||![a.name,a.nameEn,a.sku].join(' ').toLowerCase().includes(filterText.toLowerCase().trim()))return ''
    const online=TradeLedger.visible(db,a)
    return `<div class="dx-row dx-flex"><div><strong>${E(a.name)} · ${E(a.sku)}</strong><small>${E(a.wh)} · 可供 ${G.available(db,a)} ${E(a.unit)}</small></div><div>${money(a.price)} / ${E(a.unit)}<small>${a.moq} 起订 · ${a.steps.length} 档数量折扣</small></div><span class="dx-tag ${online?'':'idle'}">${online?'在架':'已下架'}</span><div class="dx-actions">${online?`<a class="btn" href="/store.html?sku=${encodeURIComponent(a.sku)}&amp;wh=${encodeURIComponent(a.wh)}" target="_blank" rel="noopener">查看商品</a>`:''}<button class="btn" data-toggle="${i}">${online?'下架':'上架'}</button></div></div>`
   }).join('')||'<div class="dx-empty">'+(db.items.length?'没有匹配的商品。':'在「商品与供货」录入或导入商品后，商城会自动显示。')+'</div>'
   on('[data-toggle]',b=>{
    const a=db.items[b.dataset.toggle]
    try{write(b.textContent+' · '+a.sku+' · '+a.wh,d=>{const set=new Set(d.hidden||[]);if(set.has(a.key))set.delete(a.key);else set.add(a.key);d.hidden=[...set]});merchant(false,change)}catch(e){msg(e.message,true)}
   },box)
  }
  el('mc-search').oninput=e=>{filterText=e.target.value;list()}
  el('mc-wh').onchange=e=>{filterWh=e.target.value;list()}
  list()
 }

 return {navigate,openDesk,merchant}
})()


;
