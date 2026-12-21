import path from 'node:path'
import {lstatSync,readFileSync} from 'node:fs'
import {parseAesKey} from './secrets.mjs'

function required(name, value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(name+' is required.')
  return value.trim()
}

function secretRequired(env,name) {
  const direct=env[name]
  const filename=env[name+'_FILE']
  if (direct!==undefined&&filename!==undefined) throw new Error('Set only '+name+' or '+name+'_FILE.')
  if (filename!==undefined) {
    if (typeof filename!=='string'||!path.isAbsolute(filename)) throw new Error(name+'_FILE must be an absolute path.')
    let info
    try { info=lstatSync(filename) } catch { throw new Error('Cannot read '+name+'_FILE.') }
    if (!info.isFile()||info.isSymbolicLink()||info.nlink!==1||
        process.platform==='linux'&&(info.mode&0o077)) throw new Error(name+'_FILE must be a private regular file.')
    try { return required(name,readFileSync(filename,'ascii')) } catch { throw new Error('Cannot read '+name+'_FILE.') }
  }
  return required(name,direct)
}

function readFleetDomain(value) {
  const domain=required('OMB_FLEET_DOMAIN',value).toLowerCase()
  if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) throw new Error('OMB_FLEET_DOMAIN must be a valid DNS name.')
  return domain
}

export function readConfig(env=process.env) {
  const baseUrl=required('JBR_PROVISIONER_URL',env.JBR_PROVISIONER_URL)
  let url
  try { url=new URL(baseUrl) } catch { throw new Error('JBR_PROVISIONER_URL is invalid.') }
  if(!['https:','http:'].includes(url.protocol)||url.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||
     url.username||url.password||url.pathname!=='/'||url.search||url.hash) throw new Error('JBR_PROVISIONER_URL must be an HTTPS origin outside loopback.')
  const token=secretRequired(env,'JBR_PROVISIONER_TOKEN')
  if(token.length<32) throw new Error('JBR_PROVISIONER_TOKEN is too short.')
  const fleetSocket=required('OMB_FLEET_SOCKET',env.OMB_FLEET_SOCKET)
  if(!path.isAbsolute(fleetSocket)) throw new Error('OMB_FLEET_SOCKET must be an absolute Unix socket path.')
  const cliPath=required('OMB_CLI_PATH',env.OMB_CLI_PATH)
  if(!path.isAbsolute(cliPath)) throw new Error('OMB_CLI_PATH must be an absolute path.')
  const workDir=required('JBR_PROVISIONER_DATA_DIR',env.JBR_PROVISIONER_DATA_DIR)
  if(!path.isAbsolute(workDir))throw new Error('JBR_PROVISIONER_DATA_DIR must be absolute.')
  const workerId=env.JBR_PROVISIONER_WORKER_ID?.trim()||'jbr-provisioner-'+process.pid
  if(!/^[A-Za-z0-9._-]{1,100}$/.test(workerId))throw new Error('Invalid worker ID.')
  const domain=readFleetDomain(env.OPENMAUSBOT_FLEET_DOMAIN??env.OMB_FLEET_DOMAIN)
  if(env.OMB_FLEET_DOMAIN&&readFleetDomain(env.OMB_FLEET_DOMAIN)!==domain)throw new Error('Configured Fleet domains differ.')
  return Object.freeze({
    baseUrl:url.origin,
    apiToken:token,
    fleetSocket,
    cliPath,
    dataDir:workDir,
    fleetDomain:domain,
    kek:parseAesKey(secretRequired(env,'JBR_OMB_TOKEN_KEK')),
    workerId,
    pollMs:Number.isInteger(Number(env.JBR_PROVISIONER_POLL_MS))?Math.min(30_000,Math.max(500,Number(env.JBR_PROVISIONER_POLL_MS))):2500,
    heartbeatMs:60_000,
    fleetTimeoutMs:15_000,
    workDir:path.join(workDir,'work'),
    vaultDir:path.join(workDir,'vault'),
  })
}
