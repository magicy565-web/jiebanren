-- Business mutation audit trail. Store only identifiers and server-generated
-- metadata so contact details, notes and credentials never enter the audit log.
CREATE TABLE IF NOT EXISTS jbr_business_audit (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  actor TEXT NOT NULL,
  actor_alias TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS business_audit_by_space
  ON jbr_business_audit(space_id,created_at DESC,id DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS business_audit_by_entity
  ON jbr_business_audit(space_id,entity_type,entity_id,created_at DESC);
