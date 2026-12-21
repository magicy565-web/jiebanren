import http from 'node:http'

const allowed = new Set([
  'GET /health',
  'GET /workspaces?statusOnly=true',
  'POST /workspaces',
])

export class FleetAgentError extends Error {
  constructor(message, {status = 0, code = 'fleet_agent_error'} = {}) {
    super(message)
    this.name = 'FleetAgentError'
    this.status = status
    this.code = code
  }
}

export class FleetAgentClient {
  constructor({socketPath, timeoutMs = 15_000, request = http.request} = {}) {
    if (!socketPath || typeof socketPath !== 'string') {
      throw new TypeError('Fleet Agent Unix socket path is required.')
    }
    this.socketPath = socketPath
    this.timeoutMs = timeoutMs
    this.requestImpl = request
  }

  async request(method, path, body) {
    if (!allowed.has(method+' '+path)) {
      throw new FleetAgentError('Fleet Agent route is outside the connector allowlist.', {
        code: 'fleet_route_not_allowed',
      })
    }
    const content = body === undefined ? null : JSON.stringify(body)
    return new Promise((resolve, reject) => {
      let settled = false
      const finish = (fn, value) => {
        if (settled) return
        settled = true
        fn(value)
      }
      const req = this.requestImpl({
        socketPath: this.socketPath,
        path,
        method,
        headers: content === null ? {} : {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(content),
        },
        timeout: this.timeoutMs,
      }, response => {
        const chunks = []
        let bytes = 0
        response.on('data', chunk => {
          bytes += chunk.length
          if (bytes > 512 * 1024) {
            response.destroy(new Error('Fleet Agent response exceeded the size limit.'))
            return
          }
          chunks.push(chunk)
        })
        response.on('error', () => finish(reject, new FleetAgentError(
          'Fleet Agent response interrupted.', {status: response.statusCode || 0},
        )))
        response.on('end', () => {
          let parsed
          try {
            parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {
            return finish(reject, new FleetAgentError('Fleet Agent returned invalid JSON.', {
              status: response.statusCode || 0,
              code: 'fleet_invalid_response',
            }))
          }
          if (response.statusCode < 200 || response.statusCode >= 300) {
            return finish(reject, new FleetAgentError('Fleet Agent refused this request.', {
              status: response.statusCode || 0,
              code: 'fleet_rejected_request',
            }))
          }
          finish(resolve, parsed)
        })
      })
      req.on('timeout', () => req.destroy(new Error('Fleet Agent timed out.')))
      req.on('error', () => finish(reject, new FleetAgentError(
        'Cannot reach Fleet Agent.', {code: 'fleet_unreachable'},
      )))
      if (content !== null) req.write(content)
      req.end()
    })
  }

  health() {
    return this.request('GET', '/health')
  }

  listWorkspaces() {
    return this.request('GET', '/workspaces?statusOnly=true')
  }

  createWorkspace({slug, adminEmail}) {
    return this.request('POST', '/workspaces', {slug, admins:[adminEmail], members:[]})
  }
}

export function findWorkspace(response, slug) {
  if (!response || !Array.isArray(response.workspaces)) {
    throw new FleetAgentError('Fleet Agent workspace list has an invalid shape.', {
      code: 'fleet_invalid_workspace_list',
    })
  }
  return response.workspaces.find(workspace => workspace?.slug === slug) || null
}
