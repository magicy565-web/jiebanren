import assert from 'node:assert/strict'
import test from 'node:test'

import {
  BUSINESS_COMPONENT_CONTRACTS,
  BUSINESS_COMPONENT_REGISTRY_VERSION,
  listComponentContracts,
} from './index.mjs'

test('first commerce components expose serialisable, API-bound contracts', () => {
  assert.equal(BUSINESS_COMPONENT_REGISTRY_VERSION, 'business-components.v1')
  assert.deepEqual(listComponentContracts().map(contract => contract.type), [
    'ProductGallery', 'LiveInventory', 'QuoteBuilder',
  ])
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.ProductGallery.dataSources[0].operation, 'catalog.read')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.LiveInventory.dataSources[0].operation, 'inventory.read')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.LiveInventory.dataSources[0].responsePath, '/items')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.ProductGallery.actions[0].apiOperation, 'commerce.products.import')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.ProductGallery.actions[0].ownerOnly, true)
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.LiveInventory.actions[0].apiOperation, 'commerce.inventory.import')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.QuoteBuilder.actions[0].apiOperation, 'quote.preview')
  assert.equal(BUSINESS_COMPONENT_CONTRACTS.QuoteBuilder.actions[1].requiresApproval, true)
  assert.throws(() => { BUSINESS_COMPONENT_CONTRACTS.ProductGallery.props.title = 'mutate' }, TypeError)
})
