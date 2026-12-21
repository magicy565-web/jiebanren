-- Durable native Agent tasks and read-only tool receipts.
-- No tasks, tools, approvals or model results are seeded here.
CREATE TABLE IF NOT EXISTS jbr_native_tasks (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  business_id TEXT,
  request_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  objective TEXT NOT NULL,
  done_when TEXT NOT NULL,
  context_refs_json TEXT NOT NULL DEFAULT '[]',
  runtime TEXT NOT NULL DEFAULT 'native' CHECK(runtime='native'),
  status TEXT NOT NULL CHECK(status IN ('queued','leased','running','needs_approval','completed','rejected','failed')),
  plan_json TEXT NOT NULL DEFAULT '{}',
  result_json TEXT NOT NULL DEFAULT '{}',
  approval_id TEXT NOT NULL DEFAULT '',
  decision_json TEXT NOT NULL DEFAULT '{}',
  lease_token_hash TEXT NOT NULL DEFAULT '',
  leased_by TEXT NOT NULL DEFAULT '',
  lease_until TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 100),
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,id),
  UNIQUE(space_id,request_id),
  UNIQUE(space_id,idempotency_key),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id),
  FOREIGN KEY(space_id,agent_id) REFERENCES jbr_agents(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
-- Required by the tenant-scoped composite foreign key on tool receipts. This
-- also repairs databases created before the composite uniqueness was explicit.
CREATE UNIQUE INDEX IF NOT EXISTS native_tasks_space_id_unique ON jbr_native_tasks(space_id,id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS native_tasks_queue ON jbr_native_tasks(status,lease_until,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS native_tasks_by_space ON jbr_native_tasks(space_id,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_native_tool_receipts (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  step INTEGER NOT NULL CHECK(step BETWEEN 0 AND 100),
  tool TEXT NOT NULL,
  effect TEXT NOT NULL CHECK(effect IN ('read','draft','external')),
  input_json TEXT NOT NULL DEFAULT '{}',
  result_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL CHECK(status IN ('completed','failed')),
  created_at TEXT NOT NULL,
  UNIQUE(space_id,task_id,step),
  FOREIGN KEY(space_id,task_id) REFERENCES jbr_native_tasks(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS native_receipts_by_task ON jbr_native_tool_receipts(space_id,task_id,step);
