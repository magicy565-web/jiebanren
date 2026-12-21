import {setTimeout as wait} from 'node:timers/promises'

export class PlatformApiError extends Error {
  constructor(message, {status=0,code='platform_api_error'}={}) {
    super(message)
    this.name='PlatformApiError'
    this.status=status
    this.code=code
  }
}

const eventTypes=new Set([
  'workspace_started','workspace_ready','plan_generated','department_added',
  'agent_added','agent_greeting','provider_required','team_ready','command_started',
  'command_reply','planner_configured','tenant_paired','approval_requested','step_failed',
])

export class PlatformApi {
  constructor({baseUrl,token,fetchImpl=fetch,timeoutMs=15000,sleep=wait}) {
    const url=new URL(baseUrl)
    if(!['https:','http:'].includes(url.protocol)||url.protocol==='http:'&&
      !['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||
      url.pathname!=='/'||url.search||url.hash)throw new TypeError('Expected platform HTTPS origin.')
    if(!token||!/^[!-~]{32,512}$/.test(token))throw new TypeError('Expected a provisioner access token.')
    this.baseUrl=url.origin
    this.token=token
    this.fetch=fetchImpl
    this.timeoutMs=timeoutMs
    this.sleep=sleep
  }

  async post(path,body) {
    if(!/^\/api\/provisioner\/(?:claim|jobs\/[a-f0-9-]{36}\/(?:events|complete|heartbeat))$/.test(path))
      throw new PlatformApiError('Invalid control-plane path.')
    const raw=JSON.stringify(body)
    const claim=path.endsWith('/claim')
    for(let i=0;;i++){
      try{
        const response=await this.fetch(new URL(path,this.baseUrl),{
          method:'POST',redirect:'error',signal:AbortSignal.timeout(this.timeoutMs),
          headers:{authorization:'Bearer '+this.token,'content-type':'application/json',accept:'application/json'},body:raw,
        })
        if(!response.ok)throw new PlatformApiError('Platform refused request.',{status:response.status})
        const data=await response.json()
        if(claim?!Object.hasOwn(data,'job'):data?.ok!==true)
          throw new PlatformApiError('Unexpected platform receipt.',{status:response.status})
        return data
      }catch(error){
        const err=error instanceof PlatformApiError?error:new PlatformApiError('Cannot reach platform.')
        // A claim consumes a fresh lease. Let a new poll recover ambiguous claims.
        // Event keys and identical completion payloads make their retries safe.
        if(claim||i>=2||(err.status>0&&err.status<500&&err.status!==429))throw err
        await this.sleep(500*2**i)
      }
    }
  }

  claim(workerId){return this.post('/api/provisioner/claim',{worker_id:workerId})}
  heartbeat(job){return this.post('/api/provisioner/jobs/'+job.id+'/heartbeat',{lease_token:job.lease_token})}
  event(job,{eventKey,type,title,detail='',payload={}}) {
    if(!eventTypes.has(type)||!/^[a-zA-Z0-9._:-]{8,160}$/.test(eventKey))
      throw new TypeError('Invalid event type or key.')
    return this.post('/api/provisioner/jobs/'+job.id+'/events',{
      lease_token:job.lease_token,event_key:eventKey,type,title:[...title].slice(0,160).join(''),detail:[...detail].slice(0,1000).join(''),payload,
    })
  }
  complete(job,{status,workspaceSlug,workspaceUrl,error,gate,result}) {
    if(!['ready','needs_user','failed'].includes(status))throw new TypeError('Invalid completion status.')
    const body={lease_token:job.lease_token,status}
    if(workspaceSlug)body.workspace_slug=workspaceSlug
    if(workspaceUrl)body.workspace_url=workspaceUrl
    if(error)body.error=[...error].slice(0,1000).join('')
    if(gate)body.needs_user_gate=gate
    if(result)body.result=result
    return this.post('/api/provisioner/jobs/'+job.id+'/complete',body)
  }
}
