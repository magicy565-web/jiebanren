/**
 * Server-side adapter for the existing Jiebanren Business API paths.
 *
 * The current Space API is `/api/space`. The product, inventory and quote
 * paths are the legacy authenticated space paths already referenced by the
 * existing dealer frontend. This adapter never falls back to fixtures or
 * browser storage. If a path is absent, it returns a typed error.
 */

import { getComponentContract } from '../component-registry/index.mjs'

const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,199}$/
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$/
const MAX_JSON = 512 * 1024
const scopedPath = (path, businessId) => businessId
  ? `${path}?business_id=${encodeURIComponent(businessId)}` : path

export const BUSINESS_API_ROUTES = Object.freeze({
  spaceSnapshot: '/api/space',
  catalog: (token, businessId) => scopedPath(`/api/space/${token}`, businessId),
  inventory: (token, businessId) => scopedPath(`/api/space/${token}/inventory`, businessId),
  supply: (token, businessId) => scopedPath(`/api/space/${token}/supply`, businessId),
  quotePreview: (token, businessId) => scopedPath(`/api/space/${token}/quote-ticket`, businessId),
  quoteSubmit: (token, businessId) => scopedPath(`/api/space/${token}/checkout`, businessId),
  quoteRequest: (token, businessId, quoteRequestId) =>
    scopedPath(`/api/space/${token}/quote-requests/${encodeURIComponent(quoteRequestId)}`, businessId),
  importProducts: (token, businessId) => scopedPath(`/api/space/${token}/imports/products`, businessId),
  importInventory: (token, businessId) => scopedPath(`/api/space/${token}/imports/inventory`, businessId),
})

export class BusinessApiError extends Error {
  constructor(message, {
    code = 'BUSINESS_API_ERROR',
    status = 0,
    operation = '',
    path = '',
  } = {}) {
    super(message)
    this.name = 'BusinessApiError'
    this.code = code
    this.status = status
    this.operation = operation
    this.path = path
  }
}

const fail = (message, options) => { throw new BusinessApiError(message, options) }
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const array = (value, path, operation) => {
  if (!Array.isArray(value)) fail(`${path} must be an array`, {
    code: 'MALFORMED_RESPONSE', operation,
  })
  return value
}
const boundedText = (value, path, operation, { required = true, max = 512 } = {}) => {
  if (typeof value !== 'string' || value.includes('\0') || value.length > max || (required && !value.trim())) {
    fail(`${path} is invalid`, { code: 'MALFORMED_RESPONSE', operation })
  }
  return value.trim()
}
const integer = (value, path, operation, { minimum = 0, required = true } = {}) => {
  if ((value === undefined || value === null) && !required) return null
  if (!Number.isSafeInteger(value) || value < minimum) {
    fail(`${path} is invalid`, { code: 'MALFORMED_RESPONSE', operation })
  }
  return value
}
const finite = (value, path, operation, { minimum = 0, required = true } = {}) => {
  if ((value === undefined || value === null) && !required) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
    fail(`${path} is invalid`, { code: 'MALFORMED_RESPONSE', operation })
  }
  return value
}
const clone = value => JSON.parse(JSON.stringify(value))

function centsFromDollars(value, path, operation, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${path} is required`, { code: 'MALFORMED_RESPONSE', operation })
    return null
  }
  const dollars = finite(value, path, operation)
  const cents = Math.round(dollars * 100)
  if (!Number.isSafeInteger(cents)) fail(`${path} is out of range`, { code: 'MALFORMED_RESPONSE', operation })
  return cents
}

function centsFromResponse(value, path, operation, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${path} is required`, { code: 'MALFORMED_RESPONSE', operation })
    return null
  }
  return integer(value, path, operation, { minimum: 0 })
}

function responsePrice(product, payload, operation) {
  const cents = product.unit_price_cents ?? product.dealer_price_cents ?? product.price_cents
  if (cents !== undefined) return centsFromResponse(cents, '$.products[].unit_price_cents', operation, { required: true })
  const dollars = product.cost ?? product.dealer_price ?? product.price
  if (dollars !== undefined) return centsFromDollars(dollars, '$.products[].cost', operation, { required: true })
  const payloadCurrencyPrice = payload.currency === 'USD' ? product.default_sale : undefined
  return centsFromDollars(payloadCurrencyPrice, '$.products[].default_sale', operation, { required: true })
}

function normalizeProduct(product, payload, index, operation) {
  if (!object(product)) fail(`$.products[${index}] must be an object`, {
    code: 'MALFORMED_RESPONSE', operation,
  })
  const id = boundedText(product.id ?? product.sku, `$.products[${index}].id`, operation, { max: 200 })
  const sku = boundedText(product.sku ?? id, `$.products[${index}].sku`, operation, { max: 200 })
  const name = boundedText(product.name ?? product.title, `$.products[${index}].name`, operation, { max: 240 })
  const availableValue = product.available ?? (product.stock !== undefined && product.reserved !== undefined
    ? Math.max(Number(product.stock) - Number(product.reserved), 0) : product.stock)
  const available = integer(availableValue, `$.products[${index}].available`, operation)
  const unit = boundedText(product.unit, `$.products[${index}].unit`, operation, { max: 64 })
  const output = {
    id,
    sku,
    name,
    description: boundedText(product.description ?? '', `$.products[${index}].description`, operation, {
      required: false, max: 2000,
    }),
    unit,
    unitPriceCents: responsePrice(product, payload, operation),
    available,
    moq: integer(product.moq, `$.products[${index}].moq`, operation, { required: false, minimum: 1 }),
    leadDays: integer(product.days ?? product.lead_days, `$.products[${index}].leadDays`, operation, {
      required: false,
    }),
    warehouse: boundedText(product.warehouse ?? product.wh ?? '', `$.products[${index}].warehouse`, operation, {
      required: false, max: 200,
    }),
    assetUrl: boundedText(product.asset_url ?? product.asset ?? '', `$.products[${index}].assetUrl`, operation, {
      required: false, max: 2048,
    }),
    currency: boundedText(product.currency ?? payload.currency ?? 'USD', `$.products[${index}].currency`, operation, {
      max: 12,
    }),
  }
  // The inventory endpoint exposes warehouse-level quantities and timestamps.
  // Keep those fields out of catalog.read so its public product model remains
  // backward compatible, while preserving them for LiveInventory.
  if (operation === 'inventory.read' && Object.hasOwn(product, 'reserved')) {
    output.stock = integer(product.stock, `$.products[${index}].stock`, operation)
    output.reserved = integer(product.reserved, `$.products[${index}].reserved`, operation)
  }
  if (operation === 'inventory.read' && (Object.hasOwn(product, 'as_of') || Object.hasOwn(product, 'asOf'))) {
    output.asOf = integer(product.as_of ?? product.asOf, `$.products[${index}].as_of`, operation, { required: false, minimum: 1 })
  }
  const shippingPerUnit = product.shipping_per_unit_cents ?? product.shippingPerUnitCents
  output.shippingPerUnitCents = shippingPerUnit === undefined
    ? centsFromDollars(product.shipping_per_unit, `$.products[${index}].shipping_per_unit`, operation)
    : centsFromResponse(shippingPerUnit, `$.products[${index}].shipping_per_unit_cents`, operation)
  return output
}

function normalizeCatalog(payload, operation = 'catalog.read') {
  if (!object(payload)) fail('catalog response must be an object', { code: 'MALFORMED_RESPONSE', operation })
  const products = array(payload.products, '$.products', operation)
    .map((product, index) => normalizeProduct(product, payload, index, operation))
  const shipping = payload.shipping === undefined ? null : clone(payload.shipping)
  const warehouse = object(payload.warehouse)
    ? boundedText(payload.warehouse.name ?? '', '$.warehouse.name', operation, { required: false, max: 200 })
    : boundedText(payload.warehouse ?? '', '$.warehouse', operation, { required: false, max: 200 })
  const asOf = payload.as_of ?? (object(payload.warehouse) ? payload.warehouse.as_of : null)
  return {
    company: boundedText(payload.company ?? '', '$.company', operation, { required: false, max: 240 }),
    region: boundedText(payload.region ?? '', '$.region', operation, { required: false, max: 240 }),
    currency: boundedText(payload.currency ?? 'USD', '$.currency', operation, { max: 12 }),
    products,
    shipping,
    warehouse,
    asOf,
    fresh: payload.supply_fresh === undefined ? null : Boolean(payload.supply_fresh),
    expires: payload.expires ?? null,
  }
}

function normalizeInventory(catalog) {
  return {
    warehouse: catalog.warehouse || (catalog.products.map(product => product.warehouse).find(Boolean) ?? ''),
    asOf: catalog.asOf,
    items: catalog.products.map(product => ({
      id: product.id,
      sku: product.sku,
      available: product.available,
      warehouse: product.warehouse,
      asOf: Object.hasOwn(product, 'asOf') ? product.asOf : catalog.asOf,
      ...(Object.hasOwn(product, 'stock') ? { stock: product.stock } : {}),
      ...(Object.hasOwn(product, 'reserved') ? { reserved: product.reserved } : {}),
    })),
  }
}

function normalizeQuoteTicket(payload, operation = 'quote.preview') {
  if (!object(payload)) fail('quote response must be an object', { code: 'MALFORMED_RESPONSE', operation })
  const id = boundedText(payload.id, '$.id', operation, { max: 200 })
  const expires = integer(payload.expires, '$.expires', operation, { minimum: 1 })
  if (!object(payload.quote)) fail('$.quote must be an object', { code: 'MALFORMED_RESPONSE', operation })
  const quote = payload.quote
  return {
    id,
    expires,
    quote: {
      goods_cents: centsFromResponse(quote.goods_cents, '$.quote.goods_cents', operation),
      freight_cents: centsFromResponse(quote.freight_cents, '$.quote.freight_cents', operation),
      total_cents: quote.total_cents === null
        ? null
        : centsFromResponse(quote.total_cents, '$.quote.total_cents', operation, { required: true }),
      margin_cents: centsFromResponse(quote.margin_cents, '$.quote.margin_cents', operation),
    },
  }
}

function normalizeQuoteInput(value, operation) {
  if (!object(value)) fail('quote input must be an object', { code: 'INVALID_INPUT', operation })
  const sku = boundedText(value.sku, '$.sku', operation, { max: 200 })
  const quantity = integer(value.quantity, '$.quantity', operation, { minimum: 1 })
  const retailPrice = finite(value.retail_price ?? value.retailPrice, '$.retail_price', operation, { minimum: 0 })
  const zip = boundedText(value.zip, '$.zip', operation, { max: 64 })
  return { sku, quantity, retail_price: retailPrice, zip, consent: value.consent === true }
}

function normalizeSpaceSnapshot(payload, operation = 'space.snapshot') {
  if (!object(payload)) fail('space response must be an object', { code: 'MALFORMED_RESPONSE', operation })
  const result = clone(payload)
  for (const key of ['businesses', 'buyers', 'deals', 'departments', 'agents', 'native_tasks', 'approvals']) {
    if (result[key] !== undefined && !Array.isArray(result[key])) {
      fail(`$.${key} must be an array`, { code: 'MALFORMED_RESPONSE', operation })
    }
  }
  return result
}

export function createBusinessApiClient({
  baseUrl = '',
  fetchImpl = globalThis.fetch,
  spaceToken = '',
  businessId = '',
  csrfToken = '',
  headers = {},
  routes = BUSINESS_API_ROUTES,
} = {}) {
  if (typeof fetchImpl !== 'function') fail('fetch is required', { code: 'NO_FETCH' })
  if (businessId && !ID.test(businessId)) fail('businessId is invalid', { code: 'INVALID_SCOPE' })

  const route = {
    ...BUSINESS_API_ROUTES,
    ...routes,
  }

  function requireToken(operation) {
    if (typeof spaceToken !== 'string' || !TOKEN.test(spaceToken)) {
      fail('spaceToken is required for this Business API operation', {
        code: 'MISSING_SCOPE', operation,
      })
    }
    return spaceToken
  }

  function urlFor(path) {
    if (!baseUrl) return path
    try {
      return new URL(path, baseUrl).toString()
    } catch {
      fail('Business API baseUrl is invalid', { code: 'INVALID_BASE_URL' })
    }
  }

  async function request(operation, path, { method = 'GET', body } = {}) {
    const url = urlFor(path)
    const requestHeaders = { Accept: 'application/json', 'X-JBR-Space': '1', ...headers }
    if (csrfToken) requestHeaders['X-CSRF-Token'] = csrfToken
    const init = { method, headers: requestHeaders, credentials: 'same-origin', cache: 'no-store' }
    if (body !== undefined) {
      requestHeaders['Content-Type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
    let response
    try {
      response = await fetchImpl(url, init)
    } catch {
      fail('Business API is unreachable', { code: 'NETWORK_ERROR', operation, path })
    }
    let payload = null
    try {
      payload = await response.json()
    } catch {
      fail('Business API returned invalid JSON', {
        code: 'MALFORMED_RESPONSE', status: response.status, operation, path,
      })
    }
    if (!response.ok) {
      fail('Business API rejected the request', {
        code: response.status === 404 ? 'CAPABILITY_UNAVAILABLE' : 'HTTP_ERROR',
        status: response.status, operation, path,
      })
    }
    try {
      if (JSON.stringify(payload).length > MAX_JSON) {
        fail('Business API response is too large', { code: 'MALFORMED_RESPONSE', operation, path })
      }
    } catch {
      fail('Business API response is not serialisable', { code: 'MALFORMED_RESPONSE', operation, path })
    }
    return payload
  }

  async function getSpaceSnapshot() {
    const operation = 'space.snapshot'
    const payload = await request(operation, route.spaceSnapshot)
    const snapshot = normalizeSpaceSnapshot(payload, operation)
    if (businessId) {
      if (!Array.isArray(snapshot.businesses)) {
        fail('Space response cannot verify business scope', { code: 'MALFORMED_SCOPE', operation })
      }
      if (!snapshot.businesses.some(business => business && business.id === businessId)) {
        fail('businessId is outside the current Space', { code: 'FORBIDDEN_SCOPE', operation, status: 403 })
      }
    }
    return snapshot
  }

  async function fetchCatalog() {
    const token = encodeURIComponent(requireToken('catalog.read'))
    const payload = await request('catalog.read', route.catalog(token, businessId))
    return normalizeCatalog(payload)
  }

  async function fetchInventory() {
    const token = encodeURIComponent(requireToken('inventory.read'))
    const payload = await request('inventory.read', route.inventory(token, businessId))
    return normalizeCatalog(payload, 'inventory.read')
  }

  async function getCatalog() {
    await getSpaceSnapshot()
    return fetchCatalog()
  }

  async function getInventory() {
    await getSpaceSnapshot()
    return normalizeInventory(await fetchInventory())
  }

  async function getSupply() {
    await getSpaceSnapshot()
    const token = encodeURIComponent(requireToken('supply.read'))
    const payload = await request('supply.read', route.supply(token, businessId))
    if (!object(payload)) fail('supply response must be an object', { code: 'MALFORMED_RESPONSE', operation: 'supply.read' })
    return clone(payload)
  }

  async function previewQuote(input) {
    const operation = 'quote.preview'
    await getSpaceSnapshot()
    const token = encodeURIComponent(requireToken(operation))
    const body = normalizeQuoteInput(input, operation)
    return normalizeQuoteTicket(await request(operation, route.quotePreview(token, businessId), { method: 'POST', body }), operation)
  }

  async function submitQuote(input) {
    const operation = 'quote.submit'
    await getSpaceSnapshot()
    const token = encodeURIComponent(requireToken(operation))
    if (!object(input)) fail('quote submit input must be an object', { code: 'INVALID_INPUT', operation })
    const quoteId = boundedText(input.quote_id ?? input.quoteId, '$.quote_id', operation, { max: 200 })
    const requestId = boundedText(input.request_id ?? input.requestId, '$.request_id', operation, { max: 200 })
    if (!REQUEST_ID.test(requestId)) fail('quote request_id is invalid', { code: 'INVALID_INPUT', operation })
    const reference = boundedText(input.reference, '$.reference', operation, { max: 200 })
    const body = { quote_id: quoteId, request_id: requestId, reference, neutral: input.neutral === true, consent: input.consent === true }
    if (!body.neutral || !body.consent) fail('quote submission requires explicit consent', { code: 'CONSENT_REQUIRED', operation })
    const payload = await request(operation, route.quoteSubmit(token, businessId), { method: 'POST', body })
    if (!object(payload) || typeof payload.id !== 'string' || !payload.id.trim()) {
      fail('quote submit response is malformed', { code: 'MALFORMED_RESPONSE', operation })
    }
    return {
      id: payload.id.trim(),
      status: typeof payload.status === 'string' ? payload.status : '',
      ...(typeof payload.approval_id === 'string' && payload.approval_id.trim()
        ? { approval_id: payload.approval_id.trim() } : {}),
      ...(typeof payload.quote_id === 'string' && payload.quote_id.trim()
        ? { quote_id: payload.quote_id.trim() } : {}),
      ...(typeof payload.native_task_id === 'string' && payload.native_task_id.trim()
        ? { native_task_id: payload.native_task_id.trim() } : {}),
      ...(payload.replayed === true ? { replayed: true } : {}),
    }
  }

  async function getQuoteRequest(quoteRequestId) {
    const operation = 'quote.request.read'
    await getSpaceSnapshot()
    const token = encodeURIComponent(requireToken(operation))
    const id = boundedText(quoteRequestId, '$.quote_request_id', operation, { max: 200 })
    const payload = await request(operation, route.quoteRequest(token, businessId, id))
    if (!object(payload)) fail('quote request response must be an object', { code: 'MALFORMED_RESPONSE', operation })
    return clone(payload)
  }

  async function importCommerce(kind, input) {
    const operation = `commerce.${kind}.import`
    await getSpaceSnapshot()
    const token = encodeURIComponent(requireToken(operation))
    if (!object(input)) fail('import input must be an object', { code: 'INVALID_INPUT', operation })
    const requestId = boundedText(input.request_id ?? input.requestId, '$.request_id', operation, { max: 200 })
    if (!REQUEST_ID.test(requestId)) fail('import request_id is invalid', { code: 'INVALID_INPUT', operation })
    const source = boundedText(input.source, '$.source', operation, { max: 160 })
    const rows = input[kind]
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 1000) {
      fail(`${kind} import rows are invalid`, { code: 'INVALID_INPUT', operation })
    }
    const body = { request_id: requestId, source, [kind]: clone(rows) }
    if (input.as_of !== undefined) body.as_of = input.as_of
    const payload = await request(operation, route[kind === 'products' ? 'importProducts' : 'importInventory'](token, businessId), {
      method: 'POST', body,
    })
    if (!object(payload) || typeof payload.import_id !== 'string' || !payload.import_id.trim()) {
      fail('import response is malformed', { code: 'MALFORMED_RESPONSE', operation })
    }
    return clone(payload)
  }

  async function importProducts(input) { return importCommerce('products', input) }
  async function importInventory(input) { return importCommerce('inventory', input) }

  async function loadComponentData() {
    const space = await getSpaceSnapshot()
    const catalog = await fetchCatalog()
    const inventory = normalizeInventory(await fetchInventory())
    return {
      scope: {
        businessId,
        spaceId: object(space.team) && typeof space.team.space_id === 'string' ? space.team.space_id : '',
      },
      catalog: { products: catalog.products },
      inventory,
      commerce: { company: catalog.company, region: catalog.region, currency: catalog.currency },
    }
  }

  return Object.freeze({
    getSpaceSnapshot,
    getCatalog,
    getInventory,
    getSupply,
    previewQuote,
    submitQuote,
    getQuoteRequest,
    importProducts,
    importInventory,
    loadComponentData,
  })
}

/** Create trusted handlers for BusinessRuntime action dispatch. */
export function createBusinessComponentHandlers({ client } = {}) {
  if (!client || typeof client !== 'object') fail('client is required', { code: 'INVALID_CLIENT' })
  if (typeof client.previewQuote !== 'function' || typeof client.submitQuote !== 'function') {
    fail('client does not implement QuoteBuilder operations', { code: 'INVALID_CLIENT' })
  }
  getComponentContract('QuoteBuilder')
  const handlers = {
    'quote.preview': ({ context }) => client.previewQuote(context),
    'quote.submit': ({ context, idempotencyKey }) => client.submitQuote({
      ...context,
      request_id: idempotencyKey,
    }),
  }
  if (typeof client.importProducts === 'function') {
    handlers['commerce.products.import'] = ({ context, idempotencyKey }) => client.importProducts({
      ...context,
      request_id: idempotencyKey,
    })
  }
  if (typeof client.importInventory === 'function') {
    handlers['commerce.inventory.import'] = ({ context, idempotencyKey }) => client.importInventory({
      ...context,
      request_id: idempotencyKey,
    })
  }
  return Object.freeze(handlers)
}
