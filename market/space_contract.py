"""Shared parameterized commands for local SQLite and the hosted D1 Worker.
Only the service supplies actor, ids, clock, invite hash and validated source.
"""
import re

BUSINESS = {'name': 90, 'region': 80, 'brand': 80, 'mode': 80, 'memo': 1000}
BUYER = {'name': 90, 'region': 80, 'contact': 100, 'channel': 160, 'memo': 1000}
FOLLOW = {'stage': 12, 'note': 2000, 'next_step': 200, 'due': 10, 'assignee': 36}
FIELDS = {
    'start': {**BUSINESS, 'enterprise': 90, 'alias': 48},
    'join': {'code': 64, 'alias': 48},
    'invite': {}, 'cancel': {}, 'remove': {'id': 36}, 'rename': {'enterprise': 90},
    'business': BUSINESS, 'edit_business': {**BUSINESS, 'id': 36},
    'archive': {'id': 36}, 'restore': {'id': 36},
    'buyer': BUYER, 'edit_buyer': {**BUYER, 'id': 36},
    'deal': {**FOLLOW, 'business_id': 36, 'buyer_id': 36, 'subject': 120, 'source': 64},
    'follow': {**FOLLOW, 'id': 36}
}
REQUIRED = ['enterprise','alias','name','id','business_id','buyer_id','subject','stage','code']
VERSIONED = ['edit_business','edit_buyer','follow','archive','restore']
STAGES = ['new','clarify','quote','replied','sample','talk','paused','closed']

# All reads scope through current membership, including history and archived work.
S = "(SELECT space_id FROM jbr_members WHERE actor=:actor)"
OWNER = "(SELECT space_id FROM jbr_members WHERE actor=:actor AND role='owner')"
ACTIVE = f"SELECT id FROM jbr_businesses WHERE space_id={S} AND archived=0"
READS = {
    'team': """SELECT s.name,m.alias,m.role,m.id AS me,
      CASE WHEN m.role='owner' THEN s.invite_until END AS invite_until
      FROM jbr_members m JOIN jbr_spaces s ON s.id=m.space_id WHERE m.actor=:actor""",
    'members': f"SELECT id,alias,role FROM jbr_members WHERE space_id={S} ORDER BY joined",
    'businesses': f"""SELECT id,name,region,brand,mode,memo,archived,revision,updated
      FROM jbr_businesses WHERE space_id={S} ORDER BY archived,updated DESC""",
    'buyers': f"""SELECT id,name,region,contact,channel,memo,revision,updated
      FROM jbr_buyers WHERE space_id={S} ORDER BY updated DESC""",
    'deals': f"""SELECT d.id,d.business_id,d.buyer_id,d.subject,d.source,d.created,
      e.stage,e.revision,e.note,e.next_step,e.due,e.assignee,e.author,e.created AS updated
      FROM jbr_deals d JOIN jbr_events e ON e.space_id=d.space_id AND e.deal_id=d.id
      AND e.revision=(SELECT max(revision) FROM jbr_events WHERE space_id=d.space_id AND deal_id=d.id)
      WHERE d.space_id={S} ORDER BY e.created DESC"""
}
HISTORY = f"""SELECT revision,stage,note,next_step,due,assignee,author,created FROM jbr_events
  WHERE space_id={S} AND deal_id=:id AND revision<:before ORDER BY revision DESC LIMIT 50"""

def insert_event(first):
    revision = '1' if first else ':revision+1'
    ident = ':new_id' if first else ':id'
    # A missing parent, invalid assignee or stale revision aborts the entire batch,
    # including the new deal. NOT NULL and the composite FK enforce membership.
    return f"""INSERT INTO jbr_events(space_id,deal_id,revision,stage,note,next_step,due,assignee,author,created)
      VALUES({S},(SELECT id FROM jbr_deals d WHERE space_id={S} AND id={ident}
        AND business_id IN ({ACTIVE})
        AND (SELECT coalesce(max(revision),0) FROM jbr_events WHERE space_id=d.space_id AND deal_id=d.id)={':revision' if not first else '0'}),
        {revision},:stage,:note,:next_step,:due,
        CASE WHEN :assignee='' THEN '' ELSE (SELECT id FROM jbr_members WHERE space_id={S} AND id=:assignee) END,
        (SELECT alias FROM jbr_members WHERE actor=:actor),:now)"""

ADD_BUSINESS = f"""INSERT INTO jbr_businesses(space_id,id,name,region,brand,mode,memo,updated)
  VALUES({S},:new_id,:name,:region,:brand,:mode,:memo,:now)"""
WRITES = {
    'start': [
        "INSERT INTO jbr_spaces(id,name,created) VALUES(:space_id,:enterprise,:now)",
        "INSERT INTO jbr_members VALUES(:actor,:space_id,:member_id,:alias,'owner',:now)",
        ADD_BUSINESS
    ],
    'join': [
        """INSERT INTO jbr_members VALUES(:actor,
          (SELECT id FROM jbr_spaces WHERE invite_hash=:digest AND invite_until>:now),
          :member_id,:alias,'member',:now)""",
        f"UPDATE jbr_spaces SET invite_hash=NULL,invite_until=NULL WHERE id={S} AND invite_hash=:digest"
    ],
    'invite': [f"UPDATE jbr_spaces SET invite_hash=:digest,invite_until=:until WHERE id={OWNER}"],
    'cancel': [f"UPDATE jbr_spaces SET invite_hash=NULL,invite_until=NULL WHERE id={OWNER}"],
    'rename': [f"UPDATE jbr_spaces SET name=:enterprise WHERE id={OWNER}"],
    'remove': [f"DELETE FROM jbr_members WHERE space_id={OWNER} AND id=:id AND role='member'"],
    'business': [ADD_BUSINESS],
    'edit_business': [f"""UPDATE jbr_businesses SET name=:name,region=:region,brand=:brand,mode=:mode,
      memo=:memo,revision=revision+1,updated=:now WHERE space_id={S} AND id=:id AND revision=:revision"""],
    **{action:[f"""UPDATE jbr_businesses SET archived={value},revision=revision+1,updated=:now
       WHERE space_id={S} AND id=:id AND revision=:revision AND archived<>{value}"""]
       for action,value in [('archive',1),('restore',0)]},
    'buyer': [f"""INSERT INTO jbr_buyers(space_id,id,name,region,contact,channel,memo,updated)
      VALUES({S},:new_id,:name,:region,:contact,:channel,:memo,:now)"""],
    'edit_buyer': [f"""UPDATE jbr_buyers SET name=:name,region=:region,contact=:contact,channel=:channel,
      memo=:memo,revision=revision+1,updated=:now WHERE space_id={S} AND id=:id AND revision=:revision"""],
    'deal': [f"""INSERT INTO jbr_deals(space_id,id,business_id,buyer_id,subject,source,created)
        VALUES({S},:new_id,(SELECT id FROM jbr_businesses WHERE space_id={S} AND id=:business_id AND archived=0),
        (SELECT id FROM jbr_buyers WHERE space_id={S} AND id=:buyer_id),:subject,NULLIF(:source,''),:now)""",
        insert_event(True)],
    'follow': [insert_event(False)]
}

# Bind the membership shown on the form in each write. Membership can be revoked
# or replaced between a read and a D1 batch, so a preflight lookup alone is insufficient.
for action, seq in list(WRITES.items()):
    if action not in ('start', 'join'):
        WRITES[action] = [sql.replace("WHERE actor=:actor", "WHERE actor=:actor AND id=:member") for sql in seq]


def statement(sql):
    return [re.sub(r':(\w+)', '?', sql),re.findall(r':(\w+)',sql)]

CONTRACT = dict(fields=FIELDS, required=REQUIRED, versioned=VERSIONED, stages=STAGES,
                reads={k:statement(v) for k,v in READS.items()}, history=statement(HISTORY),
                writes={k:[statement(s) for s in seq] for k,seq in WRITES.items()})

