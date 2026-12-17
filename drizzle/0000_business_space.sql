CREATE TABLE IF NOT EXISTS jbr_spaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_hash TEXT UNIQUE,
  invite_until TEXT,
  created TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_members (
  actor TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  id TEXT NOT NULL UNIQUE,
  alias TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','member')),
  joined TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS members_by_space ON jbr_members(space_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_businesses (
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  brand TEXT NOT NULL,
  mode TEXT NOT NULL,
  memo TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 1,
  updated TEXT NOT NULL,
  PRIMARY KEY(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_buyers (
  space_id TEXT NOT NULL REFERENCES jbr_spaces(id),
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  contact TEXT NOT NULL,
  channel TEXT NOT NULL,
  memo TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated TEXT NOT NULL,
  PRIMARY KEY(space_id,id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_deals (
  space_id TEXT NOT NULL,
  id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  buyer_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  source TEXT,
  created TEXT NOT NULL,
  PRIMARY KEY(space_id,id),
  UNIQUE(space_id,source),
  FOREIGN KEY(space_id,business_id) REFERENCES jbr_businesses(space_id,id),
  FOREIGN KEY(space_id,buyer_id) REFERENCES jbr_buyers(space_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS deals_by_business ON jbr_deals(space_id,business_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS deals_by_buyer ON jbr_deals(space_id,buyer_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS jbr_events (
  space_id TEXT NOT NULL,
  deal_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  stage TEXT NOT NULL CHECK(stage IN ('new','clarify','quote','replied','sample','talk','paused','closed')),
  note TEXT NOT NULL,
  next_step TEXT NOT NULL,
  due TEXT NOT NULL,
  assignee TEXT NOT NULL,
  author TEXT NOT NULL,
  created TEXT NOT NULL,
  PRIMARY KEY(space_id,deal_id,revision),
  FOREIGN KEY(space_id,deal_id) REFERENCES jbr_deals(space_id,id)
);
