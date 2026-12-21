'use strict';
// One authenticated enterprise. The browser keeps only view state, never a second business ledger.
const Space = (() => {
  const stages = {new:'初次接洽',clarify:'确认需求',quote:'准备报价',replied:'等待回复',sample:'样品跟进',talk:'洽谈中',paused:'已暂停',closed:'已结束'}
  const icons = {
    clients:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
    refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7', chevron:'M9 5l7 7-7 7',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20',
    edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',cal:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15h2',
    history:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v6l3 2',
    external:'M14 4h6v6M20 4L9 15M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
    warn:'M12 3 2 20h20L12 3M12 9v5m0 3v.1',
    decision:'M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
    send:'M12 20V4m-7 7 7-7 7 7'
  }
  let host, main, dlg, E, field, sel, ic, account, data, generation=0, pending='', sources=[], formSeq=0
  let mode='business', focus='', archive=false, search='', dueFilter='', phase='', staff='', limit=25, active=false
  let business, buyer, member, loadId=0, busy=false, pollTimer, commerceNode=null, commerceDialog=null
  const icon=(k,n=18)=>icons[k]?`<svg aria-hidden="true" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`:ic(k,n)
  const button=(action,title,id='',cls='act second',attrs='')=>`<button type="button" data-sp="${action}" data-key="${E(id)}" class="${cls}" ${attrs}>${title}</button>`
  const primary=(a,name,id='')=>button(a,icon('plus',17)+name,id,'act')
  const text=(a,name,id='')=>button(a,name,id,'textbtn')
  const signInURL=next=>'/signin-with-chatgpt?return_to='+encodeURIComponent(next)
  const loginKey='jbr.space.login.once'
  const loginLifetime=10*60*1000
  function requestId(){
    if(crypto.randomUUID)return crypto.randomUUID()
    const bytes=crypto.getRandomValues(new Uint8Array(16))
    bytes[6]=(bytes[6]&15)|64
    bytes[8]=(bytes[8]&63)|128
    return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')
  }
  // Only a hosted full-page sign-in needs temporary, same-tab storage.
  // Read and delete it once, even if the return URL is invalid or expired.
  function takeLoginGoal(){
    const url=new URL(location.href)
    const nonce=url.searchParams.get('resume_goal')
    if(nonce){
      url.searchParams.delete('resume_goal')
      history.replaceState(history.state,'',url.pathname+url.search+url.hash)
    }
    try{
      const raw=sessionStorage.getItem(loginKey)
      sessionStorage.removeItem(loginKey)
      if(!raw||!nonce||url.pathname!=='/space')return ''
      const {id,time,goal}=JSON.parse(raw)
      const age=Date.now()-time
      if(id===nonce&&Number.isFinite(age)&&age>=0&&age<loginLifetime&&
         typeof goal==='object'&&goal&&raw.length<=32000)return goal
    }catch{}
    return ''
  }
  function login(goal=''){
    if(!host.hosted){host.signIn();return}
    let path='/space'
    if(goal){
      try{
        const id=requestId()
        sessionStorage.setItem(loginKey,JSON.stringify({goal,id,time:Date.now()}))
        path+='?resume_goal='+id
      }catch{
        modal('登录前请保留经营想法',`<p>浏览器无法在登录过程中保留目标。请先复制这段文字，登录后再粘贴。</p>
          <textarea readonly aria-label="待复制的经营想法" rows="4">${E(goal.proposal?.goal||goal.draft||goal.turns?.map(t=>t.content).join('\n'))}</textarea>
          <a class="act" href="${signInURL(path)}" target="_top">继续登录</a>${text('editGoal','返回编辑')}`)
        return
      }
    }
    const url=new URL(signInURL(path),location.href)
    try{window.top.location.href=url.href}
    catch{
      modal('登录企业账户',`<a class="act" href="${E(url.href)}" target="_top">登录并继续</a>${text('editGoal','返回编辑')}`)
    }
  }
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
    const body=payload?(path==='/dialogue'?payload:{...payload,member:data?.team?.me,
      request_id:payload.request_id||requestId()}):undefined
    const response=await fetch('/api/space'+path,{headers,method:payload?'POST':'GET',
      credentials:'same-origin',cache:'no-store',body:body?JSON.stringify(body):undefined})
    if(!response.headers.get('content-type')?.includes('application/json')){
      throw Object.assign(Error('业务服务暂不可用，请刷新重试'),{status:response.status})
    }
    const value=await response.json()
    if(response.status===401&&path===''&&host.hosted)return null
    if(response.status===401&&!host.hosted&&!host.guest&&path!=='/dialogue'&&path!=='/dialogue/status')host.clearAccount?.()
    if(response.status===401&&path!=='/dialogue'&&path!=='/dialogue/status'){
      forget()
      changed()
      if(host.hosted&&active)await load()
    }
    if(!response.ok)throw Object.assign(Error(value.error||'操作未完成，请刷新重试'),{status:response.status})
    return value
  }
  const reset=()=>{focus=search=phase=dueFilter=staff='';archive=false;limit=25}
  // Keep the live setup open as jobs complete. Later visits go straight to
  // the office, where owners can always open their actual setup history.
  let screen='',initRun='',syncError=false
  const unsent=new Map()
  // A tab owns its unconfirmed conversations. No transcript is persisted in
  // sidebar storage. Actual team history is rebuilt from the current snapshot.
  const chats=new Map()
  let scope='',membership='',epoch=0,historyItem=null,teamChat=null,queuedView=null,lastView=null,mounted=false
  let anonymousConfigured
  const normalize=value=>String(value??'').replace(/\s+/g,' ').trim()
  const chatTitle=value=>Array.from(normalize(value)).slice(0,40).join('')
  const changed=()=>host?.chatsChanged?.()
  function rememberDraft(notify=true){
    if(screen!=='idea'||!conversation||!chat)return
    const id=conversation.id
    if(!conversation.turns.length&&!chat.text.trim())chats.delete(id)
    else chats.set(id,{conversation,chat})
    if(notify)changed()
  }
  function saveView(){
    if(screen==='idea'&&conversation){
      rememberDraft(false)
      return chats.has(conversation.id)?{kind:'chat',id:conversation.id}:null
    }
    if(screen==='replay'&&historyItem){
      teamChat=chat
      return {kind:'chat',id:historyItem.id}
    }
    if(screen==='office')return {kind:'office'}
    return null
  }
  function forget(){
    epoch++
    chats.clear()
    unsent.clear()
    historyItem=teamChat=lastView=null
    anonymousConfigured=undefined
    scope=membership=''
  }
  function clearChats(){
    if(active)leave()
    forget()
    queuedView=null
    changed()
  }
  function bindAccount(snapshot){
    const owner=host.hosted?'hosted:':'factory:'
    const next=owner+(!snapshot?'guest':String(host.actorId||snapshot.chat_scope||host.email||'signed'))
    const who=snapshot?.team?.me?String(snapshot.team.me)+'/'+snapshot.team.role:''
    if((scope&&scope!==next)||(membership&&membership!==who)){
      const wanted=queuedView?.kind
      forget()
      if(wanted==='chat')queuedView=null
    }
    scope=next;membership=who
    const run=snapshot?.onboarding
    historyItem=run?{
      id:'team-'+run.id,
      title:'组建记录 · '+chatTitle(snapshot.team?.name||run.goal),
      text:[run.goal,...records(snapshot.onboarding_events).flatMap(e=>{
        const p=structure(e.payload)
        return [e.title,e.detail,p.greeting,p.result?.title,...records(p.result?.items),
          ...records(p.dialogue).map(t=>t.content)]
      }),...records(snapshot.commands).flatMap(c=>[c.text,c.result])].join('\n')
    }:null
  }
  function currentChats(query=''){
    const needle=normalize(query).toLocaleLowerCase()
    const matches=content=>normalize(content).toLocaleLowerCase().includes(needle)
    const result=[]
    for(const [id,entry] of Array.from(chats.entries()).reverse()){
      const c=entry.conversation
      const title=chatTitle(c.turns.find(t=>t.role==='user')?.content||entry.chat.text)
      if(!title||needle&&!matches(title)&&!matches(entry.chat.text)&&!c.turns.some(t=>matches(t.content))&&!matches(c.proposal?.goal))continue
      result.push({id,title,active:active&&screen==='idea'&&conversation?.id===id})
    }
    if(historyItem&&(!needle||matches(historyItem.title)||matches(historyItem.text))){
      const {id,title}=historyItem
      const row={id,title,active:active&&screen==='replay'}
      if(row.active)result.unshift(row)
      else result.push(row)
    }
    return result
  }
  function detachConversation(){
    if(screen==='idea'&&conversation){
      rememberDraft(false)
      clearChat()
      if(teamChat)chat=teamChat
    }
  }
  function showRecent(view){
    if(!view)return false
    const {id,kind}=view
    if(kind==='chat'&&historyItem?.id!==id&&!chats.has(id))return false
    if(dlg.open)host.close()
    if(screen==='replay')teamChat=chat
    if(screen==='office')rememberInstruction(main.querySelector('[data-sp-form="command"]'))
    if(screen==='idea')rememberDraft(false)
    stopReplay()
    clearTimeout(pollTimer)
    approvalChoice=null
    composing=false
    if(kind==='office'&&data?.team){showOffice();return true}
    if(kind==='chat'&&historyItem?.id===id&&data?.onboarding){
      detachConversation()
      screen='replay'
      drawOnboarding()
      scheduleRefresh()
    }else if(kind==='chat'){
      const entry=chats.get(id)
      if(!entry)return false
      chats.delete(id);chats.set(id,entry)
      conversation=entry.conversation;chat=entry.chat
      conversation.defer=false
      if(data?.onboarding)conversation.preparing=false
      screen='idea'
      drawDraft()
    }else onboard()
    if(screen==='idea'){
      scheduleRefresh()
      if(!window.matchMedia?.('(pointer: coarse)').matches)focusChat()
    }
    changed()
    return true
  }
  function requestView(view){
    if(!active||!mounted||!host.active()||busy){
      queuedView=view
      return
    }
    showRecent(view)
  }
  function consumeView(){
    mounted=true
    const next=queuedView||lastView
    queuedView=lastView=null
    return next&&showRecent(next)
  }
  const newChat=()=>requestView({kind:'new'})
  const openOffice=()=>requestView({kind:'office'})
  const openChat=id=>requestView({kind:'chat',id})
  function showOffice(){
    detachConversation()
    disposeCommerce()
    host.close()
    stopReplay();approvalChoice=null
    mode='business';reset();screen='office';drawOffice()
    changed()
    scheduleRefresh()
  }
  function leave(){
    disposeCommerce()
    if(active)lastView=saveView()
    mounted=false
    active=false;generation++;formSeq++;loadId++
    clearTimeout(pollTimer)
    data=null;sources=[];pending='';draft=null;business=buyer=member=null
    reset();unsent.clear();mode='business';screen=initRun='';syncError=false;composing=false
    stopReplay();conversation=approvalChoice=chat=null;resumeGoal=''
    changed()
  }
  async function mount(context){
    const wasActive=active
    host=context;active=true;generation++
    if(!chat)clearChat()
    const alreadyHere=main===host.main&&screen==='idea'&&!!conversation&&!host.resumeGoal&&
      !!host.guest===!data&&!host.hosted&&(!host.actorId||scope==='factory:'+host.actorId)&&
      main.querySelector('[data-sp-form="chat"]')
    ;({main,dlg,esc:E,field,sel,ic,account}=host)
    if(commerceDialog&&commerceDialog!==dlg)commerceDialog.removeEventListener?.('close',disposeCommerce)
    commerceDialog=dlg
    dlg.addEventListener?.('close',disposeCommerce)
    if(alreadyHere&&!queuedView){changed();return}
    if(wasActive&&!host.resumeGoal&&!queuedView)lastView=saveView()
    mounted=false
    resumeGoal=host.hosted?takeLoginGoal():host.resumeGoal||''
    if(host.guest){
      bindAccount(null)
      data=null
      if(!consumeView())onboard()
      await readDialogueStatus()
      return
    }
    if(host.hosted&&!pending&&location.pathname==='/space'){
      try{
        pending=sessionStorage.getItem('jbr.pending.inquiry')||''
        sessionStorage.removeItem('jbr.pending.inquiry')
      }catch{}
    }
    main.innerHTML='<div class="sp-loading" role="status">正在读取企业业务…</div>'
    await load()
  }
  // Keep unsent instructions isolated by business and only for this signed-in view.
  function rememberInstruction(form){
    if(!form)return null
    const values=host.values(form)
    values.text=form.elements.text.value
    unsent.set(values.business_id||'',values)
    return values
  }
  function keepExpansion(keepCommand=true){
    const keys=Array.from(main.querySelectorAll('details[data-disclosure][open]'),el=>el.dataset.disclosure)
    const feedPositions=Array.from(main.querySelectorAll('.sp-feed'),el=>el.scrollTop)
    const timeline=main.querySelector('.sp-chat-log')
    const reading=timeline&&(timeline.scrollHeight-timeline.clientHeight-timeline.scrollTop>32||
      timeline.querySelector('details[open]'))
    const position=timeline?.scrollTop
    const unread=main.querySelector('[data-sp="jumpLatest"]')
    const form=keepCommand&&main.querySelector('[data-sp-form="command"]')
    const values=rememberInstruction(form)
    const focused=document.activeElement
    const writing=keepCommand&&focused&&focused===inputBox()?[focused.selectionStart,focused.selectionEnd]:null
    const selection=form&&form.contains(focused)?[focused.name,focused.selectionStart,focused.selectionEnd]:null
    return ()=>{
      for(const el of main.querySelectorAll('details[data-disclosure]')){
        if(keys.includes(el.dataset.disclosure))el.open=true
      }
      main.querySelectorAll('.sp-feed').forEach((el,i)=>{if(feedPositions[i])el.scrollTop=feedPositions[i]})
      const nextTimeline=main.querySelector('.sp-chat-log')
      if(timeline&&nextTimeline){
        nextTimeline.scrollTop=reading?position:nextTimeline.scrollHeight
        if(reading&&(unread||nextTimeline.querySelector('.is-new'))&&!playback){
          const links=main.querySelector('.sp-chat-links')
          links?.insertAdjacentHTML('afterbegin',text('jumpLatest','查看新进展 ↓'))
        }
      }
      if(writing&&inputBox()){
        focusChat()
        inputBox().setSelectionRange(...writing)
      }
      const next=main.querySelector('[data-sp-form="command"]')
      if(!values||!next)return
      if((values.business_id||'')!==(next.elements.business_id?.value||''))return
      for(const key of ['text','agent_id','request_id']){
        if(key==='agent_id'&&next.elements.agent_id.options&&!Array.from(next.elements.agent_id.options).some(o=>o.value===values.agent_id))continue
        if(next.elements[key]&&values[key]!=null)next.elements[key].value=values[key]
      }
      if(selection&&next.elements[selection[0]]){
        const field=next.elements[selection[0]]
        field.focus({preventScroll:true})
        if(selection[1]!=null)field.setSelectionRange(selection[1],selection[2])
      }
    }
  }
  async function load(poll=false,keepCommand=true){
    clearTimeout(pollTimer)
    const task=++loadId
    try{
      const result=await request()
      if(!active||task!==loadId||!host.active())return
      if(poll&&(dlg.open||busy||composing||approvalChoice)){scheduleRefresh();return}
      if(poll&&!syncError&&JSON.stringify(data)===JSON.stringify(result)){scheduleRefresh();return}
      bindAccount(result)
      const same=!!data?.team?.me&&data.team.me===result?.team?.me&&data.team.role===result.team.role
      const restore=same?keepExpansion(keepCommand):null
      if(!same){
        reset()
        if(dlg.open)host.close()
        if(data?.team||!initRun||initRun!==result?.onboarding?.id){
          clearChat();initRun=''
        }
        unsent.clear();screen=''
      }
      syncError=false
      data=result
      if(account){
        const alias=data?.team?.alias||'已登录'
        account.innerHTML=data?
          button('team',`<span>${icon('clients')}</span><em>${E(alias)}</em>${icon('down',15)}`,'','user',`aria-label="企业账户，${E(alias)}"`):
          button('login',`<span>${icon('clients')}</span><em>登录</em>`,'','user sp-signin-btn','aria-label="登录企业账户"')
      }
      const idea=resumeGoal
      resumeGoal=''
      if(idea||pending)lastView=null
      if(!data?.team){
        if(!data&&pending&&host.hosted){
          try{sessionStorage.setItem('jbr.pending.inquiry',pending)}catch{}
        }
        if(!idea&&consumeView()){
          if(!data&&conversation)await readDialogueStatus()
          return
        }
        mounted=true
        onboard(false,idea)
        if(!data)await readDialogueStatus()
        if(!active||task!==loadId||!host.active())return
        if(idea?.manual&&data)manualSpace()
        else if(idea&&data)focusChat()
        else if(idea)host.toast('还未登录，可以继续编辑这次经营目标。')
        return
      }
      business=new Map(data.businesses.map(x=>[x.id,x]))
      buyer=new Map(data.buyers.map(x=>[x.id,x]))
      member=new Map(data.members.map(x=>[x.id,x]))
      if(focus&&!getFocus())focus=''
      const run=data.onboarding
      if(!pending&&!idea&&consumeView())return
      mounted=true
      const first=run&&initRun===run.id
      if(idea&&isOwner()&&!run&&!pending){onboard(false,idea);focusChat();return}
      if(idea&&run&&isOwner()&&!pending){
        screen='replay'
        const thought=idea.proposal?.goal||idea.draft||idea.turns?.filter(t=>t.role==='user').at(-1)?.content||''
        if(!canAdd(run)||thought.length<=2000){
          chat.text=thought
          chat.notice=canAdd(run)?'你已有正在组建的团队。这个想法还未提交，可以作为补充发送。':
            '你已有团队。这个想法还未提交，可以作为任务交给团队。'
        }else{
          chat.notice='你已有正在组建的团队。请将以下想法分段发送，每条最多 2000 字。'
          chat.carry=thought
        }
      }
      if(idea&&!isOwner())host.toast('已加入企业，组建团队需要企业负责人操作。')
      if(screen==='idea'&&conversation&&!pending&&!idea){
        drawDraft();restore?.();scheduleRefresh();return
      }
      if(!screen||screen==='idea')screen=run&&data.team.role==='owner'&&(first||run.status!=='ready')?'replay':'office'
      if(pending)screen='records'
      draw()
      restore?.()
      scheduleRefresh()
      if(pending){
        const key=pending;pending=''
        const found=data.deals.find(d=>d.source===key)
        try{if(found)await detail(found.id);else await dealForm(key)}catch(e){host.fail(e)}
      }
    }catch(e){
      if(!active||task!==loadId||!host.active())return
      if(data&&!busy&&(!e.status||e.status>=500)){
        if(!syncError)(main.querySelector('.sp-chat-bottom')||main).insertAdjacentHTML('afterbegin',`<div class="sp-disconnected" role="alert">
          连接暂时中断，以下是上次同步的记录。${text('reload','重新连接')}</div>`)
        syncError=true
        scheduleRefresh();return
      }
      data=null
      if(account)account.innerHTML=''
      main.innerHTML=`<section class="surface sp-state"><h2>暂时无法读取业务</h2><p>${E(e.message)}</p>${button('reload','重新加载')}</section>`
    }
  }
  function scheduleRefresh(){
    clearTimeout(pollTimer)
    if(!active||!data?.team||needsRepair(data.onboarding))return
    const building=data.provisioner_configured!==false&&['queued','provisioning','planning','configuring'].includes(data.onboarding?.status)
    const working=data.commands?.some(c=>['queued','working'].includes(c.status))
    const nativeWorking=data.native_tasks?.some(c=>['queued','leased','running','needs_approval'].includes(c.status))
    if((!building&&!working&&!nativeWorking)||!['office','replay','idea'].includes(screen))return
    pollTimer=setTimeout(()=>{
      if(!active||!host.active())return
      if(document.hidden||busy||dlg.open||composing||approvalChoice){scheduleRefresh();return}
      load(true)
    },syncError?8000:building?2500:4000)
  }
  function form(action,html,submit,d={},back='',id=''){
    return `<form class="stack sp-form" data-sp-zone data-sp-form="${action}" data-id="${E(d.id||'')}" data-revision="${E(d.revision||'')}">
      ${html}<p role="alert" class="error sp-err"></p>
      ${host.foot((back?text(back,'返回',id):'')+`<button type="submit" class="act">${submit}</button>`)}
    </form>`
  }
  function modal(title,html){
    formSeq++
    host.show(title,`<div class="stack sp-modal" data-sp-zone>${html}</div>`)
  }
  function disposeCommerce(){
    if(commerceNode&&window.JBRReactSpace?.unmountCommerce)window.JBRReactSpace.unmountCommerce(commerceNode)
    commerceNode=null
  }
  function showCommerce(target){
    if(!target||target.archived)throw Error('请选择一门正在经营的业务。')
    if(!data?.team?.space_id)throw Error('经营空间标识暂未同步，请刷新后重试。')
    if(!window.JBRReactSpace?.renderCommerce)throw Error('商品与库存组件暂未加载，请刷新页面。')
    disposeCommerce()
    host.show('商品与库存', '<div class="sp-commerce-host" data-sp-commerce></div>')
    commerceNode=dlg.querySelector?.('[data-sp-commerce]')||null
    if(!commerceNode)throw Error('商品与库存界面暂未准备好，请刷新页面。')
    const readWorkbook=typeof Workbook!=='undefined'&&typeof Workbook.read==='function'
      ?file=>Workbook.read(file):null
    window.JBRReactSpace.renderCommerce(commerceNode,{
      spaceToken:data.team.space_id,
      businessId:target.id,
      businessName:target.name,
      role:data.team.role,
      csrfToken:host.csrf||'',
      readWorkbook,
    })
  }
  const txt=(key,title,value,max,placeholder='',required=false)=>field(key,title,value||'',`maxlength="${max}" placeholder="${E(placeholder)}" ${required?'required':''}`)
  const long=(key,title,value='',max=1000,hint='')=>`<label>${title}<textarea name="${key}" rows="3" maxlength="${max}" placeholder="${E(hint)}">${E(value)}</textarea></label>`
  const select=(key,title,options,value,required=false)=>`<label>${title}${sel(key,options,value,title).replace('<select ',required?'<select required ':'<select ')} </label>`
  const bizFields=(d={})=>txt('name','业务名称',d.name,90,'例如 · 美国泳池建材供货',true)+
    `<div class="formgrid">${txt('region','目标市场',d.region,80,'国家、城市或区域')}${txt('mode','合作模式',d.mode,80,'分销、OEM、一件代发等')}</div>`+
    txt('brand','品牌（选填）',d.brand,80)+long('memo','经营目标与说明（选填）',d.memo,1000,'这门生意向谁供货，近期要谈成什么？')
  // Guests and owners share one conversation. Only the owner’s final confirmation
  // writes the initial goal. Unsaved replies are kept in this tab's memory.
  const keyInput=(id=requestId())=>`<input type="hidden" name="request_id" value="${E(id)}">`
  let resumeGoal='',conversation=null,chat,playback=null,playTimer,approvalChoice=null
  function stopReplay(){
    clearTimeout(playTimer)
    playback=null
  }
  function clearChat(){
    stopReplay()
    conversation=approvalChoice=null
    chat={text:'',recipient:'',id:requestId(),seen:new Set(),initial:true,arrival:0,carry:'',notice:''}
  }
  function guestGoal(){
    if(!active||data||screen!=='idea'||!conversation)return ''
    const turns=dialogueWindow(conversation.error?conversation.turns.slice(0,-1):conversation.turns)
    const p=conversation.proposal
    if(!turns.length&&!chat.text.trim()&&!conversation.manual)return ''
    return {turns,draft:chat.text,proposal:p?{...p,ready:true}:null,manual:!!conversation.manual,
      preparing:!!conversation.preparing,suggestions:conversation.suggestions}
  }
  function message(key,kind,html,{name='OpenMausBot',role='',when,index=0}={}){
    const fresh=!chat.initial&&!chat.seen.has(key)
    chat.seen.add(key)
    const arrival=fresh?` data-arrival="${Math.min(chat.arrival++,4)}"`:''
    return `<article class="sp-msg is-${kind}${fresh?' is-new':''}" data-message="${E(key)}"${arrival}>
      ${kind==='user'?'':`<span class="sp-msg-face c${index%4}">${kind==='agent'?initials(name):icon(kind==='system'?'check':'ai',20)}</span>`}
      <div class="sp-msg-body">
        ${kind==='user'?'':`<div class="sp-msg-author"><b>${E(name)}</b>${role?`<small>${E(role)}</small>`:''}${timestamp(when)}</div>`}
        ${html}
      </div>
    </article>`
  }
  const say=(key,content)=>message(key,'user',`<p>${E(content)}</p>`)
  const card=(kind,symbol,title,body,tag='')=>`<section class="sp-chat-card is-${kind}">
    <header>${icon(symbol,19)}<b>${E(title)}</b>${tag?`<small>${E(tag)}</small>`:''}</header>${body}
  </section>`
  const actions=html=>`<div class="sp-chat-actions">${html}</div>`
  const inputBox=()=>main.querySelector('[data-sp-form="chat"] textarea[name="text"]')
  function fitText(input){
    if(!input?.style)return
    input.style.height='auto'
    input.style.height=Math.min(152,input.scrollHeight)+'px'
  }
  function toLatest(){
    const log=main.querySelector('.sp-chat-log')
    if(log)log.scrollTop=log.scrollHeight
  }
  function focusChat(){
    const field=inputBox()
    if(field)field.focus({preventScroll:true})
  }
  function canAdd(run){
    return isOwner()&&!Number(run.plan_revision)&&!structure(run.plan_json).businesses?.length&&
      ['queued','provisioning','needs_user','failed','configuring'].includes(run.status)&&
      records(data.onboarding_events).filter(e=>e.type==='goal_supplement').length<20
  }
  const recipientsFor=id=>records(data.agents).filter(a=>a.status==='active'&&a.openmaus_bot_id&&a.greeting&&a.thread_id&&
    (!id||records(a.business_ids).includes(id)))
  function chatInput(run){
    if(run&&!isOwner())return '<small>企业负责人可以在这里安排团队工作。</small>'
    const recipients=run&&online(run)?recipientsFor(''):[]
    const reference=run&&chat.reference
    const author=reference&&records(data.agents).find(a=>a.id===reference.agent_id)
    const mode=!run?'idea':canAdd(run)?'message':recipients.length?'command':'draft'
    let hint='和 OpenMausBot 聊聊…'
    let cap=2000,tools=''
    if(mode==='idea'){
      hint=conversation?.turns.length?'继续聊，或者换个想法…':'说说你的产品，或最近在想的事…'
      const state=conversation?.pending?'正在等待回复':conversation?.configured===false?'等待连接服务端 AI':''
      tools=`<small class="sp-dialogue-status" role="status">${state}</small>`
    }else if(mode==='message'){
      hint='补充经营目标、岗位或工作偏好…'
      tools='<small>补充到本次组建</small>'
    }else if(mode==='draft'){
      cap=4000
      hint='先写下想交给团队的第一项任务…'
      tools='<small>团队就绪后可发送</small>'
    }else{
      cap=4000
      hint='告诉团队，你希望他们接下来做什么…'
      const options=recipients.map(a=>[a.id,labelText(a)])
      if(options.length>1)options.unshift(['','选择负责人'])
      const selected=recipients.some(a=>a.id===chat.recipient)?chat.recipient:options[0][0]
      tools=sel('agent_id',options,selected,'选择负责人').replace('<select ','<select required ')
    }
    let quote=''
    if(reference&&author){
      hint='继续追问'+author.name+'…'
      cap=Math.max(1,4000-reference.prefix.length)
      quote=`<div class="sp-chat-reference"><details class="sp-chat-preset" data-disclosure="reference">
        <summary>引用 · ${E(reference.title)}${icon('down',15)}</summary>
        <p>${E(reference.body)}</p></details>
        ${button('clearReference',icon('close',17),'','textbtn','aria-label="取消引用"')}</div>`
    }
    const sendLabel=mode==='command'?'发送给团队':mode==='draft'?'等待团队就绪':'发送'
    return `<form class="sp-chat-compose" data-sp-form="chat" data-chat="${mode}">
      ${quote}
      <textarea name="text" rows="1" autocomplete="off" maxlength="${cap}" required
        aria-label="${E(hint)}" placeholder="${E(hint)}" >${E(chat.text)}</textarea>
      <p class="error sp-err" role="alert"></p>
      <div class="sp-chat-tools">${tools}
        <button type="submit" class="act sp-chat-send" aria-label="${sendLabel}" title="${sendLabel}"
          ${mode==='draft'||(mode==='idea'&&conversation?.pending)?'disabled':''}>${icon('send',20)}</button>
      </div>
    </form>`
  }
  function chatPage({messages,run=null,top='',links='',fresh=false,status=''}){
    const title=run?data.team.name:'OpenMausBot'
    const context=run?onboardingContext(run):''
    const reactIdea=!run&&screen==='idea'&&!!window.JBRReactSpace?.renderChat
    const reactReplay=!!run&&screen==='replay'&&!!window.JBRReactSpace?.renderReplay
    const log=reactIdea?`<div data-jbr-react-chat></div><div class="sp-react-fallback">${messages}</div>`:
      reactReplay?`<div data-jbr-react-replay></div><div class="sp-react-fallback">${messages}</div>`:`<div class="sp-chat-inner">${messages}</div>`
    main.innerHTML=`<section class="sp-chat${fresh?' is-fresh':''}${run?' has-context':''}" data-sp-zone>
      <div class="sp-chat-main">
        <header class="sp-chat-top"><div><h1>${E(title)}</h1>${status?`<small role="status">${E(status)}</small>`:''}</div>
          <div class="sp-head-actions">${top}</div></header>
        <div class="sp-chat-log${reactIdea?' is-react':''}" role="log" aria-live="polite" aria-label="团队组建对话" tabindex="0">
          ${log}
        </div>
        ${reactIdea?'':`<footer class="sp-chat-dock"><div class="sp-chat-bottom">${chatInput(run)}
          ${!run&&(fresh||conversation?.configured===false&&!conversation?.pending)?starterCards():''}
          ${links?`<div class="sp-chat-links">${links}</div>`:''}
        </div></footer>`}
      </div>
      ${context}
    </section>`
    chat.initial=false
    fitText(inputBox())
    toLatest()
    if(run)mountReactContext(run)
    if(reactIdea)mountReactChat()
    if(reactReplay)mountReactReplay(run,eventMessages(run))
  }
  function onboardingContext(run){
    // Keep a server-rendered fallback here. The optional React enhancement is
    // loaded only by the hosted preview, while the market service and tests
    // must still expose the same progress and goal context on their own.
    const departments=records(data.departments)
    const agents=records(data.agents)
    const events=records(data.onboarding_events)
    const hasWorkspace=events.some(e=>['workspace_ready','tenant_paired'].includes(eventType(e)))
    const hasPlan=!!records(structure(run.plan_json).businesses).length
    const hasTeam=agents.some(a=>a.greeting&&a.thread_id)
    const steps=[
      ['目标','已保存经营目标',true],
      ['空间','独立 OpenMausBot 空间',hasWorkspace],
      ['分工','业务和部门方案',hasPlan],
      ['团队','Agent 已真实报到',hasTeam],
      ['就绪','可以安排工作',online(run)]
    ]
    const next=steps.findIndex(step=>!step[2])
    const teams=departments.length?departments.map(department=>{
      const members=agents.filter(agent=>agent.department_id===department.id)
      return `<div class="sp-context-team"><div class="sp-context-team-head"><i class="sp-context-icon">${icon('factory',15)}</i><div><b>${E(department.name)}</b><small>${E(department.purpose||department.scope||'正在配置')}</small></div></div>
        ${members.length?`<div class="sp-context-agents">${members.map(agent=>`<span class="sp-context-agent"><i class="sp-context-avatar">${E(initials(agent.name))}</i>${E(agent.name)}</span>`).join('')}</div>`:'<p class="sp-context-muted">成员将在真实回执后显示。</p>'}</div>`
    }).join(''):'<p class="sp-context-muted">部门将在确认方案后加入。</p>'
    const fallback=`<div class="sp-context-fallback">
      <header class="sp-context-header"><div><span class="sp-context-eyebrow">组建上下文</span><h2>${E(data.team?.name||'经营空间')}</h2></div><span class="sp-context-status" data-status="${E(run.status)}">${E(statusLabel(run))}</span></header>
      <section class="sp-context-block sp-context-goal"><span>当前经营目标</span><p>${E(run.goal)}</p></section>
      <section class="sp-context-block"><div class="sp-context-title"><b>组建进度</b><small>${steps.filter(step=>step[2]).length}/${steps.length}</small></div><ol class="sp-context-steps">${steps.map((step,index)=>`<li class="${step[2]?'is-done':''}${index===next?' is-current':''}"><i class="sp-context-step-dot">${index+1}</i><div><b>${E(step[0])}</b><small>${E(step[1])}</small></div></li>`).join('')}</ol></section>
      <section class="sp-context-block"><div class="sp-context-title"><b>正在加入的团队</b><small>${departments.length} 个部门 · ${agents.length} 位 Agent</small></div><div class="sp-context-teams">${teams}</div></section>
    </div>`
    return `<aside class="sp-chat-context" aria-label="组建上下文">${fallback}<div data-jbr-react-context></div></aside>`
  }
  function reactContextModel(run){
    const departments=records(data.departments)
    const agents=records(data.agents)
    const events=records(data.onboarding_events)
    const hasWorkspace=events.some(e=>['workspace_ready','tenant_paired'].includes(eventType(e)))
    const hasPlan=!!records(structure(run.plan_json).businesses).length
    const hasTeam=agents.some(a=>a.greeting&&a.thread_id)
    const steps=[
      {label:'目标',done:true,detail:'已保存经营目标'},
      {label:'空间',done:hasWorkspace,detail:'独立 OpenMausBot 空间'},
      {label:'分工',done:hasPlan,detail:'业务和部门方案'},
      {label:'团队',done:hasTeam,detail:'Agent 已真实报到'},
      {label:'就绪',done:online(run),detail:'可以安排工作'}
    ]
    const next=steps.findIndex(step=>!step.done)
    return {
      status:run.status,statusText:statusLabel(run),goal:run.goal,teamName:data.team?.name||'经营空间',
      businessCount:data.businesses.filter(b=>!b.archived).length,
      departmentCount:departments.length,agentCount:agents.length,
      steps:steps.map((step,index)=>({...step,current:index===next})),
      departments:departments.map(department=>({
        id:department.id,name:department.name,
        agents:agents.filter(agent=>agent.department_id===department.id).map(agent=>({id:agent.id,name:agent.name}))
      })),
      canEnter:online(run)
    }
  }
  function mountReactContext(run){
    const target=main.querySelector('[data-jbr-react-context]')
    if(target&&window.JBRReactSpace?.renderContext){
      window.JBRReactSpace.renderContext(target,reactContextModel(run))
      const fallback=target.previousElementSibling
      if(fallback?.classList.contains('sp-context-fallback'))fallback.hidden=true
    }
  }
  function reactChatModel(){
    const p=conversation?.proposal
    return {
      id:conversation?.id||'onboarding',
      turns:conversation?.turns||[],
      pending:conversation?.pending||'',
      error:conversation?.error||'',
      configured:conversation?.configured,
      suggestions:conversation?.suggestions||[],
      proposal:p?{...p}:null,
      preparing:!!conversation?.preparing,
      hasData:!!data,
      hasTeam:!!data?.team,
      isOwner:!!data?.team&&isOwner(),
      ownerEmail:host.email||'',
      available:data?.provisioner_configured!==false,
      busy,
    }
  }
  function reactChatAction(action,value=''){
    if(action==='prepareTeam'){
      if(!conversation||conversation.pending||screen!=='idea')return
      conversation.preparing=true
      drawDraft();focusChat();return
    }
    if(action==='cancelTeam'){
      if(!conversation)return
      conversation.preparing=false
      drawDraft();focusChat();return
    }
    if(action==='clearError'){
      if(conversation){conversation.error='';redrawReply()}
      return
    }
    if(action==='login'){
      login(guestGoal());return
    }
    if(action==='startTeam'){
      reactStartTeam(value).catch(error=>host.fail(error))
    }
  }
  async function reactStartTeam(email=''){
    const c=conversation
    if(!c?.proposal||!c.preparing||c.pending||!data||data.onboarding||data.team&&!isOwner())return
    if(!email.trim()&&!host.email){host.toast('请填写接收 OpenMausBot 验证码的邮箱。');return}
    const payload={...setupValues(),dialogue:dialogueWindow(c.turns),request_id:c.request,owner_email:host.email||email.trim()}
    await save('onboarding',payload)
  }
  function mountReactChat(){
    const target=main.querySelector('[data-jbr-react-chat]')
    if(!target||!window.JBRReactSpace?.renderChat)return
    window.JBRReactSpace.renderChat(target,reactChatModel(),{
      onSend:value=>talk(value),
      onAction:(action,value)=>reactChatAction(action,value),
    })
    const fallback=target.nextElementSibling
    if(fallback?.classList.contains('sp-react-fallback'))fallback.hidden=true
  }
  function reactReplayModel(run,events){
    const departments=records(data.departments)
    const agents=records(data.agents)
    const eventModels=events.map((ev,index)=>{
      const type=eventType(ev),p=structure(ev.payload),key='event-'+(ev.id||ev.event_key||type+'-'+index)
      if(type==='goal_received')return {kind:'user',key,text:p.goal||run.goal}
      if(type==='goal_supplement')return {kind:'user',key,text:ev.detail||''}
      if(type==='setup_receipts')return {kind:'receipt',key,title:ev.events?.at(-1)?.title||'查看组建进度',items:records(ev.events).map(item=>({id:item.id||item.event_key,title:item.title||eventType(item),detail:item.detail,when:item.created_at}))}
      if(type==='plan_generated'){
        const raw=structure(p.plan||p),plan=structure(raw.plan||raw)
        const businesses=records(plan.businesses).map(b=>({...b,departments:records(plan.departments).filter(d=>!d.business_ref||d.business_ref===b.id).map(d=>({...d,agents:records(plan.agents).filter(a=>a.department_id===d.id&&(!a.business_ref||a.business_ref===b.id))}))}))
        return {kind:'plan',key,title:ev.title||'AI 分工方案',businesses}
      }
      if(type==='department_added'){
        const department=departments.find(d=>d.ref===p.department_id)||records(structure(run.plan_json).departments).find(d=>d.id===p.department_id)
        const names=records(department?.business_ids).map(id=>data.businesses.find(b=>b.id===id)?.name).filter(Boolean)
        return {kind:'department',key,title:department?.name||ev.title||'新部门',detail:department?.purpose||department?.scope||ev.detail||'',businesses:names}
      }
      if(type==='agent_greeting'){
        const agent=agents.find(a=>(p.agent_id&&a.ref===p.agent_id)||(p.bot_id&&a.openmaus_bot_id===p.bot_id))
        const result=p.result&&typeof p.result==='object'?{...p.result,items:records(p.result.items)}:null
        if(result?.title&&result.items.length)chat.results.set(key,{kind:['checklist','steps','draft'].includes(result.kind)?result.kind:'',result})
        return {kind:'agent',key,agentId:agent?.id,agentName:agent?.name||p.agent_name||ev.title,role:[departments.find(d=>d.id===agent?.department_id)?.name,agent?.title].filter(Boolean).join(' · '),text:p.greeting||agent?.greeting||ev.detail||'',result}
      }
      return {kind:'system',key,title:ev.title||eventType(ev),text:ev.detail&&ev.detail!==ev.title?ev.detail:ev.title}
    })
    const approvals=records(data.approvals).map(item=>{
      const state=quoteApprovalState(item)
      const actionable=item.status==='pending'&&(!state?.task||state.task.status==='needs_approval')
      return {kind:'approval',id:item.id,title:item.title,detail:state?.detail||item.detail,proposedAction:item.proposed_action,
        status:item.status,statusLabel:state?.label||(item.status==='pending'?'等待你决定':({approved:'已批准',rejected:'已驳回'}[item.status]||'已处理')),
        pending:actionable&&isOwner()&&approvalReady(item),note:item.decision_note}
    })
    return {events:eventModels,approvals}
  }
  function mountReactReplay(run,events){
    const target=main.querySelector('[data-jbr-react-replay]')
    if(!target||!window.JBRReactSpace?.renderReplay)return
    window.JBRReactSpace.renderReplay(target,reactReplayModel(run,events),{onAction:(action,id,value)=>{
      if(action==='approval')return act('approval',id,{dataset:{choice:value==='approved'?'approve':'reject'}})
      return act(action,id,{dataset:{}})
    }})
    const fallback=target.nextElementSibling
    if(fallback?.classList.contains('sp-react-fallback'))fallback.hidden=true
  }
  async function readDialogueStatus(){
    const c=conversation
    try{
      const answer=await request('/dialogue/status')
      if(active&&c===conversation&&!c.turns.length&&typeof answer?.configured==='boolean'){
        c.configured=anonymousConfigured=answer.configured
        const status=main.querySelector('.sp-dialogue-status')
        if(status)status.textContent=c.configured?'':'等待连接服务端 AI'
      }
    }catch{}
  }
  function onboard(join=false,idea=''){
    if(join&&data&&!data.team){
      modal('加入已有企业',`<p>加入后，就可以和同事一起查看和更新这家企业的业务与采购记录。</p>`+
        form('join',txt('alias','你的称呼',host.me,48,'团队可见',true)+
          txt('code','企业邀请码','',64,'请输入负责人发给你的一次性邀请码',true),'加入企业'))
      return
    }
    clearChat()
    const turns=dialogueWindow(Array.isArray(idea?.turns)?idea.turns:[])
    conversation={id:requestId(),turns,proposal:turns.at(-1)?.role==='assistant'?proposal(idea?.proposal):null,
      preparing:idea?.preparing===true,suggestions:shortCards(idea?.suggestions,'title','prompt'),
      configured:data?.dialogue_configured??anonymousConfigured,request:requestId(),pending:'',error:''}
    chat.text=typeof idea?.draft==='string'?idea.draft.slice(0,2000):''
    screen='idea'
    clearTimeout(pollTimer)
    drawDraft()
  }
  function proposal(answer){
    if(answer?.ready!==true||typeof answer.goal!=='string'||!answer.goal.trim())return null
    const clean=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():''
    return {goal:answer.goal.trim(),enterprise:clean(answer.enterprise,90),alias:clean(answer.alias,48),
      preview:shortCards(answer.preview,'name','task')}
  }
  function dialogueWindow(turns){
    const recent=[]
    let remaining=12000
    for(const entry of [...turns].reverse()){
      if(!['assistant','user'].includes(entry?.role)||typeof entry.content!=='string'||!entry.content.trim())continue
      if(recent.length===16||entry.content.length>remaining)break
      recent.unshift({role:entry.role,content:entry.content})
      remaining-=entry.content.length
    }
    if(recent[0]?.role==='assistant')recent.shift()
    return recent
  }
  function priorConversation(turns,tail=''){
    return turns.map((turn,i)=>turn.role==='user'?say('turn-'+i,turn.content):
      message('turn-'+i,'bot',`<p>${E(turn.content)}</p>${i===turns.length-1?tail:''}`)).join('')
  }
  function setupValues(){
    const p=conversation.proposal,t=data?.team
    return {enterprise:t?.name||p.enterprise||'我的经营空间',alias:t?.alias||p.alias||'负责人',goal:p.goal}
  }
  // These are optional writing prompts, never sent or counted as model responses.
  const starters=[
    ['buyers','globe','找海外采购商','梳理买家类型和接洽方式','我想给这款产品找海外采购商。先接触哪类买家比较合适？'],
    ['retail','hall','做自营零售','想清楚卖给谁、怎么试卖','我想把这款产品直接卖给海外消费者。怎么测试第一批顾客愿不愿意买？'],
    ['warehouse','goods','共用海外仓','理清库存分配和一件代发','我想让自营店和海外分销商共用这款产品的库存。订单和一件代发该怎么安排？']
  ]
  function starterCards(){
    return `<div class="sp-starters" role="group" aria-label="试试这些可编辑的开场白">${starters.map(([key,symbol,title,detail])=>
      button('starter',`<span class="sp-starter-icon">${icon(symbol,20)}</span><b>${title}</b><small>${detail}</small>`,
        key,'sp-starter',`aria-label="编辑开场白 · ${title}"`)).join('')}</div>`
  }
  function fillPrompt(prompt,product=false){
    const c=conversation,field=inputBox()
    if(!field||screen!=='idea'||!c||c.pending||!prompt)return
    const base=field.value===c.template?c.base:field.value
    const prefix=base?.trim()?base+'\n':''
    const text=prefix+prompt
    if(text.length>2000){host.toast('输入框内容较多，请先整理一下再添加。');return}
    c.base=base
    c.template=chat.text=field.value=text
    chat.id=requestId()
    fitText(field)
    focusChat()
    const pos=product?text.lastIndexOf('这款产品'):-1
    field.setSelectionRange(pos<0?text.length:pos,pos<0?text.length:pos+4)
    rememberDraft()
    field.form?.querySelector('.sp-err')?.replaceChildren()
  }
  function shortCards(rows,title,detail){
    const result=[]
    for(const row of records(rows)){
      if(typeof row?.[title]!=='string'||typeof row?.[detail]!=='string')continue
      const head=row[title].trim(),body=row[detail].trim()
      if(!head||!body||[...head].length>36||[...body].length>200)continue
      result.push({[title]:head,[detail]:body})
      if(result.length===3)break
    }
    return result
  }
  function suggestionCards(){
    const c=conversation
    if(!c.suggestions.length||c.pending||c.preparing||c.error)return ''
    return `<div class="sp-suggestions" role="group" aria-label="继续聊聊">${c.suggestions.map((s,i)=>
      button('suggestion',`<span>${E(s.title)}</span>${icon('chevron',15)}`,String(i),'sp-suggestion',
        `aria-label="编辑追问 · ${E(s.title)}"`)).join('')}</div>`
  }
  function actionCard(){
    const c=conversation
    if(!c.proposal||c.pending||c.error)return ''
    const {goal,preview}=c.proposal
    const list=preview.length?`<ul class="sp-team-preview">${preview.map(row=>
      `<li><b>${E(row.name)}</b><span>${E(row.task)}</span></li>`).join('')}</ul>`:''
    let control
    if(data?.onboarding||data?.team&&!isOwner()){
      const ready=data.onboarding&&online(data.onboarding)&&isOwner()&&recipientsFor('').length
      const action=ready?button('handoff','交给现有团队','','act'):button('office','查看经营空间')
      return card('summary','space','经营想法',`<p>${E(goal)}</p>${list}${actions(action)}`,'AI 建议')
    }
    if(!c.preparing){
      control=actions(button('prepareTeam','组建我的团队','','act'))
    }else if(!data){
      control=`<p>登录后再确认开通，你也可以继续聊。</p>${actions(
        button('login','登录并继续','','act')+text('cancelTeam','继续聊'))}`
    }else{
      const email=host.email?`<span>OpenMausBot 登录邮箱 · ${E(host.email)}</span>`:
        '<input name="owner_email" type="email" required maxlength="254" autocomplete="email" aria-label="OpenMausBot 登录邮箱" placeholder="接收 OpenMausBot 验证码的邮箱">'
      const available=data.provisioner_configured!==false
      control=`${available?'':'<p>平台接通 OpenMausBot 后才能开始组建。</p>'}
        <form class="sp-form sp-open-team" data-sp-form="onboarding">
          ${keyInput(c.request)}${email}
          <button type="submit" class="act">${available?'确认创建空间':'保存经营目标'}</button>
          <p class="error sp-err" role="alert"></p>
        </form>${text('cancelTeam','继续聊')}`
    }
    return card('summary','space',list?'建议小组':'经营目标',`<p>${E(goal)}</p>${list}${control}`,'AI 建议')
  }
  function cooperation(){
    return `<details class="sp-chat-preset sp-how" data-disclosure="cooperation">
      <summary>怎么合作？${icon('down',15)}</summary>
      <dl class="sp-preset">
        <div><dt>外贸供货</dt><dd>B2B 供货由 AI 撮合采购需求，工厂按约供货，海外伙伴负责找客户和终端销售。双方通过常规外贸渠道签约、收付款。</dd></div>
        <div><dt>自营零售</dt><dd>想做 DTC 零售时，你直接面向消费者销售，团队帮你规划店铺和客户服务。</dd></div>
        <div><dt>一件代发</dt><dd>自营店和海外分销商可以共用海外仓库存，各自接单，由仓库按单发货。</dd></div>
      </dl>
    </details>`
  }
  function drawDraft(){
    chat.arrival=0
    const {turns,pending,error}=conversation
    const fresh=!turns.length
    const welcome=`<div class="sp-chat-welcome"><h2>想把什么生意做出海？</h2>
      <p>从一个产品或一个点子聊起，我帮你想清楚卖给谁、怎么卖。</p>${cooperation()}</div>`
    let messages=fresh?message('welcome','bot',welcome):priorConversation(turns,actionCard()+suggestionCards())
    if(pending){
      messages+=message('pending-'+pending,'bot','<span class="sp-chat-working" role="status" aria-label="正在等待 AI 回复"></span>')
    }else if(error){
      messages+=message('error-'+turns.length,'bot',card('error','warn',error,
        actions(button('retryDialogue','重试','','act second')+text('editDialogue','修改这条')+(data?.team?text('office','返回经营空间'):
        data?text('manualSpace','手动建档'):text('loginManual','登录后手动建档')))),{name:'服务状态'})
    }
    let links=''
    if(!data?.team){
      if(fresh&&data)links+=text('join','有邀请码')+text('manualSpace','手动建档')
      links+=text('supply','先看看供货需求')
    }
    const top=data?.team?button('office','返回经营空间'):''
    chatPage({messages,top,links,fresh})
    rememberDraft()
  }
  async function talk(value='',retry=false){
    const c=conversation
    if(!c||c.pending||screen!=='idea')return
    if(retry){
      if(!c.error||c.turns.at(-1)?.role!=='user')return
    }else{
      if(!value)return
      if(c.error&&c.turns.at(-1)?.role==='user')c.turns.pop()
      c.turns.push({role:'user',content:value})
      c.messageId=requestId()
      chat.text=''
    }
    const boundary=epoch
    const relevant=()=>boundary===epoch&&chats.get(c.id)?.conversation===c
    const current=()=>relevant()&&active&&host.active()&&screen==='idea'&&conversation===c
    c.manual=c.preparing=false
    c.suggestions=[]
    c.template=c.base=''
    c.pending=c.messageId
    c.error=''
    c.proposal=null
    drawDraft()
    focusChat()
    try{
      const answer=await request('/dialogue',{request_id:c.messageId,messages:dialogueWindow(c.turns)})
      if(!relevant())return
      if(typeof answer?.reply!=='string'||!answer.reply.trim())throw Error('未收到有效的 AI 回复，请重试。')
      c.turns.push({role:'assistant',content:answer.reply.trim()})
      c.configured=true
      if(!data)anonymousConfigured=true
      c.suggestions=shortCards(answer.suggestions,'title','prompt')
      c.proposal=proposal(answer)
      c.request=requestId()
      return answer
    }catch(error){
      if(!relevant())return
      if(error.status===503){
        c.configured=false
        if(!data)anonymousConfigured=false
      }
      c.error=error.status===503?'AI 对话服务暂未接入。你可以重试，或先手动创建业务档案。':
        error instanceof TypeError?'暂时无法连接 AI 对话服务，请重试。':error.message
    }finally{
      c.pending=''
      if(relevant()&&!current())changed()
      if(current()){
        if(composing)c.defer=true
        else redrawReply()
      }
    }
  }
  function redrawReply(){
    const restore=keepExpansion()
    drawDraft()
    restore()
  }
  function manualSpace(){
    modal('手动创建业务档案',form('start',`<p>现在只建立经营空间，以后可在空间里组建 AI 团队。</p>
      <div class="sp-formgrid">${txt('enterprise','企业名称','',90,'公司或团队名称',true)}
      ${txt('alias','你的称呼',host.me,48,'团队可见',true)}</div>${bizFields()}`,'创建并进入经营空间'))
  }
  const records=value=>Array.isArray(value)?value:[]
  function structure(value){
    if(value&&typeof value==='object')return value
    if(typeof value==='string')try{const result=JSON.parse(value);if(result&&typeof result==='object')return result}catch{}
    return {}
  }
  const timestamp=when=>when?`<time datetime="${E(when)}">${E(cnDate(when))}</time>`:''
  const isOwner=()=>data.team?.role==='owner'
  const joined=values=>Array.isArray(values)?values.join('、'):values
  function ombLink(run,caption='打开 OpenMausBot'){
    if(!isOwner()||!run?.workspace_url)return ''
    try{
      const url=new URL(run.workspace_url)
      if(url.username||url.password||url.hash||url.search)return ''
      if(url.protocol!=='https:'||url.pathname!=='/')return ''
      if(run.workspace_slug&&!url.hostname.startsWith(run.workspace_slug+'.'))return ''
      return `<a class="sp-omb-link" target="_blank" rel="noopener noreferrer" href="${E(url.href)}">${caption} ${icon('external',16)}</a>`
    }catch{return ''}
  }
  function preset(agent){
    const approval=agent.approval_policy
    const policy=typeof approval==='string'?approval:(approval?.mode||approval?.approval)
    const fields=[
      ['负责事项',joined(agent.responsibilities)],['工作方式',agent.work_style||agent.style],
      ['性格',agent.personality],['工作习惯',agent.habits],
      ['权限',policy==='ask'?'执行受限操作前需要确认':policy]
    ]
    return `<dl class="sp-preset">${fields.filter(([,v])=>v).map(([k,v])=>
      `<div><dt>${k}</dt><dd>${E(v)}</dd></div>`).join('')}</dl>`
  }
  function agentRow(agent,i){
    const role=agent.title||'团队成员'
    const status={paused:'暂停中',failed:'连接异常'}[agent.status]
    return `<details class="sp-profile" data-disclosure="agent-${E(agent.id)}">
      <summary><span class="sp-face c${i%4}">${initials(agent.name)}</span>
        <span><b>${E(agent.name)}</b><small>${label([role,status])}</small></span>${icon('down',16)}</summary>
      ${preset(agent)}
      ${agent.greeting?`<p class="sp-greeting">${E(agent.greeting)}</p>`:''}
      </details>`
  }
  function teamGroups(){
    const agents=records(data.agents)
    const groups=records(data.departments).map(d=>{
      const businessNames=records(d.business_ids).map(id=>business.get(id)?.name).filter(Boolean)
      const members=agents.filter(a=>a.department_id===d.id)
      return `<section class="sp-unit"><h3>${E(d.name)}</h3>
        ${businessNames.length?`<small>${label(businessNames)}</small>`:''}
        ${d.purpose||d.scope?`<p>${E(d.purpose||d.scope)}</p>`:''}
        ${members.map(a=>agentRow(a,agents.indexOf(a))).join('')}</section>`
    })
    for(const [i,a] of agents.entries()){
      if(!records(data.departments).some(d=>d.id===a.department_id))groups.push(agentRow(a,i))
    }
    return groups.join('')
  }
  function missionCard(run){
    if(!run)return ''
    const status=statusLabel(run)
    const counts=[
      data.businesses.filter(b=>!b.archived).length+' 门业务',
      records(data.departments).length+' 个部门',
      records(data.agents).length+' 位 Agent'
    ].join(' · ')
    const action=online(run)
      ? button('replayOrg','查看组建记录','','textbtn')
      : button('replayOrg','继续组建团队','','act second')
    return `<section class="sp-goal" aria-label="当前经营目标">
      <div class="sp-section-title">
        <h2>${icon('space',20)} 当前经营目标</h2>
        <span class="sp-run-status" data-status="${E(run.status)}">${E(status)}</span>
      </div>
      <p>${E(run.goal)}</p>
      <div class="sp-goal-footer"><small>${E(counts)}</small><div class="flex">${action}${online(run)?ombLink(run):''}</div></div>
    </section>`
  }
  function organizationPlan(run,payload={}){
    const obj=structure(payload.plan||run.plan_json),plan=structure(obj.plan||obj)
    const lines=records(plan.businesses)
    if(!lines.length)return ''
    return lines.map(b=>{
      const departments=records(plan.departments).filter(d=>!d.business_ref||d.business_ref===b.id)
      const list=departments.map(d=>{
        const agents=records(plan.agents).filter(a=>a.department_id===d.id&&(!a.business_ref||a.business_ref===b.id))
        return `<li><b>${E(d.name)}</b>${d.purpose||d.scope?' · '+E(d.purpose||d.scope):''}
          ${agents.map(a=>`<details class="sp-chat-preset" data-disclosure="proposal-${E(b.id)}-${E(a.id)}">
            <summary>${label([a.name,a.title])}${icon('down',15)}</summary>${preset(a)}</details>`).join('')}</li>`
      }).join('')
      return card('plan','space',b.name,`<p>${label([b.region,b.mode,b.brand])}</p>
        ${b.memo?`<p>${E(b.memo)}</p>`:''}${list?`<ul>${list}</ul>`:''}`,'AI 分工方案')
    }).join('')
  }
  const runStatus={
    queued:'目标已提交，等待处理',provisioning:'正在创建独立空间',planning:'正在分析经营目标',
    configuring:'正在配置团队',ready:'团队已就绪',failed:'组建暂时中断',needs_user:'等待你的确认'
  }
  const gateStatus={
    pairing:'等待连接 OpenMausBot',openmausbot_login:'等待登录 OpenMausBot',plan_request:'等待启动 AI',
    ai_setup:'等待设置模型',provider:'等待设置模型',owner_approval:'等待负责人处理'
  }
  const needsRepair=run=>run?.status==='ready'&&run.needs_user_gate==='pairing'
  const online=run=>run?.status==='ready'&&!run.needs_user_gate
  const nativeApproval=approval=>approval?.source==='native'||String(approval?.external_key||'').startsWith('native:')
  const nativeTaskId=approval=>approval?.native_task_id||String(approval?.external_key||'').match(/^native:([a-f0-9-]{36}):/)?.[1]||''
  const nativeApprovalForTask=taskId=>records(data?.approvals).find(approval=>nativeApproval(approval)&&nativeTaskId(approval)===taskId)
  const nativeTaskForApproval=approval=>records(data?.native_tasks).find(task=>nativeTaskId(approval)===task.id)
  const nativeReceiptForTask=taskId=>records(data?.native_receipts).filter(receipt=>receipt.task_id===taskId)
    .sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))[0]
  const quoteNativeTask=task=>task?.runtime==='native'&&(
    records(task.context_refs).some(ref=>String(ref).startsWith('quote_request:'))||
    task.result?.approval?.kind==='quote'||
    records(task.plan?.steps).some(step=>step?.tool==='quote.submit'))
  const quoteReference=task=>records(task?.context_refs).find(ref=>String(ref).startsWith('quote_request:'))?.slice('quote_request:'.length)||''
  const nativeStateLabel=(task,approval)=>{
    if(!task)return '等待任务同步'
    if(task.status==='needs_approval')return '等待负责人确认'
    if(task.status==='queued')return approval?.status==='approved'?'已批准，等待原生 Agent 执行':'已排队'
    if(['leased','running'].includes(task.status))return '原生 Agent 处理中'
    if(task.status==='completed')return '已完成'
    if(task.status==='rejected')return '已驳回'
    if(task.status==='failed')return '执行失败，可重试'
    return task.status||'状态未知'
  }
  const nativeTaskDetail=(task,approval,receipt)=>{
    if(!task)return approval?.detail||'原生 Agent 任务尚未同步。'
    if(task.status==='needs_approval')return approval?.detail||task.result?.reply||'等待负责人确认后执行。'
    if(task.status==='queued')return approval?.status==='approved'?'负责人已批准，任务正在排队。':'任务已排队。'
    if(['leased','running'].includes(task.status))return '原生 Agent 已领取任务，正在处理报价申请。'
    if(task.status==='completed')return receipt?.result?.quote_id
      ?`报价申请已完成，报价编号 ${receipt.result.quote_id}。`
      :'原生 Agent 已完成报价申请。'
    if(task.status==='rejected')return '负责人已驳回这次报价申请。'
    if(task.status==='failed')return task.error||'报价申请执行失败，审批记录仍保留。'
    return task.result?.reply||task.error||'报价任务状态待同步。'
  }
  const quoteApprovalState=(approval,task=nativeTaskForApproval(approval))=>{
    if(!nativeApproval(approval)||!quoteNativeTask(task))return null
    return {task,receipt:nativeReceiptForTask(task?.id),label:nativeStateLabel(task,approval),detail:nativeTaskDetail(task,approval,nativeReceiptForTask(task?.id))}
  }
  const approvalReady=()=>online(data?.onboarding)
  function statusLabel(run){
    if(needsRepair(run))return '请重新连接 OpenMausBot'
    if(data.provisioner_configured===false&&run.status==='queued')return '等待平台接通 OpenMausBot'
    return run.status==='needs_user'?gateStatus[run.needs_user_gate]||runStatus.needs_user:
      runStatus[run.status]||'请刷新查看进度'
  }
  function ownerStep(run){
    const step=(title,body,kind='gate',symbol='decision')=>screen==='replay'?card(kind,symbol,title,body):
      `<div class="sp-callout"><h2>${E(title)}</h2>${body}</div>`
    if(online(run))return step('团队已就绪',
      `<p>${records(data.departments).length} 个部门 · ${records(data.agents).length} 位成员</p>`+
      actions(button('enterSpace','进入经营空间 '+icon('chevron',16),'','act')+ombLink(run)),'ready','check')
    if(data.provisioner_configured===false&&run.status==='queued'){
      return step('经营目标已保存',`<p>平台接通 OpenMausBot 后才能开始组建。你可以先添加业务或记录采购需求。</p>
        ${actions(button('office','先进入经营空间 '+icon('chevron',16),'','act'))}`)
    }
    if(!['needs_user','failed'].includes(run.status)&&!needsRepair(run))return ''
    if(!isOwner())return '<p>请企业负责人完成剩余设置。你可以继续查看业务档案。</p>'
    const gate=run.needs_user_gate
    if(run.status==='failed')return step('组建暂时中断',`<p role="alert">${E(run.error||'未能完成这次设置，请重试。')}</p>
      ${form('retry',keyInput(),'继续本次组建')}`,'error','warn')
    const details=run.error?`<p class="sp-gate-note">${E(run.error)}</p>`:''
    if(['openmausbot_login','pairing'].includes(gate)){

      const link=ombLink(run,'登录 OpenMausBot')
      return step(needsRepair(run)?'请重新连接 OpenMausBot':'连接你的 OpenMausBot 空间',`
        ${needsRepair(run)?'<p>此前的授权已失效。团队和工作记录会保留，重新配对后即可继续下达指令和处理审批。</p>':''}
        <p>用 <b>${E(run.owner_email)}</b> 和邮件验证码登录 OpenMausBot。</p>
        ${link}
        ${link?`<p>在「设置 → 设备」里生成一次性完整访问配对码，回到这里授权。</p>
          ${form('pair',`${keyInput()}
            <label>一次性配对码<input type="password" name="pairing_code" maxlength="40"
              autocomplete="off" spellcheck="false" autocapitalize="off" required placeholder="12 位 Full-access 配对码，非邮件验证码"></label>
            <small>接班人将获得此独立空间的完整管理权限，用于配置团队和转交工作。可在设备设置里撤销。</small>`,'授权并连接')}`:
          '<p>暂未收到可用的独立空间地址，请刷新进度。</p>'}
        ${details}`)
    }
    if(['plan_request','ai_setup','provider','owner_approval'].includes(gate)){

      const approval=gate==='owner_approval',setup=!approval&&gate!=='plan_request'
      const title=approval?'请先在 OpenMausBot 完成审批':setup?'请先连接可用的模型':'准备好组建经营团队了'
      const note=approval?'查看需要你确认的操作并处理后，回到这里继续组建。':
        setup?'请在 OpenMausBot 设置中连接模型服务并选择默认模型。完成后可在这里重试。':
        '已取得独立空间的管理授权。接下来我会拆分业务、配置部门和机器人，并请它们介绍各自的工作。'
      return step(title,`<p>${note}</p>
        ${details}${ombLink(run)}
        ${form('plan',`${keyInput()}<small>将使用此空间的默认模型，费用按你的模型服务计收。这里只授权内部组建，不会对外发消息、报价或下单。</small>`,
          approval?'已处理，继续 AI 组建':setup?'已配置模型，重试组建':'开始 AI 组建')}`)
    }
    return step('请前往独立空间处理',details+ombLink(run))
  }
  const eventType=e=>e.type||e.event_type
  function eventMessages(run){
    const events=records(data.onboarding_events)
      .filter(e=>!['command_sent','command_started','command_reply','approval_requested'].includes(eventType(e)))
      .reverse().sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))
    if(!events.some(e=>eventType(e)==='goal_received'))events.unshift({type:'goal_received',payload:{goal:run.goal}})
    if(!events.some(e=>eventType(e)==='plan_generated')&&structure(run.plan_json).businesses?.length){
      const offset=events.findIndex(e=>['department_added','agent_added','agent_greeting'].includes(eventType(e)))
      events.splice(offset<0?events.length:offset,0,{type:'plan_generated',title:'AI 分工方案',payload:{plan:run.plan_json}})
    }
    // A card already represents the final state. Keep low-level setup receipts
    // accessible as one disclosure instead of repeating them as chat messages.
    const greetings=new Set(events.filter(e=>eventType(e)==='agent_greeting').map(e=>structure(e.payload).agent_id))
    const result=[]
    const setup=new Set(['workspace_started','workspace_ready','tenant_paired','plan_requested','retry_requested',
      'planner_configured','provider_required','needs_user','step_failed','failed'])
    for(const ev of events){
      const type=eventType(ev)
      if(['team_ready','ready'].includes(type))continue
      if(type==='agent_added'&&greetings.has(structure(ev.payload).agent_id))continue
      if(setup.has(type)){
        const prior=result.at(-1)
        if(prior?.type==='setup_receipts')prior.events.push(ev)
        else result.push({type:'setup_receipts',id:ev.id||ev.event_key,events:[ev]})
      }else result.push(ev)
    }
    return result
  }
  function resultCard(result,agent,key){
    if(!result?.title||!records(result.items).length)return ''
    const kind=['checklist','steps','draft'].includes(result.kind)?result.kind:''
    const tag=kind==='steps'?'ol':'ul'
    const contents=kind==='draft'?
      `<div class="sp-result-draft">${result.items.map(line=>`<p>${E(line)}</p>`).join('')}</div>`:
      `<${tag}>${result.items.map(item=>`<li>${E(item)}</li>`).join('')}</${tag}>`
    const copy=button('copyResult','复制草案',key,'textbtn',`aria-label="复制草案 · ${E(result.title)}"`)
    const ask=agent&&isOwner()&&recipientsFor('').some(a=>a.id===agent.id)?
      button('askAgent','追问'+E(agent.name),agent.id,'textbtn',`aria-label="就这份草案追问${E(agent.name)}"`):''
    chat.results.set(key,{kind,result})
    return card('result'+(kind?' kind-'+kind:''),'decision',result.title,`${contents}
      ${result.next_step?`<p>下一步建议 · ${E(result.next_step)}</p>`:''}${actions(copy+ask)}`,'AI 草案')
  }
  async function copyResult(key){
    const value=chat.results?.get(key)
    if(!value)throw Error('草案已变化，请刷新后重试。')
    const {result,kind}=value
    // Copy only the proposed prose for a draft. The title and internal notes
    // are useful for a checklist but should not become part of a customer reply.
    const content=kind==='draft'?result.items.join('\n\n'):
      [result.title,...result.items.map((item,i)=>(kind==='checklist'?'- ':(i+1)+'. ')+item),
        result.next_step?'下一步建议 · '+result.next_step:''].filter(Boolean).join('\n')
    const seq=generation,owner=data.team.me
    const stillHere=()=>active&&seq===generation&&screen==='replay'&&data?.team?.me===owner
    try{
      await navigator.clipboard.writeText(content)
      if(stillHere())host.toast('已复制草案')
    }catch{
      if(!stillHere())return
      modal('手动复制草案',`<p>浏览器未允许直接复制。请选中下方内容后复制。</p>
        <textarea readonly rows="8" aria-label="草案内容" data-copy-result>${E(content)}</textarea>
        ${actions(button('closeCopy','返回对话'))}`)
      const box=dlg.querySelector?.('[data-copy-result]')
      box?.focus()
      box?.select()
    }
  }
  function askAgent(id){
    if(!isOwner()||screen!=='replay')return
    const agent=recipientsFor('').find(a=>a.id===id)
    const p=agent&&records(data.onboarding_events).filter(e=>eventType(e)==='agent_greeting')
      .map(e=>structure(e.payload)).find(p=>p.agent_id===agent.ref||p.bot_id===agent.openmaus_bot_id)
    const r=p?.result
    if(!r?.title||!records(r.items).length)throw Error('草案或负责人已变化，请刷新组建记录。')
    const body=[...r.items,r.next_step].filter(Boolean).join('\n')
    chat.reference={title:r.title,agent_id:id,body,prefix:`关于《${r.title}》的草案：\n${body}\n\n我的问题：`}
    chat.id=requestId()
    chat.recipient=id
    stopReplay()
    drawOnboarding()
    focusChat()
  }
  function replayEvent(ev,i,run){
    const p=structure(ev.payload),type=eventType(ev)
    const key='event-'+(ev.id||ev.event_key||type+'-'+i)
    const agents=records(data.agents)
    const agent=agents.find(a=>(p.bot_id&&p.bot_id===a.openmaus_bot_id)||(p.agent_id&&p.agent_id===a.ref))
    const when=ev.created_at
    if(type==='goal_received'){
      const original=p.goal||run.goal
      const turns=dialogueWindow(Array.isArray(p.dialogue)?p.dialogue:chat.history||[])
      return turns.length?priorConversation(turns):say(key,original)
    }
    if(type==='setup_receipts'){
      const latest=ev.events.at(-1)
      const visible=ev.events.filter(e=>!['needs_user','failed'].includes(eventType(e))).at(-1)
      const title=visible?.title||'查看组建进度'
      const rows=ev.events.map(e=>`<div><dt>${timestamp(e.created_at)}</dt>
        <dd>${E(e.title)}${e.detail&&e.detail!==e.title?' · '+E(e.detail):''}</dd></div>`).join('')
      return message(key,'bot',`<details class="sp-chat-preset" data-disclosure="receipts-${E(key)}">
        <summary>${E(title)} · ${ev.events.length} 条记录 ${icon('down',15)}</summary>
        <dl class="sp-preset">${rows}</dl></details>`,{when:latest.created_at})
    }
    if(type==='goal_supplement')return say(key,ev.detail)
    if(type==='plan_generated')return message(key,'bot',`<p>${E(ev.title||'我整理了以下业务和分工建议。')}</p>${organizationPlan(run,p)}`,{when})
    if(type==='department_added'){
      const department=records(data.departments).find(d=>d.ref===p.department_id)
      const unit=department||records(structure(run.plan_json).departments).find(d=>d.id===p.department_id)
      const names=records(department?.business_ids).map(id=>business.get(id)?.name).filter(Boolean)
      return message(key,'bot',card('department','factory',unit?.name||ev.title,
        `<p>${E(unit?.purpose||ev.detail)}</p>${names.length?`<p>${label(names)}</p>`:''}`,'部门已加入'),{when})
    }
    if(type==='agent_greeting'&&(p.greeting||agent?.greeting)){
      const name=agent?.name||p.agent_name||ev.title
      const dept=records(data.departments).find(d=>d.id===agent?.department_id)
      const role=[dept?.name,agent?.title].filter(Boolean).join(' · ')
      const profile=agent?`<details class="sp-chat-preset" data-disclosure="preset-${E(agent.id)}">
        <summary>查看工作预设 ${icon('down',14)}</summary>${preset(agent)}</details>`:''
      return message(key,'agent',`<p>${E(p.greeting||agent.greeting)}</p>${profile}${resultCard(p.result,agent,key)}`,
        {name,role,when,index:Math.max(0,agents.indexOf(agent))})
    }
    const detail=ev.detail&&ev.detail!==ev.title&&ev.detail!==run.goal?`<p>${E(ev.detail)}</p>`:''
    return message(key,'system',`<p>${E(ev.title)}</p>${detail}`,{when})
  }
  function taskMessages(){
    const agents=new Map(records(data.agents).map(a=>[a.id,a]))
    const items=[]
    for(const c of records(data.commands)){
      const a=agents.get(c.agent_id)
      items.push([c.created_at,()=>say('command-'+c.id,c.text)])
      const detail=c.result||c.error||({needs_owner:'等待你确认',failed:'这项工作没有完成。',working:'正在处理任务',queued:'指令已排队'})[c.status]
      if(detail)items.push([c.updated_at||c.created_at,()=>message('reply-'+c.id+'-'+c.status,'agent',
        `<p>${E(detail)}</p>${c.status==='needs_owner'?ombLink(data.onboarding,'前往 OpenMausBot 查看'):''}`,
        {name:a?.name||'经营团队',role:[a?.title,c.result?'AI 答复':''].filter(Boolean).join(' · '),when:c.updated_at})])
    }
    for(const a of records(data.approvals)){
      const owner=agents.get(a.agent_id)
      const state=quoteApprovalState(a)
      const actionable=a.status==='pending'&&(!state?.task||state.task.status==='needs_approval')
      const pending=a.status==='pending'&&actionable
      const verdict=state?.label||({approved:'已批准',rejected:'已驳回'}[a.status]||'已处理')
      const controls=pending&&isOwner()&&online(data.onboarding)?
        actions(button('approval','批准',a.id,'act second','data-choice="approve"')+button('approval','驳回',a.id,'textbtn','data-choice="reject"')):''
      const decision=pending&&approvalChoice?.id===a.id?approvalChoice.html:controls
      items.push([a.updated_at||a.created_at,()=>message('approval-'+a.id+'-'+a.status,'agent',
        card('gate','decision',a.title,`<p>${E(state?.detail||a.detail)}</p>${a.proposed_action?`<p>拟执行的事项 · ${E(a.proposed_action)}</p>`:''}
          ${a.decision_note?`<p>${E(a.decision_note)}</p>`:''}${decision}`,pending?'等待你决定':verdict),
        {name:owner?.name||'经营团队',role:owner?.title,when:a.updated_at||a.created_at})])
    }
    return items.sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).map(([,render])=>render()).join('')
  }
  function progressControls(count){
    if(playback)return text('playPause',playback.paused?'继续回放':'暂停')+button('latestEvent','直达最新')
    return (count>1?text('firstEvent',icon('history',16)+'从头回放'):'')+
      button('reload',icon('refresh',16),'','textbtn','aria-label="刷新进度" title="刷新进度"')+
      button('office','经营空间')
  }
  function drawOnboarding(){
    const run=data.onboarding
    const events=eventMessages(run)
    chat.results=new Map()
    chat.arrival=0
    const n=playback?Math.min(events.length,playback.index):events.length
    let messages=events.slice(0,n).map((ev,i)=>replayEvent(ev,i,run)).join('')
    const waiting=run.status==='needs_user'||run.status==='failed'||needsRepair(run)
    if(playback&&n<events.length){
      if(waiting)messages+=message('urgent-'+run.status,'bot',
        card(run.status==='failed'?'error':'gate','decision',statusLabel(run),
          (run.error?`<p>${E(run.error)}</p>`:'')+actions(button('latestEvent','立即处理','','act'))))
    }else{
      const current=ownerStep(run)
      if(current)messages+=message('step-'+run.status+'-'+run.needs_user_gate,'bot',current)
      else if(data.provisioner_configured!==false&&['provisioning','planning','configuring'].includes(run.status)){
        messages+=message('working-'+run.status,'bot',`<p>${E(statusLabel(run))} <span aria-hidden="true" class="sp-chat-working"></span></p>`)
      }else messages+=message('state-'+run.status,'system',`<p>${E(statusLabel(run))}</p>`)
      messages+=taskMessages()
      if(chat.notice)messages+=message('carried','bot',`<p>${E(chat.notice)}</p>${chat.carry?`<p>${E(chat.carry)}</p>`:''}`)
    }
    const status=playback?`组建记录 · ${n} / ${events.length}`:
      (online(run)?'团队组建记录':statusLabel(run))
    chatPage({messages,run,status,top:progressControls(events.length),
      links:text('records','查看业务档案')+(online(run)&&!playback?text('enterSpace','进入经营空间'):'')})
    schedulePlayback(events.length)
    changed()
  }
  function schedulePlayback(count){
    clearTimeout(playTimer)
    if(!playback||playback.paused||screen!=='replay')return
    const recent=Array.from(main.querySelectorAll('.sp-chat-inner > .sp-msg,.sp-replay-content > .sp-msg')).reverse()
      .find(el=>!el.querySelector('[data-sp="latestEvent"]'))
    const delay=recent?.querySelector('.sp-chat-card')?Math.min(9000,3200+recent.textContent.length*16):1800
    playTimer=setTimeout(()=>{
      if(!active||!host.active()||!playback||screen!=='replay')return
      if(document.hidden||busy||dlg.open||composing||Date.now()-chat.typedAt<1500){schedulePlayback(count);return}
      if(++playback.index>=count)stopReplay()
      const restore=keepExpansion()
      drawOnboarding()
      restore()
    },delay)
  }
  function startPlayback(){
    stopReplay()
    chat.history=null
    playback={index:1,paused:false}
    for(const key of chat.seen)if(key.startsWith('event-'))chat.seen.delete(key)
    drawOnboarding()
  }
  const getFocus=()=>mode==='business'?business.get(focus):buyer.get(focus)
  const selected=d=>!focus||(mode==='business'?d.business_id:d.buyer_id)===focus
  const lookup=id=>data.deals.find(d=>d.id===id)
  function drawRecords(){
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
      ${button('office','经营空间','','act second')}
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

  function draw(){
    if(screen==='replay'&&data.onboarding)drawOnboarding()
    else if(screen==='records')drawRecords()
    else drawOffice()
    changed()
  }
  function inquiryRows(){
    const recent=data.deals.filter(d=>current(d)&&d.stage==='new'&&(!focus||d.business_id===focus))
    if(!recent.length)return '<p class="sp-empty">还没有新询盘。把采购需求记入跟进后，就能在这里查看。</p>'
    return recent.map(d=>{
      const source=d.source?.startsWith('market:')?'市场询价':d.source?.startsWith('local:')?'自录询盘':'初次接洽'
      return button('detail',`<span><b>${E(d.subject)}</b>
        <small>${label([buyer.get(d.buyer_id)?.name,business.get(d.business_id)?.name,source])}</small>
        <span>${E(d.note||d.next_step)}</span></span>${icon('chevron',18)}`,d.id,'sp-inquiry')
    }).join('')
  }
  function decisionRows(agents){
    const approvals=records(data.approvals).filter(a=>!focus||!a.business_id||a.business_id===focus)
    const quoteProgress=approvals.map(a=>({approval:a,state:quoteApprovalState(a)}))
    const pending=approvals.filter(a=>a.status==='pending'&&(!nativeApproval(a)||!quoteApprovalState(a)?.task||quoteApprovalState(a).task.status==='needs_approval'))
    const progress=quoteProgress.filter(({approval,state})=>approval.status==='pending'&&state?.task&&state.task.status!=='needs_approval')
    const decided=approvals.filter(a=>a.status!=='pending')
    const context=a=>label([agents.get(a.agent_id)?.name,business.get(a.business_id)?.name])
    const choices=pending.map(a=>`<article class="sp-approval">
      <b>${E(a.title)}</b><small>${context(a)}${nativeApproval(a)?' · 原生 Agent':''}</small><p>${E(a.detail)}</p>
      ${a.proposed_action?`<p>拟执行的事项　${E(a.proposed_action)}</p>`:''}
      ${isOwner()&&approvalReady(a)?`<div class="flex">
        ${button('approval','批准',a.id,'act second','data-choice="approve"')}
        ${button('approval','驳回',a.id,'textbtn','data-choice="reject"')}</div>`:`<small>${isOwner()?(nativeApproval(a)?'团队尚未就绪':'连接恢复后可以审批'):'由企业负责人处理'}</small>`}
    </article>`).join('')
    const progressRows=progress.map(({approval:a,state})=>`<article class="sp-approval is-progress">
      <b>${E(a.title)}</b><small>${context(a)} · 原生 Agent · ${E(state.label)}</small><p>${E(state.detail)}</p>
      ${state.receipt?.id?`<small>执行回执 ${E(String(state.receipt.id).slice(0,12))}</small>`:''}
    </article>`).join('')
    const status={approved:'已批准',rejected:'已驳回',completed:'已处理'}
    const history=decided.map(a=>`<article class="sp-approval">
      <b>${E(a.title)}</b><small>${context(a)} · ${E(quoteApprovalState(a)?.label||status[a.status]||a.status)}</small>
      ${a.decision_note?`<p>${E(a.decision_note)}</p>`:''}${quoteApprovalState(a)?.detail?`<p>${E(quoteApprovalState(a).detail)}</p>`:''}${timestamp(a.updated_at)}
    </article>`).join('')
    return (choices||'<p class="sp-empty">暂时没有需要确认的事项。</p>')+progressRows+
      (history?`<details data-disclosure="decisions"><summary>查看已处理事项 ${icon('down',15)}</summary>${history}</details>`:'')
  }
  function workHistory(agents){
    // Show each command's current status and its actual reply, even if a snapshot
    // also includes the same command in the combined activity feed.
    const commands=records(data.commands).map(c=>({...c,kind:'task',at:c.updated_at||c.created_at}))
    const nativeTasks=records(data.native_tasks).map(t=>{
      const approval=nativeApprovalForTask(t.id),state=quoteApprovalState(approval,t)
      return {...t,kind:'native',at:t.updated_at||t.created_at,title:t.objective,
        detail:state?.detail||t.result?.reply||t.error||'',nativeState:state?.label||nativeStateLabel(t,approval),
        receipt:state?.receipt}
    })
    const activity=records(data.activity).filter(x=>x.type!=='command').map(x=>({...x,at:x.created_at}))
    const feed=[...commands,...nativeTasks,...activity].filter(x=>!focus||!x.business_id||x.business_id===focus)
      .sort((a,b)=>String(b.at).localeCompare(String(a.at)))
    const states={queued:'已排队',leased:'处理中',running:'处理中',needs_owner:'等待确认',needs_approval:'等待确认',
      completed:'已完成',rejected:'已驳回',failed:'未完成'}
    if(!feed.length)return '<p class="sp-empty">团队收到指令后，可以在这里跟进处理过程。</p>'
    return feed.map(x=>{
      const task=x.kind==='task',native=x.kind==='native',agent=agents.get(x.agent_id)
      const title=task?x.text:native?x.objective:x.title
      const detail=task?(x.result||x.error):x.detail
      const approval=native?nativeApprovalForTask(x.id):null
      const retry=native&&x.status==='failed'&&isOwner()&&approval?.status==='approved'
        ?button('nativeRetry','重试外部动作',x.id,'act second'):''
      return `<article class="sp-worklog">
        <small>${label([agent?.name||'经营团队',business.get(x.business_id)?.name,(task||native)&&(native?x.nativeState:(states[x.status]||x.status))])}</small>
        ${timestamp(x.at)}<b>${E(title)}</b>
        ${detail&&detail!==title?`<p>${E(detail)}</p>`:''}
        ${native&&x.receipt?.id?`<small>执行回执 ${E(String(x.receipt.id).slice(0,12))}</small>`:''}
        ${task&&x.status==='needs_owner'?ombLink(data.onboarding,'前往 OpenMausBot 查看'):''}
        ${retry}
      </article>`
    }).join('')
  }
  function compose(run){
    if(!isOwner())return '<p class="sp-empty">企业负责人可以在这里给团队下达指令。</p>'
    if(!run)return `<p>保留现有业务，给企业配一支自己的 AI 团队。</p>
      ${button('startTeam','组建经营团队','','act')}`
    if(needsRepair(run))return ownerStep(run)
    if(!online(run))return `<p>${E(statusLabel(run))}</p>${button('replayOrg','继续组建团队','','act')}`
    const recipients=recipientsFor(focus)

    if(!recipients.length)return '<p class="sp-empty">当前业务暂时没有可接收指令的 Agent。</p>'
    const options=recipients.map(a=>[a.id,labelText(a)])
    const draft=unsent.get(focus)
    const selectedAgent=recipients.find(a=>a.id===draft?.agent_id)
    if(options.length>1||(draft?.agent_id&&!selectedAgent))options.unshift(['','选择负责人'])
    return `<form class="stack sp-form sp-brief" data-sp-form="command">
      ${keyInput(draft?.request_id)}${focus?`<input type="hidden" name="business_id" value="${E(focus)}">`:''}
      <textarea name="text" rows="2" maxlength="4000" required aria-label="给经营团队的指令"
        placeholder="告诉经营团队，你需要什么……">${E(draft?.text||'')}</textarea>
      <p class="error sp-err" role="alert"></p>
      <div class="sp-idea-foot">
        ${sel('agent_id',options,selectedAgent?.id||options[0][0],'选择负责人').replace('<select ','<select required ')}
        <button type="submit" class="act" aria-label="发送给团队" title="发送给团队">${icon('send',20)}</button>
      </div></form>`
  }
  const labelText=a=>[a.name,a.title].filter(Boolean).join(' · ')
  function drawOffice(){
    const run=data.onboarding
    const agents=new Map(records(data.agents).map(a=>[a.id,a]))
    const units=data.businesses.filter(b=>!b.archived)
    if(!units.some(u=>u.id===focus))focus=''
    const cards=units.map((b,i)=>button('officeBusiness',
      `<span class="sp-card-icon c${i%4}">${icon(i%2?'globe':'mine',21)}</span>
        <b>${E(b.name)}</b><small>${label([b.region,b.mode,b.brand])||'查看业务进展'}</small>
        ${b.memo?`<span class="sp-memo-preview">${E(b.memo)}</span>`:''}`,
      b.id,'sp-business-tile',`aria-pressed="${b.id===focus}"`)).join('')
    const currentScope=focus?`<div class="sp-scope"><span>${E(business.get(focus).name)}</span>
      ${text('officeBusiness','查看全部业务',focus)}</div>`:''
    main.innerHTML=`<div class="sp-office" data-sp-zone>
      <div class="sp-office-head">
        <div><div class="sp-kicker">${icon('factory',16)} ${E(data.team.name)}</div><h1>经营空间</h1></div>
        <div class="sp-head-actions">${button('reload',icon('refresh'),'','sp-reload','aria-label="刷新业务" title="刷新业务"')}
          ${ombLink(run)}${button('team',icon('clients',17)+' 企业成员') + button('records','业务档案')}
          ${(focus||units.length===1)?text('commerce','商品与库存',focus||units[0].id):''}</div>
      </div>
      ${missionCard(run)}
      <section class="sp-businesses" aria-label="经营中的业务">
        <div class="sp-section-title"><h2>经营中的业务</h2>${text('business',icon('plus',16)+' 添加业务')}</div>
        ${cards?`<div class="sp-tiles">${cards}</div>`:'<p class="sp-empty">目前没有经营中的业务。可以手动添加，或让团队按经营目标规划。</p>'}
      </section>${currentScope}
      <div class="sp-office-grid">
        <div class="sp-office-main">
          <section class="sp-sheet sp-compose">
            <div class="sp-section-title"><h2>${icon('ai',21)} 安排团队工作</h2></div>
            ${compose(run)}
          </section>
          <section class="sp-sheet sp-activity">
            <div class="sp-section-title"><h2>${icon('history',20)} 团队工作记录</h2></div>
            <div class="sp-feed" aria-live="polite" aria-relevant="additions text">${workHistory(agents)}</div>
          </section>
        </div>
        <div class="sp-office-rail">
          <section class="sp-sheet"><div class="sp-section-title">
            <h2>${icon('messages',20)} 采购商新询盘</h2>${text('deal','新增跟进')}</div>
            <div class="sp-feed">${inquiryRows()}</div>
          </section>
          <section class="sp-sheet"><div class="sp-section-title">
            <h2>${icon('decision',20)} 等待你决定</h2></div>${decisionRows(agents)}
          </section>
          <section class="sp-sheet"><div class="sp-section-title">
            <h2>${icon('clients',20)} 经营团队</h2>${run?text('replayOrg','组建记录'):''}</div>
            ${teamGroups()||'<p class="sp-empty">还没有配置部门和机器人。</p>'}
          </section>
        </div>
      </div>
    </div>`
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
    rememberInstruction(main.querySelector('[data-sp-form="command"]'))
    stopReplay();approvalChoice=null
    host.close();reset();screen='records';mode=next;focus=id
    archive=mode==='business'&&!!business.get(id)?.archived
    draw()
  }
  async function act(a,id,el){
    switch(a){
      case 'reload': await load();break
      case 'join':host.close();onboard(true);break
      case 'manualSpace':manualSpace();break
      case 'supply':host.go('hall');break
      case 'askAgent':askAgent(id);break
      case 'copyResult':await copyResult(id);break
      case 'closeCopy':host.close();break
      case 'clearReference':chat.reference=null;chat.id=requestId();drawOnboarding();focusChat();break
      case 'starter':fillPrompt(starters.find(row=>row[0]===id)?.[4],true);break
      case 'suggestion':fillPrompt(conversation?.suggestions[Number(id)]?.prompt);break
      case 'handoff':{
        if(!conversation?.proposal||!isOwner()||!online(data?.onboarding))break
        const prior=unsent.get('')||{}
        const goal=conversation.proposal.goal
        const value=[prior.text?.trim(),goal].filter(Boolean).join('\n')
        if(value.length>4000){host.toast('工作指令超过 4000 字，请先精简目标或处理原草稿。');break}
        unsent.set('',{...prior,text:value,request_id:requestId()})
        showOffice()
        const composer=main.querySelector('[data-sp-form="command"]')
        composer?.elements.text.focus()
        host.toast('已带入指令草稿，请核对后发送。')
        break
      }
      case 'prepareTeam':
        if(!conversation?.proposal||conversation.pending||screen!=='idea'||data?.onboarding||data?.team&&!isOwner())break
        conversation.preparing=true
        drawDraft()
        main.querySelector('.sp-open-team input[type="email"]')?.focus()
        break
      case 'cancelTeam':
        if(!conversation)return
        conversation.preparing=false
        drawDraft();focusChat();break
      case 'login':login(guestGoal());break
      case 'editGoal':host.close();focusChat();break
      case 'loginManual':conversation.manual=true;login(guestGoal());break
      case 'editDialogue':{
        if(!conversation?.error||conversation.turns.at(-1)?.role!=='user')break
        if(chat.text.trim()){focusChat();host.toast('请先处理输入框里未发送的内容。');break}
        chat.text=conversation.turns.pop().content
        conversation.error=''
        drawDraft();focusChat();break
      }
      case 'retryDialogue':await talk('',true);break
      case 'startTeam':if(data?.team?.role==='owner'&&!data.onboarding)newChat();break
      case 'enterSpace':
        if(data?.onboarding?.status!=='ready')throw Error('团队还在组建，请刷新查看进度。')
        initRun=''
        showOffice()
        break
      case 'replayOrg':
        if(data?.onboarding){
          rememberInstruction(main.querySelector('[data-sp-form="command"]'))
          screen='replay';drawOnboarding();scheduleRefresh()
        }
        break
      case 'records':changeView('business',focus);break
      case 'firstEvent':startPlayback();break
      case 'playPause':
        if(playback){
          playback.paused=!playback.paused
          drawOnboarding()
        }
        break
      case 'latestEvent':stopReplay();drawOnboarding();break
      case 'jumpLatest':
        toLatest()
        el.remove?.()
        if(chat.text)focusChat()
        break
      case 'cancelDecision':approvalChoice=null;drawOnboarding();break
      case 'nativeRetry':{
        if(!isOwner())throw Error('仅企业负责人可重试外部动作。')
        const task=records(data.native_tasks).find(x=>x.id===id)
        const approval=task&&nativeApprovalForTask(task.id)
        if(!task||task.status!=='failed'||approval?.status!=='approved')throw Error('此外部动作当前不可重试，请刷新后查看。')
        modal('重试外部动作',form('native_retry',
          keyInput()+`<h3>${E(task.objective||'外部动作')}</h3><p>${E(task.error||'上次执行未完成。')}</p>`+
          `${long('note','重试说明','',1000,'可选')}`,
          '确认重试',{id}))
        break
      }
      case 'office':showOffice();break
      case 'commerce':{
        const target=business?.get(id||focus||'')
        showCommerce(target)
        break
      }
      case 'officeBusiness':{
        const restore=keepExpansion()
        focus=focus===id?'':id
        drawOffice();restore()
        break
      }
      case 'approval':{
        const decision=el.dataset.choice==='approve'?'approved':'rejected'
        if(!isOwner())throw Error('仅企业负责人可审批。')
        const item=records(data.approvals).find(x=>x.id===id)
        if(!item||item.status!=='pending')throw Error('此审批已变化或已处理，请刷新后再查看。')
        if(!approvalReady(item))throw Error(nativeApproval(item)?'团队尚未就绪，暂时不能处理原生 Agent 审批。':'请先连接 OpenMausBot，再处理审批。')
        const verdict=decision==='approved'?'批准':'驳回'
        // The legacy replay has an inline confirmation. The React replay stays
        // mounted, so it uses the shared modal and does not lose the form when
        // the snapshot redraws.
        const inline=screen==='replay'&&!window.JBRReactSpace?.renderReplay
        const emailAction=nativeApproval(item)&&String(item.proposed_action||'').startsWith('email.send')
        const decisionNote=emailAction
          ?'批准后会通过已配置的邮件服务发送邮件，发送结果会记录并支持安全重试。'
          :nativeApproval(item)
            ?'批准后会通过已配置适配器执行这项内部动作，结果会记录在任务中。'
            :'此次确认只用于内部反馈，不会自动对外发消息、报价或下单。'
        const fields=`<input type="hidden" name="decision" value="${decision}">${keyInput()}
          ${inline?'':`<h3>${E(item.title)}</h3><p>${E(item.detail)}</p>
          <div class="sp-quote">拟执行的事项　${E(item.proposed_action)}</div>`}
          ${long('note','给团队的说明','',500,'可选')}
          <small>决定会记录在经营空间并转交给负责人。${decisionNote}</small>`
        const html=form('approval_decision',fields,'确认'+verdict,{id},inline?'cancelDecision':'')
        if(inline){
          approvalChoice={id,html}
          drawOnboarding()
          main.querySelector('[data-sp-form="approval_decision"] textarea')?.focus()
        }else modal('确认'+verdict,html)
        break
      }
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
      const path=action==='native_retry'
        ?'/native-tasks/'+encodeURIComponent(payload.id)+'/retry'
        :['pair','plan','retry','message'].includes(action)?'/onboarding/'+encodeURIComponent(data.onboarding.id)+'/'+action:'/'+action
      let result
      if(action==='approval_decision'){
        const decision=payload.decision
        const item=records(data.approvals).find(x=>x.id===payload.id)
        const native=nativeApproval(item)
        const taskId=nativeTaskId(item)
        if(native&&!taskId)throw Error('原生 Agent 审批引用无效，请刷新后重试。')
        const path=native?'/native-tasks/'+encodeURIComponent(taskId)+'/decision':'/approvals/'+encodeURIComponent(payload.id)+'/decision'
        result=await request(path,{
          decision,note:payload.note||'',request_id:payload.request_id||requestId()
        })
      }else result=await request(path,payload)
      if(seq!==generation||!active)return
      const editing=form===formSeq
      if(editing)host.close()
      if(['start','business','buyer','archive','restore'].includes(action)){
        reset();mode=action==='buyer'?'buyer':'business';focus=result.id||''
      }
      if(action==='deal'){reset();mode='business';focus=payload.business_id}
      if(action==='approval_decision')approvalChoice=null
      if(action==='command'&&screen!=='replay')unsent.delete(payload.business_id||'')
      if(['command','message'].includes(action)&&screen==='replay'){
        stopReplay()
        chat.text=chat.notice=chat.carry=''
        chat.reference=null
        chat.id=requestId()
      }
      if(action==='onboarding'){
        initRun=result.run_id;screen='replay'
        chat.history=conversation?.turns||[]
        if(conversation)chats.delete(conversation.id)
        teamChat=chat
        chat.text=''
        conversation=null
      }
      if(action==='start'||action==='join')screen='office'
      await load(false,!['command','message'].includes(action))
      if(screen==='replay'&&['command','message'].includes(action)){toLatest();focusChat()}
      if(!active||seq!==generation||!data?.team||!editing)return
      if(['invite','cancel','remove','rename'].includes(action)){teamPanel(result.code);return}
      if(action==='buyer'&&payload.after==='deal'){
        const prior=draft||{}
        draft=null
        await dealForm(prior.source,{...prior,buyer_id:result.id})
        return
      }
      if(action==='follow'){await detail(payload.id);return}
      const notice={
        start:'业务已创建',onboarding:data.provisioner_configured===false?'经营目标已保存':'组建任务已提交',pair:'已提交配对授权',plan:'团队分析已排队',
        retry:'已提交重试',command:'工作指令已排队',message:'已补充经营目标',
        native_retry:'已提交外部动作重试',
        approval_decision:payload.decision==='approved'?'已提交批准决定':'已提交驳回决定',
        buyer:'已添加采购商',deal:'已保存跟进',join:'已加入企业',archive:'业务已归档',restore:'已恢复经营'
      }
      host.toast(notice[action]||'已保存')
    }finally{
      busy=false
      if(active&&queuedView)consumeView()
    }
  }
  // Avoid replacing a focused Chinese input during IME composition.
  let composing=false
  document.addEventListener('compositionstart',e=>{if(active&&main.contains(e.target))composing=true})
  document.addEventListener('compositionend',()=>{
    composing=false
    if(active&&screen==='idea'&&conversation?.defer){
      conversation.defer=false
      if(inputBox())chat.text=inputBox().value
      redrawReply()
    }
  })
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-sp]')
    if(!b||!active||b.disabled||busy)return
    b.disabled=true
    try{await act(b.dataset.sp,b.dataset.key,b)}
    catch(error){if(active)host.fail(error)}
    finally{b.disabled=false}
  })
  document.addEventListener('keydown',e=>{
    if(!active||e.isComposing||composing||e.keyCode===229||e.key!=='Enter'||e.shiftKey||e.target!==inputBox())return
    if(window.matchMedia?.('(pointer: coarse)').matches&&!e.ctrlKey&&!e.metaKey)return
    e.preventDefault()
    const form=e.target.form
    if(form.dataset.chat!=='draft'&&!busy)form.requestSubmit()
  })
  document.addEventListener('input',e=>{
    if(active&&e.target===inputBox()){
      if(chat.text!==e.target.value)chat.id=requestId()
      chat.text=e.target.value
      chat.typedAt=Date.now()
      rememberDraft()
      fitText(e.target)
    }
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
    if(t.name==='agent_id'&&f?.dataset.spForm==='chat'){
      chat.recipient=t.value
      if(chat.reference&&chat.reference.agent_id!==t.value){
        chat.reference=null
        f.querySelector('.sp-chat-reference')?.remove()
        f.elements.text.maxLength=4000
        f.elements.text.placeholder='告诉团队，你希望他们接下来做什么…'
        f.elements.text.setAttribute('aria-label',f.elements.text.placeholder)
      }
      chat.id=requestId()
      return
    }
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
    const d=host.values(f)
    let action=f.dataset.spForm
    if(busy||composing)return
    if(action==='chat'){
      const problem=f.querySelector('.sp-err')
      if(!d.text){problem.textContent='写下你想说的内容再发送。';return}
      if(f.dataset.chat==='idea'){
        try{await talk(d.text)}catch(err){problem.textContent=err.message}
        return
      }
      const run=data?.onboarding
      if(!run||!isOwner())return
      if(f.dataset.chat==='message'&&canAdd(run)){
        if(d.text.length>2000){problem.textContent='每条补充最多 2000 字。';return}
        action='message'
      }else if(f.dataset.chat==='command'&&online(run))action='command'
      else return
      if(action==='command'&&chat.reference){
        if(chat.reference.agent_id!==d.agent_id){
          problem.textContent='请核对引用草案的负责人。';return
        }
        if(chat.reference.prefix.length+d.text.length>4000){
          problem.textContent='引用草案和问题合计最多 4000 字，请缩短问题或取消引用。';return
        }
        d.text=chat.reference.prefix+d.text
      }
      d.request_id=chat.id
    }
    if(action==='onboarding'){
      const c=conversation
      if(!c?.proposal||!c.preparing||c.pending||!data||data.onboarding||data.team&&!isOwner())return
      Object.assign(d,setupValues(),{dialogue:dialogueWindow(c.turns),request_id:c.request,owner_email:host.email||d.owner_email||''})
    }
    if((action==='onboarding'||(action==='plan'&&canAdd(data.onboarding)))&&chat.text.trim()){
      f.querySelector('.sp-err').textContent='输入框里还有未发送的内容，请先发送或清空再确认。'
      focusChat()
      return
    }
    if(action==='pair'){
      d.pairing_code=d.pairing_code.replace(/[\s-]/g,'').toUpperCase()
      f.elements.pairing_code.value=''
      if(!/^[A-HJ-NP-Z2-9]{12}$/.test(d.pairing_code)){
        f.querySelector('.sp-err').textContent='请输入 12 位设备配对码，不含 I、O、0 或 1。'
        f.elements.pairing_code.focus()
        return
      }
    }
    if(f.dataset.id)d.id=f.dataset.id
    if(f.dataset.revision)d.revision=Number(f.dataset.revision)
    if(d.stage==='closed')d.due=d.next_step=''
    const button=f.querySelector('[type="submit"]')
    if(busy||button.disabled)return
    const seq=generation
    const problem=f.querySelector('.sp-err')
    if(action==='command'&&(!d.agent_id||!d.text)){
      problem.textContent='请填写指令并选择负责人。'
      return
    }
    problem.textContent=''
    button.disabled=true
    f.setAttribute('aria-busy','true')
    if(['message','command'].includes(action))f.elements.text.readOnly=true
    try{await save(action,d)}
    catch(err){
      if(!active||seq!==generation)return
      if(f.isConnected){
        if(action==='pair'){
          // A single-use code can have been consumed even when the response was lost.
          f.elements.request_id.value=requestId()
          problem.textContent=err.message+'。请先刷新进度。若仍需配对，请生成新的配对码。'
        }else{
          problem.textContent=err instanceof TypeError?'网络连接中断，请检查网络后重试。':err.message
        }
        problem.scrollIntoView({block:'nearest'})
      }else host.fail(err)
    }finally{
      if(action==='pair')d.pairing_code=''
      if(['message','command'].includes(action))f.elements.text.readOnly=false
      f.removeAttribute('aria-busy')
      button.disabled=false
    }
  })
  // Recheck permissions rather than retaining private data in a restored back/forward view.
  window.addEventListener('pageshow',e=>{
    if(!e.persisted||!active)return
    host.close()
    if(host.hosted){load();return}
    // Reload the local session and its CSRF token before exposing a restored tab.
    if(host.clearAccount)host.clearAccount()
    else load()
  })
  return {mount,leave,guestGoal,link:key=>{pending=key},newChat,openOffice,openChat,currentChats,clearChats}
})()
