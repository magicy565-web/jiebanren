// Opt in by supplying a path to the released OpenMausBot CLI.
// Never uses an existing workspace. The model service and Fleet registry are local test doubles.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isolate} from './test-support/isolated-openmaus.mjs'
import {setup,id,testResponse,answers,info} from './test-support/platform.mjs'
const path=process.env.JBR_TEST_OMB_CLI

test('Worker → connector → installed OpenMausBot → two departments, work products, command and decision',
  {skip:!path,timeout:480000},async t=>{
    const f=await isolate({path,respond:testResponse})
    t.after(f.stop)
    const series=[]
    const {owner,state,tick,pair}=setup(t,{isolated:f,observe:async(type,snapshot)=>{
      if(['department_added','agent_added','agent_greeting'].includes(type)){
        series.push([type,snapshot.departments.length,snapshot.agents.length,snapshot.agents.filter(a=>a.greeting).length])
        assert.notEqual(snapshot.onboarding.status,'ready')
      }
    }})
    await owner.begin(info())
    await tick('pairing')
    await owner.action('message',{text:'汇报时先列出缺失的资料。'})
    await pair()
    assert.equal(f.requests.length,0)
    await owner.action('plan')
    await tick('ready')
    assert.deepEqual(series,[
      ['department_added',1,0,0],['agent_added',1,1,0],['agent_greeting',1,1,1],
      ['department_added',2,1,1],['agent_added',2,2,1],['agent_greeting',2,2,2]
    ])
    const record=await owner.get()
    const {agents,onboarding_events:events}=record
    assert.equal(record.onboarding.status,'ready')
    assert.equal(state.workspaces.length,1)
    assert.equal(agents.length,2)
    assert.ok(f.requests.some(x=>x.prompt.includes('先列出缺失的资料')))
    assert.equal(events.find(x=>x.type==='tenant_paired').payload.environment_id,f.identity)
    const read=async p=>(await f.request(p)).json()
    for(const a of agents){
      const intro=events.find(e=>e.type==='agent_greeting'&&e.payload.bot_id===a.openmaus_bot_id)
      const agreed=answers.find(x=>x.greeting===a.greeting)
      assert.deepEqual(intro.payload.result,agreed.result)
      const {messages}=await read('/api/threads/'+a.thread_id+'/messages?limit=100')
      assert.ok(messages.some(m=>m.role==='bot'&&m.text?.includes(a.greeting)))
    }
    await owner.call('command',{agent_id:agents[0].id,request_id:id(),text:'准备报价草稿，先交我确认。'})
    await tick('ready')
    const {commands,approvals}=await owner.get()
    assert.equal(commands[0].status,'needs_owner',commands[0].result.slice(0,100))
    assert.equal(approvals[0].status,'pending')
    await owner.call('approvals/'+approvals[0].id+'/decision',{decision:'rejected',request_id:id()})
    await tick('ready')
    await tick(null)
    const after=await owner.get()
    assert.ok(after.commands.every(c=>c.status==='completed'))
    assert.equal(after.approvals[0].status,'rejected')
    assert.ok(f.requests.length>=5&&f.requests.every(c=>c.model==='fixture-model'&&!c.tools))
    t.diagnostic('Matched server identity, two thread transcripts, two work products and operator decision. No external model.')
})
