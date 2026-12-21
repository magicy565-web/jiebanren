/**
 * Minimal Business App Runtime boundary.
 *
 * The runtime resolves JSON-pointer data for rendering and dispatches declared
 * actions to server-side handlers. It never accepts a handler, tenant or
 * credential from component props. Production handlers can delegate to the
 * existing Business API or Native Agent gateway.
 */

import { BusinessAppSchemaError, validateBusinessApp } from '../business-schema/index.mjs'
import { BusinessAppCompileError, compileBusinessAppToA2UI } from '../business-compiler/index.mjs'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,159}$/
const RESERVED = new Set(['__proto__', 'constructor', 'prototype'])

export class BusinessRuntimeError extends Error {
  constructor(message, code = 'BUSINESS_RUNTIME_ERROR') {
    super(message)
    this.name = 'BusinessRuntimeError'
    this.code = code
  }
}

function jsonSafe(value, path = '$', seen = new WeakSet()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new BusinessRuntimeError(`${path} must be finite`, 'INVALID_RESULT')
    return
  }
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint')
    throw new BusinessRuntimeError(`${path} must contain JSON values only`, 'INVALID_RESULT')
  if (typeof value !== 'object') throw new BusinessRuntimeError(`${path} must contain JSON values only`, 'INVALID_RESULT')
  if (seen.has(value)) throw new BusinessRuntimeError(`${path} must not contain cycles`, 'INVALID_RESULT')
  seen.add(value)
  if (Array.isArray(value)) value.forEach((item, index) => jsonSafe(item, `${path}[${index}]`, seen))
  else Object.entries(value).forEach(([key, item]) => {
    if (RESERVED.has(key)) throw new BusinessRuntimeError(`${path}.${key} is reserved`, 'INVALID_RESULT')
    jsonSafe(item, `${path}.${key}`, seen)
  })
  seen.delete(value)
}

function clone(value) {
  jsonSafe(value)
  return JSON.parse(JSON.stringify(value))
}

function pointerValue(root, pointer) {
  if (pointer === '' || pointer === '/') return root
  if (typeof pointer !== 'string' || !pointer.startsWith('/'))
    throw new BusinessRuntimeError('data binding must use an absolute JSON Pointer', 'INVALID_BINDING')
  let value = root
  for (const raw of pointer.slice(1).split('/')) {
    const key = raw.replaceAll('~1', '/').replaceAll('~0', '~')
    if (value === null || value === undefined || !Object.prototype.hasOwnProperty.call(Object(value), key)) return undefined
    value = value[key]
  }
  return value
}

function resolve(value, dataModel) {
  if (Array.isArray(value)) return value.map(item => resolve(item, dataModel))
  if (!value || typeof value !== 'object') return value
  if (typeof value['@path'] === 'string') return resolve(pointerValue(dataModel, value['@path']), dataModel)
  if (typeof value.$binding === 'string') return resolve(pointerValue(dataModel, value.$binding), dataModel)
  const result = {}
  for (const [key, item] of Object.entries(value)) result[key] = resolve(item, dataModel)
  return result
}

function requireKey(value) {
  if (typeof value !== 'string' || !KEY.test(value)) throw new BusinessRuntimeError('idempotencyKey is required', 'MISSING_IDEMPOTENCY_KEY')
  return value
}

/**
 * Create an isolated runtime for one validated app and one server-side scope.
 * `actionHandlers` is supplied by the trusted server and is never serialized.
 */
export function createBusinessRuntime({
  app: input,
  subject = {},
  permissions = [],
  dataModel = {},
  actionHandlers = {},
} = {}) {
  let app
  try {
    app = validateBusinessApp(input)
  } catch (error) {
    if (error instanceof BusinessAppSchemaError) throw new BusinessRuntimeError(error.message, error.code)
    throw error
  }
  if (!subject || typeof subject !== 'object' || Array.isArray(subject)) throw new BusinessRuntimeError('subject must be an object', 'INVALID_SCOPE')
  jsonSafe(subject)
  jsonSafe(dataModel)
  if (!Array.isArray(permissions)) throw new BusinessRuntimeError('permissions must be an array', 'INVALID_SCOPE')
  const granted = new Set(permissions)
  const handlers = new Map(Object.entries(actionHandlers))
  // Idempotency is scoped to the declared action. A caller may legitimately
  // reuse a key for a different action endpoint, but never for a second
  // execution of this action.
  const executions = new Map()

  function render(nextDataModel = dataModel, options = {}) {
    jsonSafe(nextDataModel)
    try {
      return compileBusinessAppToA2UI(app, {
        dataModel: nextDataModel,
        catalogId: options.catalogId,
        surfaceId: options.surfaceId,
        registry: options.registry,
      })
    } catch (error) {
      if (error instanceof BusinessAppCompileError) throw new BusinessRuntimeError(error.message, error.code)
      throw error
    }
  }

  async function dispatch(actionId, { context = {}, idempotencyKey } = {}) {
    const action = app.actions.find(item => item.id === actionId)
    if (!action) throw new BusinessRuntimeError(`unknown action ${actionId}`, 'UNKNOWN_ACTION')
    if (action.authorization?.ownerOnly && subject.role !== 'owner') {
      throw new BusinessRuntimeError('this action requires the business owner', 'FORBIDDEN_ACTION')
    }
    const required = action.authorization?.permissions ?? []
    const missing = required.find(permission => !granted.has(permission))
    if (missing) throw new BusinessRuntimeError(`permission ${missing} is required`, 'FORBIDDEN_ACTION')
    const key = requireKey(idempotencyKey)
    const executionKey = JSON.stringify([actionId, key])
    const previous = executions.get(executionKey)
    if (previous) return { ...(await previous), reused: true }
    if (!context || typeof context !== 'object' || Array.isArray(context)) throw new BusinessRuntimeError('context must be an object', 'INVALID_CONTEXT')
    jsonSafe(context)
    const handler = handlers.get(action.apiOperation)
    if (typeof handler !== 'function') throw new BusinessRuntimeError(`no handler for ${action.apiOperation}`, 'HANDLER_UNAVAILABLE')
    const baseContext = resolve(action.context ?? {}, dataModel)
    const inputContext = resolve(context, dataModel)
    const execution = Promise.resolve(handler({
      action: clone(action),
      context: { ...baseContext, ...inputContext },
      subject: clone(subject),
      idempotencyKey: key,
    })).then(result => {
      jsonSafe(result, '$.handlerResult')
      return { status: 'completed', result: clone(result), actionId, idempotencyKey: key }
    })
    executions.set(executionKey, execution)
    try {
      return { ...(await execution), reused: false }
    } catch (error) {
      executions.delete(executionKey)
      throw error
    }
  }

  return {
    app,
    subject: clone(subject),
    render,
    dispatch,
  }
}
