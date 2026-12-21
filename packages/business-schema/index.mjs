/**
 * Canonical, serialisable contract for a Jiebanren Business App.
 *
 * This package deliberately has no React, Puck, A2UI or database dependency.
 * Editors and runtimes exchange this contract, so a published application can
 * be validated and replayed without loading editor functions or component code.
 */

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/
const JSON_POINTER = /^(?:|\/(?:[^~]|~[01])*)$/
const ACTION_EVENT = /^[A-Za-z][A-Za-z0-9._:-]{0,127}$/
const MAX_NODES = 500
const MAX_BINDINGS = 1000
const MAX_ACTIONS = 200
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export const BUSINESS_APP_SCHEMA_VERSION = 1
export const BUSINESS_APP_TYPE = 'BusinessApp'

export class BusinessAppSchemaError extends Error {
  constructor(message, path = '$', code = 'INVALID_BUSINESS_APP') {
    super(`${path}: ${message}`)
    this.name = 'BusinessAppSchemaError'
    this.path = path
    this.code = code
  }
}

function fail(message, path, code) {
  throw new BusinessAppSchemaError(message, path, code)
}

function record(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    fail('expected an object', path)
  return value
}

function text(value, path, { pattern, maximum = 256, required = true } = {}) {
  if (typeof value !== 'string' || value.length > maximum || value.includes('\0'))
    fail('expected a bounded string', path)
  if (required && !value.trim()) fail('must not be empty', path)
  if (pattern && !pattern.test(value)) fail('has an invalid format', path)
  return value
}

function integer(value, path, { minimum = 0, maximum = Number.MAX_SAFE_INTEGER } = {}) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum)
    fail('expected a bounded integer', path)
  return value
}

function jsonValue(value, path = '$', seen = new WeakSet()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('numbers must be finite', path)
    return
  }
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint')
    fail('must contain JSON values only', path, 'NON_SERIALISABLE_VALUE')
  if (typeof value !== 'object') fail('must contain JSON values only', path)
  if (seen.has(value)) fail('must not contain cycles', path, 'CYCLIC_VALUE')
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item, index) => jsonValue(item, `${path}[${index}]`, seen))
  } else {
    for (const [key, item] of Object.entries(value)) {
      if (RESERVED_KEYS.has(key)) fail('reserved object keys are not allowed', `${path}.${key}`)
      jsonValue(item, `${path}.${key}`, seen)
    }
  }
  seen.delete(value)
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value))
}

function normalizeAction(value, index) {
  const path = `$.actions[${index}]`
  if (typeof value === 'string') {
    const event = text(value, path, { pattern: ACTION_EVENT, maximum: 128 })
    return {
      id: event,
      event,
      apiOperation: event,
      authorization: { permissions: [] },
    }
  }
  const action = record(value, path)
  const id = text(action.id, `${path}.id`, { pattern: IDENTIFIER, maximum: 128 })
  const event = text(action.event, `${path}.event`, { pattern: ACTION_EVENT, maximum: 128 })
  const apiOperation = text(action.apiOperation, `${path}.apiOperation`, { pattern: IDENTIFIER, maximum: 128 })
  const authorization = record(action.authorization ?? {}, `${path}.authorization`)
  const permissions = authorization.permissions ?? []
  if (!Array.isArray(permissions) || permissions.length > 32)
    fail('permissions must be a bounded array', `${path}.authorization.permissions`)
  permissions.forEach((permission, permissionIndex) =>
    text(permission, `${path}.authorization.permissions[${permissionIndex}]`, { pattern: IDENTIFIER, maximum: 128 }),
  )
  if (action.nodeId !== undefined)
    text(action.nodeId, `${path}.nodeId`, { pattern: IDENTIFIER, maximum: 128 })
  if (action.prop !== undefined)
    text(action.prop, `${path}.prop`, { pattern: IDENTIFIER, maximum: 128 })
  if (action.context !== undefined) jsonValue(action.context, `${path}.context`)
  return {
    id,
    event,
    apiOperation,
    authorization: {
      ...authorization,
      permissions: [...permissions],
    },
    ...(action.nodeId === undefined ? {} : { nodeId: action.nodeId }),
    ...(action.prop === undefined ? {} : { prop: action.prop }),
    ...(action.context === undefined ? {} : { context: cloneJson(action.context) }),
  }
}

function normalizeBinding(value, index, nodeIds) {
  const path = `$.bindings[${index}]`
  const binding = record(value, path)
  const nodeId = text(binding.nodeId, `${path}.nodeId`, { pattern: IDENTIFIER, maximum: 128 })
  if (!nodeIds.has(nodeId)) fail('references an unknown node', `${path}.nodeId`, 'UNKNOWN_NODE')
  const prop = text(binding.prop, `${path}.prop`, { pattern: IDENTIFIER, maximum: 128 })
  const source = record(binding.source, `${path}.source`)
  const kind = text(source.kind, `${path}.source.kind`, { pattern: /^(jsonPointer|query)$/, maximum: 32 })
  if (kind === 'jsonPointer') {
    const pointer = text(source.path, `${path}.source.path`, { maximum: 1024 })
    if (!JSON_POINTER.test(pointer) || !pointer.startsWith('/'))
      fail('must be an absolute JSON Pointer', `${path}.source.path`)
    return { nodeId, prop, source: { kind, path: pointer }, mode: binding.mode === 'twoWay' ? 'twoWay' : 'read' }
  }
  const query = text(source.query, `${path}.source.query`, { maximum: 2048 })
  return { nodeId, prop, source: { kind, query }, mode: 'read' }
}

/**
 * Validate and normalize a BusinessApp. The returned value is a JSON clone,
 * so callers can safely persist it without retaining editor object references.
 */
export function validateBusinessApp(input) {
  jsonValue(input)
  const app = record(input, '$')
  if (app.type !== BUSINESS_APP_TYPE) fail(`type must be ${BUSINESS_APP_TYPE}`, '$.type')
  if (app.schemaVersion !== BUSINESS_APP_SCHEMA_VERSION)
    fail(`schemaVersion must be ${BUSINESS_APP_SCHEMA_VERSION}`, '$.schemaVersion')
  const businessId = text(app.businessId, '$.businessId', { pattern: IDENTIFIER, maximum: 128 })
  const version = integer(app.version, '$.version', { minimum: 1, maximum: 1_000_000 })
  if (!Array.isArray(app.nodes) || app.nodes.length < 1 || app.nodes.length > MAX_NODES)
    fail(`nodes must contain 1 to ${MAX_NODES} items`, '$.nodes')

  const ids = new Set()
  const nodes = app.nodes.map((value, index) => {
    const path = `$.nodes[${index}]`
    const node = record(value, path)
    const id = text(node.id, `${path}.id`, { pattern: IDENTIFIER, maximum: 128 })
    if (ids.has(id)) fail('node id must be unique', `${path}.id`, 'DUPLICATE_NODE')
    ids.add(id)
    const type = text(node.type, `${path}.type`, { pattern: IDENTIFIER, maximum: 128 })
    const props = record(node.props ?? {}, `${path}.props`)
    const slots = record(node.slots ?? {}, `${path}.slots`)
    const normalizedSlots = {}
    for (const [slot, children] of Object.entries(slots)) {
      text(slot, `${path}.slots.${slot}`, { pattern: IDENTIFIER, maximum: 128 })
      if (!Array.isArray(children) || children.length > MAX_NODES)
        fail('slot children must be a bounded array', `${path}.slots.${slot}`)
      normalizedSlots[slot] = children.map((child, childIndex) =>
        text(child, `${path}.slots.${slot}[${childIndex}]`, { pattern: IDENTIFIER, maximum: 128 }),
      )
    }
    return { id, type, props: cloneJson(props), ...(Object.keys(normalizedSlots).length ? { slots: normalizedSlots } : {}) }
  })
  const nodeIds = new Set(nodes.map(node => node.id))
  const rootId = text(app.rootId, '$.rootId', { pattern: IDENTIFIER, maximum: 128 })
  if (!nodeIds.has(rootId)) fail('rootId must reference a node', '$.rootId', 'UNKNOWN_NODE')
  for (const node of nodes) {
    for (const [slot, children] of Object.entries(node.slots ?? {})) {
      for (const child of children) if (!nodeIds.has(child)) fail('slot references an unknown node', `$.nodes.${node.id}.slots.${slot}`, 'UNKNOWN_NODE')
    }
  }

  const rawBindings = app.bindings ?? []
  if (!Array.isArray(rawBindings) || rawBindings.length > MAX_BINDINGS)
    fail(`bindings must contain at most ${MAX_BINDINGS} items`, '$.bindings')
  const bindings = rawBindings.map((value, index) => normalizeBinding(value, index, nodeIds))

  const rawActions = app.actions ?? []
  if (!Array.isArray(rawActions) || rawActions.length > MAX_ACTIONS)
    fail(`actions must contain at most ${MAX_ACTIONS} items`, '$.actions')
  const actions = rawActions.map(normalizeAction)
  const actionIds = new Set()
  for (const action of actions) {
    if (actionIds.has(action.id)) fail('action id must be unique', `$.actions.${action.id}`, 'DUPLICATE_ACTION')
    actionIds.add(action.id)
    if (action.nodeId && !nodeIds.has(action.nodeId)) fail('references an unknown node', `$.actions.${action.id}.nodeId`, 'UNKNOWN_NODE')
  }

  if (app.components !== undefined) {
    if (!Array.isArray(app.components)) fail('must be an array', '$.components')
    app.components.forEach((component, index) => text(component, `$.components[${index}]`, { pattern: IDENTIFIER, maximum: 128 }))
  }
  if (app.dataBindings !== undefined) record(app.dataBindings, '$.dataBindings')
  if (app.agent !== undefined) {
    const agent = record(app.agent, '$.agent')
    if (agent.spaceId !== undefined) text(agent.spaceId, '$.agent.spaceId', { pattern: IDENTIFIER, maximum: 128 })
    if (agent.permissions !== undefined) {
      if (!Array.isArray(agent.permissions) || agent.permissions.length > 64) fail('must be a bounded array', '$.agent.permissions')
      agent.permissions.forEach((permission, index) => text(permission, `$.agent.permissions[${index}]`, { pattern: IDENTIFIER, maximum: 128 }))
    }
  }
  if (app.editorSource !== undefined) record(app.editorSource, '$.editorSource')
  if (app.compiler !== undefined) record(app.compiler, '$.compiler')

  const components = [...new Set(nodes.map(node => node.type))]
  return {
    ...cloneJson(app),
    type: BUSINESS_APP_TYPE,
    schemaVersion: BUSINESS_APP_SCHEMA_VERSION,
    businessId,
    version,
    rootId,
    nodes,
    components,
    bindings,
    actions,
  }
}

export function isBusinessApp(value) {
  try {
    validateBusinessApp(value)
    return true
  } catch (error) {
    if (error instanceof BusinessAppSchemaError) return false
    throw error
  }
}
