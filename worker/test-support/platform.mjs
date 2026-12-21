// Isolated Worker + SQLite test harness. Only the two external dependencies
// (Fleet and the model) can be substituted in a test. No test assets are served.
import {randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import worker from '../../dist/server/index.js'
import {localDB} from '../sqlite.mjs'
import {createConnector} from '../../provisioner/connector.mjs'
import {PlatformApi} from '../../provisioner/platform-api.mjs'
import {OpenMausCliError} from '../../provisioner/openmaus-cli.mjs'
import {validatePlan} from '../../provisioner/team-profile.mjs'

export const id=randomUUID,domain='fleet.example.invalid'
export const businessGoal='我们生产不锈钢随行杯，希望与海外的户外用品采购商按约供货，另有自营店零售。'
export const info=()=>({request_id:id(),goal:businessGoal,owner_email:'owner@example.invalid',enterprise:'隔离测试工厂',alias:'负责人'})
export const plan=validatePlan({
  businesses:[{id:'supply',name:'批量供货',mode:'B2B',memo:'批量询盘按约供货'},{id:'shop',name:'自营零售',mode:'DTC'}],
  departments:[{id:'trade',name:'渠道合作部',scope:'梳理海外采购商需求',purpose:'先核实采购条件，再准备报价。',business_ref:'supply'},
    {id:'retail',name:'零售运营部',scope:'自营店与仓配',purpose:'核定零售可售量，防止共用库存超卖。',business_ref:'shop'}],
  agents:[{id:'lin',name:'林宁',department_id:'trade',business_ref:'supply',title:'外贸跟单',responsibilities:['明确样品规格','核对数量和交期'],style:'先列未知条件',personality:'细致直接',habits:'报价前请负责人确认'},
    {id:'yu',name:'许瑜',department_id:'retail',business_ref:'shop',title:'零售运营',responsibilities:['核实渠道可售量和退货安排'],style:'按订单拆解',personality:'谨慎',habits:'先核对共享库存'}]
})
export const answers=[
  {greeting:'你好，我是林宁，我将负责批量供货的询盘核对与交期确认。',result:{
    title:'首轮询盘核对清单',items:['核对杯型、容量、包装和定制要求。','分别确认打样数量、首单数量和到货时间。'],next_step:'请确认可接受的起订量，报价前我会再交你审核。'}},
  {greeting:'你好，我是许瑜，我将负责自营零售与海外仓协同。',result:{
    kind:'steps',title:'共享库存分配草案',items:['按 SKU 核对可售数和已锁定数量。','零售和分销订单分别记录，发货时只扣一次库存。'],next_step:'请先提供当前可售库存记录。'}}
]
export function testResponse(prompt){
  if(prompt.includes('经营者的资料'))return /"decision":"(approved|rejected)"/.test(prompt)?'TEST · 已记录决定，未执行外部操作。':
    JSON.stringify({reply:'TEST · 待确认后再整理报价。',approval:{kind:'quote',title:'确认试样条款',detail:'尚未核对起订量。',proposed_action:'内部整理样品报价草稿。'}})
  if(prompt.includes('你刚加入这个团队'))return JSON.stringify(answers[prompt.includes('你好，我是许瑜')?1:0])
  if(prompt.includes('经营目标材料'))return JSON.stringify(plan)
  return 'TEST · auxiliary task'
}

export function setup(t,{file,isolated,observe,configured=true}={}){
  const key=randomBytes(32)
  const env={DB:localDB(file),...configured&&{JBR_PROVISIONER_TOKEN:randomBytes(32).toString('hex'),
    JBR_OMB_TOKEN_KEK:key.toString('base64'),OPENMAUSBOT_FLEET_DOMAIN:domain}}
  const state={bots:[],supplied:[],issued:[],workspaces:[],calls:[],pairAttempts:0}
  const baseUrl='https://platform.example.invalid'
  const original=globalThis.fetch
  const secret='omb_sess_'+randomBytes(32).toString('base64url')
  const fakeGrant={token:secret,session:{scopes:['admin']}}
  const authorized=new Set()
  globalThis.fetch=async (url,options)=>{
    const origin=new URL(url)
    assert.equal(origin.protocol,'https:')
    assert.ok(authorized.has(origin.hostname))
    assert.equal(origin.pathname,'/api/auth/pair')
    assert.equal(options.redirect,'error')
    state.pairAttempts++
    if(isolated)return isolated.request('/api/auth/pair',options)
    return Response.json(state.grant??fakeGrant)
  }
  t.after(()=>{globalThis.fetch=original;env.DB.close()})
  const request=(path,body,headers={})=>worker.fetch(new Request(baseUrl+path,{
    method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',...headers},
    body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)
  }),env)
  const client=(actor='owner')=>{
    let member,run
    const call=async(path='',body,expected=200)=>{
      const result=await request('/api/space'+(path?'/'+path:''),body&&{member,...body},
        {origin:baseUrl,'x-jbr-space':'1','oai-authenticated-user-id':actor})
      const out=await result.json()
      assert.equal(result.status,expected,path+' '+(out.error??'unexpected response'))
      assert.match(result.headers.get('cache-control'),/no-store/)
      const raw=JSON.stringify(out)
      assert.ok(!raw.includes(secret)&&!raw.includes('omb_token_envelope')&&!raw.includes('lease_token'))
      if(!path){member=out.team?.me;run=out.onboarding?.id}
      return out
    }
    const action=(path,extra={},status=200)=>call('onboarding/'+run+'/'+path,{request_id:id(),...extra},status)
    const begin=async (input=info())=>{const r=await call('onboarding',input);await call();return r}
    return {get:()=>call(),call,action,begin}
  }
  const owner=client()
  const fleet={
    async listWorkspaces(){return {workspaces:state.workspaces,domain}},
    async createWorkspace({slug,adminEmail}){
      state.workspaces.push({slug,adminEmail,live:'active'})
      authorized.add(slug+'.'+domain)
      return {ok:true}
    }
  }
  const cli={
    async identify(token){
      if(state.expired)throw new OpenMausCliError('pairing')
      if(token!==secret)throw Error('wrong receipt')
      return 'unit-identity'
    },
    async requireEngine(){if(state.missingEngine)throw new OpenMausCliError('ai_setup')},
    async listBots(){return state.bots},
    async apply({bots:[b]}){
      const already=state.bots.find(x=>x.name===b.name)
      if(already)return already
      const record={...b,id:id(),section:b.team}
      state.bots.push(record)
      return record
    },
    async turn({text,sendId}){
      state.issued.push({text,sendId})
      if(state.pending)return {state:'needs-input',thread:id()}
      return {state:'completed',thread:id(),reply:state.answer?.(text)??testResponse(text)}
    }
  }
  const control=(path,body,extra={})=>request('/api/provisioner/'+path,body,
    {authorization:'Bearer '+env.JBR_PROVISIONER_TOKEN,...extra})
  const api=new PlatformApi({baseUrl,token:env.JBR_PROVISIONER_TOKEN??randomBytes(32).toString('hex'),sleep:async()=>{},
    fetchImpl:async(url,options)=>{
      const output=await worker.fetch(new Request(url,options),env)
      if(!output.ok)state.error=[url.pathname,output.status,(await output.clone().json()).error]
      if(observe&&url.pathname.endsWith('/events')&&output.ok)await observe(JSON.parse(options.body).type,await owner.get())
      return output
    }})
  const cfg={baseUrl,workerId:'worker-a',kek:key,fleetDomain:domain,heartbeatMs:60000}
  const connector=createConnector(cfg,{api,fleet,vault:{put:async value=>state.supplied.push(value.length)},
    clientFor:isolated?.clientFor??(()=>cli)})
  const tick=async next=>{
    let result
    try{result=await connector.once()}catch(error){if(state.error)throw Error(state.error.join(' '));throw error}
    assert.equal(result?.gate??result?.status??null,next,result?.error||JSON.stringify(state.error))
    return result
  }
  const pair=async ()=>{
    const pairing_code=isolated?(await isolated.grant()).code:'ABC2-DEF3-GHJ4'
    await owner.action('pair',{pairing_code})
    await tick('plan_request')
  }
  const paired=async()=>{await owner.begin();await tick('pairing');await pair()}
  const ready=async()=>{await paired();await owner.action('plan');await tick('ready');return owner.get()}
  const sql=(query,...args)=>env.DB.prepare(query).bind(...args)
  return {env,client,owner,request,control,state,tick,api,sql,pair,paired,ready}
}
