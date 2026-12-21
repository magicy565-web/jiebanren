'use strict'
// Node-only contract tests for the shipped Space script. This small host implements
// the DOM and factory.js interfaces used below. Fixtures never enter the product,
// a database, or an OpenMausBot instance. Browser layout is verified separately.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {randomUUID}=require('node:crypto')
const source=readFileSync(join(__dirname,'web/factory/space.js'),'utf8')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const me='member-test'
const account=()=>({team:{me,name:'测试企业',role:'owner',alias:'负责人'},members:[{id:me,alias:'负责人',role:'owner'}],
  businesses:[],buyers:[],deals:[],commands:[],departments:[],agents:[],approvals:[],activity:[],onboarding_events:[]})
function withRun(status,gate=''){
  return {...account(),onboarding:{id:'run-one',goal:'测试目标',status,needs_user_gate:gate,
    workspace_slug:'jbr-u',workspace_url:'https://jbr-u.omb.example',owner_email:'owner@example.invalid'}}
}
function workspace(){
  const s=withRun('ready')
  s.businesses=[{id:'one',name:'业务一'},{id:'two',name:'业务二'}]
  s.agents=[{id:'agent-1',ref:'ref-A',name:'甲',title:'负责人',department_id:'D',openmaus_bot_id:'omb-A',
    greeting:'我是甲，负责业务一。',thread_id:'thread-A',business_ids:['one'],work_style:'严谨核对',personality:'细心',habits:'整理来源',status:'active'}]
  s.departments=[{id:'D',name:'测试部门',purpose:'处理业务一',business_ids:['one']}]
  return s
}

function harness(snapshot,{hosted=false,guest=false,resumeGoal='',storage,returnURL,company=''}={}){
  const events={},writes=[],store=storage||new Map(),timers=new Map(),errors=[]
  const api={snapshot,hosted,status:200,reply:{ok:true},navigation:{},getCount:0,clipboard:[],offset:0,statusLabel:{},gets:[]}
  const dlg={open:false,html:'',querySelector:s=>s==='[data-copy-result]'?{focus(){},select(){api.selected=true}}:null}
  const doc={hidden:false,activeElement:null,
    addEventListener:(type,fn)=>{events[type]=fn},getElementById:()=>null}
  function buildForm(action,payload={},more={}){
    const button={disabled:false},problem={textContent:'',scrollIntoView(){}}
    const form={elements:{},dataset:{spForm:action,...more},problem,isConnected:true,
      hasAttribute:k=>k==='data-sp-form',setAttribute(){},removeAttribute(){},
      querySelector:s=>s==='.sp-err'?problem:button,
      contains:el=>!!el&&form.elements[el.name]===el}
    for(const [name,value] of Object.entries(payload)){
      form.elements[name]={name,value,selectionStart:0,selectionEnd:0,
        focus(){doc.activeElement=this},
        setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end}}
    }
    return form
  }
  const main={html:'',form:null,revision:0,
    get innerHTML(){return this.html},
    set innerHTML(html){
      this.html=html
      this.revision++
      doc.activeElement=null
      this.chatForm=html.includes('data-sp-form="chat"')?
        buildForm('chat',{text:html.match(/<textarea name="text"[^>]+>(.*?)<\/textarea>/s)?.[1]||''}):null
      this.log=html.includes('class="sp-chat-log"')?{scrollTop:0,scrollHeight:1000,clientHeight:250,
        querySelector:s=>s==='.is-new'&&html.includes(' is-new"')?{}:null}:null
      this.form=html.includes('data-sp-form="command"')?
        buildForm('command',{text:html.match(/<textarea name="text"[^>]+>(.*?)<\/textarea>/s)?.[1]||'',
          business_id:html.match(/name="business_id" value="([^"]+)"/)?.[1]||'',
          agent_id:html.match(/<option value="([^"]*)"/)?.[1]||'',request_id:html.match(/name="request_id" value="([^"]+)"/)?.[1]}):null
    },
    insertAdjacentHTML(where,html){this.html=html+this.html},
    contains:el=>main.form?.contains(el)||main.chatForm?.contains(el),
    querySelectorAll:()=>[],
    querySelector:s=>({
      '[data-sp-form="command"]':main.form,'[data-sp-form="chat"]':main.chatForm,
      '[data-sp-form="chat"] textarea[name="text"]':main.chatForm?.elements.text,
      '.sp-chat-log':main.log,'.sp-chat-links':main,
      '.sp-dialogue-status':api.statusLabel,
      '[data-sp="jumpLatest"]':main.html.includes('data-sp="jumpLatest"')?{}:null
    }[s]||null)}
  const host={hosted,guest,company,main,dlg,esc,me:hosted||guest?'':company||'负责人',
    email:hosted||guest?'':'owner@example.invalid',active:()=>true,resumeGoal,signIn(){api.login=true},
    chatsChanged(){api.changes=(api.changes||0)+1},
    csrf:hosted?'':'token',foot:html=>`<div class="actions">${html}</div>`,
    field:(key,title,value,extra)=>`<label>${title}<input name="${key}" value="${esc(value)}" ${extra}></label>`,
    sel:(key,opts,value)=>`<select name="${key}">${opts.map(([id,n])=>`<option value="${esc(id)}"${id===value?' selected':''}>${esc(n)}</option>`).join('')}</select>`,
    values:f=>Object.fromEntries(Object.entries(f.elements).map(([k,v])=>[k,v.value.trim()])),
    ic:key=>`<svg data-icon="${key}"></svg>`,toast(){},fail:err=>errors.push(err.message),
    close(){dlg.open=false},show(title,html){dlg.title=title;dlg.html=html;dlg.open=true},
    go:target=>{api.next=target}}
  const context=vm.createContext({document:doc,window:{top:{location:api.navigation},addEventListener(){}},
    history:{replaceState(state,title,path){api.cleanPath=path}},location:{href:returnURL||'https://site.invalid/space',pathname:'/space'},
    sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    navigator:{clipboard:{writeText:async text=>{if(api.blockCopy)throw Error('denied');api.clipboard.push(text)}}},
    Date:class extends Date{static now(){return Date.now()+api.offset}},
    URL,crypto:{randomUUID},setTimeout:fn=>{const key=randomUUID();timers.set(key,fn);return key},
    clearTimeout:key=>timers.delete(key),fetch:async (path,options)=>{
      const post=options.method==='POST'
      if(!post){api.getCount++;api.gets.push(path)}
      if(path==='/api/space/dialogue/status')return {
        ok:true,status:200,headers:{get:()=>'application/json'},json:async()=>({configured:api.configured})
      }
      if(post)writes.push({path,body:JSON.parse(options.body),headers:options.headers})
      if(post&&api.wait)await api.wait
      const status=post?api.postStatus||200:api.status
      return {ok:status<300,status,headers:{get:()=>'application/json'},
        json:async ()=>structuredClone(post?api.reply:status<300?api.snapshot:{error:'同步失败'})}
    }})
  const ui=vm.runInContext(source+'\nSpace',context)
  async function click(sp,key='',extra={}){
    const button={dataset:{sp,key,...extra}}
    await events.click({target:{closest:()=>button}})
    assert.deepEqual(errors,[])
  }
  async function submit(action,payload,more){
    const form=buildForm(action,payload,more)
    await events.submit({target:form,preventDefault(){}})
    return form
  }
  async function poll(){
    assert.equal(timers.size,1,'expected a single polling request')
    const [[key,fn]]=timers
    timers.delete(key);fn()
    await new Promise(resolve=>setImmediate(resolve))
  }
  return {api,main,doc,dlg,store,writes,timers,click,submit,poll,events,guestGoal:ui.guestGoal,
    mount:()=>ui.mount(host),leave:()=>ui.leave(),host,
    newChat:ui.newChat,openChat:ui.openChat,openOffice:ui.openOffice,clearChats:ui.clearChats,
    currentChats:query=>Array.from(ui.currentChats(query),entry=>({...entry}))}
}

const reply=(t,text,chat='idea',extra={})=>t.submit('chat',{text,...extra},{chat})
const proposal=(more={})=>({reply:'我整理了方案。',ready:true,enterprise:'',alias:'',goal:'试销新产品',model:'fixture',...more})
test('multiple real chats switch from the sidebar and keep distinct messages and editable drafts',async()=>{
  const t=harness(null,{guest:true})
  await t.mount()
  assert.deepEqual(t.currentChats(),[])
  t.api.reply=proposal({ready:false,reply:'欧洲渠道可以先试独立买手店。'})
  await reply(t,'如何寻找买家？')
  const [first]=t.currentChats()
  assert.equal(first.active,true)
  assert.equal(first.title,'如何寻找买家？')
  assert.deepEqual(Object.keys(first).sort(),['active','id','title'])
  const input=t.main.chatForm.elements.text
  input.value='第一条未发送的想法'
  t.events.input({target:input})
  t.newChat()
  assert.equal(t.currentChats().length,1)
  assert.doesNotMatch(t.main.html,/独立买手店|第一条未发送的想法/)
  assert.match(t.main.html,/想把什么生意做出海/)
  t.api.reply=proposal({ready:false,reply:'可以先确定库存范围。'})
  await reply(t,'仓库在哪里？')
  assert.deepEqual(t.writes.at(-1).body.messages,[{role:'user',content:'仓库在哪里？'}])
  const [other]=t.currentChats()
  assert.notEqual(other.id,first.id)
  assert.equal(t.currentChats('独立买手店')[0].id,first.id)
  assert.equal(t.currentChats('库存范围')[0].id,other.id)
  assert.equal(t.currentChats('未发送')[0].id,first.id)
  assert.equal(t.currentChats('空白搜索').length,0)
  t.openChat(first.id)
  assert.match(t.main.html,/欧洲渠道/)
  assert.doesNotMatch(t.main.html,/仓库在哪里/)
  assert.equal(t.main.chatForm.elements.text.value,'第一条未发送的想法')
  t.leave()
  assert.equal(t.currentChats().length,2)
  assert.ok(t.currentChats().every(c=>!c.active))
  t.openChat(other.id)
  await t.mount()
  assert.match(t.main.html,/仓库在哪里/)
  assert.doesNotMatch(t.main.html,/欧洲渠道/)
  t.openOffice()
  assert.match(t.main.html,/想把什么生意做出海/)
  assert.equal(t.currentChats().length,2)
  assert.equal(t.store.size,0)
  assert.equal(t.writes.length,2)
  assert.ok(t.api.changes>4)
  t.clearChats()
  assert.deepEqual(t.currentChats(),[])
})
test('real organization replay opens from another route, while fresh consultations only draft work for that team',async()=>{
  const s=workspace()
  s.onboarding_events=[{type:'goal_received',payload:{goal:'保留已经营的业务',dialogue:[
    {role:'user',content:'采购线索'},{role:'assistant',content:'建立渠道档案'}
  ]}}]
  const t=harness(s)
  await t.mount()
  const [record]=t.currentChats()
  assert.match(record.title,/组建记录/)
  assert.equal(t.currentChats('渠道档案')[0].id,record.id)
  t.leave()
  t.openChat(record.id)
  await t.mount()
  assert.match(t.main.html,/采购线索/)
  assert.equal(t.currentChats()[0].active,true)
  t.newChat()
  t.api.reply=proposal({goal:'给欧洲客户整理试样说明'})
  await reply(t,'另一个想法')
  assert.match(t.main.html,/交给现有团队/)
  assert.doesNotMatch(t.main.html,/组建我的团队|data-sp-form="onboarding"/)
  await t.submit('onboarding',{})
  assert.equal(t.writes.length,1)
  await t.click('handoff')
  assert.match(t.main.html,/经营空间/)
  assert.equal(t.main.form.elements.text.value,'给欧洲客户整理试样说明')
  assert.equal(t.writes.length,1)
  assert.equal(t.currentChats().length,2)
  t.openChat(record.id)
  assert.doesNotMatch(t.main.html,/另一个想法/)
  t.leave()
  t.openOffice()
  await t.mount()
  assert.match(t.main.html,/经营空间/)
  assert.equal(t.writes.length,1)
})
test('a provisioning job can finish in the background without replacing an independent consultation',async()=>{
  const t=harness(withRun('planning'))
  await t.mount()
  t.newChat()
  t.api.reply=proposal({goal:'后续任务'})
  await reply(t,'有什么新建议？')
  assert.doesNotMatch(t.main.html,/组建我的团队|交给现有团队/)
  const field=t.main.chatForm.elements.text
  field.focus()
  field.value='刚写了一半'
  field.setSelectionRange(2,2)
  t.events.input({target:field})
  t.api.snapshot=workspace()
  await t.poll()
  assert.match(t.main.html,/有什么新建议？/)
  assert.match(t.main.html,/交给现有团队/)
  assert.equal(t.main.chatForm.elements.text.value,'刚写了一半')
  assert.equal(t.main.chatForm.elements.text.selectionStart,2)
  assert.equal(t.currentChats().length,2)
  assert.equal(t.timers.size,0)
})
test('an in-flight reply belongs to the saved conversation even after opening another one',async()=>{
  const t=harness(null,{guest:true})
  await t.mount()
  let resolve
  t.api.wait=new Promise(done=>{resolve=done})
  t.api.reply=proposal({ready:false,reply:'只属于之前的回答'})
  const ongoing=reply(t,'之前的提问')
  const [old]=t.currentChats()
  t.newChat()
  resolve()
  await ongoing
  assert.doesNotMatch(t.main.html,/只属于之前的回答/)
  t.openChat(old.id)
  assert.match(t.main.html,/只属于之前的回答/)
  assert.doesNotMatch(t.main.html,/sp-chat-working/)
})
test('scope changes and revoked membership erase earlier private conversations',async()=>{
  for(const [initial,next] of [
    [{team:null,chat_scope:'a'},{team:null,chat_scope:'b'}],
    [{...account(),chat_scope:'a'},{team:null,chat_scope:'a'}]
  ]){
    const t=harness(initial,{hosted:true})
    await t.mount()
    t.newChat()
    t.api.reply=proposal({ready:false,reply:'只向原用户展示'})
    await reply(t,'私有想法')
    const [old]=t.currentChats()
    t.leave()
    t.api.snapshot=next
    t.openChat(old.id)
    await t.mount()
    assert.equal(t.currentChats().length,0)
    assert.doesNotMatch(t.main.html,/私有想法|只向原用户展示/)
  }
})
test('anonymous conversation sends real turns only, no identity fields, login or setup on arbitrary replies',async()=>{
  const t=harness(null,{guest:true})
  await t.mount()
  assert.match(t.main.html,/data-sp-form="chat" data-chat="idea"/)
  assert.match(t.main.html,/怎么合作？[\s\S]*常规外贸渠道[\s\S]*DTC[\s\S]*共用海外仓库存/)
  assert.doesNotMatch(t.main.html,/下一步|name="(?:alias|enterprise|owner_email)"/)
  const blank=await reply(t,' ')
  assert.match(blank.problem.textContent,/写下/)
  const turns=[]
  for(const [text,answer] of [['heelo?','你好！'],['你好','想聊点什么？'],['绍兴魔盒电子商务有限公司','你想先聊这家公司的哪块业务？']]){
    t.api.reply=proposal({reply:answer,goal:'',ready:false})
    turns.push({role:'user',content:text})
    const sending=reply(t,text)
    assert.ok(t.main.html.includes(text))
    assert.match(t.main.html,/sp-chat-working/)
    await sending
    assert.deepEqual(t.writes.at(-1).body.messages,turns)
    assert.deepEqual(Object.keys(t.writes.at(-1).body).sort(),['messages','request_id'])
    assert.equal(t.writes.at(-1).path,'/api/space/dialogue')
    assert.equal(t.writes.at(-1).headers['X-CSRF-Token'],'token')
    assert.doesNotMatch(t.main.html,/sp-chat-working|组建我的团队|登录并继续|团队该怎么称呼你|这支团队为哪家企业工作/)
    assert.ok(t.main.html.includes(answer))
    turns.push({role:'assistant',content:answer})
  }
  assert.equal(t.api.login,undefined)
  assert.equal(t.dlg.open,false)
  assert.equal(t.store.size,0)
  t.api.reply=proposal({goal:'面向欧洲供货',reply:'先找 <经销商>。'})
  await reply(t,'我想找欧洲代理。')
  assert.match(t.main.html,/先找 &lt;经销商&gt;。/)
  assert.match(t.main.html,/组建我的团队/)
  assert.equal(t.api.login,undefined)
  t.api.reply=proposal({reply:'可以，先看看国内。',ready:false})
  await reply(t,'先不做出口')
  assert.doesNotMatch(t.main.html,/组建我的团队/)
  assert.equal(t.writes.length,5)
  assert.equal(t.writes.every(x=>x.path==='/api/space/dialogue'),true)
})
test('anonymous status only checks server availability and keeps all prompts editable on failure',async()=>{
  for(const hosted of [false,true]){
    const t=harness(null,{guest:!hosted,hosted})
    t.api.status=401
    t.api.configured=false
    await t.mount()
    assert.equal(t.api.gets.at(-1),'/api/space/dialogue/status')
    assert.equal(t.api.statusLabel.textContent,'等待连接服务端 AI')
    assert.equal(t.writes.length,0)
    await t.click('starter','buyers')
    const product=t.main.chatForm.elements.text
    t.api.postStatus=503
    t.api.reply={error:'Unavailable'}
    await reply(t,product.value)
    assert.match(t.main.html,/服务状态/)
    assert.equal(t.main.html.match(/data-sp="starter"/g).length,3)
    assert.doesNotMatch(t.main.html,/sp-team-preview|组建我的团队|data-sp-form="onboarding"/)
    await t.click('starter','warehouse')
    assert.match(t.main.chatForm.elements.text.value,/海外分销商/)
    assert.equal(t.writes.length,1)
  }
})
test('starter cards are editable, optional and usable without a server response',async()=>{
  for(const key of ['buyers','retail','warehouse']){
    const t=harness({team:null,dialogue_configured:false})
    await t.mount()
    assert.match(t.main.html,/想把什么生意做出海？/)
    assert.match(t.main.html,/等待连接服务端 AI/)
    assert.equal(t.main.html.match(/data-sp="starter"/g).length,3)
    assert.match(t.main.html,/找海外采购商[\s\S]*做自营零售[\s\S]*共用海外仓/)
    assert.doesNotMatch(t.main.html,/sp-chat-roles|name="owner_email"/)
    await t.click('starter',key)
    const input=t.main.chatForm.elements.text
    assert.equal(t.doc.activeElement,input)
    assert.equal(input.value.slice(input.selectionStart,input.selectionEnd),'这款产品')
    const previous=input.value
    await t.click('starter',key)
    assert.equal(input.value,previous)
    assert.equal(t.writes.length,0)
    assert.equal(t.api.login,undefined)
    assert.equal(t.dlg.open,false)
  }
})
test('follow-up cards and proposed team are escaped, capped and never presented as receipts',async()=>{
  const t=harness({team:null,dialogue_configured:true,provisioner_configured:true})
  await t.mount()
  t.api.reply=proposal({reply:'我建议先试销。',suggestions:[
    {title:'比较 <批量> 采购',prompt:'先了解批发'},
    {title:'试销',prompt:'从哪里开始？'},
    {title:'发货',prompt:'如何安排？'},
    {title:'第四条',prompt:'不可见'}],preview:[
      {name:'选品 <团队>',task:'了解 & 核实采购偏好'},
      {name:'备货',task:'核实周期'},
      {name:'渠道',task:'整理渠道需求'},
      {name:'超出的团队',task:'不可见'}]})
  await reply(t,'我想试销')
  assert.equal(t.main.html.match(/data-sp="suggestion"/g).length,3)
  assert.match(t.main.html,/比较 &lt;批量&gt; 采购/)
  assert.match(t.main.html,/建议小组[\s\S]*AI 建议[\s\S]*sp-team-preview[\s\S]*选品 &lt;团队&gt;[\s\S]*了解 &amp; 核实采购偏好/)
  assert.match(t.main.html,/组建我的团队/)
  assert.doesNotMatch(t.main.html,/想把什么生意做出海|data-sp="starter"|第四条|超出的团队|<团队>|已加入|已就绪|data-sp-form="onboarding"/)
  await t.click('suggestion','0')
  assert.equal(t.main.chatForm.elements.text.value,'先了解批发')
  assert.equal(t.writes.length,1)
  t.api.reply=proposal({ready:false,reply:'具体考虑哪个品类？',suggestions:[{title:'x'.repeat(37),prompt:'y'},
    {title:'z',prompt:'x'.repeat(201)}],preview:[{name:'不能提前展示',task:'测试'}]})
  await reply(t,'我想先了解批发')
  assert.doesNotMatch(t.main.html,/组建我的团队|不能提前展示|data-sp="suggestion"/)
})
test('starting is a separate confirmation and keeps the original transcript for later replay',async()=>{
  const t=harness({team:null,provisioner_configured:true})
  await t.mount()
  t.api.reply=proposal({reply:'可以先试销。'})
  await reply(t,'我想试销')
  assert.equal(t.writes.length,1)
  assert.match(t.main.html,/组建我的团队/)
  assert.doesNotMatch(t.main.html,/name="(?:alias|enterprise|owner_email)"|owner@example.invalid|登录邮箱/)
  await t.submit('onboarding',{})
  assert.equal(t.writes.length,1)
  await t.click('prepareTeam')
  assert.match(t.main.html,/sp-open-team/)
  assert.match(t.main.html,/owner@example.invalid/)
  assert.equal(t.writes.length,1)
  await t.click('cancelTeam')
  assert.doesNotMatch(t.main.html,/sp-open-team/)
  await t.click('prepareTeam')
  const dialogue=[{role:'user',content:'我想试销'},{role:'assistant',content:'可以先试销。'}]
  t.api.snapshot={...withRun('queued'),provisioner_configured:true,
    onboarding_events:[{type:'goal_received',payload:{goal:'试销新产品',dialogue}}]}
  t.api.reply={ok:true,run_id:'run-one',status:'queued'}
  await t.submit('onboarding',{})
  assert.equal(t.writes.length,2)
  assert.equal(t.writes[1].path,'/api/space/onboarding')
  const {request_id,...payload}=t.writes[1].body
  assert.match(request_id,/^[\da-f-]{36}$/)
  assert.deepEqual(payload,{goal:'试销新产品',enterprise:'我的经营空间',alias:'负责人',owner_email:'owner@example.invalid',dialogue})
  assert.match(t.main.html,/我想试销[\s\S]*可以先试销。/)
  t.leave()
  await t.mount()
  assert.match(t.main.html,/我想试销[\s\S]*可以先试销。/)
  t.api.snapshot.onboarding.workspace_url='http://127.0.0.1:12345/'
  t.api.snapshot.onboarding.status='ready'
  await t.poll()
  assert.doesNotMatch(t.main.html,/href="http:\/\/127.0.0.1:12345\/"/)
})
test('a late AI reply cannot discard current Chinese input or render under another account',async()=>{
  let settle
  const t=harness(null,{guest:true})
  await t.mount()
  t.api.wait=new Promise(resolve=>{settle=resolve})
  t.api.reply=proposal({reply:'你想优先做哪一块？',ready:false})
  const request=reply(t,'我做包装')
  const box=t.main.chatForm.elements.text
  box.value='我还在输入'
  t.events.compositionstart({target:box})
  t.events.input({target:box})
  settle()
  await request
  assert.equal(t.main.chatForm.elements.text,box)
  assert.doesNotMatch(t.main.html,/优先做哪一块/)
  t.events.compositionend()
  assert.match(t.main.html,/优先做哪一块/)
  assert.equal(t.main.chatForm.elements.text.value,'我还在输入')
  t.api.wait=new Promise(resolve=>{settle=resolve})
  t.api.reply=proposal({reply:'绝不能丢给下一位用户'})
  const second=reply(t,'另一句话')
  t.clearChats()
  t.leave()
  await t.mount()
  settle()
  await second
  assert.doesNotMatch(t.main.html,/我做包装|我还在输入|绝不能丢给下一位用户/)
})
test('a rejected turn can be edited without resending the rejected contents',async()=>{
  const t=harness(null,{guest:true})
  await t.mount()
  t.api.postStatus=400
  t.api.reply={error:'内容不能提交'}
  await reply(t,'需要改写的内容')
  assert.match(t.main.html,/修改这条/)
  await t.click('editDialogue')
  assert.equal(t.main.chatForm.elements.text.value,'需要改写的内容')
  t.api.postStatus=200
  t.api.reply=proposal()
  await reply(t,'改写后的消息')
  assert.deepEqual(t.writes[1].body.messages,[{role:'user',content:'改写后的消息'}])
  assert.equal(t.api.login,undefined)
})
test('failed inference is explicit, retries reuse the same request and no setup state is invented',async()=>{
  const t=harness({team:null})
  await t.mount()
  t.api.postStatus=503
  t.api.reply={error:'Unavailable'}
  await reply(t,'想卖给专业买手')
  assert.match(t.main.html,/AI 对话服务暂未接入/)
  assert.match(t.main.html,/data-sp="retryDialogue"/)
  assert.match(t.main.html,/手动建档/)
  assert.doesNotMatch(t.main.html,/组建我的团队/)
  t.api.postStatus=200
  t.api.reply=proposal()
  await t.click('retryDialogue')
  assert.deepEqual(t.writes[0].body,t.writes[1].body)
  assert.equal(t.main.html.match(/想卖给专业买手/g).length,1)
  assert.match(t.main.html,/组建我的团队/)
})
test('hosted account login is an explicit action after an AI proposal and never auto-submits the result',async()=>{
  const g=harness(null,{hosted:true})
  g.api.status=401
  await g.mount()
  g.api.reply=proposal({goal:'秘密的产品计划',reply:'我理解了。'})
  await reply(g,'秘密的产品计划')
  assert.equal(g.api.navigation.href,undefined)
  assert.equal(g.store.size,0)
  await g.click('prepareTeam')
  assert.match(g.main.html,/登录并继续/)
  assert.equal(g.api.navigation.href,undefined)
  await g.click('login')
  const login=new URL(g.api.navigation.href,'https://site.invalid')
  assert.equal(login.pathname,'/signin-with-chatgpt')
  assert.doesNotMatch(decodeURIComponent(login.href),/秘密|产品计划/)
  const returnURL=new URL(login.searchParams.get('return_to'),login).href
  assert.match(returnURL,/resume_goal=/)
  const stale=new Map(g.store)
  const wrong=harness({team:null},{hosted:true,storage:stale,returnURL:'https://site.invalid/space?resume_goal=wrong'})
  await wrong.mount()
  assert.doesNotMatch(wrong.main.html,/秘密的产品计划/)
  assert.equal(stale.size,0)
  const expired=new Map(g.store)
  const [key,val]=[...expired][0]
  expired.set(key,JSON.stringify({...JSON.parse(val),time:Date.now()-700000}))
  const late=harness({team:null},{hosted:true,storage:expired,returnURL})
  await late.mount()
  assert.doesNotMatch(late.main.html,/秘密的产品计划/)
  assert.equal(expired.size,0)
  const t=harness({team:null},{hosted:true,storage:g.store,returnURL})
  await t.mount()
  assert.equal(t.api.cleanPath,'/space')
  assert.equal(t.store.size,0)
  assert.match(t.main.html,/秘密的产品计划[\s\S]*我理解了。/)
  assert.match(t.main.html,/name="owner_email"/)
  assert.match(t.main.html,/确认创建空间/)
  assert.equal(t.writes.length,0)
  assert.equal(t.dlg.open,false)
  t.leave();await t.mount()
  assert.match(t.main.html,/秘密的产品计划/)
  t.clearChats()
  await t.mount()
  assert.doesNotMatch(t.main.html,/秘密的产品计划/)
})
test('return after login reuses existing membership without replacing an existing team',async()=>{
  const t=harness(workspace(),{resumeGoal:{proposal:{goal:'新目标'}}})
  await t.mount()
  assert.match(t.main.html,/你已有团队/)
  assert.match(t.main.html,/新目标/)
  assert.match(t.main.html,/data-chat="command"/)
  assert.doesNotMatch(t.main.html,/组建我的团队/)
  assert.equal(t.writes.length,0)
})
test('long conversations remain editable and the submitted transcript respects the API limits',async()=>{
  const t=harness({team:null})
  await t.mount()
  for(let i=0;i<11;i++){
    t.api.reply=proposal({reply:'明白。'.repeat(250),enterprise:'试销团队',alias:'张经理'})
    await reply(t,'计划'.repeat(400)+i)
  }
  await t.click('prepareTeam')
  await t.submit('onboarding',{})
  assert.equal(t.writes.at(-1).body.enterprise,'试销团队')
  assert.equal(t.writes.at(-1).body.alias,'张经理')
  for(const w of t.writes){
    const turns=w.body.messages||w.body.dialogue
    assert.equal(turns[0].role,'user')
    assert.ok(turns.length<=16)
    assert.ok(turns.reduce((sum,t)=>sum+t.content.length,0)<=12000)
  }
})
test('legacy business records, manual setup, invitations and supply entry remain usable',async()=>{
  const t=harness({team:null})
  await t.mount()
  await t.click('join')
  assert.match(t.dlg.html,/data-sp-form="join"/)
  await t.click('manualSpace')
  assert.match(t.dlg.html,/data-sp-form="start"/)
  await t.click('supply')
  assert.equal(t.api.next,'hall')
  const s=account()
  s.businesses=[{id:'old',name:'保留的业务'}]
  s.buyers=[{id:'buyer',name:'供应对接人'}]
  s.deals=[{id:'deal',business_id:'old',buyer_id:'buyer',note:'只做打样',subject:'打样询盘',stage:'new'}]
  const legacy=harness(s)
  await legacy.mount()
  assert.match(legacy.main.html,/保留的业务/)
  assert.match(legacy.main.html,/供应对接人/)
  assert.doesNotMatch(legacy.main.html,/data-sp-form="command"/)
  await legacy.click('records')
  assert.match(legacy.main.html,/按采购商/)
  await legacy.click('allbuyers')
  assert.match(legacy.main.html,/供应对接人/)
  await legacy.click('office')
  await legacy.click('startTeam')
  legacy.api.reply=proposal()
  await legacy.submit('chat',{text:'保留客户并拓展品牌'},{chat:'idea'})
  assert.match(legacy.main.html,/组建我的团队/)
  assert.equal(legacy.writes.length,1)
  assert.deepEqual(Object.keys(legacy.writes[0].body).sort(),['messages','request_id'])
  await legacy.click('prepareTeam')
  await legacy.submit('onboarding',{})
  assert.equal(legacy.writes[1].body.enterprise,'测试企业')
  assert.equal(legacy.writes[1].body.alias,'负责人')
  assert.equal(legacy.writes[1].body.owner_email,'owner@example.invalid')
})

test('the office keeps the persisted business goal visible while the team is still being configured',async()=>{
  const t=harness(withRun('needs_user','pairing'))
  t.api.snapshot.businesses=[]
  t.api.snapshot.departments=[]
  t.api.snapshot.agents=[]
  await t.mount()
  await t.openOffice()
  assert.match(t.main.html,/当前经营目标/)
  assert.match(t.main.html,/测试目标/)
  assert.match(t.main.html,/等待连接 OpenMausBot/)
  assert.match(t.main.html,/0 门业务 · 0 个部门 · 0 位 Agent/)
  assert.match(t.main.html,/继续组建团队/)
})
test('pairing code is transient, sends exact owner-bound route, plan needs a further click',async()=>{
  for(const gate of ['openmausbot_login','pairing']){
    const t=harness(withRun('needs_user',gate))
    await t.mount()
    assert.match(t.main.html,/data-sp-form="pair"/)
    assert.doesNotMatch(t.main.html,/邮箱已验证|data-sp-form="plan"/)
    t.api.snapshot=withRun('needs_user','plan_request')
    const request_id=randomUUID()
    const form=await t.submit('pair',{pairing_code:'test A234-X567',request_id})
    assert.equal(form.elements.pairing_code.value,'')
    assert.equal(t.writes.length,1)
    assert.equal(t.writes[0].path,'/api/space/onboarding/run-one/pair')
    assert.deepEqual(t.writes[0].body,{pairing_code:'TESTA234X567',request_id,member:me})
    assert.doesNotMatch(JSON.stringify([...t.store]),/TESTA234X567/)
    assert.match(t.main.html,/data-sp-form="plan"/)
    assert.doesNotMatch(t.main.html,/data-sp-form="pair"|团队已就绪/)
    t.api.snapshot=withRun('planning')
    await t.submit('plan',{request_id:randomUUID()})
    assert.equal(t.writes.at(-1).path,'/api/space/onboarding/run-one/plan')
    assert.equal(t.writes.at(-1).body.member,me)
    assert.equal(t.timers.size,1)
  }
})

test('pairing code is cleared on invalid input and a lost response never reuses a consumed code',async()=>{
  const t=harness(withRun('needs_user','pairing'))
  await t.mount()
  const request_id=randomUUID()
  for(const disallowed of ['I','O','0','1']){
    const bad=await t.submit('pair',{pairing_code:'TEST A234 X56'+disallowed,request_id})
    assert.match(bad.problem.textContent,/不含 I、O、0 或 1/)
    assert.equal(bad.elements.pairing_code.value,'')
  }
  const invalid=await t.submit('pair',{pairing_code:'123456',request_id})
  assert.match(invalid.problem.textContent,/12 位/)
  assert.equal(invalid.elements.pairing_code.value,'')
  assert.equal(t.writes.length,0)
  t.api.postStatus=503
  t.api.reply={error:'提交失败'}
  const failed=await t.submit('pair',{pairing_code:'TEST A234 X567',request_id})
  assert.match(failed.problem.textContent,/生成新的配对码/)
  assert.equal(failed.elements.pairing_code.value,'')
  assert.notEqual(failed.elements.request_id.value,request_id)
  assert.equal(t.writes.length,1)
  await t.click('reload')
  assert.doesNotMatch(t.main.html,/TESTA234X567/)
  assert.equal(t.writes.length,1)
})

test('setup waiting on an OpenMausBot approval only resumes at the owner’s request',async()=>{
  const t=harness(withRun('needs_user','owner_approval'))
  await t.mount()
  assert.match(t.main.html,/请先在 OpenMausBot 完成审批/)
  assert.match(t.main.html,/已处理，继续 AI 组建/)
  assert.equal(t.writes.length,0)
  assert.equal(t.timers.size,0)
  t.api.snapshot=withRun('planning')
  await t.submit('plan',{request_id:randomUUID()})
  assert.equal(t.writes[0].path,'/api/space/onboarding/run-one/plan')
  assert.equal(t.timers.size,1)
})

test('expired authorization preserves work and repairs the existing workspace without a new plan',async()=>{
  const s=workspace()
  s.onboarding.needs_user_gate='pairing'
  s.commands=[{id:'c',text:'早先的指令',status:'needs_owner'}]
  s.approvals=[{id:'ap',status:'pending',agent_id:'agent-1',title:'待处理的方案'}]
  const t=harness(s)
  await t.mount()
  assert.match(t.main.html,/经营空间/)
  assert.match(t.main.html,/请重新连接 OpenMausBot/)
  assert.match(t.main.html,/早先的指令/)
  assert.match(t.main.html,/待处理的方案/)
  assert.match(t.main.html,/data-sp-form="pair"/)
  assert.doesNotMatch(t.main.html,/data-sp-form="command"|data-sp="approval"|data-sp-form="plan"/)
  t.api.snapshot={...s,onboarding:{...s.onboarding,status:'configuring',needs_user_gate:''}}
  await t.submit('pair',{pairing_code:'TEST A234 X567',request_id:randomUUID()})
  assert.match(t.main.html,/正在配置团队/)
  assert.doesNotMatch(t.main.html,/data-sp-form="command"|data-sp="approval"/)
  t.api.snapshot.onboarding.status='ready'
  await t.poll()
  assert.equal(t.writes.length,1)
  assert.equal(t.writes[0].path,'/api/space/onboarding/run-one/pair')
  assert.match(t.main.html,/data-sp-form="command"/)
  assert.match(t.main.html,/data-sp="approval"/)
  assert.doesNotMatch(t.main.html,/data-sp-form="plan"/)
})

test('model setup and retry gates reuse current run with distinct actions',async()=>{
  const t=harness(withRun('needs_user','ai_setup'))
  await t.mount()
  assert.match(t.main.html,/请先连接可用的模型/)
  assert.match(t.main.html,/data-sp-form="plan"/)
  assert.doesNotMatch(t.main.html,/data-sp-form="pair"|团队已就绪/)
  t.api.snapshot=withRun('failed')
  await t.click('reload')
  assert.match(t.main.html,/data-sp-form="retry"/)
  await t.submit('retry',{request_id:randomUUID()})
  assert.equal(t.writes[0].path,'/api/space/onboarding/run-one/retry')
  assert.equal(t.writes[0].body.member,me)
  for(const url of ['http://jbr-u.omb.example','https://unrelated.example','javascript:alert(1)']){
    const s=withRun('needs_user','pairing')
    s.onboarding.workspace_url=url
    const invalid=harness(s)
    await invalid.mount()
    assert.doesNotMatch(invalid.main.html,/class="sp-omb-link"|data-sp-form="pair"/)
  }
})

test('only persisted events advance the screen, with chronological replay and real Agent references',async()=>{
  const t=harness(withRun('planning'))
  await t.mount()
  const before=t.main.html
  await t.poll()
  assert.equal(t.main.html,before)
  const s=withRun('configuring')
  s.onboarding.plan_json=JSON.stringify({businesses:[{id:'one',name:'建议业务'}],
    departments:[{id:'one',name:'建议部门'}],agents:[{id:'a',department_id:'one',name:'拟建岗位'}]})
  t.api.snapshot=s
  await t.poll()
  assert.match(t.main.html,/建议部门/)
  assert.doesNotMatch(t.main.html,/部门已加入|is-agent/)
  assert.doesNotMatch(t.main.html,/class="sp-msg is-agent|团队已就绪/)
  const ready=workspace()
  ready.onboarding_events=[
    {type:'agent_greeting',created_at:'2026-01-03T00:00:00Z',title:'真实介绍',payload:{agent_id:'ref-A',bot_id:'omb-A',greeting:'测试回执 <hello>'}},
    {type:'agent_added',created_at:'2026-01-02T00:00:00Z',title:'已添加岗位',payload:{agent_id:'ref-A'}},
    {type:'goal_received',created_at:'2026-01-01T00:00:00Z',title:'收到目标',payload:{message:'不应作为招呼显示'}}]
  t.api.snapshot=ready
  await t.poll()
  assert.match(t.main.html,/测试目标[\s\S]*<b>甲<\/b>[\s\S]*负责人[\s\S]*测试回执 &lt;hello&gt;/)
  assert.doesNotMatch(t.main.html,/已添加岗位/)
  assert.doesNotMatch(t.main.html,/不应作为招呼显示|<hello>/)
  assert.match(t.main.html,/严谨核对/)
  assert.equal(t.timers.size,0)
  await t.click('enterSpace')
  assert.match(t.main.html,/经营空间/)
  assert.match(t.main.html,/业务一/)
  await t.click('replayOrg')
  assert.match(t.main.html,/团队组建记录/)
  assert.equal(t.writes.length,0)
})

test('supplements stay separate and opening a plan preserves the first assignment as an unsent draft',async()=>{
  const s=withRun('needs_user','plan_request')
  s.onboarding_events=[{id:'receipt',type:'goal_received',title:'目标已接收',payload:{goal:'最初目标'}}]
  const t=harness(s)
  await t.mount()
  assert.match(t.main.html,/data-chat="message"/)
  const extra={id:'extra',type:'goal_supplement',title:'补充目标',detail:'分开店铺和渠道'}
  t.api.snapshot.onboarding.goal='最初目标\n分开店铺和渠道'
  t.api.snapshot.onboarding_events.unshift(extra)
  await reply(t,'分开店铺和渠道','message')
  assert.equal(t.writes.length,1)
  assert.equal(t.writes[0].path,'/api/space/onboarding/run-one/message')
  assert.equal(t.writes[0].body.member,me)
  assert.equal(t.writes[0].body.text,'分开店铺和渠道')
  assert.match(t.writes[0].body.request_id,/^[\da-f-]{36}$/)
  assert.ok(t.main.html.match(/分开店铺和渠道/g).length>=2)
  assert.match(t.main.html,/is-user is-new" data-message="event-extra"/)
  await t.click('reload')
  assert.doesNotMatch(t.main.html,/is-new/)
  const next=withRun('planning')
  next.onboarding_events=t.api.snapshot.onboarding_events
  t.api.snapshot=next
  await t.submit('plan',{request_id:randomUUID()})
  assert.match(t.main.html,/data-chat="draft"/)
  assert.match(t.main.html,/sp-chat-working/)
  await reply(t,'不得提前发出','draft')
  assert.equal(t.writes.length,2)
  t.api.snapshot=workspace()
  await t.poll()
  assert.match(t.main.html,/data-chat="command"/)
  await reply(t,'起草提案','command',{agent_id:'agent-1'})
  assert.equal(t.writes[2].path,'/api/space/command')
  assert.equal(t.writes[2].body.text,'起草提案')
  assert.equal(t.writes[2].body.agent_id,'agent-1')
  assert.match(t.main.html,/data-chat="command"/)
  const prior=withRun('configuring')
  prior.onboarding.plan_revision=1
  const frozen=harness(prior)
  await frozen.mount()
  await reply(frozen,'不能再修改','message')
  assert.equal(frozen.writes.length,0)
  assert.match(frozen.main.html,/data-chat="draft"/)
})

test('recorded business plans, department joins and AI result cards replay without issuing writes',async()=>{
  const s=workspace()
  s.departments[0].ref='buy'
  s.onboarding.plan_json={businesses:[{id:'biz1',name:'试销'},{id:'biz2',name:'零售'}],
    departments:[{id:'buy',name:'采购',business_ref:'biz1',purpose:'核对报价'}],
    agents:[{id:'a',department_id:'buy',name:'甲',title:'负责人',business_ref:'biz1'}]}
  s.onboarding_events=[
    {id:'g',type:'agent_greeting',created_at:'2026-01-04',payload:{agent_id:'ref-A',greeting:'收到任务',
      result:{title:'首批试货建议',items:['先核对 <交期>','再核对条款'],next_step:'确认规格'}}},
    {id:'dept',type:'department_added',created_at:'2026-01-03',title:'收到部门配置',payload:{department_id:'buy'}},
    {id:'plan',type:'plan_generated',created_at:'2026-01-02',title:'业务拆解'},
    {id:'goal',type:'goal_received',created_at:'2026-01-01',title:'收到目标',payload:{goal:'找到分销商'}}]
  const t=harness(s)
  await t.mount()
  await t.click('replayOrg')
  assert.match(t.main.html,/当前经营目标/)
  assert.match(t.main.html,/组建进度/)
  assert.match(t.main.html,/正在加入的团队/)
  assert.match(t.main.html,/甲/)
  assert.equal(t.main.html.match(/class="sp-chat-card is-plan"/g).length,2)
  assert.match(t.main.html,/部门已加入[\s\S]*收到任务[\s\S]*首批试货建议[\s\S]*AI 草案[\s\S]*先核对 &lt;交期&gt;[\s\S]*确认规格/)
  assert.doesNotMatch(t.main.html,/<交期>/)
  await t.click('firstEvent')
  assert.match(t.main.html,/找到分销商/)
  assert.doesNotMatch(t.main.html,/部门已加入|首批试货建议/)
  assert.match(t.main.html,/暂停/)
  await t.click('playPause')
  assert.equal(t.timers.size,0)
  assert.match(t.main.html,/继续回放/)
  await t.click('playPause')
  await t.poll()
  assert.match(t.main.html,/业务拆解/)
  assert.doesNotMatch(t.main.html,/首批试货建议/)
  await t.click('latestEvent')
  assert.match(t.main.html,/首批试货建议/)
  assert.equal(t.timers.size,0)
  assert.equal(t.writes.length,0)
  const gate=withRun('needs_user','owner_approval')
  gate.onboarding_events=s.onboarding_events
  const waiting=harness(gate)
  await waiting.mount()
  await waiting.click('firstEvent')
  assert.match(waiting.main.html,/等待负责人处理/)
  assert.match(waiting.main.html,/立即处理/)
  await waiting.click('latestEvent')
  assert.match(waiting.main.html,/请先在 OpenMausBot 完成审批/)
  assert.equal(waiting.writes.length,0)
})

test('checklists, ordered steps, prose and older results copy only on click and never leave the workspace',async()=>{
  for(const kind of ['checklist','steps','draft',undefined,'bad"name']){
    const s=workspace()
    s.onboarding_events=[{id:'intro',type:'agent_greeting',payload:{agent_id:'ref-A',bot_id:'omb-A',greeting:'我是甲',
      result:{title:'准备沟通',kind,items:['先核实 <产品>','再核实交期'],next_step:'内部复核'}}}]
    const t=harness(s)
    await t.mount()
    await t.click('replayOrg')
    assert.match(t.main.html,/复制草案/)
    assert.match(t.main.html,/追问甲/)
    assert.doesNotMatch(t.main.html,/bad"name|<产品>/)
    if(kind==='checklist'){
      assert.match(t.main.html,/is-result kind-checklist"[\s\S]*<ul><li>先核实 &lt;产品&gt;<\/li>/)
      assert.doesNotMatch(t.main.html,/checked|☑|✓/)
    }else if(kind==='steps'){
      assert.match(t.main.html,/is-result kind-steps"[\s\S]*<ol><li>先核实 &lt;产品&gt;<\/li>/)
    }else if(kind==='draft'){
      assert.match(t.main.html,/is-result kind-draft"[\s\S]*class="sp-result-draft"><p>先核实 &lt;产品&gt;<\/p><p>再核实交期<\/p>/)
    }else assert.match(t.main.html,/class="sp-chat-card is-result"/)
    assert.equal(t.api.clipboard.length,0)
    await t.click('copyResult','event-intro')
    assert.equal(t.api.clipboard.length,1)
    if(kind==='draft')assert.equal(t.api.clipboard[0],'先核实 <产品>\n\n再核实交期')
    else{
      assert.match(t.api.clipboard[0],/准备沟通[\s\S]*先核实 <产品>[\s\S]*内部复核/)
      assert.ok(t.api.clipboard[0].includes(kind==='checklist'?'- 先核实':'1. 先核实'))
    }
    t.api.blockCopy=true
    await t.click('copyResult','event-intro')
    assert.equal(t.dlg.open,true)
    assert.equal(t.api.selected,true)
    assert.match(t.dlg.html,/textarea readonly[\s\S]*先核实 &lt;产品&gt;/)
    await t.click('closeCopy')
    assert.equal(t.dlg.open,false)
    assert.equal(t.writes.length,0)
  }
})

test('replay defers an event while composing or typing, then retains the draft and caret',async()=>{
  const s=workspace()
  s.onboarding_events=[
    {type:'agent_greeting',id:'intro',payload:{agent_id:'ref-A',greeting:'收到任务'}},
    {type:'goal_received',id:'goal',payload:{goal:'原目标'}}]
  const t=harness(s)
  await t.mount()
  await t.click('replayOrg')
  await t.click('firstEvent')
  const input=t.main.chatForm.elements.text
  input.focus()
  input.value='需要继续补充'
  input.setSelectionRange(1,3)
  t.events.compositionstart({target:input})
  t.events.input({target:input})
  await t.poll()
  assert.equal(t.main.chatForm.elements.text,input)
  t.events.compositionend()
  await t.poll()
  assert.equal(t.main.chatForm.elements.text,input)
  assert.doesNotMatch(t.main.html,/收到任务/)
  t.api.offset+=3000
  await t.poll()
  assert.match(t.main.html,/收到任务/)
  const after=t.main.chatForm.elements.text
  assert.equal(after.value,input.value)
  assert.equal(t.doc.activeElement,after)
  assert.deepEqual([after.selectionStart,after.selectionEnd],[1,3])
  assert.equal(t.writes.length,0)
})

test('new receipts preserve the reading position, and jumping to the latest keeps a pending draft',async()=>{
  const s=withRun('configuring')
  s.onboarding.plan_revision=1
  const t=harness(s)
  await t.mount()
  const input=t.main.chatForm.elements.text
  input.value='第一条指令草稿'
  input.focus()
  input.setSelectionRange(2,2)
  t.events.input({target:input})
  t.main.log.scrollTop=70
  t.api.snapshot.onboarding_events.unshift({id:'receipt',type:'department_added',title:'生产部已就位'})
  await t.poll()
  assert.equal(t.main.log.scrollTop,70)
  assert.match(t.main.html,/查看新进展/)
  assert.equal(t.main.chatForm.elements.text.value,input.value)
  await t.click('jumpLatest')
  assert.equal(t.main.log.scrollTop,t.main.log.scrollHeight)
  assert.equal(t.doc.activeElement,t.main.chatForm.elements.text)
  assert.equal(t.writes.length,0)
})
test('a follow-up quotes the actual result and targets the correct agent only after the user sends',async()=>{
  const s=workspace()
  s.agents.push({...s.agents[0],id:'agent-2',ref:'ref-B',openmaus_bot_id:'omb-B',name:'乙',thread_id:'thread-B'})
  s.onboarding_events=[
    {type:'ready',id:'ready',title:'已就绪的重复日志'},
    {type:'team_ready',id:'team',title:'团队回执日志'},
    {type:'agent_greeting',id:'greeting',payload:{agent_id:'ref-B',bot_id:'omb-B',greeting:'我是乙',
      result:{title:'试货步骤',items:['核对包装','先打样'],next_step:'确认交期'}}},
    {type:'agent_added',id:'joined',title:'已加入的重复日志',payload:{agent_id:'ref-B'}},
    {type:'tenant_paired',id:'pairing',title:'验证完成'},
    {type:'workspace_ready',id:'url',title:'空间已创建'},
    {type:'goal_received',id:'goal',title:'目标回执日志',payload:{goal:'打样'}}]
  const t=harness(s)
  await t.mount()
  await t.click('replayOrg')
  assert.match(t.main.html,/2 条记录/)
  assert.doesNotMatch(t.main.html,/已就绪的重复日志|团队回执日志|目标回执日志|已加入的重复日志/)
  assert.match(t.main.html,/追问乙/)
  await t.click('askAgent','agent-2')
  assert.match(t.main.html,/引用 · 试货步骤/)
  assert.match(t.main.html,/value="agent-2" selected/)
  assert.equal(t.writes.length,0)
  await t.click('clearReference')
  assert.doesNotMatch(t.main.html,/引用 · 试货步骤/)
  await t.click('askAgent','agent-2')
  const mismatch=await reply(t,'核对哪一批？','command',{agent_id:'agent-1'})
  assert.match(mismatch.problem.textContent,/负责人/)
  assert.equal(t.writes.length,0)
  await reply(t,'核对哪一批？','command',{agent_id:'agent-2'})
  assert.equal(t.writes.length,1)
  assert.equal(t.writes[0].path,'/api/space/command')
  assert.equal(t.writes[0].body.agent_id,'agent-2')
  assert.match(t.writes[0].body.text,/试货步骤[\s\S]*核对包装[\s\S]*先打样[\s\S]*确认交期[\s\S]*核对哪一批？/)
  assert.doesNotMatch(t.main.html,/引用 · 试货步骤/)
})
test('owner approval remains an inline confirmation in the conversation',async()=>{
  const s=workspace()
  s.approvals=[{id:'approval',status:'pending',agent_id:'agent-1',title:'检查报价',detail:'核对条件'}]
  const t=harness(s)
  await t.mount()
  await t.click('replayOrg')
  await t.click('approval','approval',{choice:'approve'})
  assert.equal(t.dlg.open,false)
  assert.match(t.main.html,/data-sp-form="approval_decision"/)
  assert.match(t.main.html,/不会自动对外发消息/)
  await t.click('cancelDecision')
  assert.doesNotMatch(t.main.html,/data-sp-form="approval_decision"/)
  assert.equal(t.writes.length,0)
  await t.click('approval','approval',{choice:'reject'})
  t.api.snapshot.approvals[0].status='rejected'
  await t.submit('approval_decision',{decision:'rejected',note:'再核条款',request_id:randomUUID()},{id:'approval'})
  assert.equal(t.writes[0].path,'/api/space/approvals/approval/decision')
  assert.match(t.main.html,/已驳回/)
  assert.match(t.main.html,/data-chat="command"/)
})

test('native Agent approvals use the independent decision route while legacy approvals keep their adapter route',async()=>{
  const task=randomUUID(),s=workspace()
  s.approvals=[{id:'native-approval',status:'pending',source:'native',external_key:`native:${task}:0`,
    native_task_id:task,agent_id:'agent-1',title:'原生草稿待确认',detail:'确认后才允许外部动作',
    proposed_action:'发送报价'}]
  const t=harness(s)
  await t.mount();await t.click('enterSpace')
  assert.match(t.main.html,/原生 Agent/)
  await t.click('approval','native-approval',{choice:'reject'})
  await t.submit('approval_decision',{decision:'rejected',note:'先补充条款',request_id:randomUUID()},{id:'native-approval'})
  assert.equal(t.writes[0].path,'/api/space/native-tasks/'+task+'/decision')
  assert.equal(t.writes[0].body.member,me)
})

test('failed approved native actions expose an idempotent retry route',async()=>{
  const task=randomUUID(),s=workspace()
  s.native_tasks=[{id:task,status:'failed',agent_id:'agent-1',business_id:'one',objective:'发送邮件',
    error:'邮件服务拒绝',updated_at:'2026-01-03T00:00:00Z'}]
  s.approvals=[{id:'native-approval',status:'approved',source:'native',external_key:`native:${task}:0`,
    native_task_id:task,agent_id:'agent-1',title:'发送邮件前请确认',detail:'确认后才允许发送',
    proposed_action:'email.send'}]
  const t=harness(s)
  await t.mount();await t.click('enterSpace')
  assert.match(t.main.html,/重试外部动作/)
  await t.click('nativeRetry',task)
  assert.equal(t.dlg.open,true)
  assert.match(t.dlg.html,/data-sp-form="native_retry"[\s\S]*name="request_id"/)
  await t.submit('native_retry',{note:'邮件服务已恢复',request_id:randomUUID()},{id:task})
  assert.equal(t.writes[0].path,'/api/space/native-tasks/'+task+'/retry')
  assert.equal(t.writes[0].body.member,me)
})

test('drafts stay scoped to the current business and only provisioned agents can receive work',async()=>{
  const s=workspace()
  s.agents.push({...s.agents[0],id:'no-scope',business_ids:[]},
    {...s.agents[0],id:'no-greeting',greeting:''},
    {...s.agents[0],id:'no-thread',thread_id:''},
    {...s.agents[0],id:'inactive',status:'paused'})
  const t=harness(s)
  await t.mount()
  assert.match(t.main.html,/data-sp-form="command"/)
  assert.doesNotMatch(t.main.html,/value="(no-greeting|no-thread|inactive)"/)
  t.main.form.elements.text.value='所有业务草稿'
  await t.click('officeBusiness','one')
  assert.doesNotMatch(t.main.html,/所有业务草稿|value="no-scope"/)
  t.main.form.elements.text.value='业务一草稿'
  const first=t.main.form.elements.request_id.value
  await t.click('officeBusiness','two')
  assert.doesNotMatch(t.main.html,/data-sp-form="command"|业务一草稿/)
  await t.click('officeBusiness','one')
  assert.match(t.main.html,/业务一草稿/)
  assert.equal(t.main.form.elements.request_id.value,first)
  await t.click('officeBusiness','one')
  assert.match(t.main.html,/所有业务草稿/)
  assert.doesNotMatch(t.main.html,/业务一草稿/)
  t.leave()
  await t.mount()
  assert.doesNotMatch(t.main.html,/所有业务草稿|业务一草稿/)
  assert.equal(t.writes.length,0)
})

test('queued command refresh keeps typed instructions, recipient, idempotency key and selection',async()=>{
  const s=workspace()
  s.commands=[{id:'c',text:'前一项任务',status:'working',agent_id:'agent-1'}]
  const t=harness(s)
  await t.mount();await t.click('enterSpace')
  const old=t.main.form.elements
  old.text.value='  还没发出的新指令  '
  old.text.focus()
  old.text.setSelectionRange(2,5)
  old.agent_id.value='agent-1'
  t.api.snapshot.commands[0].result='最新工作记录'
  t.events.compositionstart({target:old.text})
  await t.poll()
  assert.equal(t.main.form.elements,old)
  t.events.compositionend()
  await t.poll()
  const next=t.main.form.elements
  assert.notEqual(next,old)
  assert.equal(next.text.value,old.text.value)
  assert.equal(t.doc.activeElement,next.text)
  assert.deepEqual([next.text.selectionStart,next.text.selectionEnd],[2,5])
  assert.equal(next.request_id.value,old.request_id.value)
  assert.equal(next.agent_id.value,old.agent_id.value)
  assert.match(t.main.html,/最新工作记录/)
  t.api.status=503
  await t.poll()
  assert.match(t.main.html,/连接暂时中断/)
  assert.equal(t.main.form.elements.text.value,old.text.value)
  t.api.status=200
  await t.poll()
  assert.doesNotMatch(t.main.html,/连接暂时中断/)
  t.leave()
  assert.equal(t.timers.size,0)
})

test('only owners see task and approval controls, submissions include member and scoped IDs',async()=>{
  const s=workspace()
  s.approvals=[{id:'ap',status:'pending',agent_id:'agent-1',title:'审核提案',detail:'依据',proposed_action:'仅内部起草'}]
  const member=harness({...s,team:{...s.team,role:'member'}})
  await member.mount()
  assert.doesNotMatch(member.main.html,/data-sp-form="command"|data-sp="approval"|sp-omb-link/)
  const t=harness(s)
  await t.mount();await t.click('enterSpace')
  await t.click('officeBusiness','two')
  assert.doesNotMatch(t.main.html,/data-sp-form="command"/)
  await t.click('officeBusiness','one')
  assert.match(t.main.html,/value="agent-1"/)
  assert.match(t.main.html,/name="business_id" value="one"/)
  await t.submit('command',{agent_id:'',text:'缺少接收人',request_id:randomUUID()})
  assert.equal(t.writes.length,0)
  const request_id=randomUUID()
  const command={text:'起草计划',agent_id:'agent-1',business_id:'one',request_id}
  await t.submit('command',command)
  assert.equal(t.writes[0].path,'/api/space/command')
  assert.deepEqual(t.writes[0].body,{...command,member:me})
  for(const [choice,decision] of [['approve','approved'],['reject','rejected']]){
    await t.click('approval','ap',{choice})
    assert.match(t.dlg.html,/仅内部起草/)
    assert.ok(t.dlg.html.includes('value="'+decision+'"'))
    const payload={decision,request_id:randomUUID(),note:'已核对'}
    await t.submit('approval_decision',payload,{id:'ap'})
    assert.equal(t.writes.at(-1).path,'/api/space/approvals/ap/decision')
    assert.deepEqual(t.writes.at(-1).body,{...payload,member:me})
  }
})

test('QuoteBuilder native task status replaces stale approval controls with real progress and receipt',async()=>{
  const task=randomUUID(),request=randomUUID(),s=workspace()
  s.native_tasks=[{id:task,status:'needs_approval',runtime:'native',agent_id:'agent-1',business_id:'one',
    objective:'核对并提交报价申请',context_refs:[`quote_request:${request}`,`quote:${randomUUID()}`],
    plan:{steps:[{kind:'tool',tool:'quote.submit'}]},result:{reply:'报价申请已准备，等待负责人确认后由原生 Agent 执行。'}}]
  s.native_receipts=[]
  s.approvals=[{id:'quote-approval',status:'pending',source:'native',external_key:`native:${task}:0`,
    native_task_id:task,kind:'quote',agent_id:'agent-1',business_id:'one',title:'确认报价提交',
    detail:'SKU POOL-001 × 4，请核对供货条件。',proposed_action:'quote.submit quote_request_id='+request}]
  const t=harness(s)
  await t.mount();await t.click('officeBusiness','one')
  assert.match(t.main.html,/等待负责人确认/)
  assert.match(t.main.html,/data-choice="approve"/)
  t.api.snapshot.native_tasks[0].status='queued'
  await t.poll()
  assert.match(t.main.html,/已排队/)
  assert.doesNotMatch(t.main.html,/data-choice="approve"/)
  t.api.snapshot.native_tasks[0].status='running'
  await t.poll()
  assert.match(t.main.html,/原生 Agent 处理中/)
  t.api.snapshot.native_tasks[0].status='completed'
  t.api.snapshot.approvals[0].status='completed'
  t.api.snapshot.native_receipts=[{id:'receipt-quote-001',task_id:task,tool:'quote.submit',status:'completed',
    result:{status:'completed',quote_id:'quote-result-001'},created_at:'2026-01-03T00:00:00Z'}]
  await t.poll()
  assert.match(t.main.html,/报价申请已完成，报价编号 quote-result-001/)
  assert.match(t.main.html,/执行回执 receipt-quote/)
})

test('revoked membership removes the former organization and stops tracking it',async()=>{
  const s=withRun('configuring')
  const t=harness(s)
  await t.mount()
  assert.match(t.main.html,/测试目标/)
  t.api.snapshot={team:null}
  await t.poll()
  assert.doesNotMatch(t.main.html,/测试目标/)
  assert.match(t.main.html,/data-sp-form="chat" data-chat="idea"/)
  assert.equal(t.timers.size,0)
})
