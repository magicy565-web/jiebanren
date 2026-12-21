import {existsSync} from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'

const cliPath=process.env.JBR_TEST_OMB_CLI?.trim()||''
if(!path.isAbsolute(cliPath)||!existsSync(cliPath)){
  console.error('Set JBR_TEST_OMB_CLI to the absolute path of the installed openmausbot.js before running this test.')
  process.exitCode=2
}else{
  const env={...process.env,JBR_TEST_OMB_CLI:cliPath}
  const child=spawn(process.execPath,[
    '--test',
    'provisioner/cli-contract.test.mjs',
    'provisioner/local-instance.test.mjs',
    'worker/openmaus.integration.test.mjs',
  ],{stdio:'inherit',windowsHide:true,env})
  child.once('error',error=>{
    console.error('Could not start OpenMausBot integration tests:',error.message)
    process.exitCode=1
  })
  child.once('exit',(code,signal)=>{
    if(signal)process.exitCode=1
    else process.exitCode=code??1
  })
}
