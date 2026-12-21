import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {createFastAiClient,FASTAI_BASE_URL,loadDialogueConfig,normalizeFastAiBaseUrl} from './fastai.mjs'
import {converse,startDialogueService} from './dialogue.mjs'

const apiKey='sk-test-'+('x'.repeat(32))
const serviceToken='jbr-test-'+('y'.repeat(32))
const model='gpt-6.1-sol'

test('FastAIToken client sends a bounded OpenAI-compatible request and parses only its answer',async()=>{
  const calls=[]
  const generate=createFastAiClient({apiKey,model,fetchImpl:async(url,options)=>{
    calls.push({url,options})
    return new Response(JSON.stringify({choices:[{message:{content:'{"reply":"先核对交期"}'},finish_reason:'stop'}]}),
      {status:200,headers:{'content-type':'application/json'}})
  }})
  const schema={type:'object',properties:{reply:{type:'string'}},required:['reply'],additionalProperties:false}
  const answer=await generate([{role:'user',content:'先核对交期'}],{schema,max:460,timeout:12000,temperature:0.25})
  assert.equal(answer,'{"reply":"先核对交期"}')
  assert.equal(calls.length,1)
  assert.equal(calls[0].url,FASTAI_BASE_URL+'/chat/completions')
  assert.equal(new URL(calls[0].url).origin,new URL(FASTAI_BASE_URL).origin)
  assert.equal(calls[0].options.method,'POST')
  assert.equal(calls[0].options.redirect,'error')
  assert.equal(calls[0].options.headers.authorization,'Bearer '+apiKey)
  assert.equal(calls[0].options.headers['content-type'],'application/json')
  assert.equal(calls[0].options.signal.aborted,false)
  const payload=JSON.parse(calls[0].options.body)
  assert.equal(payload.model,model)
  assert.equal(payload.stream,false)
  assert.equal(payload.max_tokens,460)
  assert.equal(payload.response_format,undefined)
  assert.match(payload.messages[0].content,/符合以下 JSON Schema/)
  assert.equal(payload.messages[0].content.includes(JSON.stringify(schema)),true)
  assert.equal(JSON.stringify(payload).includes(apiKey),false)
})

test('dialogue configuration reads private secret files and rejects public binding',async t=>{
  const root=process.env.JBR_TEST_TMP||tmpdir()
  await mkdir(root,{recursive:true})
  const directory=await mkdtemp(join(root,'jbr-fastai-'))
  t.after(()=>rm(directory,{recursive:true,force:true}))
  const tokenFile=join(directory,'dialogue_token'),keyFile=join(directory,'fastai_api_key')
  await writeFile(tokenFile,serviceToken+'\n',{encoding:'ascii',mode:0o600})
  await writeFile(keyFile,apiKey+'\n',{encoding:'ascii',mode:0o600})
  const config=await loadDialogueConfig({JBR_DIALOGUE_SERVICE_TOKEN_FILE:tokenFile,
    FASTAI_API_KEY_FILE:keyFile,FASTAI_MODEL:model,JBR_DIALOGUE_HOST:'127.0.0.1',JBR_DIALOGUE_PORT:'8071'})
  assert.equal(config.model,model)
  assert.equal(config.baseUrl,FASTAI_BASE_URL)
  assert.equal(config.host,'127.0.0.1')
  assert.equal(config.port,8071)
  assert.equal((await readFile(tokenFile,'ascii')).trim(),serviceToken)
  await assert.rejects(loadDialogueConfig({JBR_DIALOGUE_SERVICE_TOKEN:serviceToken,
    JBR_DIALOGUE_SERVICE_TOKEN_FILE:tokenFile,FASTAI_API_KEY_FILE:keyFile,FASTAI_MODEL:model}),/Set only/)
  await assert.rejects(loadDialogueConfig({JBR_DIALOGUE_SERVICE_TOKEN_FILE:tokenFile,
    FASTAI_API_KEY_FILE:keyFile,FASTAI_MODEL:model,JBR_DIALOGUE_HOST:'0.0.0.0'}),/127\.0\.0\.1/)
})

test('FastAIToken endpoint is allowlisted and accepts only supported v1 paths',()=>{
  assert.equal(normalizeFastAiBaseUrl(),FASTAI_BASE_URL)
  assert.equal(normalizeFastAiBaseUrl('https://api.fastaitoken.com/v1/'),'https://api.fastaitoken.com/v1')
  assert.equal(normalizeFastAiBaseUrl('https://fastaitoken.com/api/v1'),'https://fastaitoken.com/api/v1')
  for(const value of [
    'http://www.fastaitoken.com/v1',
    'https://evil.example/v1',
    'https://www.fastaitoken.com/v2',
    'https://www.fastaitoken.com/',
    'https://www.fastaitoken.com/v1?next=https://evil.example',
    'https://user:pass@www.fastaitoken.com/v1',
    'https://www.fastaitoken.com:444/v1',
  ])assert.throws(()=>normalizeFastAiBaseUrl(value),/FASTAI_BASE_URL/)
})

test('FastAIToken base URL is passed only from server configuration',async()=>{
  const calls=[]
  const baseUrl='https://api.fastaitoken.com/api/v1'
  const config=await loadDialogueConfig({
    JBR_DIALOGUE_SERVICE_TOKEN:serviceToken,FASTAI_API_KEY:apiKey,FASTAI_MODEL:model,FASTAI_BASE_URL:baseUrl,
  },{fetchImpl:globalThis.fetch})
  assert.equal(config.baseUrl,baseUrl)
  const generate=createFastAiClient({apiKey,model,baseUrl,fetchImpl:async(url,options)=>{
    calls.push({url,options})
    return new Response(JSON.stringify({choices:[{message:{content:'你好'} ,finish_reason:'stop'}]}),{status:200})
  }})
  assert.equal(await generate([{role:'user',content:'你好'}]),'你好')
  assert.equal(calls[0].url,baseUrl+'/chat/completions')
})

test('private dialogue service health check and authenticated greeting use FastAI client',async t=>{
  const calls=[]
  const generate=createFastAiClient({apiKey,model,fetchImpl:async(url,options)=>{
    calls.push({url,options})
    return new Response(JSON.stringify({choices:[{message:{content:'你好，最近想先聊什么？'},finish_reason:'stop'}]}),
      {status:200,headers:{'content-type':'application/json'}})
  }})
  const server=startDialogueService({token:serviceToken,model,generate,port:0})
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const base='http://127.0.0.1:'+server.address().port
  const health=await fetch(base+'/health')
  assert.equal(health.status,200)
  assert.deepEqual(await health.json(),{ok:true})
  const denied=await fetch(base+'/dialogue',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({messages:[{role:'user',content:'你好'}]})})
  assert.equal(denied.status,403)
  const response=await fetch(base+'/dialogue',{method:'POST',headers:{'content-type':'application/json',
    authorization:'Bearer '+serviceToken},body:JSON.stringify({messages:[{role:'user',content:'你好'}]})})
  assert.equal(response.status,200)
  const body=await response.json()
  assert.equal(body.reply,'你好，最近想先聊什么？')
  assert.equal(body.model,model)
  assert.equal(body.local,false)
  assert.equal(JSON.stringify(body).includes(apiKey),false)
  assert.equal(calls.length,1)
  assert.equal(calls[0].url,FASTAI_BASE_URL+'/chat/completions')
})

test('structured FastAIToken replies preserve strict suggestion and ready preview cards',async()=>{
  let seenSchema
  const value=await converse([{role:'user',content:'我想把智能灯卖到美国'}],{
    model,
    generate:async(_messages,{schema})=>{
      seenSchema=schema
      return JSON.stringify({
        reply:'可以先验证采购商需求，再决定首批供货方式。',
        ready:true,
        goal:'把智能灯卖到美国',
        suggestions:[{title:'先找采购商',prompt:'先从哪些渠道验证需求？'}],
        preview:[{name:'海外销售',task:'寻找并验证终端采购需求'}],
      })
    },
  })
  assert.equal(value.ready,true)
  assert.deepEqual(value.suggestions,[{title:'先找采购商',prompt:'先从哪些渠道验证需求？'}])
  assert.deepEqual(value.preview,[{name:'海外销售',task:'寻找并验证终端采购需求'}])
  assert.equal(seenSchema.properties.suggestions.maxItems,3)
  assert.equal(seenSchema.properties.preview.maxItems,3)
  assert.equal(seenSchema.properties.preview.items.properties.task.maxLength,200)
})

test('structured replies accept one JSON markdown fence but reject surrounding prose',async()=>{
  const value=await converse([{role:'user',content:'我想把智能灯卖到美国'}],{
    model,
    generate:async()=>[
      '```json',
      JSON.stringify({reply:'先验证采购商需求，再决定首批供货方式。',ready:true,goal:'把智能灯卖到美国'}),
      '```',
    ].join('\n'),
  })
  assert.equal(value.ready,true)
  assert.equal(value.goal,'我想把智能灯卖到美国')
  await assert.rejects(converse([{role:'user',content:'我想把智能灯卖到美国'}],{
    model,
    generate:async()=>`说明如下\n${JSON.stringify({reply:'不应通过',ready:true,goal:'把智能灯卖到美国'})}`,
  }),/Invalid model answer/)
})


test('structured dialogue rejects unknown or unsafe cards and premature preview',async()=>{
  const ask=value=>converse([{role:'user',content:'我想做跨境供货'}],{
    model,generate:async()=>JSON.stringify(value),
  })
  await assert.rejects(ask({
    reply:'可以。',
    ready:false,
    goal:'',
    suggestions:[{title:'链接',prompt:'[站点](https://example.com)'}],
  }),/Invalid cards/)
  await assert.rejects(ask({
    reply:'可以。',
    ready:false,
    goal:'',
    preview:[{name:'团队',task:'不应提前出现'}],
  }),/Preview before ready/)
  await assert.rejects(ask({
    reply:'可以。',
    ready:true,
    goal:'跨境供货',
    extra:'unknown',
  }),/Invalid model answer/)
})

test('FastAIToken errors and invalid responses do not expose credentials',async()=>{
  for(const apiKeyValue of ['', 'short', 'has whitespace '+apiKey])
    assert.throws(()=>createFastAiClient({apiKey:apiKeyValue,model}),/FASTAI_API_KEY/)
  assert.throws(()=>createFastAiClient({apiKey,model:'bad model'}),/FASTAI_MODEL/)
  const generate=createFastAiClient({apiKey,model,fetchImpl:async()=>new Response('private provider error '+apiKey,{status:401})})
  await assert.rejects(generate([{role:'user',content:'你好'}]),error=>{
    assert.match(error.message,/401/)
    assert.equal(error.message.includes(apiKey),false)
    return true
  })
  const malformed=createFastAiClient({apiKey,model,fetchImpl:async()=>new Response(JSON.stringify({choices:[]}),{status:200})})
  await assert.rejects(malformed([{role:'user',content:'你好'}]),/Invalid model answer/)
})
