-- Durable, tenant-scoped onboarding and OpenMausBot provisioning state.
-- No sample businesses, agents, credentials, or activity are seeded here.
CREATE TABLE IF NOT EXISTS jbr_onboarding_runs (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  actor TEXT NOT NULL REFERENCES jbr_members(actor),
  request_id TEXT NOT NULL,
  enterprise TEXT NOT NULL,
  alias TEXT NOT NULL,
  goal TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  owner_email_status TEXT NOT NULL CHECK(owner_email_status IN ('submitted','pairing_completed')),
  status TEXT NOT NULL CHECK(status IN ('queued','provisioning','planning','configuring','needs_user','ready','failed')),
  needs_user_gate TEXT NOT NULL DEFAULT '' CHECK(needs_user_gate IN ('','openmausbot_login','pairing','plan_request','ai_setup','owner_approval')),
  workspace_slug TEXT NOT NULL,
  workspace_url TEXT NOT NULL DEFAULT '',
  plan_json TEXT NOT NULL DEFAULT '{}',
  plan_hash TEXT NOT NULL DEFAULT '',
  plan_revision INTEGER NOT NULL DEFAULT 0 CHECK(plan_revision BETWEEN 0 AND 1000),
  plan_status TEXT NOT NULL DEFAULT 'none' CHECK(plan_status IN ('none','proposed','applying','ready','failed')),
  omb_token_envelope_json TEXT NOT NULL DEFAULT '{}',
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(actor,request_id),
  UNIQUE(space_id),
  UNIQUE(space_id,id),
  UNIQUE(workspace_slug)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS onboarding_runs_by_space ON jbr_onboarding_runs(space_id,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_provisioning_jobs (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  run_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('provision','configure_team','plan','command','approval_decision')),
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','leased','waiting_user','done','failed')),
  payload_json TEXT NOT NULL,
  lease_token_hash TEXT,
  leased_by TEXT NOT NULL DEFAULT '',
  lease_until TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 100),
  result_json TEXT NOT NULL DEFAULT '{}',
  completion_hash TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,idempotency_key),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS provisioning_jobs_queue ON jbr_provisioning_jobs(status,lease_until,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS provisioning_jobs_by_space ON jbr_provisioning_jobs(space_id,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_onboarding_events (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK(event_type IN (
    'goal_received','goal_supplement','workspace_started','workspace_ready','plan_requested','plan_generated',
    'department_added','agent_added','agent_greeting','approval_requested','planner_configured',
    'command_sent','command_reply','team_ready','tenant_paired','provider_required',
    'command_started','step_failed','needs_user','ready','failed','retry_requested'
  )),
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  UNIQUE(space_id,run_id,event_key),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS onboarding_events_by_run ON jbr_onboarding_events(space_id,run_id,created_at,id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_onboarding_business_refs (
  space_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  business_id TEXT NOT NULL,
  PRIMARY KEY(space_id,run_id,ref),
  UNIQUE(space_id,business_id),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_departments (
  space_id TEXT NOT NULL,
  id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  name TEXT NOT NULL,
  scope TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('active','paused','failed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  UNIQUE(space_id,run_id,ref),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_department_businesses (
  space_id TEXT NOT NULL,
  department_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  PRIMARY KEY(space_id,department_id,business_id),
  FOREIGN KEY(space_id,department_id) REFERENCES jbr_departments(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_agents (
  space_id TEXT NOT NULL,
  id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  department_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  openmaus_bot_id TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  responsibilities TEXT NOT NULL,
  work_style TEXT NOT NULL DEFAULT '',
  personality TEXT NOT NULL DEFAULT '',
  habits TEXT NOT NULL DEFAULT '',
  approval_policy TEXT NOT NULL DEFAULT 'ask' CHECK(approval_policy='ask'),
  status TEXT NOT NULL CHECK(status IN ('active','paused','failed')),
  greeting TEXT NOT NULL,
  thread_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  UNIQUE(space_id,run_id,ref),
  UNIQUE(space_id,openmaus_bot_id),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id),
  FOREIGN KEY(space_id,department_id) REFERENCES jbr_departments(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_agent_businesses (
  space_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  PRIMARY KEY(space_id,agent_id,business_id),
  FOREIGN KEY(space_id,agent_id) REFERENCES jbr_agents(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS agents_by_department ON jbr_agents(space_id,department_id,status);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_agent_commands (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  run_id TEXT NOT NULL,
  agent_id TEXT,
  business_id TEXT,
  request_id TEXT NOT NULL,
  text TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','working','needs_owner','completed','failed')),
  result TEXT NOT NULL DEFAULT '',
  thread_id TEXT NOT NULL DEFAULT '',
  send_id TEXT NOT NULL,
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,request_id),
  UNIQUE(space_id,send_id),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id),
  FOREIGN KEY(space_id,agent_id) REFERENCES jbr_agents(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS commands_by_space ON jbr_agent_commands(space_id,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_approvals (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  run_id TEXT NOT NULL,
  agent_id TEXT,
  business_id TEXT,
  external_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('quote','budget','authorization','external_message','other')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  proposed_action TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','completed')),
  decision_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(space_id,run_id,external_key),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id),
  FOREIGN KEY(space_id,agent_id) REFERENCES jbr_agents(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS approvals_by_space ON jbr_approvals(space_id,status,created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_pairing_attempts (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  actor TEXT NOT NULL,
  request_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','saved','failed')),
  error TEXT NOT NULL DEFAULT '',
  attempted_at TEXT NOT NULL,
  UNIQUE(space_id,run_id,request_id),
  FOREIGN KEY(space_id,run_id) REFERENCES jbr_onboarding_runs(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS pairing_attempts_rate ON jbr_pairing_attempts(space_id,run_id,attempted_at);
