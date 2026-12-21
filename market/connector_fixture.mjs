// Isolated HTTP contract runner. Only the external Fleet and OMB service are replaced.
// Never use the fixture with a public host, an existing workspace or real credentials.
import assert from 'node:assert/strict'
import {createConnector} from '../provisioner/connector.mjs'
import {OpenMausCliError} from '../provisioner/openmaus-cli.mjs'

let input = ''
for await (const chunk of process.stdin) input += chunk
const {origin, key, bearer, plan, stage, expected, domain, expectedGoal, bots, token} = JSON.parse(input)
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/)
assert.equal(domain, 'fleet.example.invalid')
let fleetRows = []
const issued = []
const fleet = {
  async listWorkspaces(){return {domain, workspaces:fleetRows}},
  async createWorkspace({slug, adminEmail}) {
    assert.equal(stage, 'provision')
    assert.equal(adminEmail, 'owner@example.invalid')
    assert.match(slug, /^jbr-[a-f0-9]{16}$/)
    fleetRows.push({slug,live:'active'})
    return {ok:true}
  }
}
const cli = {
  async identify(t) {
    if(stage==='expired') throw new OpenMausCliError('pairing')
    assert.ok(t === token)
    return 'test-connector-env-id'
  },
  async requireEngine() {
    if(stage==='check-engine') throw new OpenMausCliError('ai_setup')
    if(stage==='pair'||stage==='pair-again') assert.fail('Pairing cannot start any engine')
  },
  async listBots(){return bots},
  async apply({bots:[b]}) {
    assert.equal(stage,'build')
    assert.equal(b.computer, 'off')
    assert.equal(b.approval, 'ask')
    const row={...b, id:crypto.randomUUID(),section:b.team}
    bots.push(row)
    return row
  },
  async turn({botId,sendId,title,text}) {
    assert.ok(!issued.includes(sendId))
    issued.push(sendId)
    let reply
    if(title.includes('目标')) {
      assert.ok(text.includes(expectedGoal))
      reply=JSON.stringify(plan)
    }else if(stage==='build'){
      const bot=bots.find(b=>b.id===botId)
      const greeting='TEST · 我是 '+bot.name
      reply=bot.name==='Test1'?JSON.stringify({greeting,result:{
        kind:'checklist',title:'TEST · 首批采购核对',items:['核实规格','确认交货日期'],next_step:'请负责人核准草案'
      }}):greeting
    }else if(stage==='command'){
      assert.ok(text.includes('TEST command'))
      reply=JSON.stringify({reply:'TEST proposal',approval:{
        title:'TEST owner decision',kind:'quote',detail:'TEST terms',proposed_action:'Prepare a draft'
      }})
    }else{
      assert.equal(stage,'decision')
      reply='TEST feedback receipt'
    }
    return {state:'completed',reply,thread:crypto.randomUUID()}
  }
}
const connector = createConnector({
  fleetDomain:domain,workerId:'test-integration',kek:Buffer.from(key,'base64'),
  baseUrl:origin,apiToken:bearer,
}, {fleet,vault:{put:async()=>{}},clientFor:()=>cli})
const outcome=await connector.once()
assert.equal(outcome?.gate??outcome?.status,expected)
assert.equal(await connector.once(),null)
assert.equal(issued.length,stage==='build'?plan.agents.length+1:['command','decision'].includes(stage)?1:0)
process.stdout.write(JSON.stringify({bots}))
