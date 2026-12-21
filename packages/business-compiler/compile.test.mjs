import assert from 'node:assert/strict'
import test from 'node:test'

import {
  BusinessAppCompileError,
  compileBusinessAppToA2UI,
  compilePuckData,
  importA2UIToPuckData,
} from './index.mjs'
import { BusinessAppSchemaError, validateBusinessApp } from '../business-schema/index.mjs'

function fixture() {
  return {
    content: [
      {
        type: 'Column',
        props: {
          id: 'layout-main',
          gap: 24,
          children: [
            {
              type: 'ProductGallery',
              props: {
                id: 'product-gallery',
                title: 'Products',
                products: { $binding: '/catalog/products' },
              },
            },
            {
              type: 'QuoteBuilder',
              props: {
                id: 'quote-builder',
                currency: 'USD',
                action: {
                  $action: 'request_quote',
                  context: {
                    productId: { $binding: '/selection/productId' },
                    quantity: { $binding: '/form/quantity' },
                  },
                },
              },
            },
          ],
        },
      },
    ],
    root: { props: { title: 'Supplier app' } },
    zones: {},
  }
}

test('Puck content compiles to a validated BusinessApp and A2UI adjacency list', () => {
  const result = compilePuckData({
    puckData: fixture(),
    businessId: 'business_001',
    dataModel: { catalog: { products: [] }, selection: {}, form: { quantity: 1 } },
  })

  assert.equal(result.app.type, 'BusinessApp')
  assert.equal(result.app.schemaVersion, 1)
  assert.equal(result.app.rootId, 'root')
  assert.deepEqual(result.app.components.sort(), ['Column', 'ProductGallery', 'QuoteBuilder', 'Root'].sort())
  assert.deepEqual(result.app.bindings.map(binding => binding.source.path), ['/catalog/products'])
  assert.equal(result.app.actions[0].event, 'request_quote')
  assert.equal(result.app.actions[0].apiOperation, 'quote.preview')

  const surface = result.a2ui.createSurface
  assert.equal(result.a2ui.version, '1.0')
  assert.equal(surface.components.find(component => component.id === 'root').component, 'Column')
  assert.deepEqual(surface.components.find(component => component.id === 'root').children, ['layout-main'])
  assert.deepEqual(surface.components.find(component => component.id === 'product-gallery').products, {
    '@path': '/catalog/products',
  })
  assert.equal(surface.components.find(component => component.id === 'quote-builder').action.event.name, 'request_quote')
  assert.deepEqual(surface.components.find(component => component.id === 'quote-builder').action.event.context, {
    productId: { '@path': '/selection/productId' },
    quantity: { '@path': '/form/quantity' },
  })
})

test('legacy Puck zones are flattened into the same A2UI graph', () => {
  const puck = {
    content: [{ type: 'Column', props: { id: 'layout-main' } }],
    root: { props: {} },
    zones: {
      'layout-main:children': [
        { type: 'LiveInventory', props: { id: 'inventory', label: 'Available' } },
      ],
    },
  }
  const { a2ui } = compilePuckData({ puckData: puck, businessId: 'business_001' })
  const layout = a2ui.createSurface.components.find(component => component.id === 'layout-main')
  assert.deepEqual(layout.children, ['inventory'])
})

test('A2UI static surfaces can be imported into Puck data and compiled again', () => {
  const first = compilePuckData({ puckData: fixture(), businessId: 'business_001' }).a2ui
  const imported = importA2UIToPuckData(first)
  assert.equal(imported.content[0].type, 'Column')
  assert.equal(imported.content[0].props.children[0].type, 'ProductGallery')
  assert.deepEqual(imported.content[0].props.children[0].props.products, { $binding: '/catalog/products' })

  const second = compilePuckData({ puckData: imported, businessId: 'business_001' }).a2ui
  const firstComponents = first.createSurface.components.map(({ id, component, children, child, products, action }) => ({
    id,
    component,
    ...(children ? { children } : {}),
    ...(child ? { child } : {}),
    ...(products ? { products } : {}),
    ...(action ? { action } : {}),
  }))
  const secondComponents = second.createSurface.components.map(({ id, component, children, child, products, action }) => ({
    id,
    component,
    ...(children ? { children } : {}),
    ...(child ? { child } : {}),
    ...(products ? { products } : {}),
    ...(action ? { action } : {}),
  }))
  assert.deepEqual(secondComponents, firstComponents)
})

test('editor functions and unknown components never enter the persisted contract', () => {
  assert.throws(
    () => compilePuckData({
      puckData: { content: [{ type: 'Column', props: { id: 'layout', render: () => 'unsafe' } }], root: { props: {} } },
      businessId: 'business_001',
    }),
    error => error instanceof BusinessAppCompileError && error.code === 'NON_SERIALISABLE_VALUE',
  )
  assert.throws(
    () => compilePuckData({
      puckData: { content: [{ type: 'UnknownComponent', props: { id: 'unknown' } }], root: { props: {} } },
      businessId: 'business_001',
    }),
    error => error instanceof BusinessAppCompileError && error.code === 'UNKNOWN_COMPONENT',
  )
})

test('query bindings fail closed until a runtime resolver is registered', () => {
  assert.throws(
    () => compilePuckData({
      puckData: {
        content: [{ type: 'LiveInventory', props: { id: 'inventory', rows: { $query: 'inventory.available' } } }],
        root: { props: {} },
      },
      businessId: 'business_001',
    }),
    error => error instanceof BusinessAppCompileError && error.code === 'UNSUPPORTED_BINDING',
  )
})

test('BusinessApp validation catches duplicate ids and dangling slots', () => {
  assert.throws(
    () => validateBusinessApp({
      type: 'BusinessApp',
      schemaVersion: 1,
      businessId: 'business_001',
      version: 1,
      rootId: 'root',
      nodes: [
        { id: 'root', type: 'Root', props: {}, slots: { children: ['missing'] } },
        { id: 'root', type: 'Column', props: {} },
      ],
    }),
    error => error instanceof BusinessAppSchemaError && error.code === 'DUPLICATE_NODE',
  )
})
