import assert from 'node:assert/strict'
import test from 'node:test'

import {
  BusinessApiError,
  createBusinessApiClient,
  createBusinessComponentHandlers,
} from './index.mjs'
import { compilePuckData } from '../business-compiler/index.mjs'
import { createBusinessRuntime } from '../business-runtime/index.mjs'

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(payload) }
}

function fixtureFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options })
    const parsed = new URL(url, 'https://business.test')
    if (parsed.pathname === '/api/space') {
      return response({
        team: { space_id: 'space_001' },
        businesses: [{ id: 'business_001', name: 'Supplier' }],
        buyers: [],
        deals: [],
      })
    }
    if (parsed.pathname === '/api/space/space-token-01/imports/products') {
      return response({ kind: 'products', status: 'imported', row_count: 1, created: 1, updated: 0,
        import_id: 'import-products-001' })
    }
    if (parsed.pathname === '/api/space/space-token-01/imports/inventory') {
      return response({ kind: 'inventory', status: 'imported', row_count: 1, created: 1, updated: 0,
        import_id: 'import-inventory-001' })
    }
    if (parsed.pathname === '/api/space/space-token-01' || parsed.pathname === '/api/space/space-token-01/inventory') {
      return response({
        company: 'Supplier',
        region: 'US',
        currency: 'USD',
        supply_fresh: true,
        as_of: 1797159033,
        expires: 1797159033,
        products: [{
          id: 'coping', sku: 'coping', name: 'Pool coping', description: 'Trade item', unit: 'case',
          cost: 65, stock: 47, moq: 1, days: 7, wh: 'Central', shipping_per_unit: 8,
        }],
      })
    }
    if (parsed.pathname === '/api/space/space-token-01/quote-ticket') {
      return response({
        id: 'quote-001', expires: 1797159933,
        quote: { goods_cents: 6500, freight_cents: 2300, total_cents: 8800, margin_cents: 1200 },
      })
    }
    if (parsed.pathname === '/api/space/space-token-01/checkout') return response({
      id: 'order-001', status: 'pending_approval', approval_id: 'approval-001', quote_id: 'quote-001',
      native_task_id: 'task-001',
    })
    return response({ error: 'missing' }, 404)
  }
}

function clientWith(calls, fetchImpl = fixtureFetch(calls)) {
  return createBusinessApiClient({
    fetchImpl,
    spaceToken: 'space-token-01',
    businessId: 'business_001',
  })
}

test('component data comes from the scoped Business API without leaking cost fields', async () => {
  const calls = []
  const client = clientWith(calls)
  const data = await client.loadComponentData()
  assert.deepEqual(data.catalog.products[0], {
    id: 'coping', sku: 'coping', name: 'Pool coping', description: 'Trade item', unit: 'case',
    unitPriceCents: 6500, available: 47, moq: 1, leadDays: 7, warehouse: 'Central', assetUrl: '',
    currency: 'USD', shippingPerUnitCents: 800,
  })
  assert.deepEqual(data.inventory.items, [{ id: 'coping', sku: 'coping', available: 47, warehouse: 'Central', asOf: 1797159033 }])
  assert.equal('cost' in data.catalog.products[0], false)
  assert.equal('buyers' in data, false)
  assert.deepEqual(calls.map(call => call.url), [
    '/api/space',
    '/api/space/space-token-01?business_id=business_001',
    '/api/space/space-token-01/inventory?business_id=business_001',
  ])
})

test('QuoteBuilder handlers call quote preview and submit endpoints with server scope', async () => {
  const calls = []
  const client = clientWith(calls)
  const handlers = createBusinessComponentHandlers({ client })
  const preview = await handlers['quote.preview']({
    context: { sku: 'coping', quantity: 1, retail_price: 80, zip: '33602' },
  })
  assert.equal(preview.quote.total_cents, 8800)
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), {
    sku: 'coping', quantity: 1, retail_price: 80, zip: '33602', consent: false,
  })
  const submitted = await handlers['quote.submit']({
    context: { quote_id: preview.id, reference: 'PO-001', neutral: true, consent: true },
    idempotencyKey: 'quote-submit-001',
  })
  assert.deepEqual(submitted, {
    id: 'order-001', status: 'pending_approval', approval_id: 'approval-001', quote_id: 'quote-001',
    native_task_id: 'task-001',
  })
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), {
    quote_id: 'quote-001', request_id: 'quote-submit-001', reference: 'PO-001', neutral: true, consent: true,
  })
})

test('Business API client exposes owner-scoped product and inventory imports', async () => {
  const calls = []
  const client = clientWith(calls)
  const products = await client.importProducts({
    request_id: 'products-import-001', source: 'erp:test',
    products: [{ sku: 'coping', name: 'Pool coping', unit: 'case', unit_price_cents: 6500 }],
  })
  assert.equal(products.import_id, 'import-products-001')
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), {
    request_id: 'products-import-001', source: 'erp:test',
    products: [{ sku: 'coping', name: 'Pool coping', unit: 'case', unit_price_cents: 6500 }],
  })
  const inventory = await client.importInventory({
    request_id: 'inventory-import-001', source: 'erp:test', as_of: 1700000000,
    inventory: [{ sku: 'coping', warehouse: 'Central', stock: 32, reserved: 4 }],
  })
  assert.equal(inventory.import_id, 'import-inventory-001')
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), {
    request_id: 'inventory-import-001', source: 'erp:test', as_of: 1700000000,
    inventory: [{ sku: 'coping', warehouse: 'Central', stock: 32, reserved: 4 }],
  })
  assert.deepEqual(calls.map(call => call.url), [
    '/api/space', '/api/space/space-token-01/imports/products?business_id=business_001',
    '/api/space', '/api/space/space-token-01/imports/inventory?business_id=business_001',
  ])
})

test('BusinessRuntime dispatch can use the trusted Business API component handlers', async () => {
  const calls = []
  const client = clientWith(calls)
  const { app } = compilePuckData({
    businessId: 'business_001',
    puckData: {
      content: [{
        type: 'QuoteBuilder',
        props: {
          id: 'quote-builder',
          action: {
            $action: 'request_quote',
            context: { sku: 'coping', quantity: 1, retail_price: 80, zip: '33602' },
          },
        },
      }],
      root: { props: {} },
    },
  })
  const runtime = createBusinessRuntime({
    app,
    subject: { spaceId: 'space_001', businessId: 'business_001' },
    actionHandlers: createBusinessComponentHandlers({ client }),
  })
  const result = await runtime.dispatch('quote-builder:request_quote', { idempotencyKey: 'runtime-quote-001' })
  assert.equal(result.result.quote.total_cents, 8800)
  assert.deepEqual(calls.map(call => call.url), [
    '/api/space', '/api/space/space-token-01/quote-ticket?business_id=business_001',
  ])
})

test('missing commerce paths fail closed instead of using fixtures', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    if (url === '/api/space') return response({ businesses: [{ id: 'business_001' }] })
    return response({ error: 'not implemented' }, 404)
  }
  const client = clientWith(calls, fetchImpl)
  await assert.rejects(
    () => client.getCatalog(),
    error => error instanceof BusinessApiError && error.code === 'CAPABILITY_UNAVAILABLE',
  )
  assert.deepEqual(calls.map(call => call.url), [
    '/api/space', '/api/space/space-token-01?business_id=business_001',
  ])
})

test('malformed product responses are rejected before entering the runtime data model', async () => {
  const calls = []
  const fetchImpl = async url => {
    if (url === '/api/space') return response({ businesses: [{ id: 'business_001' }] })
    return response({ products: [{ id: 'bad', stock: 4 }] })
  }
  const client = clientWith(calls, fetchImpl)
  await assert.rejects(
    () => client.getCatalog(),
    error => error instanceof BusinessApiError && error.code === 'MALFORMED_RESPONSE',
  )
})

test('LiveInventory preserves warehouse-level quantity and per-row effective time', async () => {
  const calls = []
  const fetchImpl = async (url) => {
    const parsed = new URL(url, 'https://business.test')
    if (parsed.pathname === '/api/space') return response({ businesses: [{ id: 'business_001' }] })
    if (parsed.pathname.endsWith('/inventory')) return response({
      company: 'Supplier', region: 'US', currency: 'USD', as_of: 1700000000,
      products: [{ id: 'coping', sku: 'coping', name: 'Pool coping', description: '', unit: 'case',
        unit_price_cents: 6500, shipping_per_unit_cents: 800, stock: 12, reserved: 3,
        warehouse: 'Central', moq: 1, lead_days: 7, asset_url: '', currency: 'USD', as_of: 1700000001 },
        { id: 'future', sku: 'future', name: 'Future item', description: '', unit: 'case',
          unit_price_cents: 100, shipping_per_unit_cents: 0, stock: 0, reserved: 0,
          warehouse: '', moq: 1, lead_days: 0, asset_url: '', currency: 'USD', as_of: null }],
    })
    return response({ error: 'missing' }, 404)
  }
  const client = clientWith(calls, fetchImpl)
  const inventory = await client.getInventory()
  assert.deepEqual(inventory.items[0], {
    id: 'coping', sku: 'coping', available: 9, warehouse: 'Central', asOf: 1700000001,
    stock: 12, reserved: 3,
  })
  assert.equal(inventory.items[1].asOf, null)
})
