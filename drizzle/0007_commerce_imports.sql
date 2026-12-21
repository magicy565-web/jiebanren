-- Durable, tenant-scoped import receipts for real catalog and inventory loads.
-- The payload itself is not retained. Only its hash, source and bounded result
-- are stored so retries are safe without copying supplier files into the audit log.
CREATE TABLE IF NOT EXISTS jbr_commerce_imports (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('products','inventory')),
  source TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  row_count INTEGER NOT NULL CHECK(row_count >= 0),
  result_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,request_id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS commerce_imports_by_business
  ON jbr_commerce_imports(space_id,business_id,created_at DESC);
