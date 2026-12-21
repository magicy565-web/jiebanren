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
IDEMPOTENT = ['start','join','cancel','rename','remove','business','edit_business','archive',
              'restore','buyer','edit_buyer','deal','follow']

# All reads scope through current membership, including history and archived work.
S = "(SELECT space_id FROM jbr_members WHERE actor=:actor)"
OWNER = "(SELECT space_id FROM jbr_members WHERE actor=:actor AND role='owner')"
ACTIVE = f"SELECT id FROM jbr_businesses WHERE space_id={S} AND archived=0"
READS = {
    'team': """SELECT s.id AS space_id,s.name,m.alias,m.role,m.id AS me,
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

# Business mutations are logged with server-generated identifiers only. The
# audit route keeps this query separate from the main snapshot so normal Space
# loads do not carry an extra history payload.
AUDIT = f"""SELECT id,action,entity_type,entity_id,actor_alias,metadata_json,created_at
  FROM jbr_business_audit WHERE space_id={S}
  ORDER BY created_at DESC,rowid DESC LIMIT :limit"""

CURRENT_RUN = f"""SELECT id FROM jbr_onboarding_runs WHERE space_id={S}
  ORDER BY created_at DESC,id DESC LIMIT 1"""
READS.update({
    'onboarding': f"""SELECT r.id,r.enterprise,r.goal,
      CASE WHEN m.role='owner' THEN r.owner_email ELSE '' END AS owner_email,
      r.owner_email_status,r.status,r.needs_user_gate,r.workspace_slug,r.workspace_url,
      r.plan_json,r.plan_hash,r.plan_revision,r.plan_status,
      r.error,r.created_at,r.updated_at FROM jbr_onboarding_runs r
      JOIN jbr_members m ON m.space_id=r.space_id AND m.actor=:actor
      WHERE r.space_id={S} AND r.id=({CURRENT_RUN}) LIMIT 1""",
    'onboarding_events': f"""SELECT id,run_id,event_key,event_type AS type,title,detail,payload_json,created_at
      FROM jbr_onboarding_events WHERE space_id={S} AND run_id=({CURRENT_RUN})
      AND event_type NOT IN ('command_sent','command_started','command_reply','approval_requested')
      ORDER BY created_at DESC,rowid DESC LIMIT 300""",
    'departments': f"""SELECT d.id,d.run_id,d.ref,d.name,d.scope,d.purpose,d.status,d.created_at,d.updated_at,
      coalesce((SELECT json_group_array(x.business_id) FROM jbr_department_businesses x
        WHERE x.space_id=d.space_id AND x.department_id=d.id),'[]') AS business_ids_json
      FROM jbr_departments d WHERE d.space_id={S} AND d.run_id=({CURRENT_RUN})
      ORDER BY d.created_at,d.rowid""",
    'agents': f"""SELECT a.id,a.run_id,a.department_id,a.ref,a.openmaus_bot_id,a.name,a.title,
      a.responsibilities,a.work_style,a.personality,a.habits,a.approval_policy,a.status,
      a.greeting,a.thread_id,a.created_at,a.updated_at,
      coalesce((SELECT json_group_array(x.business_id) FROM jbr_agent_businesses x
        WHERE x.space_id=a.space_id AND x.agent_id=a.id),'[]') AS business_ids_json
      FROM jbr_agents a WHERE a.space_id={S} AND a.run_id=({CURRENT_RUN})
      ORDER BY a.created_at,a.rowid""",
    'approvals': f"""SELECT id,run_id,agent_id,business_id,external_key,
      CASE WHEN external_key LIKE 'native:%' THEN 'native'
           WHEN external_key LIKE 'quote:%' THEN 'business_api'
           ELSE 'openmausbot' END AS source,
      CASE WHEN external_key LIKE 'native:%' THEN substr(external_key,8,36) ELSE '' END AS native_task_id,
      kind,title,detail,proposed_action,status,decision_note,created_at,updated_at FROM jbr_approvals
      WHERE space_id={S} ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 100""",
    'commands': f"""SELECT id,run_id,agent_id,business_id,text,status,result,thread_id,error,created_at,updated_at
      FROM jbr_agent_commands WHERE space_id={S} ORDER BY created_at DESC,rowid DESC LIMIT 50""",
    'activity': f"""SELECT * FROM (
      SELECT 'event:'||e.id AS id,'onboarding' AS type,e.title,e.detail,
        '' AS agent_id,'' AS business_id,e.created_at
        FROM jbr_onboarding_events e WHERE e.space_id={S}
        AND e.event_type NOT IN ('command_sent','command_started','command_reply','approval_requested')
      UNION ALL
      SELECT 'command:'||c.id,'command',c.text,c.result,c.agent_id,c.business_id,c.updated_at
        FROM jbr_agent_commands c WHERE c.space_id={S}
      UNION ALL
      SELECT 'approval:'||a.id,'approval',a.title,a.decision_note,a.agent_id,a.business_id,a.updated_at
        FROM jbr_approvals a WHERE a.space_id={S}
      ) ORDER BY created_at DESC LIMIT 100""",
    'native_tasks': f"""SELECT id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,
      context_refs_json,runtime,status,plan_json,result_json,approval_id,error,created_at,updated_at
      FROM jbr_native_tasks WHERE space_id={S} ORDER BY created_at DESC,rowid DESC LIMIT 100""",
    'native_receipts': f"""SELECT r.id,r.task_id,r.step,r.tool,r.effect,r.input_json,r.result_json,r.status,r.created_at
      FROM jbr_native_tool_receipts r WHERE r.space_id={S}
      ORDER BY r.created_at DESC,r.rowid DESC LIMIT 200""",
})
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


AUDIT_ENTITY = {
    'start': ('space', 'space_id'),
    'join': ('member', 'member_id'),
    'invite': ('space', None),
    'cancel': ('space', None),
    'rename': ('space', None),
    'remove': ('member', 'id'),
    'business': ('business', 'new_id'),
    'edit_business': ('business', 'id'),
    'archive': ('business', 'id'),
    'restore': ('business', 'id'),
    'buyer': ('buyer', 'new_id'),
    'edit_buyer': ('buyer', 'id'),
    'deal': ('deal', 'new_id'),
    'follow': ('deal', 'id'),
}


def audit_insert(action):
    entity_type, entity_key = AUDIT_ENTITY[action]
    if action == 'start':
        space = ':space_id'
        alias = ':alias'
    elif action == 'join':
        space = '(SELECT space_id FROM jbr_members WHERE actor=:actor)'
        alias = ':alias'
    else:
        space = '(SELECT space_id FROM jbr_members WHERE actor=:actor)'
        alias = '(SELECT alias FROM jbr_members WHERE actor=:actor)'
    entity = space if entity_key is None else ':' + entity_key
    return f"""INSERT INTO jbr_business_audit
      (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
      VALUES(:audit_id,{space},:actor,{alias},'{action}','{entity_type}',{entity},:audit_metadata,:now)"""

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
    WRITES[action].append(audit_insert(action))


def statement(sql):
    return [re.sub(r':(\w+)', '?', sql),re.findall(r':(\w+)',sql)]

MUTATION_INSERT = """INSERT INTO jbr_space_mutations
  (actor,request_id,action,payload_hash,space_id,result_json,created_at)
  VALUES(:actor,:request_id,:action,:payload_hash,
    COALESCE((SELECT space_id FROM jbr_members WHERE actor=:actor),:mutation_space_id),
    :result_json,:now)"""

CONTRACT = dict(fields=FIELDS, required=REQUIRED, versioned=VERSIONED, stages=STAGES,
                reads={k:statement(v) for k,v in READS.items()}, history=statement(HISTORY),
                writes={k:[statement(s) for s in seq] for k,seq in WRITES.items()})
CONTRACT['audit'] = statement(AUDIT)
CONTRACT['idempotent'] = IDEMPOTENT
CONTRACT['mutation_insert'] = statement(MUTATION_INSERT)

# Statements used by the durable OpenMausBot onboarding control plane. Values are
# always bound. Tenant IDs are derived from authenticated membership or the
# claimed job row, never accepted from an unauthenticated request body.
ONBOARDING = {
    'find_request': statement("""SELECT r.id,r.space_id,r.request_id,r.goal,r.owner_email,r.status,r.workspace_slug,r.workspace_url,r.alias,r.enterprise,r.needs_user_gate
      FROM jbr_onboarding_runs r JOIN jbr_members m ON m.space_id=r.space_id AND m.actor=:actor
      WHERE r.actor=:actor AND r.request_id=:request_id LIMIT 1"""),
    'start': [statement(s) for s in [
        "INSERT INTO jbr_spaces(id,name,created) VALUES(:space_id,:enterprise,:now)",
        "INSERT INTO jbr_members(actor,space_id,id,alias,role,joined) VALUES(:actor,:space_id,:member_id,:alias,'owner',:now)",
        "INSERT INTO jbr_onboarding_runs(id,space_id,actor,request_id,enterprise,alias,goal,owner_email,owner_email_status,status,needs_user_gate,workspace_slug,created_at,updated_at) VALUES(:run_id,:space_id,:actor,:request_id,:enterprise,:alias,:goal,:owner_email,'submitted','queued','',:workspace_slug,:now,:now)",
        "INSERT INTO jbr_provisioning_jobs(id,space_id,run_id,kind,idempotency_key,status,payload_json,created_at,updated_at) VALUES(:job_id,:space_id,:run_id,'provision',:request_id,'queued',:payload_json,:now,:now)",
        "INSERT INTO jbr_onboarding_events(id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at) VALUES(:event_id,:space_id,:run_id,'goal-received','goal_received','收到经营目标','已将独立空间的创建请求交给平台。',:event_payload,:now)"
    ]],
    'claim': statement("""UPDATE jbr_provisioning_jobs SET status='leased',attempts=attempts+1,
      lease_token_hash=:lease_hash,leased_by=:worker_id,lease_until=:lease_until,updated_at=:now
      WHERE id=(SELECT id FROM jbr_provisioning_jobs
        WHERE attempts<:max_attempts AND (status='queued' OR (status='leased' AND lease_until<=:now))
        AND (kind NOT IN ('command','approval_decision') OR EXISTS (
          SELECT 1 FROM jbr_onboarding_runs r WHERE r.id=jbr_provisioning_jobs.run_id
          AND r.space_id=jbr_provisioning_jobs.space_id AND r.status='ready'
          AND r.needs_user_gate='' AND r.omb_token_envelope_json<>'{}'))
        ORDER BY created_at,rowid LIMIT 1)
      AND (status='queued' OR lease_until<=:now)
      RETURNING id,space_id,run_id,kind,payload_json,attempts,lease_until"""),
    'job': statement("""SELECT id,space_id,run_id,kind,status,payload_json,lease_token_hash,lease_until,attempts,completion_hash
      FROM jbr_provisioning_jobs WHERE id=:job_id"""),
    'prior_events': statement("""SELECT event_key,event_type AS type,title,detail,payload_json,created_at
      FROM jbr_onboarding_events WHERE space_id=:space_id AND run_id=:run_id ORDER BY created_at,rowid"""),
    'existing_event': statement("""SELECT event_type AS type,title,detail,payload_json FROM jbr_onboarding_events
      WHERE space_id=:space_id AND run_id=:run_id AND event_key=:event_key"""),
    'renew_lease': statement("""UPDATE jbr_provisioning_jobs SET lease_until=:lease_until,updated_at=:now
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now"""),
    'update_run_event': statement("""UPDATE jbr_onboarding_runs SET
      status=CASE WHEN :event_type IN ('workspace_started','workspace_ready') THEN 'provisioning'
        WHEN :event_type='plan_generated' THEN 'configuring' ELSE status END,
      workspace_url=CASE WHEN :workspace_url='' THEN workspace_url ELSE :workspace_url END,
      plan_json=CASE WHEN :event_type='plan_generated' THEN :plan_json ELSE plan_json END,
      plan_hash=CASE WHEN :event_type='plan_generated' THEN :plan_hash ELSE plan_hash END,
      plan_revision=CASE WHEN :event_type='plan_generated' THEN plan_revision+1 ELSE plan_revision END,
      plan_status=CASE :event_type WHEN 'plan_generated' THEN 'proposed' WHEN 'department_added' THEN 'applying'
        WHEN 'agent_added' THEN 'applying' ELSE plan_status END,updated_at=:now
      WHERE id=:run_id AND space_id=:space_id AND EXISTS (SELECT 1 FROM jbr_provisioning_jobs j
        WHERE j.id=:job_id AND j.status='leased' AND j.lease_token_hash=:lease_hash AND j.lease_until>:now)"""),
    'insert_business': statement("""INSERT INTO jbr_businesses(space_id,id,name,region,brand,mode,memo,updated)
      SELECT :space_id,:business_id,:name,:region,:brand,:mode,:memo,:now
      WHERE EXISTS (SELECT 1 FROM jbr_provisioning_jobs WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'insert_business_ref': statement("""INSERT INTO jbr_onboarding_business_refs(space_id,run_id,ref,business_id)
      SELECT :space_id,:run_id,:ref,:business_id WHERE EXISTS (SELECT 1 FROM jbr_provisioning_jobs
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'insert_department': statement("""INSERT INTO jbr_departments(space_id,id,run_id,ref,name,scope,purpose,status,created_at,updated_at)
      SELECT :space_id,:department_id,:run_id,:ref,:name,:scope,:purpose,'active',:now,:now WHERE EXISTS
      (SELECT 1 FROM jbr_provisioning_jobs WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'insert_department_business': statement("""INSERT INTO jbr_department_businesses(space_id,department_id,business_id)
      SELECT :space_id,:department_id,:business_id WHERE EXISTS (SELECT 1 FROM jbr_provisioning_jobs
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'insert_agent': statement("""INSERT INTO jbr_agents(space_id,id,run_id,department_id,ref,openmaus_bot_id,name,title,responsibilities,
      work_style,personality,habits,approval_policy,status,greeting,thread_id,created_at,updated_at)
      SELECT :space_id,:agent_id,:run_id,:department_id,:ref,:bot_id,:name,:title,:responsibilities,:work_style,:personality,
      :habits,:approval_policy,'active',:greeting,:thread_id,:now,:now WHERE EXISTS (SELECT 1 FROM jbr_provisioning_jobs
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'insert_agent_business': statement("""INSERT INTO jbr_agent_businesses(space_id,agent_id,business_id)
      SELECT :space_id,:agent_id,:business_id WHERE EXISTS (SELECT 1 FROM jbr_provisioning_jobs
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'complete_run': statement("""UPDATE jbr_onboarding_runs SET status=:run_status,needs_user_gate=:gate,
      workspace_url=CASE WHEN :workspace_url='' THEN workspace_url ELSE :workspace_url END,
      plan_status=CASE WHEN :run_status='ready' THEN 'ready' WHEN :run_status='failed' THEN 'failed' ELSE plan_status END,
      error=:error,updated_at=:now
      WHERE id=:run_id AND space_id=:space_id AND EXISTS (SELECT 1 FROM jbr_provisioning_jobs
      WHERE id=:job_id AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now)"""),
    'complete_job': statement("""UPDATE jbr_provisioning_jobs SET status=:job_status,result_json=:result_json,error=:error,completion_hash=:completion_hash,
      payload_json='{}',lease_token_hash=NULL,lease_until='',leased_by='',updated_at=:now WHERE id=:job_id AND space_id=:space_id
      AND status='leased' AND lease_token_hash=:lease_hash AND lease_until>:now"""),
    'pairing_attempt_count': statement("""SELECT count(*) AS n FROM jbr_pairing_attempts
      WHERE space_id=:space_id AND run_id=:run_id AND attempted_at>:since"""),
    'pairing_attempt': statement("""SELECT status,error FROM jbr_pairing_attempts WHERE space_id=:space_id AND run_id=:run_id AND request_id=:request_id"""),
    'insert_pairing_attempt': statement("""INSERT INTO jbr_pairing_attempts(id,space_id,run_id,actor,request_id,status,attempted_at)
      VALUES(:id,:space_id,:run_id,:actor,:request_id,'pending',:now)"""),
    'pairing_attempt_result': statement("""UPDATE jbr_pairing_attempts SET status=:status,error=:error
      WHERE space_id=:space_id AND run_id=:run_id AND request_id=:request_id AND status='pending'"""),
    'pairing_run_prepared': statement("""UPDATE jbr_onboarding_runs SET status='configuring',needs_user_gate='',error='',
      owner_email_status='pairing_completed',omb_token_envelope_json=:envelope_json,updated_at=:now
      WHERE id=:run_id AND space_id=:space_id AND status IN ('needs_user','ready') AND needs_user_gate='pairing'"""),
}
CONTRACT['onboarding'] = ONBOARDING

