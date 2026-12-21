// Optional contract test. Launches the installed CLI against an ephemeral
// HTTP fixture with a random test-only credential. No actual provider or Fleet.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {randomBytes,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import path from 'node:path'
import {OpenMausCli,sendKey} from './openmaus-cli.mjs'
import {plannerProfile} from './team-profile.mjs'

const cliPath=process.env.JBR_TEST_OMB_CLI
test('installed headless CLI speaks the expected contract against a private loopback HTTP fixture',
    {skip:!cliPath,timeout:120000},async t=>{
  const dir=await mkdtemp(path.join(import.meta.dirname,'.test-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const token='omb_sess_'+randomBytes(32).toString('base64url')
  const environmentId=randomUUID(),requests=[],failure=[]
  const instances=[{instanceId:'test',driverKind:'openai-compat',snapshot:{state:'available'},
    models:{default:'fixture',options:[{id:'fixture'}]}}]
  const modelSelection={instanceId:'test',model:'fixture'}
  const bots=[],sections=[],briefs=new Map(),outputs=new Map()
  const sendId=sendKey('test',randomUUID()),taskTitle='契约测试',input='取出回执',reply='本地协议校验'
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    const verb=req.method,key=verb+' '+url.pathname
    requests.push(key)
    const respond=(data,status=200)=>{
      res.writeHead(status,{'content-type':'application/json'})
      res.end(JSON.stringify(data))
    }
    try{
      if(req.headers.authorization!=='Bearer '+token)throw new Error('test_session_rejected')
      let raw=''
      for await(const chunk of req)raw+=chunk
      const data=raw?JSON.parse(raw):{}
      if(key==='GET /api/auth/session')return respond({kind:'session',scopes:['admin','client']})
      if(key==='GET /.well-known/openmausbot/environment')
        return respond({environmentId,version:'0.1.206',label:'Fixture',capabilities:{jobs:true}})
      if(key==='GET /api/health')return respond({app:'openmausbot'})
      if(key==='GET /api/paused')return respond({heldBots:[]})
      if(key==='GET /api/config')return respond({})
      if(key==='GET /api/instances')return respond({instances})
      if(key==='GET /api/bot-defaults')return respond({modelSelection})
      if(key==='GET /api/bots')return respond({bots,groups:[]})
      if(key==='GET /api/sidebar-sections')return respond({sections})
      if(key==='POST /api/sidebar-sections'){sections.push(data.name);return respond({ok:true})}
      if(key==='GET /api/section-context')return respond({text:briefs.get(url.searchParams.get('section'))||''})
      if(key==='PUT /api/section-context'){briefs.set(url.searchParams.get('section'),data.text);return respond({ok:true})}
      if(key==='POST /api/bots'){
        const bot={...data,id:randomUUID(),threadId:randomUUID(),modelSelection,tasks:[]}
        bots.push(bot)
        return respond({bot})
      }
      const [,category,id,action]=url.pathname.slice(1).split('/')
      if(category==='bots'){
        const bot=bots.find(b=>b.id===id)
        if(verb==='PATCH'&&!action){Object.assign(bot,data);return respond({bot})}
        if(verb==='GET'&&action==='skills')return respond({skills:[]})
        if(verb==='POST'&&action==='tasks'){
          assert.equal(data.sendId,sendId);assert.equal(data.title,taskTitle)
          const task={threadId:randomUUID(),title:taskTitle,creationKey:sendId}
          bot.tasks.push(task)
          return respond({task,bot})
        }
        if(verb==='POST'&&action==='messages'){
          assert.equal(data.sendId,sendId);assert.equal(data.text,input)
          const at=Date.now(),message={id:randomUUID(),kind:'text',role:'user',text:input,at}
          outputs.set(data.threadId,[message,{id:randomUUID(),role:'bot',kind:'text',text:reply,at:at+1}])
          return respond({message})
        }
      }
      if(category==='threads'&&verb==='GET'){
        if(action==='job')return respond({now:Date.now(),threadId:id,state:outputs.has(id)?'completed':'idle',
          version:outputs.has(id)?'second':'first',since:1,reason:'fixture',counts:{},nodes:[],needsInput:[]})
        if(action==='messages')return respond({messages:outputs.get(id),hasMore:false})
      }
      throw new Error('unexpected fixture path '+key)
    }catch(error){failure.push(error.message);return respond({error:'fixture refused'},400)}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const cli=new OpenMausCli({cliPath,url:'https://tenant.invalid',workDir:dir})
  // This is the injected, ephemeral test address. Production derives HTTPS
  // exclusively from the validated customer space id and the Fleet domain.
  cli.url='http://127.0.0.1:'+server.address().port
  try{
    assert.equal(await cli.identify(token),environmentId)
    assert.deepEqual(await cli.requireEngine(token),modelSelection)
    const profile=plannerProfile(randomUUID())
    const bot=await cli.apply(profile,token)
    assert.equal(bots.length,1)
    assert.equal(bots[0].approvalMode??'ask','ask')
    assert.deepEqual(bots[0].toolScope.allow,[])
    assert.equal(bots[0].browser,false)
    assert.equal(bots[0].computer,'off')
    assert.equal((await cli.apply(profile,token,{existingId:bot.id})).id,bot.id)
    assert.equal(bots.length,1)
    // Recovery may finish this run's interrupted bot PATCH. It must not use
    // the same path to overwrite the owner's new department brief.
    const team=profile.teams[0]
    briefs.set(team.name,'经营者自行调整的部门说明')
    await assert.rejects(cli.apply(profile,token),{code:'identity_conflict'})
    assert.equal(briefs.get(team.name),'经营者自行调整的部门说明')
    briefs.set(team.name,team.brief)
    delete bots[0].soul
    assert.equal((await cli.apply(profile,token)).id,bot.id)
    assert.equal(bots[0].soul,profile.bots[0].soul)
    assert.equal(bots.length,1)
    const result=await cli.turn({token,botId:bot.id,sendId,title:taskTitle,text:input})
    assert.equal(result.reply,reply)
    assert.equal(result.thread,bots[0].tasks[0].threadId)
    bots[0].approvalMode='full'
    await assert.rejects(cli.turn({token,botId:bot.id,sendId,title:taskTitle,text:input}),{code:'profile_scope'})
    assert.equal(bots[0].tasks.length,1)
    assert.deepEqual(failure,[])
  }catch(error){
    t.diagnostic('Recent fixture requests '+requests.slice(-12).join(', '))
    t.diagnostic('Fixture errors '+failure.join(', '))
    throw error
  }
})
