/**
 * Puck <-> BusinessApp <-> A2UI conversion.
 *
 * Puck remains an editor format and A2UI remains a renderer protocol. The
 * BusinessApp document in between is the stable, executable contract that we
 * own. This adapter intentionally performs no React rendering and no business
 * API calls.
 */

import {
  BUSINESS_APP_SCHEMA_VERSION,
  BusinessAppSchemaError,
  validateBusinessApp,
} from '../business-schema/index.mjs'
import { BUSINESS_COMPONENT_CONTRACTS } from '../component-registry/index.mjs'

export const A2UI_VERSION = '1.0'
export const DEFAULT_CATALOG_ID = 'https://jiebanren.ai/a2ui/business/v1/catalog'

export class BusinessAppCompileError extends Error {
  constructor(message, path = '$', code = 'BUSINESS_APP_COMPILE_ERROR') {
    super(`${path}: ${message}`)
    this.name = 'BusinessAppCompileError'
    this.path = path
    this.code = code
  }
}

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/
const JSON_POINTER = /^\/(?:[^~]|~[01])*$/

/**
 * Component names are catalog names, not React component implementations.
 * slotMap maps a Puck slot field to an A2UI adjacency-list property.
 */
export const DEFAULT_COMPONENT_REGISTRY = Object.freeze({
  Root: { a2uiType: 'Column', slotMap: { children: 'children' } },
  Column: { a2uiType: 'Column', slotMap: { children: 'children' } },
  Row: { a2uiType: 'Row', slotMap: { children: 'children' } },
  Card: { a2uiType: 'Card', slotMap: { child: 'child' } },
  ProductGallery: BUSINESS_COMPONENT_CONTRACTS.ProductGallery,
  SpecificationSelector: { a2uiType: 'Business.SpecificationSelector', slotMap: {} },
  LiveInventory: BUSINESS_COMPONENT_CONTRACTS.LiveInventory,
  QuoteBuilder: BUSINESS_COMPONENT_CONTRACTS.QuoteBuilder,
  SampleRequest: { a2uiType: 'Business.SampleRequest', slotMap: {} },
  DistributorApplication: { a2uiType: 'Business.DistributorApplication', slotMap: {} },
  MarketMap: { a2uiType: 'Business.MarketMap', slotMap: {} },
  OEMDesigner: { a2uiType: 'Business.OEMDesigner', slotMap: {} },
  BusinessAgent: { a2uiType: 'Business.BusinessAgent', slotMap: {} },
  RFQMatcher: { a2uiType: 'Business.RFQMatcher', slotMap: {} },
})

const copy = value => JSON.parse(JSON.stringify(value))
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value)
const isPuckComponent = value =>
  isRecord(value) && typeof value.type === 'string' && isRecord(value.props) && typeof value.props.id === 'string'

function fail(message, path, code) {
  throw new BusinessAppCompileError(message, path, code)
}

function boundedIdentifier(value, path) {
  if (typeof value !== 'string' || !IDENTIFIER.test(value)) fail('expected a stable identifier', path)
  return value
}

function jsonValue(value, path = '$', seen = new WeakSet()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('numbers must be finite', path)
    return
  }
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint')
    fail('only JSON values may cross the editor boundary', path, 'NON_SERIALISABLE_VALUE')
  if (typeof value !== 'object') fail('only JSON values may cross the editor boundary', path)
  if (seen.has(value)) fail('cyclic editor data is not supported', path, 'CYCLIC_VALUE')
  seen.add(value)
  if (Array.isArray(value)) value.forEach((item, index) => jsonValue(item, `${path}[${index}]`, seen))
  else Object.entries(value).forEach(([key, item]) => jsonValue(item, `${path}.${key}`, seen))
  seen.delete(value)
}

function registryEntry(registry, type, path, allowUnknown) {
  const entry = registry[type]
  if (entry) return { ...entry, slotMap: { ...(entry.slotMap ?? {}) } }
  if (!allowUnknown) fail(`component ${type} is not registered`, `${path}.type`, 'UNKNOWN_COMPONENT')
  return { a2uiType: 'Business.Unknown', slotMap: {}, unknown: true }
}

function bindingMarker(value) {
  if (!isRecord(value)) return null
  if (typeof value.$binding === 'string') return { path: value.$binding, mode: value.mode === 'twoWay' ? 'twoWay' : 'read' }
  if (typeof value['@path'] === 'string') return { path: value['@path'], mode: 'read' }
  if (typeof value.$query === 'string') return { query: value.$query, mode: 'read' }
  return null
}

function actionMarker(value) {
  if (!isRecord(value) || typeof value.$action !== 'string') return null
  return {
    event: value.$action,
    apiOperation: typeof value.apiOperation === 'string' ? value.apiOperation : undefined,
    permissions: Array.isArray(value.permissions) ? value.permissions : [],
    context: value.context === undefined ? {} : value.context,
  }
}

function mapContext(value, transform) {
  if (Array.isArray(value)) return value.map(item => mapContext(item, transform))
  if (!isRecord(value)) return value
  const marker = bindingMarker(value)
  if (marker) return transform(marker)
  const result = {}
  for (const [key, item] of Object.entries(value)) result[key] = mapContext(item, transform)
  return result
}

function makeA2UIBinding(marker, path) {
  if (marker.query) fail('query bindings need a runtime resolver and cannot be emitted as A2UI @path', path, 'UNSUPPORTED_BINDING')
  if (!JSON_POINTER.test(marker.path) || !marker.path.startsWith('/'))
    fail('bindings must use an absolute JSON Pointer', path, 'INVALID_BINDING')
  return { '@path': marker.path }
}

function makeAction(marker, path) {
  if (!/^[A-Za-z][A-Za-z0-9._:-]{0,127}$/.test(marker.event)) fail('action event has an invalid format', path, 'INVALID_ACTION')
  jsonValue(marker.context, `${path}.context`)
  return {
    event: {
      name: marker.event,
      context: mapContext(marker.context, value => makeA2UIBinding(value, `${path}.context`)),
    },
  }
}

function slotChildren(entry, slot, children, path) {
  const target = entry.slotMap?.[slot] ?? slot
  if (target === 'child') {
    if (children.length > 1) fail('single-child A2UI slots cannot contain multiple children', path, 'INVALID_SLOT')
    return children[0] ?? null
  }
  return children
}

function reverseSlotMap(entry) {
  const reverse = {}
  for (const [source, target] of Object.entries(entry.slotMap ?? {})) reverse[target] = source
  return reverse
}

function compileNodeToA2UI(node, app, registry, path, allowUnknown = false) {
  const entry = registryEntry(registry, node.type, path, allowUnknown)
  const component = { id: node.id, component: entry.a2uiType }
  const nodeBindings = new Map(
    app.bindings.filter(binding => binding.nodeId === node.id).map(binding => [binding.prop, binding]),
  )
  for (const [key, value] of Object.entries(node.props ?? {})) {
    const marker = bindingMarker(value)
    if (marker) component[key] = makeA2UIBinding(marker, `${path}.props.${key}`)
    else if (actionMarker(value)) component[key] = makeAction(actionMarker(value), `${path}.props.${key}`)
    else {
      const binding = nodeBindings.get(key)
      if (binding) {
        if (binding.source.kind !== 'jsonPointer') fail('query bindings need a runtime resolver', `${path}.props.${key}`, 'UNSUPPORTED_BINDING')
        component[key] = makeA2UIBinding({ path: binding.source.path }, `${path}.props.${key}`)
      } else component[key] = copy(value)
    }
  }
  for (const binding of nodeBindings.values()) {
    if (!Object.prototype.hasOwnProperty.call(node.props ?? {}, binding.prop))
      component[binding.prop] = binding.source.kind === 'jsonPointer'
        ? makeA2UIBinding({ path: binding.source.path }, `${path}.bindings.${binding.prop}`)
        : fail('query bindings need a runtime resolver', `${path}.bindings.${binding.prop}`, 'UNSUPPORTED_BINDING')
  }
  for (const [slot, children] of Object.entries(node.slots ?? {})) {
    const refs = children.map(child => boundedIdentifier(child, `${path}.slots.${slot}`))
    component[entry.slotMap?.[slot] ?? slot] = slotChildren(entry, slot, refs, `${path}.slots.${slot}`)
  }
  return component
}

function normalizePuckRoot(root, path) {
  if (root === undefined) return { props: {} }
  if (!isRecord(root)) fail('root must be an object', path)
  const props = root.props ?? {}
  if (!isRecord(props)) fail('root.props must be an object', `${path}.props`)
  jsonValue(props, `${path}.props`)
  return { props: copy(props) }
}

/** Compile a Puck Data object into our canonical BusinessApp and A2UI. */
export function compilePuckData({
  puckData,
  businessId,
  version = 1,
  registry = DEFAULT_COMPONENT_REGISTRY,
  catalogId = DEFAULT_CATALOG_ID,
  surfaceId = `business-app-${businessId}`,
  dataModel = {},
  agent,
  allowUnknown = false,
}) {
  if (!isRecord(puckData)) fail('puckData must be an object', '$.puckData')
  jsonValue(puckData, '$.puckData')
  if (!Array.isArray(puckData.content)) fail('content must be an array', '$.puckData.content')
  const nodes = new Map()
  const bindings = []
  const actions = []
  const visiting = new Set()

  function visit(raw, path) {
    if (!isPuckComponent(raw)) fail('expected a Puck component with props.id', path, 'INVALID_PUCK_COMPONENT')
    const type = raw.type
    const props = raw.props
    const id = boundedIdentifier(props.id, `${path}.props.id`)
    const existing = nodes.get(id)
    if (existing) {
      if (existing.type !== type) fail('the same id cannot represent two component types', `${path}.props.id`, 'DUPLICATE_NODE')
      return id
    }
    if (visiting.has(id)) fail('nested component graph contains a cycle', path, 'CYCLIC_COMPONENT_GRAPH')
    const entry = registryEntry(registry, type, path, allowUnknown)
    visiting.add(id)
    const node = { id, type, props: {}, slots: {} }
    nodes.set(id, node)
    for (const [key, value] of Object.entries(props)) {
      if (key === 'id') continue
      const slotCandidate = Array.isArray(value)
        ? value.length === 0 ? Object.prototype.hasOwnProperty.call(entry.slotMap ?? {}, key) : value.every(isPuckComponent)
        : isPuckComponent(value)
      if (slotCandidate) {
        const children = (Array.isArray(value) ? value : [value]).map((child, index) => visit(child, `${path}.props.${key}[${index}]`))
        node.slots[key] = children
        continue
      }
      const binding = bindingMarker(value)
      const action = actionMarker(value)
      if (binding) {
        if (binding.query) bindings.push({ nodeId: id, prop: key, source: { kind: 'query', query: binding.query }, mode: 'read' })
        else bindings.push({ nodeId: id, prop: key, source: { kind: 'jsonPointer', path: binding.path }, mode: binding.mode })
        node.props[key] = copy(value)
      } else if (action) {
        const actionContract = entry.actions?.find(item => item.event === action.event)
        const actionId = `${id}:${action.event}`
        actions.push({
          id: actionId,
          event: action.event,
          apiOperation: action.apiOperation ?? actionContract?.apiOperation ?? action.event,
          authorization: {
            permissions: [...(action.permissions?.length ? action.permissions : (actionContract?.permissions ?? []))],
            ...(actionContract?.ownerOnly ? { ownerOnly: true } : {}),
          },
          nodeId: id,
          prop: key,
          context: copy(action.context),
        })
        node.props[key] = copy(value)
      } else node.props[key] = copy(value)
    }
    if (!Object.keys(node.slots).length) delete node.slots
    visiting.delete(id)
    return id
  }

  const contentIds = puckData.content.map((item, index) => visit(item, `$.puckData.content[${index}]`))
  const rootData = normalizePuckRoot(puckData.root, '$.puckData.root')
  const root = { id: 'root', type: 'Root', props: rootData.props, slots: { children: contentIds } }
  if (nodes.has('root')) fail('Puck content cannot use the reserved root id', '$.puckData.content', 'RESERVED_NODE_ID')
  nodes.set('root', root)

  for (const [zoneKey, children] of Object.entries(puckData.zones ?? {})) {
    if (!Array.isArray(children)) fail('zone contents must be arrays', `$.puckData.zones.${zoneKey}`)
    const separator = zoneKey.lastIndexOf(':')
    if (separator < 1) fail('zone keys must use componentId:slotName', `$.puckData.zones.${zoneKey}`, 'INVALID_ZONE')
    const parentId = zoneKey.slice(0, separator)
    const slot = zoneKey.slice(separator + 1)
    const parent = nodes.get(parentId)
    if (!parent) fail('zone references an unknown component', `$.puckData.zones.${zoneKey}`, 'UNKNOWN_NODE')
    const zoneChildren = children.map((item, index) => visit(item, `$.puckData.zones.${zoneKey}[${index}]`))
    parent.slots ??= {}
    parent.slots[slot] = [...(parent.slots[slot] ?? []), ...zoneChildren]
  }

  const app = validateBusinessApp({
    type: 'BusinessApp',
    schemaVersion: BUSINESS_APP_SCHEMA_VERSION,
    businessId,
    version,
    rootId: 'root',
    nodes: [...nodes.values()],
    bindings,
    actions,
    dataBindings: {},
    ...(agent === undefined ? {} : { agent }),
    editorSource: { type: 'puck', data: copy(puckData) },
    compiler: { schemaVersion: BUSINESS_APP_SCHEMA_VERSION, a2uiVersion: A2UI_VERSION, registryVersion: 'business-v1' },
  })
  return {
    app,
    a2ui: compileBusinessAppToA2UI(app, { registry, catalogId, surfaceId, dataModel, allowUnknown }),
    diagnostics: [],
  }
}

/** Compile a validated BusinessApp into one A2UI v1.0 createSurface envelope. */
export function compileBusinessAppToA2UI(input, {
  registry = DEFAULT_COMPONENT_REGISTRY,
  catalogId = DEFAULT_CATALOG_ID,
  surfaceId = `business-app-${input?.businessId ?? 'unknown'}`,
  dataModel = {},
  allowUnknown = false,
} = {}) {
  let app
  try {
    app = validateBusinessApp(input)
  } catch (error) {
    if (error instanceof BusinessAppSchemaError) throw new BusinessAppCompileError(error.message, error.path, error.code)
    throw error
  }
  jsonValue(dataModel, '$.dataModel')
  const components = app.nodes.map((node, index) => compileNodeToA2UI(node, app, registry, `$.nodes[${index}]`, allowUnknown))
  if (!components.some(component => component.id === 'root')) fail('A2UI surface must contain a root component', '$.components', 'MISSING_ROOT')
  return {
    version: A2UI_VERSION,
    createSurface: {
      surfaceId: boundedIdentifier(surfaceId, '$.createSurface.surfaceId'),
      catalogId,
      components,
      dataModel: copy(dataModel),
      metadata: {
        extensions: {
          'jiebanren.businessApp': {
            businessId: app.businessId,
            version: app.version,
            schemaVersion: app.schemaVersion,
          },
        },
      },
    },
  }
}

function fromA2UIValue(value, path) {
  if (Array.isArray(value)) return value.map((item, index) => fromA2UIValue(item, `${path}[${index}]`))
  if (!isRecord(value)) return value
  if (typeof value['@path'] === 'string') return { $binding: value['@path'] }
  if (value.event && isRecord(value.event) && typeof value.event.name === 'string') {
    return {
      $action: value.event.name,
      context: fromA2UIValue(value.event.context ?? {}, `${path}.event.context`),
    }
  }
  const result = {}
  for (const [key, item] of Object.entries(value)) result[key] = fromA2UIValue(item, `${path}.${key}`)
  return result
}

function validateA2UISurface(message) {
  if (!isRecord(message) || message.version !== A2UI_VERSION || !isRecord(message.createSurface))
    fail('expected an A2UI v1.0 createSurface envelope', '$', 'INVALID_A2UI')
  const surface = message.createSurface
  boundedIdentifier(surface.surfaceId, '$.createSurface.surfaceId')
  if (surface.dataModel !== undefined) jsonValue(surface.dataModel, '$.createSurface.dataModel')
  if (!Array.isArray(surface.components) || !surface.components.length) fail('components must be a non-empty array', '$.createSurface.components', 'INVALID_A2UI')
  const ids = new Set()
  for (const [index, component] of surface.components.entries()) {
    if (!isRecord(component)) fail('component must be an object', `$.createSurface.components[${index}]`, 'INVALID_A2UI')
    const id = boundedIdentifier(component.id, `$.createSurface.components[${index}].id`)
    if (ids.has(id)) fail('component ids must be unique', `$.createSurface.components[${index}].id`, 'DUPLICATE_NODE')
    ids.add(id)
    if (typeof component.component !== 'string' || !component.component) fail('component name is required', `$.createSurface.components[${index}].component`, 'INVALID_A2UI')
  }
  const references = []
  for (const component of surface.components) {
    if (typeof component.child === 'string') references.push(component.child)
    if (Array.isArray(component.children)) references.push(...component.children)
  }
  for (const reference of references) if (!ids.has(reference)) fail('component references an unknown child', '$.createSurface.components', 'UNKNOWN_NODE')
  if (!ids.has('root')) fail('A2UI surface must contain a root component', '$.createSurface.components', 'MISSING_ROOT')
  return surface
}

/** Import a static A2UI createSurface envelope into a serialisable Puck Data object. */
export function importA2UIToPuckData(message, {
  registry = DEFAULT_COMPONENT_REGISTRY,
  allowUnknown = false,
} = {}) {
  const surface = validateA2UISurface(message)
  const byId = new Map(surface.components.map(component => [component.id, component]))
  const visiting = new Set()
  const used = new Set(['root'])

  function toPuck(id, path) {
    const component = byId.get(id)
    if (!component) fail('references an unknown component', path, 'UNKNOWN_NODE')
    if (visiting.has(id)) fail('A2UI component graph contains a cycle', path, 'CYCLIC_COMPONENT_GRAPH')
    const exact = Object.entries(registry).find(([key, value]) => key === component.component && value.a2uiType === component.component)
    const pair = exact ?? Object.entries(registry).find(([, value]) => value.a2uiType === component.component)
    const entry = pair?.[1]
    if (!entry && !allowUnknown) fail(`component ${component.component} is not registered`, `${path}.component`, 'UNKNOWN_COMPONENT')
    const puckType = pair?.[0] ?? entry?.puckType ?? 'UnknownBusinessComponent'
    visiting.add(id)
    used.add(id)
    const props = { id }
    const reverse = reverseSlotMap(entry ?? {})
    for (const [key, value] of Object.entries(component)) {
      if (['id', 'component', 'child', 'children'].includes(key)) continue
      props[key] = fromA2UIValue(value, `${path}.${key}`)
    }
    const children = typeof component.child === 'string' ? [component.child] : Array.isArray(component.children) ? component.children : []
    if (children.length) props[reverse[typeof component.child === 'string' ? 'child' : 'children'] ?? 'children'] = children.map((child, index) => toPuck(child, `${path}.children[${index}]`))
    visiting.delete(id)
    return { type: puckType, props }
  }

  const root = byId.get('root')
  const rootChildren = typeof root.child === 'string' ? [root.child] : Array.isArray(root.children) ? root.children : []
  const rootProps = {}
  for (const [key, value] of Object.entries(root)) {
    if (['id', 'component', 'child', 'children'].includes(key)) continue
    rootProps[key] = fromA2UIValue(value, `$.createSurface.root.${key}`)
  }
  const content = rootChildren.map((child, index) => toPuck(child, `$.createSurface.root.children[${index}]`))
  if (used.size !== byId.size) {
    const orphan = [...byId.keys()].find(id => !used.has(id) && id !== 'root')
    if (orphan) fail('A2UI contains an unreachable component', `$.createSurface.components.${orphan}`, 'UNREACHABLE_NODE')
  }
  return {
    content,
    root: { props: rootProps },
    zones: {},
    ...(surface.metadata?.extensions?.['jiebanren.businessApp'] ? { metadata: copy(surface.metadata.extensions['jiebanren.businessApp']) } : {}),
  }
}

/** Import static A2UI into a BusinessApp graph, retaining editor data when possible. */
export function importA2UIToBusinessApp(message, options = {}) {
  const puckData = importA2UIToPuckData(message, options)
  const extension = message.createSurface.metadata?.extensions?.['jiebanren.businessApp'] ?? {}
  const businessId = typeof extension.businessId === 'string' ? extension.businessId : 'imported-business-app'
  const version = Number.isSafeInteger(extension.version) && extension.version > 0 ? extension.version : 1
  return compilePuckData({
    puckData,
    businessId,
    version,
    registry: options.registry ?? DEFAULT_COMPONENT_REGISTRY,
    catalogId: message.createSurface.catalogId ?? DEFAULT_CATALOG_ID,
    surfaceId: message.createSurface.surfaceId,
    dataModel: message.createSurface.dataModel ?? {},
    allowUnknown: options.allowUnknown,
  })
}
