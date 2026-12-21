-- Server-side commerce records for Business App components.
-- This migration intentionally creates no products, prices or inventory rows.
CREATE TABLE IF NOT EXISTS jbr_commerce_settings (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'USD',
  warehouse_name TEXT NOT NULL DEFAULT '',
  freight_base_cents INTEGER CHECK(freight_base_cents IS NULL OR freight_base_cents >= 0),
  zip_prefixes_json TEXT NOT NULL DEFAULT '[]',
  expires_at INTEGER CHECK(expires_at IS NULL OR expires_at > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,business_id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_commerce_products (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  id TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents >= 0),
  shipping_per_unit_cents INTEGER NOT NULL DEFAULT 0 CHECK(shipping_per_unit_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  moq INTEGER NOT NULL DEFAULT 1 CHECK(moq >= 1),
  lead_days INTEGER NOT NULL DEFAULT 0 CHECK(lead_days >= 0),
  asset_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,business_id,id),
  UNIQUE(space_id,business_id,sku),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS commerce_products_by_business
  ON jbr_commerce_products(space_id,business_id,updated_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_commerce_inventory (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  warehouse TEXT NOT NULL,
  stock INTEGER NOT NULL CHECK(stock >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved >= 0 AND reserved <= stock),
  as_of INTEGER NOT NULL CHECK(as_of > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,business_id,product_id,warehouse),
  FOREIGN KEY(product_id) REFERENCES jbr_commerce_products(id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS commerce_inventory_by_business
  ON jbr_commerce_inventory(space_id,business_id,warehouse,as_of DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_quote_tickets (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity >= 1),
  retail_price_cents INTEGER NOT NULL CHECK(retail_price_cents >= 0),
  zip TEXT NOT NULL,
  goods_cents INTEGER NOT NULL CHECK(goods_cents >= 0),
  freight_cents INTEGER CHECK(freight_cents IS NULL OR freight_cents >= 0),
  total_cents INTEGER CHECK(total_cents IS NULL OR total_cents >= 0),
  margin_cents INTEGER,
  expires_at INTEGER NOT NULL CHECK(expires_at > 0),
  status TEXT NOT NULL CHECK(status IN ('open','submitted','expired','rejected','approved')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(product_id) REFERENCES jbr_commerce_products(id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS quote_tickets_by_scope
  ON jbr_quote_tickets(space_id,business_id,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_quote_requests (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  quote_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  reference TEXT NOT NULL,
  neutral INTEGER NOT NULL CHECK(neutral IN (0,1)),
  consent INTEGER NOT NULL CHECK(consent IN (0,1)),
  approval_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending_approval','approved','rejected','completed')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,request_id),
  UNIQUE(approval_id),
  FOREIGN KEY(quote_id) REFERENCES jbr_quote_tickets(id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS quote_requests_by_scope
  ON jbr_quote_requests(space_id,business_id,status,created_at DESC);
