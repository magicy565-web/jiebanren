import {spawnSync} from 'node:child_process'

const args=process.argv.slice(2)
if(!args.length)throw new Error('Usage: node scripts/run-python.mjs <script> [args...]')

const candidates=process.platform==='win32'
  ? [['py',['-3',...args]],['python3',args],['python',args]]
  : [['python3',args],['python',args],['py',['-3',...args]]]
let last
for(const [command,commandArgs] of candidates){
  const result=spawnSync(command,commandArgs,{stdio:'inherit',windowsVerbatimArguments:false})
  if(result.error?.code==='ENOENT'){last=result.error;continue}
  if(result.error)throw result.error
  process.exitCode=result.status??1
  process.exit()
}
throw new Error(`Python 3 launcher not found${last?`: ${last.message}`:''}`)
