-- DRAFT ONLY (contract v0.1). NOT a migration: do not move into drizzle/ or run
-- against any database until the owner approves the contract.
-- Additive only: no existing table is dropped; existing columns are untouched
-- except where noted as "later migration".

-- Business: extend via new columns (later migration, ALTER TABLE jbr_businesses ADD ...):
--   goal TEXT NOT NULL DEFAULT '',
--   strategy_json TEXT NOT NULL DEFAULT '{}',
--   budget_json TEXT NOT NULL DEFAULT '{}',
--   lifecycle TEXT NOT NULL DEFAULT 'draft' CHECK(lifecycle IN ('draft','active','paused','archived'))

CREATE TABLE IF NOT EXISTS jbr_business_versions (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  strategy_json TEXT NOT NULL,
  budget_json TEXT NOT NULL,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(space_id,business_id,version),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);

CREATE TABLE IF NOT EXISTS jbr_business_memory (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  id TEXT NOT NULL,
  fact TEXT NOT NULL,
  source_ref TEXT NOT NULL DEFAULT '',
  author_kind TEXT NOT NULL CHECK(author_kind IN ('human','agent_draft')),
  confirmed_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);

CREATE TABLE IF NOT EXISTS jbr_leads (
  space_id TEXT NOT NULL,
  id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  source TEXT NOT NULL,
  trust TEXT NOT NULL CHECK(trust IN ('unverified','self_declared','rule_checked','human_reviewed')),
  state TEXT NOT NULL CHECK(state IN ('new','qualifying','qualified','rejected','expired')),
  summary TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  UNIQUE(space_id,source),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);

CREATE TABLE IF NOT EXISTS jbr_opportunities (
  space_id TEXT NOT NULL,
  id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  lead_id TEXT,
  market_ref TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK(kind IN ('rfq','supply','dealer','other')),
  trust TEXT NOT NULL CHECK(trust IN ('unverified','self_declared','rule_checked','human_reviewed')),
  state TEXT NOT NULL CHECK(state IN ('open','pursuing','converted','lost','expired','withdrawn')),
  expires_at TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id),
  FOREIGN KEY(space_id,lead_id) REFERENCES jbr_leads(space_id,id)
);

-- Deal: extend jbr_deals via new columns (later migration):
--   opportunity_id TEXT, outcome TEXT CHECK(outcome IN ('','won','lost','cancelled')) DEFAULT '',
--   outcome_reason TEXT DEFAULT ''

-- AI organization: owned by Business, versioned. Replaces UNIQUE(space_id)
-- onboarding limit conceptually; jbr_onboarding_runs is kept as-is.
CREATE TABLE IF NOT EXISTS jbr_agent_teams (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('proposed','active','superseded','failed')),
  spec_json TEXT NOT NULL,
  spec_hash TEXT NOT NULL,
  sync_state TEXT NOT NULL DEFAULT 'pending' CHECK(sync_state IN ('pending','syncing','synced','failed')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(space_id,business_id,version),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);

-- jbr_agents later migration: relax CHECK(approval_policy='ask') to
-- IN ('ask','ask_external','auto_internal'); add team_version, external_bot_id.

CREATE TABLE IF NOT EXISTS jbr_resource_grants (
  space_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  id TEXT NOT NULL,
  capability TEXT NOT NULL,
  credential_ref TEXT NOT NULL DEFAULT '',
  budget_cap_minor INTEGER NOT NULL DEFAULT 0 CHECK(budget_cap_minor >= 0),
  currency TEXT NOT NULL DEFAULT '',
  granted_by TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','revoked')),
  created_at TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);

CREATE TABLE IF NOT EXISTS jbr_domain_events (
  space_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  contract_version TEXT NOT NULL,
  type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  business_id TEXT,
  actor_kind TEXT NOT NULL CHECK(actor_kind IN ('human','agent','system','external')),
  actor_id TEXT NOT NULL,
  subject_kind TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_revision INTEGER NOT NULL DEFAULT 0,
  related_json TEXT NOT NULL DEFAULT '[]',
  idempotency_key TEXT NOT NULL,
  causation_id TEXT NOT NULL DEFAULT '',
  correlation_id TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  payload_ref TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(space_id,event_id),
  UNIQUE(space_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS domain_events_by_subject ON jbr_domain_events(space_id,subject_kind,subject_id,subject_revision);
CREATE INDEX IF NOT EXISTS domain_events_by_time ON jbr_domain_events(space_id,occurred_at);

CREATE TABLE IF NOT EXISTS jbr_capability_calls (
  space_id TEXT NOT NULL,
  call_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  capability_version TEXT NOT NULL,
  input_ref TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  approval_id TEXT,
  dedupe_key TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('requested','authorized','dispatched','succeeded','failed','unknown')),
  budget_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK(budget_cost_minor >= 0),
  receipt_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(space_id,call_id),
  UNIQUE(space_id,dedupe_key),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id)
);
