import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,rm,readdir,symlink,unlink} from 'node:fs/promises'
import {join} from 'node:path'
import {startLocalInstance} from './local-instance.mjs'

const cliPath=process.env.JBR_TEST_OMB_CLI
const win=process.platform==='win32'
const run=win&&!!cliPath
const settings={cliPath,slug:'jbr-4a2b05fa1284e301',modelUrl:'http://127.0.0.1:49871/v1',model:'qwen2.5-1.5b-instruct-q4_k_m'}
async function root(t){
  const directory=await mkdtemp(join(import.meta.dirname,'.local-test-'))
  t.after(()=>rm(directory,{recursive:true,force:true,maxRetries:6}))
  return directory
}
test('local adapter rejects ambiguous workspaces, model paths and non-loopback URLs', {skip:!win},async t=>{
  const directory=await root(t)
  for(const change of [{slug:'../some-slug'},{slug:'jbr-Aa23234512932713'},{directory:'relative'},
    {modelUrl:'https://remote.invalid/v1'},{modelUrl:'http://localhost:9000/v1'},{modelUrl:'http://127.0.0.1:65536/v1'},
    {modelUrl:'http://127.0.0.1:9000/v1?redirect=1'},{model:'not a model'},{model:'https://remote.invalid/path'}]){
    await assert.rejects(startLocalInstance({...settings,cliPath:join(directory,'openmausbot.js'),directory,...change}),/Invalid|directory|gateway/)
  }
  assert.deepEqual(await readdir(directory),[])
})
test('local adapter refuses existing folders with no matching marker', {skip:!run},async t=>{
  const directory=await root(t)
  const home=join(directory,settings.slug)
  await mkdir(home)
  const file=join(home,'config.json')
  await writeFile(file,'keep me')
  await assert.rejects(startLocalInstance({...settings,directory}))
  assert.equal(await readFile(file,'utf8'),'keep me')
  assert.deepEqual(await readdir(home),['config.json'])
})
test('installed local runtime issues a grant, pairs via real CLI and preserves identity across restarts without inference',
  {skip:!run,timeout:140000},async t=>{
    const directory=await root(t)
    const logical='https://'+settings.slug+'.local.invalid'
    const options={...settings,directory}
    let instance=await startLocalInstance(options)
    const {url,identity}=instance
    let token
    try{
      assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/)
      assert.throws(()=>instance.clientFor('https://jbr-0000000000000000.local.invalid'))
      await assert.rejects(startLocalInstance(options))
      const code=await instance.grant()
      const response=await instance.pair({method:'POST',body:JSON.stringify({code:code.replace(/-/g,''),attemptId:randomUUID(),label:'Local contract'})})
      assert.equal(response.status,200)
      token=(await response.json()).token
      assert.equal(await instance.clientFor(logical).identify(token),identity)
      const replay=await instance.pair({method:'POST',body:JSON.stringify({code:code.replace(/-/g,''),attemptId:randomUUID()})})
      assert.equal(replay.ok,false)
    }finally{await instance.stop()}
    await assert.rejects(instance.grant())
    await assert.rejects(fetch(url+'/api/health',{signal:AbortSignal.timeout(2000)}))
    instance=await startLocalInstance({...options,modelUrl:'http://127.0.0.1:49872/v1'})
    try{
      assert.equal(instance.identity,identity)
      assert.equal(await instance.clientFor(logical).identify(token),identity)
      const config=JSON.parse(await readFile(join(directory,settings.slug,'config.json'),'utf8'))
      assert.equal(config.openaiCompat.url,'http://127.0.0.1:49872/v1')
    }finally{await instance.stop()}
    const external=await root(t)
    const linked=join(directory,settings.slug,'reject-outside')
    await symlink(external,linked,'junction')
    try {await assert.rejects(startLocalInstance(options),/External links/)}
    finally {await unlink(linked)}
    assert.deepEqual(await readdir(external),[])
    await writeFile(join(directory,settings.slug,'environment-id'),randomUUID())
    await assert.rejects(startLocalInstance(options),/identity changed/)
})
