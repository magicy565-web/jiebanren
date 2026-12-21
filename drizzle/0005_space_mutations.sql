-- Idempotency receipts for Space business mutations. Only successful writes are
-- recorded. Invite codes remain outside this table because they are bearer
-- values and must not be persisted in a replay receipt.
CREATE TABLE IF NOT EXISTS jbr_space_mutations (
  actor TEXT NOT NULL,
  request_id TEXT NOT NULL,
  action TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  space_id TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(actor,request_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS space_mutations_by_space
  ON jbr_space_mutations(space_id,created_at DESC);
