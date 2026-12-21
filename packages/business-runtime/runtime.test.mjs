import assert from 'node:assert/strict'
import test from 'node:test'

import { createBusinessRuntime, BusinessRuntimeError } from './index.mjs'
import { compilePuckData } from '../business-compiler/index.mjs'

function appFixture() {
  const { app } = compilePuckData({
    businessId: 'business_001',
    puckData: {
      content: [{
        type: 'QuoteBuilder',
        props: {
          id: 'quote-builder',
          quantity: { $binding: '/form/quantity' },
          action: {
            $action: 'request_quote',
            permissions: ['quote.prepare'],
            context: { productId: { $binding: '/selection/productId' } },
          },
        },
      }],
      root: { props: {} },
    },
  })
  return app
}

function multiActionAppFixture() {
  const { app } = compilePuckData({
    businessId: 'business_001',
    puckData: {
      content: [{
        type: 'QuoteBuilder',
        props: {
          id: 'quote-builder',
          prepare: { $action: 'prepare_quote' },
          submit: { $action: 'submit_quote' },
        },
      }],
      root: { props: {} },
    },
  })
  return app
}

test('runtime renders A2UI from a scoped data model without hardcoding data into props', () => {
  const runtime = createBusinessRuntime({
    app: appFixture(),
    subject: { spaceId: 'space_001', businessId: 'business_001' },
    permissions: ['quote.prepare'],
    dataModel: { form: { quantity: 20 }, selection: { productId: 'product_001' } },
  })
  const surface = runtime.render().createSurface
  const quote = surface.components.find(component => component.id === 'quote-builder')
  assert.deepEqual(quote.quantity, { '@path': '/form/quantity' })
  assert.deepEqual(surface.dataModel, { form: { quantity: 20 }, selection: { productId: 'product_001' } })
})

test('runtime dispatches only declared, authorized actions and reuses idempotency keys', async () => {
  let calls = 0
  const runtime = createBusinessRuntime({
    app: appFixture(),
    subject: { spaceId: 'space_001', businessId: 'business_001' },
    permissions: ['quote.prepare'],
    dataModel: { selection: { productId: 'product_001' } },
    actionHandlers: {
      'quote.preview': ({ context, subject, idempotencyKey }) => {
        calls += 1
        return { productId: context.productId, subject, idempotencyKey }
      },
    },
  })
  const first = await runtime.dispatch('quote-builder:request_quote', { idempotencyKey: 'quote-request-001' })
  const second = await runtime.dispatch('quote-builder:request_quote', { idempotencyKey: 'quote-request-001' })
  assert.equal(calls, 1)
  assert.equal(first.reused, false)
  assert.equal(second.reused, true)
  assert.equal(first.result.productId, 'product_001')
  assert.equal(first.result.subject.businessId, 'business_001')
})

test('runtime fails closed for missing permissions, handlers and idempotency keys', async () => {
  const app = appFixture()
  const noPermission = createBusinessRuntime({ app, permissions: [], actionHandlers: { 'quote.preview': () => ({}) } })
  await assert.rejects(
    () => noPermission.dispatch('quote-builder:request_quote', { idempotencyKey: 'quote-request-002' }),
    error => error instanceof BusinessRuntimeError && error.code === 'FORBIDDEN_ACTION',
  )
  const noHandler = createBusinessRuntime({ app, permissions: ['quote.prepare'] })
  await assert.rejects(
    () => noHandler.dispatch('quote-builder:request_quote', { idempotencyKey: 'quote-request-003' }),
    error => error instanceof BusinessRuntimeError && error.code === 'HANDLER_UNAVAILABLE',
  )
  const noKey = createBusinessRuntime({ app, permissions: ['quote.prepare'], actionHandlers: { 'quote.preview': () => ({}) } })
  await assert.rejects(
    () => noKey.dispatch('quote-builder:request_quote'),
    error => error instanceof BusinessRuntimeError && error.code === 'MISSING_IDEMPOTENCY_KEY',
  )
})

test('runtime scopes idempotency to the declared action', async () => {
  const calls = []
  const runtime = createBusinessRuntime({
    app: multiActionAppFixture(),
    actionHandlers: {
      prepare_quote: () => {
        calls.push('prepare')
        return { operation: 'prepare' }
      },
      'quote.submit': () => {
        calls.push('submit')
        return { operation: 'submit' }
      },
    },
  })
  const first = await runtime.dispatch('quote-builder:prepare_quote', { idempotencyKey: 'shared-key-001' })
  const second = await runtime.dispatch('quote-builder:submit_quote', { idempotencyKey: 'shared-key-001' })
  assert.deepEqual(calls, ['prepare', 'submit'])
  assert.equal(first.result.operation, 'prepare')
  assert.equal(second.result.operation, 'submit')
  assert.equal(second.reused, false)
})

test('registry import actions require the owner and their declared permission', async () => {
  const { app } = compilePuckData({
    businessId: 'business_001',
    puckData: {
      content: [{ type: 'ProductGallery', props: {
        id: 'gallery',
        importAction: { $action: 'import_products', context: { source: 'erp', products: [] } },
      } }],
      root: { props: {} },
    },
  })
  assert.deepEqual(app.actions[0].authorization, {
    permissions: ['commerce.products.import'], ownerOnly: true,
  })
  const runtime = createBusinessRuntime({
    app,
    subject: { spaceId: 'space_001', businessId: 'business_001', role: 'member' },
    permissions: ['commerce.products.import'],
    actionHandlers: { 'commerce.products.import': () => ({ ok: true }) },
  })
  await assert.rejects(
    () => runtime.dispatch('gallery:import_products', { idempotencyKey: 'products-import-001' }),
    error => error instanceof BusinessRuntimeError && error.code === 'FORBIDDEN_ACTION',
  )
})
