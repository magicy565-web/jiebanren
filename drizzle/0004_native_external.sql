-- Idempotent external action receipts. A sending or unknown row is a fence
-- against silently sending the same external message twice after a crash.
CREATE TABLE IF NOT EXISTS jbr_native_external_receipts (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  tool TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('sending','sent','failed','unknown')),
  provider_receipt_json TEXT NOT NULL DEFAULT '{}',
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,tool,idempotency_key),
  FOREIGN KEY(space_id,task_id) REFERENCES jbr_native_tasks(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS native_external_by_task
  ON jbr_native_external_receipts(space_id,task_id,created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS native_external_recovery
  ON jbr_native_external_receipts(space_id,status,updated_at);
