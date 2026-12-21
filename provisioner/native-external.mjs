// External actions for the native Agent runtime.
// This adapter deliberately reuses the existing OpenMausBot CLI contract. It
// does not grant the bot tools or browser access, and it uses the same
// deterministic send id on every retry.
import {sendKey,validId} from './openmaus-cli.mjs'

const text=(value,max,required=true)=>{
  if(typeof value!=='string'||value.includes('\0')||[...value.trim()].length>max||
     (required&&!value.trim())||/(?:api[_-]?key|token|password|authorization|secret|credential|密钥|密码)\s*[:=：]\s*\S+/i.test(value))
    throw Error('invalid_external_input')
  return value.trim()
}

export function createOpenMausBotExternalAdapter({db,domain,clientFor,vault}={}) {
  if(!db||typeof clientFor!=='function'||!vault||typeof vault.get!=='function'||
     typeof domain!=='string'||!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain))
    throw Error('invalid_openmausbot_adapter')

  async function dispatch({input,scope,task}) {
    const message=text(input?.text,12000)
    const title=text(input?.title||'接班人批准的内部指令',160)
    const row=await db.prepare(`SELECT r.workspace_slug,r.id AS run_id,a.openmaus_bot_id
      FROM jbr_native_tasks n JOIN jbr_onboarding_runs r
        ON r.space_id=n.space_id AND r.id=n.run_id
      JOIN jbr_agents a ON a.space_id=n.space_id AND a.id=n.agent_id AND a.status='active'
      WHERE n.space_id=? AND n.id=? AND r.status='ready' AND r.needs_user_gate='' AND a.greeting<>''`).bind(
        scope.space_id,task.id).first()
    if(!row||!validId(row.openmaus_bot_id))throw Error('external_scope')
    const token=await vault.get({spaceId:scope.space_id,runId:row.run_id})
    const url='https://'+row.workspace_slug+'.'+domain
    const cli=clientFor(url)
    await cli.requireRestrictedProfile(row.openmaus_bot_id,token)
    const sendId=sendKey('native-external','openmausbot.dispatch',task.idempotencyKey)
    const result=await cli.turn({token,botId:row.openmaus_bot_id,sendId,text:message,title})
    if(result?.state!=='completed'||typeof result.reply!=='string'||!result.reply.trim())throw Error('external_receipt')
    return {
      kind:'openmausbot.dispatch',status:'completed',provider:'openmausbot',
      bot_id:row.openmaus_bot_id,thread_id:result.thread,send_id:sendId,
      reply:result.reply.trim().slice(0,5000),
    }
  }

  return Object.freeze({dispatch})
}
