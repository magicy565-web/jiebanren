/**
 * Serializable contracts for the first Business App commerce components.
 *
 * These descriptors are the single registry source for the compiler and the
 * Business API adapter. They describe public data and effects. They do not
 * contain React implementations, browser state or credentials.
 */

export const BUSINESS_COMPONENT_REGISTRY_VERSION = 'business-components.v1'

const freeze = value => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value
  for (const item of Object.values(value)) freeze(item)
  return Object.freeze(value)
}

const text = (description, extra = {}) => ({ type: 'string', description, ...extra })
const integer = (description, extra = {}) => ({ type: 'integer', description, ...extra })

export const BUSINESS_COMPONENT_CONTRACTS = freeze({
  ProductGallery: {
    type: 'ProductGallery',
    a2uiType: 'Business.ProductGallery',
    slotMap: {},
    props: {
      products: { type: 'array', binding: true, required: true, path: '/catalog/products' },
      title: text('Visible catalog heading'),
      selectedProductId: text('Selected product identifier'),
      emptyState: text('Message shown when the API returns no products'),
    },
    dataSources: [{
      operation: 'catalog.read',
      responsePath: '/products',
      effect: 'read',
      publicFields: [
        'id', 'sku', 'name', 'description', 'unit', 'unitPriceCents',
        'available', 'moq', 'leadDays', 'warehouse', 'assetUrl', 'currency',
      ],
    }],
    actions: [{
      event: 'import_products',
      apiOperation: 'commerce.products.import',
      effect: 'write',
      requiresApproval: false,
      permissions: ['commerce.products.import'],
      ownerOnly: true,
    }],
  },

  LiveInventory: {
    type: 'LiveInventory',
    a2uiType: 'Business.LiveInventory',
    slotMap: {},
    props: {
      inventory: { type: 'array', binding: true, required: true, path: '/inventory/items' },
      warehouse: text('Warehouse label'),
      asOf: text('Server supplied inventory timestamp'),
      showReserved: { type: 'boolean', description: 'Whether the API may expose reserved quantity' },
    },
    dataSources: [{
      operation: 'inventory.read',
      responsePath: '/items',
      effect: 'read',
      publicFields: ['id', 'sku', 'available', 'stock', 'reserved', 'warehouse', 'asOf'],
    }],
    actions: [{
      event: 'import_inventory',
      apiOperation: 'commerce.inventory.import',
      effect: 'write',
      requiresApproval: false,
      permissions: ['commerce.inventory.import'],
      ownerOnly: true,
    }],
  },

  QuoteBuilder: {
    type: 'QuoteBuilder',
    a2uiType: 'Business.QuoteBuilder',
    slotMap: {},
    props: {
      sku: text('Product SKU used for the quote'),
      quantity: integer('Whole-unit requested quantity', { minimum: 1 }),
      retailPrice: { type: 'number', description: 'Customer price in the API currency' },
      zip: text('Delivery postal code'),
      quote: { type: 'object', binding: true, required: false, path: '/quote' },
      action: { type: 'action', required: true, event: 'request_quote' },
      submitAction: { type: 'action', required: false, event: 'submit_quote' },
    },
    dataSources: [{
      operation: 'quote.preview',
      responsePath: '/quote',
      effect: 'read',
      publicFields: ['id', 'expires', 'goods_cents', 'freight_cents', 'total_cents', 'margin_cents'],
    }],
    actions: [
      {
        event: 'request_quote',
        apiOperation: 'quote.preview',
        effect: 'read',
        requiresApproval: false,
      },
      {
        event: 'submit_quote',
        apiOperation: 'quote.submit',
        effect: 'external',
        requiresApproval: true,
      },
    ],
  },
})

export function getComponentContract(type) {
  const contract = BUSINESS_COMPONENT_CONTRACTS[type]
  if (!contract) throw new Error(`Unknown Business component contract: ${type}`)
  return contract
}

export function listComponentContracts() {
  return Object.values(BUSINESS_COMPONENT_CONTRACTS)
}
