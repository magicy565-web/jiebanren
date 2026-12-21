import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto'
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises'
import path from 'node:path'

export const isSessionToken=value=>typeof value==='string'&&/^omb_sess_[A-Za-z0-9_-]{43}$/.test(value)

function strictBase64(value, name, expectedLength) {
  if (typeof value !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error(`${name} must be valid base64.`)
  }
  const bytes = Buffer.from(value, 'base64')
  if (bytes.length !== expectedLength || bytes.toString('base64') !== value) throw new Error('Expected a canonical base64 value of the correct length.')
  return bytes
}

export function parseAesKey(value) {
  return strictBase64(value, 'JBR_OMB_TOKEN_KEK', 32)
}

export function decryptOmbEnvelope(envelope, {key, spaceId, runId}) {
  if (!envelope || envelope.version !== 1) throw new Error('Unsupported OpenMausBot token envelope.')
  const iv = strictBase64(envelope.iv_b64, 'token envelope IV', 12)
  const tag = strictBase64(envelope.tag_b64, 'token envelope tag', 16)
  const ciphertext = strictBase64(envelope.ciphertext_b64, 'token envelope ciphertext', 52)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAAD(Buffer.from(`jbr-omb-token:v1:${spaceId}:${runId}`, 'utf8'))
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  if (!isSessionToken(plain)) throw new Error('Decrypted OpenMausBot session has an invalid format.')
  return plain
}

function envelopeForLocalToken(token, {key, spaceId, runId}) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`jbr-omb-vault:v1:${spaceId}:${runId}`, 'utf8'))
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return JSON.stringify({
    version: 1,
    iv_b64: iv.toString('base64'),
    tag_b64: cipher.getAuthTag().toString('base64'),
    ciphertext_b64: encrypted.toString('base64'),
  })
}

function tokenFromLocalEnvelope(text, {key, spaceId, runId}) {
  let envelope
  try { envelope = JSON.parse(text) } catch { throw new Error('Stored OpenMausBot credential is corrupt.') }
  if (!envelope || envelope.version !== 1) throw new Error('Stored OpenMausBot credential version is unsupported.')
  const iv = strictBase64(envelope.iv_b64, 'vault IV', 12)
  const tag = strictBase64(envelope.tag_b64, 'vault tag', 16)
  const ciphertext = strictBase64(envelope.ciphertext_b64, 'vault ciphertext', 52)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAAD(Buffer.from(`jbr-omb-vault:v1:${spaceId}:${runId}`, 'utf8'))
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  if (!isSessionToken(plain)) throw new Error('Stored OpenMausBot credential has an invalid format.')
  return plain
}

function safeKeyPart(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(value)) throw new Error('Vault identifier is invalid.')
  return value
}

export class TokenVault {
  constructor({directory, key}) {
    if (!directory) throw new Error('JBR_PROVISIONER_DATA_DIR is required for persistent per-tenant credentials.')
    this.directory = path.resolve(directory)
    this.key = key
  }

  file(spaceId, runId) {
    return path.join(this.directory, `${safeKeyPart(spaceId)}-${safeKeyPart(runId)}.omb-token.enc`)
  }

  async put(token, {spaceId, runId}) {
    if (!isSessionToken(token)) throw new Error('OpenMausBot session required.')
    const target = this.file(spaceId, runId)
    await mkdir(this.directory, {recursive: true, mode: 0o700})
    const temporary = `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
    try {
      await writeFile(temporary, envelopeForLocalToken(token, {key: this.key, spaceId, runId}), {mode: 0o600, flag: 'wx'})
      await rename(temporary, target)
    } finally {
      await rm(temporary, {force: true}).catch(()=>{})
    }
    return target
  }

  async get({spaceId, runId}) {
    const text = await readFile(this.file(spaceId, runId), 'utf8')
    return tokenFromLocalEnvelope(text, {key: this.key, spaceId, runId})
  }

  async forget({spaceId, runId}) {
    await rm(this.file(spaceId, runId), {force: true})
  }
}
