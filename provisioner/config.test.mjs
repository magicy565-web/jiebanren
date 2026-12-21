import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {readConfig} from './config.mjs'

const base=dir=>({
  JBR_PROVISIONER_URL:'https://business.example.test',
  JBR_PROVISIONER_TOKEN:'p'.repeat(32),
  JBR_OMB_TOKEN_KEK:randomBytes(32).toString('base64'),
  OMB_FLEET_SOCKET:join(dir,'fleet.sock'),
  OMB_CLI_PATH:join(dir,'openmausbot.js'),
  JBR_PROVISIONER_DATA_DIR:join(dir,'data'),
  OMB_FLEET_DOMAIN:'fleet.example.test',
})

test('production secrets can be supplied by private files without exposing plaintext in config',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'jbr-config-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const tokenFile=join(dir,'provisioner-token'),kekFile=join(dir,'omb-kek')
  const token='p'.repeat(48),kek=randomBytes(32).toString('base64')
  await writeFile(tokenFile,token+'\n',{mode:0o600})
  await writeFile(kekFile,kek+'\n',{mode:0o600})
  const env=base(dir)
  delete env.JBR_PROVISIONER_TOKEN
  delete env.JBR_OMB_TOKEN_KEK
  env.JBR_PROVISIONER_TOKEN_FILE=tokenFile
  env.JBR_OMB_TOKEN_KEK_FILE=kekFile
  const config=readConfig(env)
  assert.equal(config.apiToken,token)
  assert.equal(config.kek.toString('base64'),kek)
})

test('direct and file forms cannot be configured together',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'jbr-config-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const env=base(dir)
  env.JBR_PROVISIONER_TOKEN_FILE=join(dir,'token')
  assert.throws(()=>readConfig(env),/Set only JBR_PROVISIONER_TOKEN/)
})
