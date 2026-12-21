"""HTTP contract tests. SQLite only. The pairing exchange is intercepted in-process."""
import base64
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import hashlib
import json
from pathlib import Path
import secrets
import sqlite3
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import uuid

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from starlette.testclient import TestClient

from .app import create_app
from .onboarding import _validate_plan


def uid():
    return str(uuid.uuid4())


PLAN = {
    'businesses': [
        dict(id='one', name='TEST B2B', region='Germany', brand='', mode='B2B', memo=''),
        dict(id='two', name='TEST DTC', region='Europe', brand='', mode='DTC', memo=''),
    ],
    'departments': [
        dict(id='sales', name='TEST Sales', scope='Wholesale', purpose='Retailers', business_ref='one'),
        dict(id='shared', name='TEST Shared', scope='Cross-market', purpose='Capacity', business_ref=''),
    ],
    'agents': [
        dict(id='sales-lead', name='Test1', title='Account manager', responsibilities=['Find opportunities'],
             style='direct', personality='curious', habits='weekly review', department_id='sales', business_ref='one'),
        dict(id='supply', name='Test2', title='Supply lead', responsibilities=['Coordinate supply'],
             style='calm', personality='careful', habits='flag conflicts', department_id='shared', business_ref=''),
    ],
}
PLAN_HASH = hashlib.sha256(json.dumps(PLAN, separators=(',', ':')).encode()).hexdigest()


class OnboardingFixture(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.token = secrets.token_hex(32)
        self.kek = secrets.token_bytes(32)
        self.domain = 'fleet.example.invalid'
        self.db = str(Path(folder.name) / 'market.db')
        self.settings = dict(DATABASE=self.db, SECRET_KEY=secrets.token_hex(32),
                             OMB_FLEET_DOMAIN=self.domain, JBR_PROVISIONER_TOKEN=self.token,
                             JBR_OMB_TOKEN_KEK=base64.b64encode(self.kek).decode())
        self.app = create_app(self.settings)
        self.owner = self.account('owner')
        self.connector = TestClient(self.app, headers={'authorization': 'Bearer ' + self.token})
        self.info = dict(enterprise='TEST Corporation', alias='TEST owner', goal='Make custom textiles for export.',
                         owner_email='owner@example.invalid', request_id=uid())

    def account(self, name):
        client = TestClient(self.app)
        client.headers['X-CSRF-Token'] = client.get('/api/session').json()['csrf']
        response = client.post('/api/register', json=dict(
            name=name, email=name+'@example.invalid', role='operator', password='TEST-unique-pass-12345'))
        self.assertEqual(response.status_code, 201)
        client.headers['X-CSRF-Token'] = response.json()['csrf']
        return client

    def snapshot(self, client=None):
        response = (client or self.owner).get('/api/space')
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn('no-store', response.headers['cache-control'])
        return response.json()

    def post(self, url, data, status=200, client=None):
        response = (client or self.owner).post(url, json=data)
        self.assertEqual(response.status_code, status, url + ' ' + response.text[:500])
        self.assertIn('no-store', response.headers['cache-control'])
        return response.json()

    def start(self):
        reply = self.post('/api/space/onboarding', self.info)
        self.rid, self.sid = reply['run_id'], reply['space_id']
        self.slug = 'jbr-' + hashlib.sha256(self.sid.encode()).hexdigest()[:16]
        self.origin = 'https://' + self.slug + '.' + self.domain
        self.base = '/api/space/onboarding/' + self.rid + '/'
        self.member = self.snapshot()['team']['me']
        return reply

    def action(self, name, status=200, **kwargs):
        return self.post(self.base + name, {**dict(member=self.member, request_id=uid()), **kwargs}, status)

    def claim(self, expected, status=200):
        result = self.post('/api/provisioner/claim', {'worker_id': 'test-'+uid()}, status, self.connector)
        if expected is None:
            self.assertIsNone(result.get('job'))
            return
        self.job = result['job']
        self.assertEqual(self.job['kind'], expected)
        self.assertEqual(self.job['run_id'], self.rid)
        self.assertEqual(self.job['payload']['workspace_slug'], self.slug)
        self.assertEqual(self.job['payload']['owner_email'], self.info['owner_email'])
        self.job_path = '/api/provisioner/jobs/' + self.job['id'] + '/'
        return self.job['payload']

    def signal(self, name, data, status=200):
        return self.post(self.job_path + name, {'lease_token': self.job['lease_token'], **data},
                         status, self.connector)

    def event(self, kind, payload=None, status=200, key=None):
        return self.signal('events', dict(type=kind, event_key=key or (kind+':'+self.rid),
                          title='Event '+kind, detail='', payload=payload or {}), status)

    def complete(self, state, gate='', result=None, status=200):
        return self.signal('complete', dict(status=state, needs_user_gate=gate, result=result or {}), status)

    def provision(self):
        self.start()
        self.assertNotIn('omb_token_envelope', self.claim('provision'))
        self.event('workspace_started')
        self.event('workspace_ready', dict(workspace_url=self.origin, workspace_slug=self.slug))
        self.complete('needs_user', 'pairing')

    def pair(self):
        token = 'omb_sess_' + secrets.token_urlsafe(32)
        code, request_id = 'ABC2-DEF3-GHJ4', uid()
        response = MagicMock(status=200)
        response.headers.get_content_type.return_value = 'application/json'
        response.read.return_value = json.dumps({'token': token, 'session': {'scopes': ['client','admin']}}).encode()
        with patch('market.onboarding.urllib.request.build_opener') as opener:
            opener.return_value.open.return_value.__enter__.return_value = response
            reply = self.action('pair', pairing_code=code, request_id=request_id)
            self.assertEqual(reply['status'], 'configuring')
            self.assertTrue(self.action('pair', pairing_code=code, request_id=request_id)['reused'])
            opener.return_value.open.assert_called_once()
            req = opener.return_value.open.call_args[0][0]
            self.assertEqual(req.full_url, self.origin+'/api/auth/pair')
            self.assertEqual(json.loads(req.data)['code'], code.replace('-', ''))
        snap = self.snapshot()
        self.assertEqual(snap['onboarding']['owner_email_status'], 'pairing_completed')
        self.assertNotIn('envelope', str(snap))
        with closing(sqlite3.connect(self.db)) as con:
            storage = '\n'.join(con.iterdump())
            self.assertTrue(all(x not in storage for x in (code, code.replace('-', ''), token)))
        payload = self.claim('configure_team')
        env = payload['omb_token_envelope']
        iv, ciphertext, tag = (base64.b64decode(env[k]) for k in ('iv_b64','ciphertext_b64','tag_b64'))
        aad = f'jbr-omb-token:v1:{self.sid}:{self.rid}'.encode()
        self.assertTrue(AESGCM(self.kek).decrypt(iv, ciphertext+tag, aad).decode() == token)
        self.event('tenant_paired', dict(environment_id=uid()))
        self.complete('needs_user', 'plan_request')
        self.claim(None)
        return env

    def plan(self):
        key = uid()
        self.assertEqual(self.action('plan', request_id=key)['status'], 'planning')
        self.assertTrue(self.action('plan', request_id=key)['reused'])
        self.action('plan', 409)
        p = self.claim('plan')
        self.assertTrue(p['action_confirmed_at'])
        self.assertEqual(p['action_confirmed_by'], self.member)
        planner_id = uid()
        self.event('planner_configured', dict(bot_id=planner_id, name='TEST planner', department='TEST team'))
        self.event('plan_generated', dict(plan=PLAN, plan_hash=PLAN_HASH,bot_id=planner_id,thread_id=uid()))
        self.assertEqual(self.snapshot()['onboarding']['plan_json'], PLAN)
        self.assertFalse(self.snapshot()['agents'])
        self.complete('ready', status=409)
        self.event('team_ready', status=409)

    def org(self):
        for d in PLAN['departments']:
            self.event('department_added', {'department_id':d['id']}, key='dept:'+d['id'])
        for a, kind in zip(PLAN['agents'], ('steps', 'draft'), strict=True):
            arg = {'agent_id':a['id'], 'bot_id':uid()}
            self.event('agent_added', arg, key='agent:'+a['id'])
            self.complete('ready', status=409)
            self.event('agent_greeting', dict(arg, bot_id=uid(), thread_id=uid(), greeting='wrong'), 409)
            result = dict(kind=kind, title='TEST result', items=['Confirm specs'], next_step='Review')
            self.event('agent_greeting', dict(arg, thread_id=uid(), greeting='From '+a['name'], result=result),
                       key='hello:'+a['id'])
        self.event('team_ready')
        self.complete('ready')


class Provisioning(OnboardingFixture):
    def test_from_idea_through_plan_real_receipt_contract_command_and_decision(self):
        self.provision()
        env = self.pair()
        self.action('plan')
        self.claim('plan')
        self.event('provider_required', {'code':'ai_setup'})
        self.complete('needs_user','ai_setup')
        self.assertFalse(self.snapshot()['agents'])
        self.plan()
        self.assertEqual(self.job['payload']['omb_token_envelope'], env)
        self.org()
        state = self.snapshot()
        self.assertEqual(len(state['agents']), 2)
        self.assertEqual(len(state['businesses']), 2)
        self.assertEqual(sorted(len(d['business_ids']) for d in state['departments']), [1,2])
        self.assertTrue(all(a['approval_policy']=='ask' and a['greeting'] for a in state['agents']))
        cards = [e['payload']['result']['kind'] for e in state['onboarding_events'] if e['type']=='agent_greeting']
        self.assertEqual(cards, ['draft', 'steps'])
        lead = next(a for a in state['agents'] if a['ref']=='sales-lead')
        request = dict(member=self.member, agent_id=lead['id'], text='Draft questions', request_id=uid())
        path = '/api/space/command'
        self.post(path, dict(request, agent_id=uid()), 403)
        self.post(path, dict(request, business_id=uid()), 403)
        self.post(path, dict(request, member=uid()), 403)
        command = self.post(path, request)
        self.assertEqual(command['id'], self.post(path, request)['id'])
        self.post(path, dict(request, text='different'), 409)
        payload = self.claim('command')
        self.assertEqual(payload['agent_id'], lead['openmaus_bot_id'])
        self.assertTrue(any(e['type']=='agent_added' for e in payload['prior_events']))
        self.event('command_started', dict(command_id=command['id']))
        self.event('approval_requested', dict(kind='quote', title='TEST proposal',
                                               detail='TEST assumptions', proposed_action='Prepare an internal draft'))
        reply = dict(reply='Awaiting your decision', thread_id=uid())
        self.event('command_reply', reply)
        self.complete('ready', result=reply)
        state = self.snapshot()
        self.assertEqual(state['commands'][0]['result'],reply['reply'])
        self.assertEqual(state['onboarding']['status'],'ready')
        approval = state['approvals'][0]['id']
        path = '/api/space/approvals/'+approval+'/decision'
        decision = dict(member=self.member, decision='rejected', note='Only revise', request_id=uid())
        self.post(path, decision)
        self.assertTrue(self.post(path, decision)['reused'])
        self.post(path, dict(decision,request_id=uid()), 409)
        self.assertEqual(self.claim('approval_decision')['decision'],'rejected')
        self.complete('needs_user', 'owner_approval', dict(thread_id=uid()))
        state = self.snapshot()
        self.assertEqual(state['onboarding']['status'],'ready')
        self.assertEqual(state['commands'][0]['status'],'needs_owner')
        self.assertEqual(state['approvals'][0]['status'],'rejected')
        self.claim(None)

    def test_goal_persists_without_fleet_credentials_and_old_space_is_reused(self):
        guest = TestClient(self.app)
        direct, factory = guest.get('/space'), guest.get('/factory')
        self.assertEqual(direct.status_code, 200)
        self.assertEqual(direct.content, factory.content)
        self.assertIn('frame-ancestors', direct.headers['content-security-policy'])
        self.assertEqual(guest.get('/api/space').status_code,401)
        old = self.post('/api/space/start', dict(enterprise='Existing Co', name='Older lead', alias='A'))
        self.app = create_app(dict(self.settings, JBR_OMB_TOKEN_KEK=''))
        self.owner = TestClient(self.app)
        csrf = self.owner.get('/api/session').json()['csrf']
        login = self.owner.post('/api/login', headers={'X-CSRF-Token':csrf},
                                json=dict(email=self.info['owner_email'], password='TEST-unique-pass-12345'))
        self.owner.headers['X-CSRF-Token'] = login.json()['csrf']
        state = self.snapshot()
        self.assertFalse(state['provisioner_configured'])
        self.info.update(enterprise='Existing Co', alias='A', member=state['team']['me'])
        self.start()
        self.assertEqual(self.snapshot()['businesses'][0]['id'], old['id'])
        self.assertEqual(self.snapshot()['onboarding']['status'], 'queued')
        self.assertEqual(self.snapshot()['onboarding']['goal'], self.info['goal'])
        self.post('/api/provisioner/claim', {'worker_id':'test'}, 503,
                  TestClient(self.app, headers={'authorization':'Bearer '+self.token}))
        self.assertFalse(self.snapshot()['departments'])
        self.assertFalse(self.snapshot()['agents'])

    def test_access_control_and_retry_scope(self):
        standalone = TestClient(self.app)
        self.post('/api/space/onboarding', self.info, 403, standalone)
        self.post('/api/space/onboarding', dict(self.info, owner_email='other@example.invalid'), 403)
        self.post('/api/space/onboarding', dict(self.info, owner_email_again='other@example.invalid'), 400)
        self.post('/api/space/onboarding', dict(self.info, goal=' '), 400)
        self.post('/api/space/onboarding', dict(self.info, goal='omb_sess_fake'), 400)
        self.post('/api/space/onboarding', dict(self.info, goal='sk-'+'A'*24), 400)
        self.post('/api/provisioner/claim', {'worker_id':'test'}, 401, standalone)
        self.post('/api/provisioner/claim', {'worker_id':'test'}, 401, self.owner)
        self.post('/api/provisioner/claim', {'worker_id':'test'}, 401,
                  TestClient(self.app, headers={'authorization':'Bearer wrong'}))
        first = self.start()
        self.assertTrue(self.snapshot()['provisioner_configured'])
        self.assertEqual(self.post('/api/space/onboarding', self.info)['run_id'],first['run_id'])
        self.post('/api/space/onboarding', dict(self.info, goal='Changed'), 409)
        self.post('/api/space/onboarding', dict(self.info, member=self.member, request_id=uid()), 409)
        self.action('pair', 409, pairing_code='ABCD-2345-QRST')
        self.action('retry', 409)
        self.action('plan', 409)
        self.post('/api/space/command', dict(member=self.member,request_id=uid(),text='TEST',agent_id=uid()),409)
        self.claim('provision')
        self.event('workspace_started')
        self.event('workspace_ready', dict(workspace_url='https://wrong.example.invalid'),403)
        self.event('agent_added', {},400)
        self.signal('complete', dict(status='needs_user',needs_user_gate='pairing',workspace_url=self.origin),409)
        self.complete('failed')
        outsider = self.account('outsider')
        self.assertIsNone(self.snapshot(outsider)['onboarding'])
        self.assertFalse(self.snapshot(outsider)['activity'])
        self.post(self.base+'retry', dict(member=self.member,request_id=uid()),403,outsider)
        invitation = self.post('/api/space/invite',dict(member=self.member))
        self.post('/api/space/join',dict(alias='Guest',code=invitation['code']),client=outsider)
        state = self.snapshot(outsider)
        self.assertEqual(state['onboarding']['owner_email'],'')
        self.assertNotIn(self.info['owner_email'], str(state))
        guest = state['team']['me']
        for sub in ('plan','retry','pair'):
            self.post(self.base+sub, dict(member=guest, request_id=uid()),403,outsider)
        self.post('/api/space/command',dict(member=guest, agent_id=uid(),request_id=uid(),text='TEST'),403,outsider)
        self.post('/api/space/approvals/'+uid()+'/decision',
                  dict(member=guest,request_id=uid(),decision='approved'),403,outsider)
        self.post('/api/space/remove',dict(member=self.member,id=guest))
        self.assertFalse(self.snapshot(outsider)['onboarding_events'])
        key = uid()
        self.action('retry',request_id=key,space_id=uid())
        self.action('retry',request_id=key)
        recovered = self.claim('provision')
        self.assertEqual(recovered['workspace_slug'],self.slug)
        self.assertTrue(any(e['type']=='workspace_started' for e in recovered['prior_events']))
        self.claim(None)

    def test_atomic_claim_lease_and_receipt_fencing(self):
        self.start()
        def claim(i):
            c = TestClient(self.app,headers={'authorization':'Bearer '+self.token})
            return self.post('/api/provisioner/claim',dict(worker_id='worker'+str(i)),client=c)
        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = list(pool.map(claim,range(2)))
        live = [r['job'] for r in outcomes if r['job']]
        self.assertEqual(len(live),1)
        self.job = live[0]
        self.job_path = '/api/provisioner/jobs/'+self.job['id']+'/'
        self.signal('heartbeat',{})
        self.signal('heartbeat',dict(lease_token='wrong'),409)
        self.event('workspace_started')
        self.assertTrue(self.event('workspace_started')['duplicate'])
        self.signal('events', dict(type='workspace_started', event_key='workspace_started:'+self.rid,
                                   title='Different content', detail='', payload={}),409)
        self.event('step_failed',dict(api_key='not for public storage'),400)
        self.event('step_failed',dict(ciphertext_b64='not for public storage'),400)
        self.event('step_failed',dict(reason='omb_sess_something'),400)
        self.event('step_failed',dict(reason='over' * 26000),413)
        prev = self.job['lease_token']
        with closing(sqlite3.connect(self.db)) as con:
            row = con.execute('SELECT lease_token_hash FROM jbr_provisioning_jobs').fetchone()
            self.assertNotEqual(row[0],prev)
            con.execute("UPDATE jbr_provisioning_jobs SET lease_until='2020-01-01T00:00:00.000Z'")
            con.commit()
        self.signal('heartbeat',{},409)
        self.complete('failed',status=409)
        self.claim('provision')
        self.assertEqual(self.job['attempts'],2)
        self.signal('complete', dict(lease_token=prev,status='failed'),409)
        self.event('workspace_started')
        self.assertEqual(sum(r['type']=='workspace_started' for r in self.snapshot()['onboarding_events']),1)
        self.complete('failed')
        self.assertTrue(self.complete('failed')['duplicate'])
        self.signal('complete',dict(status='failed',error='Different completion'),409)
        self.assertEqual(self.snapshot()['onboarding']['status'],'failed')

    def test_pairing_input_scope_expiry_rate_and_redaction(self):
        self.provision()
        with patch('market.onboarding.urllib.request.build_opener') as opener:
            self.action('pair', 400, pairing_code='123456')
            self.action('pair', 400, pairing_code='ABCD-1234-EFGH')
            self.action('pair', 403, pairing_code='ABCD-2345-EFGH', member=uid())
            self.post('/api/space/onboarding/'+uid()+'/pair',dict(member=self.member,request_id=uid()),404)
            opener.assert_not_called()
            session = 'omb_sess_' + secrets.token_urlsafe(32)
            denied = MagicMock(status=200)
            denied.headers.get_content_type.return_value = 'application/json'
            denied.read.return_value = json.dumps({'token':session,'session':{'scopes':['client']}}).encode()
            opener.return_value.open.return_value.__enter__.return_value = denied
            k = uid()
            self.action('pair',403,pairing_code='ABCD-2345-EFGH',request_id=k)
            self.action('pair',409,pairing_code='ABCD-2345-EFGH',request_id=k)
            self.assertEqual(opener.return_value.open.call_count,1)
            denied.read.return_value = json.dumps({'token':session,'session':{
                'scopes':['admin'], 'email':'another-owner@example.invalid'}}).encode()
            self.action('pair',403,pairing_code='ABCD-2345-EFGH')
            opener.return_value.open.side_effect = OSError('ABCD-2345-EFGH leaked?')
            for i in range(3):
                error=self.action('pair',502,pairing_code='ABCD-2345-EFGH')
                self.assertNotIn('ABCD',str(error))
            self.action('pair',429,pairing_code='ABCD-2345-EFGH')
            self.assertEqual(opener.return_value.open.call_count,5)
        self.assertEqual(self.snapshot()['onboarding']['owner_email_status'],'submitted')
        self.assertEqual(self.snapshot()['onboarding']['needs_user_gate'],'pairing')
        with closing(sqlite3.connect(self.db)) as con:
            raw = '\n'.join(con.iterdump())
            self.assertFalse(any(x in raw for x in ('ABCD',session)))

    def test_plan_requires_owner_and_real_unambiguous_receipts(self):
        self.provision()
        self.pair()
        self.action('plan',403,member=uid())
        self.action('plan')
        self.claim('plan')
        self.assertEqual(_validate_plan(PLAN),PLAN)
        invalids = [
            dict(PLAN, agents=[]),
            dict(PLAN, businesses=[PLAN['businesses'][0]]*2),
            dict(PLAN, agents=[dict(PLAN['agents'][0], approval_policy='full'),PLAN['agents'][1]]),
            dict(PLAN, agents=[dict(PLAN['agents'][0], business_ref='two'),PLAN['agents'][1]]),
            dict(PLAN, agents=[dict(PLAN['agents'][0], name='bad\nname'),PLAN['agents'][1]]),
            dict(PLAN, agents=[dict(PLAN['agents'][0], department_id='unknown'),PLAN['agents'][1]]),
            dict(PLAN, departments=[dict(PLAN['departments'][0], business_ref=['one']),PLAN['departments'][1]]),
            dict(PLAN, agents=[PLAN['agents'][0]]),
        ]
        for candidate in invalids:
            self.event('plan_generated', dict(plan=candidate),400)
        planner_id = uid()
        self.event('planner_configured', dict(bot_id=planner_id, name='TEST planner', department='TEST team'))
        self.event('plan_generated', dict(plan=PLAN,plan_hash='wrong',bot_id=planner_id,thread_id=uid()),409)
        self.assertFalse(self.snapshot()['businesses'])
        self.event('plan_generated', dict(plan=PLAN,plan_hash=PLAN_HASH,bot_id=planner_id,thread_id=uid()))
        self.event('plan_generated', dict(plan=PLAN,plan_hash=PLAN_HASH),409,key='different-key')
        self.event('department_added', {'department_id':'absent'},409)
        self.event('agent_added', {'agent_id':'sales-lead','bot_id':uid()},409)
        self.complete('failed')
        self.action('retry')
        job = self.claim('plan')
        self.assertEqual(job['plan_json'],PLAN)
        self.assertTrue(any(e['type']=='plan_generated' for e in job['prior_events']))
        self.org()
        state = self.snapshot()
        self.assertEqual(state['onboarding']['plan_hash'],PLAN_HASH)
        self.assertEqual(state['onboarding']['plan_revision'],1)
        self.assertEqual(len(state['businesses']),2)
        self.assertEqual(state['onboarding']['status'],'ready')
        self.post('/api/space/onboarding',dict(self.info,member=self.member,request_id=uid()),409)

    def test_signed_goal_supplements_are_ordered_and_frozen_when_planning(self):
        self.provision()
        key = uid()
        self.action('message',403,member=uid(),text='Unauthorized')
        self.action('message',400,text='')
        self.action('message',400,text='A'*2001)
        self.action('message',text='First',request_id=key)
        self.assertTrue(self.action('message',text='First',request_id=key)['reused'])
        self.action('message',409,text='Edited',request_id=key)
        self.action('message',text='Second')
        self.assertTrue(self.post('/api/space/onboarding', self.info)['reused'])
        state = self.snapshot()
        self.assertEqual(state['onboarding']['goal'], self.info['goal']+'\n\nFirst\n\nSecond')
        messages = [e['detail'] for e in state['onboarding_events'] if e['type']=='goal_supplement']
        self.assertEqual(messages,['Second','First'])
        first = state['onboarding_events'][-1]
        self.assertEqual(first['payload']['goal'],self.info['goal'])
        self.pair()
        self.action('plan')
        self.action('message',409,text='Too late')
        self.assertTrue(self.action('message',text='First',request_id=key)['reused'])
        self.assertEqual(self.claim('plan')['goal'], state['onboarding']['goal'])
        self.complete('needs_user','owner_approval')
        self.action('message',text='Third')
        self.action('plan')
        self.assertTrue(self.claim('plan')['goal'].endswith('Third'))
        bot = uid()
        self.event('planner_configured',dict(bot_id=bot,name='P',department='Internal'))
        self.event('plan_generated',dict(plan=PLAN,plan_hash=PLAN_HASH,bot_id=bot,thread_id=uid()))
        self.event('department_added',dict(department_id='sales'))
        self.event('agent_added',dict(bot_id='lead',agent_id='sales-lead'))
        greeting = dict(bot_id='lead',agent_id='sales-lead',thread_id=uid(),greeting='Greetings')
        result = dict(title='TEST questions',items=['Confirm specs'],next_step='Owner review')
        for invalid in [None,dict(result,private_key='invalid'),dict(result,title='x'*101),
                        dict(result,items=[]),dict(result,items=['x']*7),dict(result,items=['a','a']),
                        dict(result,kind='draft',url='https://example.invalid'),dict(result, extra='unknown'),
                        *(dict(result,kind=bad) for bad in [None, {}, [], False, 1, '', ' draft', 'Draft', 'summary']),
                        dict(result,next_step='x'*301)]:
            self.event('agent_greeting',dict(greeting,result=invalid),400)
        self.event('agent_greeting',dict(greeting,result=result))
        self.complete('failed')
        self.action('message',409,text='Frozen plan')
        self.assertEqual(self.snapshot()['onboarding_events'][1]['payload']['result'],result)

    def test_message_limits(self):
        self.start()
        self.action('message',text='x'*2000)
        for _ in range(4):
            self.action('message',text='y'*2000)
        self.action('message',400,text='z'*2000)
        for i in range(15):
            self.action('message',text=str(i))
        self.action('message',409,text='21')
        self.assertEqual(len(self.snapshot()['onboarding_events']),21)


    def test_old_preview_upgrade_reopen_and_unavailable_kek(self):
        self.provision()
        before = self.snapshot()
        # Reopening a copy made with the early schema must keep every event.
        with closing(sqlite3.connect(self.db)) as con:
            dump = '\n'.join(con.iterdump())
        copy = str(Path(self.db).with_name('older.db'))
        old = dump.replace("'goal_supplement',",'')
        # Earlier preview deployments lack the completion digest column too.
        with closing(sqlite3.connect(copy)) as con:
            con.executescript(old)
            con.execute('ALTER TABLE jbr_provisioning_jobs DROP COLUMN completion_hash')
            con.commit()
        for _ in range(2):
            create_app(dict(self.settings,DATABASE=copy))
        with closing(sqlite3.connect(copy)) as con:
            self.assertFalse(con.execute('PRAGMA foreign_key_check').fetchall())
            self.assertEqual({r[0] for r in con.execute('SELECT id FROM jbr_onboarding_events')},
                             {e['id'] for e in before['onboarding_events']})
            self.assertTrue(any(row[1]=='completion_hash' for row in con.execute('PRAGMA table_info(jbr_provisioning_jobs)')))
            definition = con.execute("SELECT sql FROM sqlite_schema WHERE name='jbr_onboarding_events'").fetchone()[0]
            self.assertIn('goal_supplement',definition)
        # The same user can sign back in but cannot spend a one-time code until
        # the current server has a valid credential encryption key.
        transferred = TestClient(create_app(dict(self.settings,JBR_OMB_TOKEN_KEK='invalid')),
                                 cookies=self.owner.cookies, headers={'X-CSRF-Token':self.owner.headers['X-CSRF-Token']})
        self.assertFalse(self.snapshot(transferred)['provisioner_configured'])
        with patch('market.onboarding._exchange_pairing_code') as exchange:
            self.post(self.base+'pair',dict(member=self.member,request_id=uid(),pairing_code='ABCD-EFGH-2345'),
                      status=503,client=transferred)
            exchange.assert_not_called()
        self.assertEqual(before['onboarding_events'], self.snapshot()['onboarding_events'])

    def test_two_owners_and_independent_recovery_after_exhausted_lease(self):
        self.start()
        second = self.account('second')
        second_run = self.post('/api/space/onboarding',
            dict(self.info, request_id=uid(), goal='TEST independent one', owner_email='second@example.invalid'),
            client=second)
        self.assertNotEqual(second_run['space_id'],self.sid)
        self.assertNotEqual(second_run['run_id'],self.rid)
        self.assertNotEqual(self.snapshot(second)['onboarding']['workspace_slug'],self.slug)
        self.post(self.base+'message', dict(member=self.snapshot(second)['team']['me'], request_id=uid(), text='Other'),
                  status=404,client=second)
        first = self.claim('provision')
        self.assertEqual(first['goal'], self.info['goal'])
        self.assertNotIn('independent', str(first))
        with closing(sqlite3.connect(self.db)) as con:
            con.execute("""UPDATE jbr_provisioning_jobs SET attempts=20,lease_until='2001-01-01T00:00:00Z'
                WHERE id=?""",(self.job['id'],))
            con.commit()
        next_job = self.post('/api/provisioner/claim', dict(worker_id='test'),client=self.connector)['job']
        self.assertEqual(next_job['run_id'],second_run['run_id'])
        self.assertEqual(next_job['payload']['goal'],'TEST independent one')
        self.assertEqual(self.snapshot()['onboarding']['status'],'failed')
        self.assertNotIn('failed',str(self.snapshot(second)['onboarding_events']))
        self.action('retry')
        restarted = self.claim('provision')
        self.assertEqual(first['workspace_slug'],restarted['workspace_slug'])
        self.assertEqual(first['goal'],restarted['goal'])

    def test_legacy_active_department_and_plan_hash_integrity(self):
        self.provision()
        self.pair()
        self.action('plan')
        self.claim('plan')
        self.event('planner_configured', dict(bot_id='plannerA',name='TEST planner',department='TEST dept'))
        wrong_bot = dict(bot_id='plannerB',thread_id=uid(),plan_hash=PLAN_HASH,plan=PLAN)
        self.event('plan_generated',wrong_bot,409)
        correct = dict(wrong_bot,bot_id='plannerA')
        self.event('plan_generated',correct)
        self.event('agent_added',dict(agent_id='outside',bot_id='foo'),409)
        self.event('agent_greeting',dict(agent_id='sales-lead',bot_id='foo',thread_id='bar',greeting='Hello'),409)
        self.complete('needs_user','pairing')
        code = 'ABC2-DEF3-GHJ5'
        token = 'omb_sess_' + secrets.token_urlsafe(32)
        with patch('market.onboarding._exchange_pairing_code',return_value=token):
            self.action('pair',pairing_code=code)
        self.claim('configure_team')
        self.event('tenant_paired',dict(environment_id='different-env'),409,key='paired-v2:'+self.rid)
        self.assertEqual(self.snapshot()['onboarding']['status'],'configuring')
