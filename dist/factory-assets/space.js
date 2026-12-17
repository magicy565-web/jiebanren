'use strict';
// One authenticated enterprise. The browser keeps only view state, never a second business ledger.
const Space = (() => {
  const stages = {new:'初次接洽',clarify:'确认需求',quote:'准备报价',replied:'等待回复',sample:'样品跟进',talk:'洽谈中',paused:'已暂停',closed:'已结束'}
  const icons = {
    clients:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
    refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7', chevron:'M9 5l7 7-7 7',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20',
    edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',cal:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15h2',
    history:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v6l3 2'
  }
  let host, main, dlg, E, field, sel, ic, account, data, generation=0, pending='', sources=[], formSeq=0
  let mode='business', focus='', archive=false, search='', dueFilter='', phase='', staff='', limit=25, active=false
  let business, buyer, member, loadId=0, busy=false
  const icon=(k,n=18)=>icons[k]?`<svg aria-hidden="true" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`:ic(k,n)
  const button=(action,title,id='',cls='act second',attrs='')=>`<button type="button" data-sp="${action}" data-key="${E(id)}" class="${cls}" ${attrs}>${title}</button>`
  const primary=(a,name,id='')=>button(a,icon('plus',17)+name,id,'act')
  const text=(a,name,id='')=>button(a,name,id,'textbtn')
  const signIn='<a class="act" target="_top" href="/signin-with-chatgpt?return_to=%2Fspace">登录后进入我的生意</a>'
  const signOut='<a class="menu" target="_top" href="/signout-with-chatgpt?return_to=%2F">退出登录</a>'
  const cnDate=d=>new Date(d).toLocaleString('zh-CN',{month:'numeric',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
  const current=d=>d.stage!=='closed'&&!business.get(d.business_id)?.archived
  const isDue=d=>current(d)&&d.due&&d.due<=today()
  const label=(names)=>names.filter(Boolean).map(E).join(' · ')
  const badge=d=>`<span class="sp-badge sp-${d.stage}">${stages[d.stage]}</span>`
  const who=id=>id?(member.get(id)?.alias||'原成员已移除'):'待分配'
  const initials=v=>E(Array.from(v||'')[0]?.toUpperCase()||'')
  function dueLabel(d){
    if(!d.due)return '未定日期'
    const diff=(Date.parse(d.due)-Date.parse(today()))/86400000
    const when=diff<0?'逾期 '+(-diff)+' 天':diff===0?'今天':diff===1?'明天':d.due.slice(0,4)===today().slice(0,4)?d.due.slice(5).replace('-',' 月 ')+' 日':d.due
    return `<span class="${diff<0?'sp-late':diff===0?'sp-now':''}">${when}</span>`
  }

  async function request(path='', payload) {
    const headers={'Accept':'application/json','X-JBR-Space':'1'}
    if(payload){
      headers['Content-Type']='application/json'
      if(host.csrf)headers['X-CSRF-Token']=host.csrf
    }
    const response=await fetch('/api/space'+path,{headers,method:payload?'POST':'GET',
      credentials:'same-origin',cache:'no-store',body:payload?JSON.stringify({...payload,member:data?.team?.me}):undefined})
    if(!response.headers.get('content-type')?.includes('application/json'))throw Error('业务服务暂不可用，请刷新重试')
    const value=await response.json()
    if(response.status===401&&path===''&&host.hosted)return null
    if(!response.ok)throw Error(value.error||'操作未完成，请刷新重试')
    return value
  }
  const reset=()=>{focus=search=phase=dueFilter=staff='';archive=false;limit=25}
  function leave(){
    active=false;generation++;formSeq++;loadId++
    data=null;sources=[];pending='';draft=null;business=buyer=member=null
    reset();mode='business'
  }
  async function mount(context){
    host=context;active=true;generation++
    ;({main,dlg,esc:E,field,sel,ic,account}=host)
    if(host.hosted&&!pending&&location.pathname==='/space'){
      pending=sessionStorage.getItem('jbr.pending.inquiry')||''
      sessionStorage.removeItem('jbr.pending.inquiry')
    }
    main.innerHTML='<div class="sp-loading" role="status">正在读取企业业务…</div>'
    await load()
  }
  async function load(){
    const task=++loadId
    try{
      const result=await request()
      if(!active||task!==loadId)return
      if(data?.team?.me!==result?.team?.me)reset()
      data=result
      if(account)account.innerHTML=data?button('team',`<span>${icon('clients')}</span><em>${E(data.team?.alias||'已登录')}</em>${icon('down',15)}`,'','user'):''
      if(!data||!data.team){
        if(!data&&pending&&host.hosted)sessionStorage.setItem('jbr.pending.inquiry',pending)
        onboard();return
      }
      business=new Map(data.businesses.map(x=>[x.id,x]))
      buyer=new Map(data.buyers.map(x=>[x.id,x]))
      member=new Map(data.members.map(x=>[x.id,x]))
      if(focus&&!getFocus())focus=''
      draw()
      if(pending){
        const key=pending;pending=''
        const found=data.deals.find(d=>d.source===key)
        try{if(found)await detail(found.id);else await dealForm(key)}catch(e){host.fail(e)}
      }
    }catch(e){
      if(active&&task===loadId){
        data=null
        main.innerHTML=`<section class="surface sp-state"><h2>暂时无法读取业务</h2><p>${E(e.message)}</p>${button('reload','重新加载')}</section>`
      }
    }
  }
  function form(action,html,submit,d={},back='',id=''){
    return `<form class="stack sp-form" data-sp-zone data-sp-form="${action}" data-id="${d.id||''}" data-revision="${d.revision||''}">
      ${html}<p role="alert" class="error sp-err"></p>
      ${host.foot((back?text(back,'返回',id):'')+`<button type="submit" class="act">${submit}</button>`)}
    </form>`
  }
  function modal(title,html){
    formSeq++
    host.show(title,`<div class="stack sp-modal" data-sp-zone>${html}</div>`)
  }
  const txt=(key,title,value,max,placeholder='',required=false)=>field(key,title,value||'',`maxlength="${max}" placeholder="${E(placeholder)}" ${required?'required':''}`)
  const long=(key,title,value='',max=1000,hint='')=>`<label>${title}<textarea name="${key}" rows="3" maxlength="${max}" placeholder="${E(hint)}">${E(value)}</textarea></label>`
  const select=(key,title,options,value,required=false)=>`<label>${title}${sel(key,options,value,title).replace('<select ',required?'<select required ':'<select ')} </label>`
  const bizFields=(d={})=>txt('name','业务名称',d.name,90,'例如 · 美国泳池建材供货',true)+
    `<div class="formgrid">${txt('region','目标市场',d.region,80,'国家、城市或区域')}${txt('mode','合作模式',d.mode,80,'分销、OEM、一件代发等')}</div>`+
    txt('brand','品牌（选填）',d.brand,80)+long('memo','经营目标与说明（选填）',d.memo,1000,'这门生意向谁供货，近期要谈成什么？')
  function onboard(join=false){
    const intro=`<section class="sp-hero"><span class="sp-eyebrow">${icon('globe',20)} 企业经营空间</span>
       <h1>我的生意</h1><p>每一门业务都能跟进多位采购商。<br>打开一笔需求，就能接着上次谈。</p>
       ${!data?signIn:button(join?'setup':'join',join?'创建自己的企业':'已有团队邀请码？加入企业','','sp-white')}
       <div class="sp-orbit" aria-hidden="true"></div>
       <small>${data?'同一账号只能加入一家企业。':'登录后，只有本企业的成员可以访问跟进记录。'}</small>
    </section>`
    const actions= !data?`<div class="sp-intro">${[
      ['mine','按生意组织','把不同市场、品牌和合作模式放在一起管理。'],
      ['clients','按采购商查看','同一客户的多笔询价、寄样与协商分别记录。'],
      ['cal','按日期跟进','先看今天到期和已逾期的事项，再安排下一步。']
    ].map(([i,t,p])=>`<div><span>${icon(i,23)}</span><div><h2>${t}</h2><p>${p}</p></div></div>`).join('')}</div>`:
    join?`<h2>加入已有企业</h2><p>请向负责人获取一次性邀请码。加入后可以读写该企业的业务、采购商与跟进记录。</p>`+
     form('join',txt('alias','你的称呼',host.me,48,'团队可见',true)+txt('code','邀请码','',64,'粘贴邀请码',true),'加入企业'):
     `<h2>从第一门生意开始</h2><p>创建后，其他业务和采购商都可以继续添加到这里。</p>`+
     form('start',`<div class="formgrid">${txt('enterprise','企业名称','',90,'公司或团队名称',true)}${txt('alias','你的称呼',host.me,48,'团队可见',true)}</div>`+
       txt('name','第一门业务','',90,'例如 · 美国泳池建材供货',true)+
       `<div class="formgrid">${txt('region','目标市场','','80','国家或地区')}${txt('mode','合作模式','',80,'例如 · 本地分销')}</div>`+
       txt('brand','品牌（选填）','',80),'创建并进入我的生意')
    main.innerHTML=`<div class="sp-welcome ${data?'':'sp-guest'}" data-sp-zone>${intro}<section class="sp-entry">${actions}</section></div>`
  }
  const getFocus=()=>mode==='business'?business.get(focus):buyer.get(focus)
  const selected=d=>!focus||(mode==='business'?d.business_id:d.buyer_id)===focus
  const lookup=id=>data.deals.find(d=>d.id===id)
  function draw(){
    const list=mode==='business'?data.businesses.filter(x=>!!x.archived===archive):data.buyers
    const open=data.deals.filter(current)
    const due=open.filter(isDue).length
    const counts=new Map()
    for(const d of data.deals){
      const key=mode==='business'?d.business_id:d.buyer_id
      if(archive||current(d))counts.set(key,1+(counts.get(key)||0))
    }
    const entries=list.map((item,i)=>{
      const count=counts.get(item.id)||0
      const sub=mode==='business'?label([item.region,item.brand,item.mode]):label([item.region,item.contact,item.channel])
      return button('filter',`<span class="sp-letter c${i%4}">${initials(item.name)}</span><span class="sp-rail-name"><b>${E(item.name)}</b><small>${sub||(mode==='business'?'未指定市场':'未填写联系人')}</small></span><em>${count}</em>`,
        item.id,'sp-item '+(item.id===focus?'on':''),'aria-pressed="'+(item.id===focus)+'"')
    }).join('')
    const item=getFocus()
    const visible=data.deals.filter(d=>selected(d)&&(!!business.get(d.business_id)?.archived===archive||mode==='buyer'&&focus))
    const region=mode==='business'?'业务':'采购商'
    const newItem=mode==='business'?'business':'buyer'
    const heading= item?E(item.name):archive?'已归档业务':'全部跟进'
    const subtitle=item?label([item.region,item.brand,item.mode,item.contact,item.channel]):''
    main.innerHTML=`<div data-sp-zone class="sp">
      <div class="sp-heading"><div><div class="sp-kicker">${icon('factory',16)} ${E(data.team.name)}</div>
      <h1>我的生意</h1></div><div class="flex">
      ${button('reload',icon('refresh'),'','sp-reload','aria-label="刷新业务" title="刷新业务"')}
      ${button('team',icon('clients')+' 团队 · '+data.members.length)}
      ${primary('deal','新增跟进')}</div></div>
      <div class="sp-metrics">
        ${[['allbiz','经营中业务',data.businesses.filter(b=>!b.archived).length,'mine'],['allbuyers','采购商',data.buyers.length,'clients'],['active','跟进中',open.length,'history'],['due','今天及逾期',due,'cal']].map(([a,t,n,k])=>
          button(a,`<span>${icon(k,21)}</span><div>${t}<b>${n}</b></div>`,'','sp-metric '+(a==='due'&&n?'warn':''))).join('')}
      </div>
      <div class="sp-work">
        <aside class="sp-rail">
          <div class="sp-tabs">${button('allbiz','按业务','','sp-tab '+(mode==='business'?'on':''))}${button('allbuyers','按采购商','','sp-tab '+(mode==='buyer'?'on':''))}</div>
          ${list.length>4?'<label class="sp-search sp-find">'+icon('search',16)+'<input type="search" name="directorySearch" aria-label="查找'+region+'" placeholder="查找'+region+'"></label>':''}
          <div class="sp-list">
            ${button('filter',icon('space')+' 全部'+region,'','sp-item sp-all '+(!focus?'on':''))}
            ${entries}
          </div>
          <div class="sp-tools">${text(newItem,icon('plus',16)+'添加'+region)}
          ${mode==='business'&&data.businesses.some(b=>b.archived)?button('archived',archive?'经营中':'已归档','','sp-subtle'):''}</div>
        </aside>
        <section class="sp-board">
          <div class="sp-head"><div><h2>${heading}</h2>${subtitle?`<p>${subtitle}</p>`:''}</div>
            <div class="flex">${item?text('edit',icon('edit',16)+' 编辑',item.id):''}
            ${item&&mode==='business'?button('archive',archive?'恢复经营':'归档','','sp-subtle'):''}
            ${!item&&mode==='business'&&data.buyers.length?text('buyer',icon('plus',16)+'添加采购商'):''}</div>
          </div>
          ${item?.memo?`<p class="sp-memo">${E(item.memo)}</p>`:''}
          <div class="sp-filters">
           <label class="sp-search">${icon('search',17)}<input type="search" name="spaceSearch" aria-label="搜索业务、采购商、品牌或需求" placeholder="搜索业务、采购商或需求" value="${E(search)}"></label>
           ${sel('dueFilter',[['','全部时间'],['due','今天及逾期'],['soon','未来七天'],['none','未定日期']],dueFilter,'跟进日期')}
           ${sel('phase',[['','所有阶段'],['active','跟进中'],...Object.entries(stages)],phase,'跟进阶段')}
           ${sel('staff',[['','所有成员'],['unassigned','待分配'],...data.members.map(m=>[m.id,m.alias+(m.id===data.team.me?'（我）':'')])],staff,'负责人')}
          </div>
          <div id="sp-results"></div>
        </section>
      </div></div>`
    const selectedRow=main.querySelector('.sp-list .on')
    if(selectedRow){
      const parent=selectedRow.parentElement
      const box=selectedRow.getBoundingClientRect(),area=parent.getBoundingClientRect()
      if(box.bottom>area.bottom)parent.scrollTop+=box.bottom-area.bottom
      if(box.right>area.right)parent.scrollLeft+=box.right-area.right
    }
    results(visible)
  }


  function results(visible){
    const el=document.getElementById('sp-results')
    if(!el)return
    const filtered=visible||data.deals.filter(d=>selected(d)&&(!!business.get(d.business_id)?.archived===archive||mode==='buyer'&&focus))
    const q=search.trim().toLowerCase()
    const list=filtered.filter(d=>{
      if(staff&&(staff==='unassigned'?member.has(d.assignee):d.assignee!==staff))return false
      if(phase&&(phase==='active'?!current(d):d.stage!==phase))return false
      if(dueFilter==='due'&&!isDue(d))return false
      if(dueFilter==='soon'&&(!current(d)||!d.due||d.due<=today()||Date.parse(d.due)-Date.parse(today())>604800000))return false
      if(dueFilter==='none'&&(!current(d)||d.due))return false
      const b=business.get(d.business_id),p=buyer.get(d.buyer_id)
      return !q||[b.name,b.mode,b.brand,b.region,p.name,p.region,p.contact,p.channel,d.subject,d.note,d.next_step,who(d.assignee)].join(' ').toLowerCase().includes(q)
    }).sort((a,b)=>Number(current(b))-Number(current(a))||(a.due||'9999').localeCompare(b.due||'9999')||b.updated.localeCompare(a.updated))
    const restricted=!!(q||phase||staff||dueFilter)
    if(!list.length){
      const [title,note,cta]=restricted?['没有符合条件的跟进','可以清除筛选，查看当前范围的全部记录。',button('clear','清除筛选')]:
        archive?['没有历史记录','恢复经营后可继续记录新进展。','']:
        !data.buyers.length?['添加第一位采购商','先记下采购商的名称和联系方式，再把需求归到对应业务。',primary('buyer','添加采购商')]:
        ['还没有跟进记录','同一位采购商可同时跟进多笔需求，每笔都有自己的进展和日期。',button('deal','记录第一笔需求')]
      el.innerHTML=`<div class="sp-state"><span>${icon('clients',27)}</span><h3>${title}</h3><p>${note}</p>${cta}</div>`
      return
    }
    el.innerHTML=`<div class="sp-columns sp-labels"><span>需求 / 采购商</span><span>当前进展</span><span>下一步</span><span>日期 / 负责人</span><span></span></div>`+
      list.slice(0,limit).map(d=>{
        const p=buyer.get(d.buyer_id),b=business.get(d.business_id)
        return button('detail',`<span><b>${E(d.subject)}</b><small>${label([p.name,p.region])}</small><small>${E(b.name)}</small></span>
          <span>${badge(d)}<small>${E(d.note||'尚无备注')}</small></span>
          <span class="sp-next">${E(b.archived?'业务已归档':d.stage==='closed'?'已结束':d.next_step||'待安排')}</span>
          <span>${current(d)?dueLabel(d):'—'}<small>${E(who(d.assignee))}</small></span>${icon('chevron',16)}`,d.id,'sp-columns sp-row')
      }).join('')+`<div class="sp-count"><small>共 ${list.length} 笔 · 按跟进日期排序</small>${list.length>limit?text('more','加载更多'):restricted?text('clear','清除筛选'):''}</div>`
  }
  function businessForm(d){
    modal(d?'编辑业务':'添加业务',form(d?'edit_business':'business',bizFields(d),d?'保存修改':'添加业务',d))
  }
  function buyerForm(d,after=''){
    modal(d?'编辑采购商':'添加采购商',form(d?'edit_buyer':'buyer',
      txt('name','采购商名称',d?.name,90,'公司、门店或采购团队',true)+
      `<div class="formgrid">${txt('region','国家或地区',d?.region,80)}${txt('contact','联系人',d?.contact,100)}</div>`+
      txt('channel','联系方式',d?.channel,160,'邮箱、电话或其他渠道')+
      long('memo','采购偏好与备注',d?.memo,1000,'同名采购商可分别保存，请注明识别信息。')+
      (after?'<input type="hidden" name="after" value="deal">':''),d?'保存修改':after?'保存并继续跟进':'添加采购商',d))
  }
  function progressFields(d={},isFollow=false){
    return `<div class="formgrid">${select('stage','当前阶段',Object.entries(stages),d.stage||'new')}
      ${select('assignee','负责人',[['','待分配'],...data.members.map(m=>[m.id,m.alias+(m.id===data.team.me?'（我）':'')])],Object.hasOwn(d,'assignee')?(member.has(d.assignee)?d.assignee:''):data.team.me)}</div>
      ${long('note',isFollow?'本次进展':'需求与进展',d.note||'',2000,isFollow?'记录买家回复、沟通结果或结束原因':'采购商需要什么？目前谈到了哪一步？')}
      <div class="sp-next-fields stack" ${d.stage==='closed'?'hidden':''}>${txt('next_step','下一步',d.next_step,200,'例如 · 确认样品收件地址')}
      ${field('due','下次跟进日期',d.due||'','','date')}</div>`
  }
  let draft=null
  async function dealForm(source='',preset={}){
    const available=data.businesses.filter(b=>!b.archived)
    if(!available.length){
      modal('需要经营中的业务','<p>请先添加一门业务，或恢复已归档的业务。</p>'+primary('business','添加业务'))
      return
    }
    if(!data.buyers.length){draft={...preset,source,business_id:preset.business_id||(mode==='business'&&!archive?focus:'')};buyerForm(undefined,'deal');return}
    const seq=++formSeq
    const list=await host.sources()
    if(!active||seq!==formSeq)return
    sources=list.map(o=>({id:(host.hosted?'local:':'market:')+o.id,title:o.title}))
      .filter(o=>!data.deals.some(d=>d.source===o.id))
    const selectedSource=sources.find(o=>o.id===source)
    if(source&&!selectedSource){host.toast('这条询盘已关联或当前不可用，请刷新查看');return}
    const b=preset.business_id||(mode==='business'&&focus&&!archive?focus:available.length===1?available[0].id:'')
    const p=preset.buyer_id||(mode==='buyer'?focus:'')
    const options=items=>{
      const names=items.map(x=>[x.name,x.region,x.contact,x.brand,x.channel].filter(Boolean).join(' · '))
      const unique=new Set(),doubles=new Set()
      for(const key of names){if(unique.has(key))doubles.add(key);unique.add(key)}
      return items.map((x,i)=>[x.id,names[i]+(doubles.has(names[i])?' #'+x.id.slice(0,5):'')])
    }
    const link=sources.length?select('source',host.hosted?'关联本机询盘（可选）':'关联已解锁询价（可选）',[['','手动记录'],...sources.map(s=>[s.id,s.title])],source)+
      '<small>仅关联编号和下方填写的内容。不会自动复制联系人、原文或报价。</small>':''
    modal('新增跟进',form('deal',
      select('business_id','所属业务',[['','请选择业务'],...options(available)],b,true)+
      `<div class="sp-pick">${select('buyer_id','采购商',[['','选择已有采购商'],...options(data.buyers)],p,true)}${text('newForDeal','新建采购商')}</div>`+
      link+txt('subject','本次需求',preset.subject||selectedSource?.title,120,'例如 · 泳池压顶石首批试单',true)+
      progressFields(preset),'保存跟进'))
  }
  const eventRow=e=>`<li><div>${badge(e)} <small>${E(e.author)} · ${cnDate(e.created)}</small></div>
    ${e.note?`<p>${E(e.note)}</p>`:''}
    <small>${label([e.next_step,e.due,who(e.assignee)])}</small></li>`
  async function detail(id){
    const d=lookup(id)
    if(!d)throw Error('跟进记录已变更，请刷新')
    const b=business.get(d.business_id),p=buyer.get(d.buyer_id)
    const ref=d.source?.split(':')
    modal('跟进详情',`<div class="sp-detail"><div class="line">${badge(d)}<small>${E(who(d.assignee))} 负责</small></div>
      <h2>${E(d.subject)}</h2>
      <p>${text('jumpBusiness',E(b.name),b.id)} / ${text('jumpBuyer',E(p.name),p.id)}</p>
      <small>${label([p.region,p.contact,p.channel])||'暂未添加联系方式'}</small>
      ${ref?`<div class="sp-ref">关联${ref[0]==='market'?'市场询价':'自录询盘'} #${E(ref[1])} ${text('source','查看原询价',d.source)}</div>`:''}
      </div>
      ${current(d)?`<div class="selected"><small>下一步 · ${dueLabel(d)}</small><strong>${E(d.next_step||'待安排')}</strong></div>`:''}
      ${b.archived?'<div class="hint">业务已归档，恢复后可以继续跟进。</div>':button('follow','更新进展',id,'act')}
      <div class="line"><h3>跟进历史</h3><small>共 ${d.revision} 条</small></div>
      <ol class="sp-log" id="sp-log"><li>正在载入…</li></ol><div id="sp-earlier"></div>`)
    await historyPage(id)
  }
  async function historyPage(id,before){
    const log=document.getElementById('sp-log')
    const {items}=await request('/history/'+id+(before?'?before='+before:''))
    if(!log?.isConnected||!active)return
    if(!before)log.innerHTML=''
    log.insertAdjacentHTML('beforeend',items.map(eventRow).join(''))
    document.getElementById('sp-earlier').innerHTML=items.at(-1)?.revision>1?text('earlier','更早的记录',id+'|'+items.at(-1).revision):''
  }
  function teamPanel(code){
    if(!data.team){modal('企业账户','<p>你还未加入企业。</p>'+button('join','使用邀请码')+(host.hosted?signOut:''));return}
    const t=data.team,owner=t.role==='owner'
    const invite=code?`<div class="selected sp-code"><small>一次性邀请码 · 24 小时内有效</small><code>${E(code)}</code>${text('copy','复制邀请码')}</div>`:''
    modal('企业成员',`<div class="line"><h3>${E(t.name)}</h3>${owner?text('rename','修改名称'):''}</div>
      <small>成员可以查看和编辑本企业的所有业务、采购商及跟进记录。只有负责人可以邀请和移除成员。</small>
      <div>${data.members.map(m=>`<div class="sp-member"><b>${E(m.alias)}${m.id===t.me?'（我）':''}</b><small>${m.role==='owner'?'负责人':'成员'}</small>${owner&&m.role==='member'?text('remove', '移除',m.id):''}</div>`).join('')}</div>
      ${owner?invite+`<small>${t.invite_until&&Date.parse(t.invite_until)>Date.now()?'现有邀请码有效至 '+cnDate(t.invite_until)+'。重新生成会使旧码失效。':'只将邀请码交给受信任的同事。'}</small>
      <div class="flex chips">${button('invite','生成邀请码','','act')}${t.invite_until?text('cancel','撤销邀请码'):''}</div>`:''}
      ${host.hosted?signOut:''}`)
  }


  function changeView(next,id=''){
    host.close();reset();mode=next;focus=id
    archive=mode==='business'&&!!business.get(id)?.archived
    draw()
  }
  async function act(a,id,el){
    switch(a){
      case 'reload': await load();break
      case 'join': host.close();onboard(true);break
      case 'setup': host.close();onboard();break
      case 'team': teamPanel();break
      case 'business':businessForm();break
      case 'buyer':buyerForm();break
      case 'edit': mode==='business'?businessForm(getFocus()):buyerForm(getFocus());break
      case 'filter':focus=id;limit=25;draw();break
      case 'allbiz':changeView('business');break
      case 'allbuyers':changeView('buyer');break
      case 'jumpBusiness':changeView('business',id);break
      case 'jumpBuyer':changeView('buyer',id);break
      case 'archived':{const old=archive;reset();archive=!old;draw();break}
      case 'due': case 'active':
        reset();mode='business'
        if(a==='due')dueFilter='due';else phase='active'
        draw();break
      case 'clear':search=dueFilter=phase=staff='';limit=25;draw();break
      case 'more':limit+=25;results();break
      case 'newForDeal':draft=host.values(el.closest('form'));buyerForm(undefined,'deal');break
      case 'deal':draft=null;await dealForm();break
      case 'detail':await detail(id);break
      case 'earlier':await historyPage(...id.split('|'));break
      case 'source':{
        const available=await host.sources()
        const row=available.find(o=>(host.hosted?'local:':'market:')+o.id===id)
        if(!row)throw Error('本设备或当前账号没有原始询价的访问权限。')
        host.go('business/'+row.id);break
      }
      case 'follow':{
        const d=lookup(id)
        modal('更新进展',form('follow',`<h3>${E(d.subject)}</h3><small>${E(buyer.get(d.buyer_id).name)} · ${E(business.get(d.business_id).name)}</small>`+
          progressFields({...d,note:''},true),'保存进展',d,'detail',id))
        break
      }
      case 'archive':{
        const d=getFocus()
        modal(archive?'恢复经营':'归档业务',form(archive?'restore':'archive',
          `<p>${E(d.name)}</p><p>${archive?'恢复后，未结束的需求和跟进日期将重新显示。':'归档后，该业务的跟进将从待办中移出。历史记录会保留，随时可以恢复。'}</p>`,archive?'恢复经营':'确认归档',d))
        break
      }
      case 'rename':modal('修改企业名称',form('rename',txt('enterprise','企业名称',data.team.name,90,'',true),'保存'));break
      case 'remove':modal('移除成员',form('remove',`<p>移除 ${E(who(id))} 后，该成员将失去企业访问权限。已有记录会保留，原来负责的事项将变为待分配。</p>`,'确认移除',{id}));break
      case 'invite':case 'cancel':await save(a,{});break
      case 'copy':{
        try{await navigator.clipboard.writeText(dlg.querySelector('code').textContent);el.textContent='已复制'}
        catch{dlg.querySelector('code').focus();throw Error('请长按上方邀请码，手动复制。')}
        break
      }
    }
  }
  async function save(action,payload){
    if(busy)return
    busy=true
    const seq=generation,form=formSeq
    try{
      const result=await request('/'+action,payload)
      if(seq!==generation||!active)return
      const editing=form===formSeq
      if(editing)host.close()
      if(['start','business','buyer','archive','restore'].includes(action)){
        reset();mode=action==='buyer'?'buyer':'business';focus=result.id||''
      }
      if(action==='deal'){reset();mode='business';focus=payload.business_id}
      await load()
      if(!active||seq!==generation||!data?.team||!editing)return
      if(['invite','cancel','remove','rename'].includes(action)){teamPanel(result.code);return}
      if(action==='buyer'&&payload.after==='deal'){
        const prior=draft||{}
        draft=null
        await dealForm(prior.source,{...prior,buyer_id:result.id})
        return
      }
      if(action==='follow'){await detail(payload.id);return}
      host.toast(({start:'业务已创建',buyer:'已添加采购商',deal:'已保存跟进',join:'已加入企业',archive:'业务已归档',restore:'已恢复经营'})[action]||'已保存')
    }finally{busy=false}
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-sp]')
    if(!b||!active||b.disabled||busy)return
    b.disabled=true
    try{await act(b.dataset.sp,b.dataset.key,b)}
    catch(error){if(active)host.fail(error)}
    finally{b.disabled=false}
  })
  document.addEventListener('input',e=>{
    if(active&&e.target.name==='directorySearch'){
      const query=e.target.value.toLowerCase().trim()
      for(const row of main.querySelectorAll('.sp-list [data-key]:not(.sp-all)')){
        const item=(mode==='buyer'?buyer:business).get(row.dataset.key)
        row.hidden=![item.name,item.region,item.mode,item.brand,item.contact,item.channel].join(' ').toLowerCase().includes(query)
      }
    }
    if(active&&e.target.name==='spaceSearch'){search=e.target.value;limit=25;results()}
  })
  document.addEventListener('change',e=>{
    const t=e.target
    if(!active||!t.closest('[data-sp-zone]'))return
    const f=t.closest('form')
    if(t.name==='stage'){f.querySelector('.sp-next-fields').hidden=t.value==='closed';return}
    if(t.name==='source'){f.elements.subject.value=sources.find(s=>s.id===t.value)?.title||'';return}
    if(t.name==='phase')phase=t.value
    else if(t.name==='dueFilter')dueFilter=t.value
    else if(t.name==='staff')staff=t.value
    else return
    limit=25;results()
  })
  document.addEventListener('submit',async e=>{
    const f=e.target
    if(!active||!f.hasAttribute('data-sp-form'))return
    e.preventDefault()
    const d=host.values(f),action=f.dataset.spForm
    if(f.dataset.id)d.id=f.dataset.id
    if(f.dataset.revision)d.revision=Number(f.dataset.revision)
    if(d.stage==='closed')d.due=d.next_step=''
    const button=f.querySelector('[type="submit"]')
    button.disabled=true
    try{await save(action,d)}
    catch(err){
      if(!active)return
      if(f.isConnected){
        const problem=f.querySelector('.sp-err')
        problem.textContent=err.message
        problem.scrollIntoView({block:'nearest'})
      }else host.fail(err)
    }finally{button.disabled=false}
  })
  // Recheck permissions rather than retaining private data in a restored back/forward view.
  window.addEventListener('pageshow',e=>{if(e.persisted&&active){host.close();load()}})
  return {mount,leave,link:key=>{pending=key}}
})()
