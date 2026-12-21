"""V1.4 private Space tests use the original operator/publisher sessions in a temporary DB."""
import unittest
from concurrent.futures import ThreadPoolExecutor
from starlette.testclient import TestClient
from . import test_market as fixtures
from .app import create_app


class SpaceTests(unittest.TestCase):
    def setUp(self):
        f = self.f = fixtures.MarketTest()
        f.setUp()
        self.addCleanup(f.tearDown)
        self.op = f.op
        self.other = f.other
        self.info = {'name':'TEST Pool supply','alias':'Owner','enterprise':'Example Ltd'}
        self.entry = self.write(self.op,'start',self.info)['id']
        self.member = self.read(self.op)['team']['me']

    def read(self, client):
        r = client.get('/api/space')
        self.assertEqual(r.status_code,200,r.text)
        return r.json()

    def write(self, client, name, data, status=200):
        payload = dict(data)
        if name not in ('join','start') and 'member' not in data:
            payload['member'] = self.read(client)['team']['me']
        r = client.post('/api/space/'+name,json=payload)
        self.assertEqual(r.status_code,status,r.text)
        return r.json()

    def create_buyer(self):
        return self.write(self.op,'buyer',{'name':'Same','region':'Test'})['id']

    def test_membership_and_authorization(self):
        self.assertEqual(self.f.pub.get('/api/space').status_code,403)
        self.assertEqual(self.f.admin.get('/api/space').status_code,403)
        self.assertEqual(TestClient(self.f.app).get('/api/space').status_code,401)
        self.assertEqual(TestClient(self.f.app).post('/api/space/start',json=self.info).status_code,403)
        self.write(self.op,'start',self.info,409)
        invitation = self.write(self.op,'invite',{})
        self.write(self.other,'join',{'code':invitation['code'],'alias':'Guest'})
        third = self.f.account('operator','third@example.invalid')
        self.write(third,'join',{'code':invitation['code'],'alias':'Other'},409)
        guest = self.read(self.other)['team']['me']
        self.write(self.other,'invite',{},403)
        self.write(self.other,'buyer',{'name':'Test partner'})
        self.assertEqual(len(self.read(self.op)['buyers']),1)
        self.write(self.op,'remove',{'id':guest})
        self.write(self.other,'buyer',{'member':guest,'name':'no access'},403)
        self.assertIsNone(self.read(self.other)['team'])
        self.assertFalse(self.read(self.other)['buyers'])

    def test_business_and_buyer_isolation(self):
        b = self.write(self.op,'business',{'name':'Second','brand':'Test'})['id']
        p,q = self.create_buyer(),self.create_buyer()
        d = dict(business_id=self.entry,buyer_id=p,subject='Trial',note='Need a quote',stage='new')
        first = self.write(self.op,'deal',d)['id']
        self.write(self.op,'deal',dict(d,subject='Another quote'))
        self.write(self.op,'deal',dict(d,business_id=b))
        self.write(self.op,'deal',dict(d,buyer_id=q))
        self.write(self.op,'deal',dict(d,assignee='non-member'),409)
        self.write(self.op,'deal',dict(d,due='2026-02-30'),400)
        self.write(self.op,'deal',dict(d,stage='fake'),400)
        self.write(self.op,'deal',dict(d,subject=' '*10),400)
        self.assertEqual(len(self.read(self.op)['deals']),4)
        change=dict(id=first,revision=1,stage='talk',note='New feedback')
        self.write(self.op,'follow',change)
        self.write(self.op,'follow',change,409)
        self.write(self.other,'start',self.info)
        self.write(self.other,'deal',d,409)
        self.write(self.other,'follow',dict(change,revision=2),409)
        history='/api/space/history/'+first
        self.assertEqual(self.other.get(history).json()['items'],[])
        self.assertEqual([e['revision'] for e in self.op.get(history).json()['items']],[2,1])
        self.write(self.op,'archive',dict(id=self.entry,revision=1))
        self.write(self.op,'follow',dict(change,revision=2),409)
        self.write(self.op,'restore',dict(id=self.entry,revision=2))
        self.write(self.op,'edit_buyer',dict(id=p,revision=1,name='Renamed'))
        self.write(self.op,'edit_buyer',dict(id=p,revision=1,name='stale'),409)
        self.write(self.op,'follow',dict(change,revision=2,stage='closed',due='2027-01-01'))
        self.assertEqual(self.op.get(history).json()['items'][0]['due'],'')

    def test_market_link_and_reopen(self):
        oid = self.f.create()
        self.f.publish(oid)
        data=dict(source='market:'+str(oid),business_id=self.entry,buyer_id=self.create_buyer(),
                  subject='Materials',stage='new',next_step='Check sample')
        self.write(self.op,'deal',data,403)
        self.op.post(f'/api/opportunities/{oid}/unlock',json={})
        self.write(self.op,'deal',data)
        self.write(self.op,'deal',data,409)
        self.assertEqual(self.op.get('/api/my/credits').json()['balance'],2)
        app2=create_app({'DATABASE':self.f.path,'SECRET_KEY':'only-for-testing'})
        new=self.enterContext(TestClient(app2))
        csrf=new.get('/api/session').json()['csrf']
        r=new.post('/api/login',json={'email':'buyer@example.invalid','password':'test-pass-1234'},
                   headers={'X-CSRF-Token':csrf})
        self.assertEqual(r.status_code,200,r.text)
        snapshot=self.read(new)
        self.assertEqual(snapshot['deals'][0]['source'],data['source'])
        self.assertNotIn('PRIVATE',str(snapshot))

    def test_business_audit_is_scoped_and_contains_only_server_metadata(self):
        business = self.write(self.op, 'business', {'name':'Audited business'})['id']
        buyer = self.create_buyer()
        opportunity = self.f.create()
        self.f.publish(opportunity)
        self.op.post(f'/api/opportunities/{opportunity}/unlock', json={})
        deal = self.write(self.op, 'deal', {
            'business_id': business, 'buyer_id': buyer, 'subject': 'Audit trial',
            'stage': 'new', 'note': 'private note', 'source': f'market:{opportunity}',
        })['id']
        self.write(self.op, 'follow', {
            'id': deal, 'revision': 1, 'stage': 'quote', 'note': 'private follow-up',
        })
        audit = self.op.get('/api/space/audit?limit=100')
        self.assertEqual(audit.status_code, 200, audit.text)
        items = audit.json()['items']
        self.assertGreaterEqual(len(items), 4)
        self.assertEqual([item['action'] for item in items[:4]], ['follow', 'deal', 'buyer', 'business'])
        self.assertEqual(items[0]['entity_id'], deal)
        self.assertEqual(items[1]['metadata'], {'source': f'market:{opportunity}'})
        self.assertNotIn('private note', str(items))
        self.assertNotIn('contact', str(items))

        self.write(self.other, 'start', self.info)
        other_audit = self.other.get('/api/space/audit?limit=100')
        self.assertEqual(other_audit.status_code, 200, other_audit.text)
        self.assertFalse(any(item['entity_id'] in {business, buyer, deal} for item in other_audit.json()['items']))

    def test_real_login_crud_audit_and_cross_space_permissions(self):
        # Start from registered accounts, then exercise the same login route a
        # browser uses after the initial account creation request.
        app = create_app({'DATABASE': self.f.path, 'SECRET_KEY': 'only-for-testing'})
        first = TestClient(app)
        second = TestClient(app)
        self.addCleanup(first.close)
        self.addCleanup(second.close)

        def register_and_login(client, email, name):
            csrf = client.get('/api/session').json()['csrf']
            response = client.post('/api/register', json={
                'name': name, 'email': email, 'password': 'TEST-login-pass-12345',
                'role': 'operator',
            }, headers={'X-CSRF-Token': csrf})
            self.assertEqual(response.status_code, 201, response.text)
            logout_csrf = response.json()['csrf']
            response = client.post('/api/logout', json={}, headers={'X-CSRF-Token': logout_csrf})
            self.assertEqual(response.status_code, 200, response.text)
            csrf = response.json()['csrf']
            response = client.post('/api/login', json={
                'email': email, 'password': 'TEST-login-pass-12345',
            }, headers={'X-CSRF-Token': csrf})
            self.assertEqual(response.status_code, 200, response.text)
            client.headers['X-CSRF-Token'] = response.json()['csrf']
            self.assertEqual(client.get('/api/session').json()['user']['email'], email)

        register_and_login(first, 'crud-owner@example.invalid', 'CRUD owner')
        register_and_login(second, 'other-space@example.invalid', 'Other owner')

        def get_space(client):
            response = client.get('/api/space')
            self.assertEqual(response.status_code, 200, response.text)
            return response.json()

        def write(client, action, payload, status=200):
            response = client.post('/api/space/' + action, json=payload)
            self.assertEqual(response.status_code, status, response.text)
            return response

        started = write(first, 'start', {
            'enterprise': 'CRUD Space', 'name': 'Initial business', 'alias': 'Owner',
        }).json()
        space = get_space(first)
        member = space['team']['me']
        business = started['id']

        created_business = write(first, 'business', {
            'member': member, 'name': 'Second business', 'region': 'EU',
        }).json()['id']
        write(first, 'edit_business', {
            'member': member, 'id': created_business, 'revision': 1,
            'name': 'Second business updated', 'brand': 'Brand',
        })
        buyer = write(first, 'buyer', {
            'member': member, 'name': 'Buyer', 'region': 'EU',
            'contact': 'private-contact',
        }).json()['id']
        write(first, 'edit_buyer', {
            'member': member, 'id': buyer, 'revision': 1,
            'name': 'Buyer updated', 'channel': 'email',
        })
        deal = write(first, 'deal', {
            'member': member, 'business_id': business, 'buyer_id': buyer,
            'subject': 'First deal', 'stage': 'new', 'note': 'private deal note',
        }).json()['id']
        write(first, 'follow', {
            'member': member, 'id': deal, 'revision': 1,
            'stage': 'quote', 'note': 'private follow-up',
        })
        write(first, 'archive', {'member': member, 'id': created_business, 'revision': 2})
        write(first, 'restore', {'member': member, 'id': created_business, 'revision': 3})

        snapshot = get_space(first)
        self.assertEqual(next(row for row in snapshot['businesses'] if row['id'] == created_business)['name'],
                         'Second business updated')
        self.assertEqual(next(row for row in snapshot['buyers'] if row['id'] == buyer)['name'],
                         'Buyer updated')
        self.assertEqual(snapshot['deals'][0]['id'], deal)
        self.assertEqual(snapshot['deals'][0]['revision'], 2)
        history = first.get('/api/space/history/' + deal)
        self.assertEqual(history.status_code, 200, history.text)
        self.assertEqual([row['revision'] for row in history.json()['items']], [2, 1])

        audit = first.get('/api/space/audit?limit=100')
        self.assertEqual(audit.status_code, 200, audit.text)
        items = audit.json()['items']
        actions = [item['action'] for item in items]
        self.assertEqual(actions[:8], [
            'restore', 'archive', 'follow', 'deal', 'edit_buyer', 'buyer',
            'edit_business', 'business',
        ])
        self.assertIn('start', actions)
        self.assertEqual(next(item for item in items if item['action'] == 'follow')['metadata'],
                         {'revision': 1})
        self.assertNotIn('private-contact', str(items))
        self.assertNotIn('private deal note', str(items))
        self.assertNotIn('private follow-up', str(items))
        self.assertTrue(all('metadata_json' not in item for item in items))
        first_space_id = snapshot['team']['space_id']
        self.assertTrue(all(item['entity_id'] != first_space_id or item['action'] == 'start'
                            for item in items))

        other_started = write(second, 'start', {
            'enterprise': 'Other Space', 'name': 'Other business', 'alias': 'Other owner',
        }).json()
        other_snapshot = get_space(second)
        other_member = other_snapshot['team']['me']
        self.assertNotIn(business, {row['id'] for row in other_snapshot['businesses']})
        self.assertNotIn(buyer, {row['id'] for row in other_snapshot['buyers']})
        self.assertNotIn(deal, {row['id'] for row in other_snapshot['deals']})
        self.assertNotIn(first_space_id, str(other_snapshot))
        self.assertEqual(second.get('/api/space/history/' + deal).json()['items'], [])
        other_audit = second.get('/api/space/audit?limit=100')
        self.assertEqual(other_audit.status_code, 200, other_audit.text)
        self.assertFalse(any(item['entity_id'] in {business, buyer, deal, first_space_id}
                             for item in other_audit.json()['items']))

        write(second, 'edit_business', {
            'member': other_member, 'id': business, 'revision': 1, 'name': 'cross-space',
        }, 409)
        write(second, 'deal', {
            'member': other_member, 'business_id': business, 'buyer_id': buyer,
            'subject': 'cross-space', 'stage': 'new', 'note': 'should fail',
        }, 409)
        write(second, 'follow', {
            'member': other_member, 'id': deal, 'revision': 2,
            'stage': 'closed', 'note': 'should fail',
        }, 409)
        self.assertEqual(next(row for row in get_space(first)['businesses'] if row['id'] == business)['name'],
                         'Initial business')
        self.assertEqual(len(first.get('/api/space/audit?limit=100').json()['items']), len(items))

    def test_space_mutations_replay_without_duplicate_business_or_audit(self):
        start = dict(self.info, request_id='space-start-idem-01')
        first = self.other.post('/api/space/start', json=start)
        self.assertEqual(first.status_code, 200, first.text)
        replay = self.other.post('/api/space/start', json=start)
        self.assertEqual(replay.status_code, 200, replay.text)
        self.assertTrue(replay.json()['replayed'])
        self.assertEqual(replay.json()['id'], first.json()['id'])
        changed = self.other.post('/api/space/start', json=dict(start, enterprise='Changed'))
        self.assertEqual(changed.status_code, 409, changed.text)

        member = self.read(self.other)['team']['me']
        business = {'member': member, 'name': 'Idempotent business', 'request_id': 'space-business-idem-01'}
        created = self.other.post('/api/space/business', json=business)
        repeated = self.other.post('/api/space/business', json=business)
        self.assertEqual(created.status_code, 200, created.text)
        self.assertEqual(repeated.status_code, 200, repeated.text)
        self.assertTrue(repeated.json()['replayed'])
        self.assertEqual(repeated.json()['id'], created.json()['id'])

        buyer = {'member': member, 'name': 'Idempotent buyer', 'request_id': 'space-buyer-idem-01'}
        buyer_first = self.other.post('/api/space/buyer', json=buyer)
        buyer_repeat = self.other.post('/api/space/buyer', json=buyer)
        self.assertEqual(buyer_first.status_code, 200, buyer_first.text)
        self.assertEqual(buyer_repeat.status_code, 200, buyer_repeat.text)
        buyer_id = buyer_first.json()['id']
        deal = {'member': member, 'business_id': first.json()['id'], 'buyer_id': buyer_id,
                'subject': 'Idempotent deal', 'stage': 'new', 'note': 'first',
                'request_id': 'space-deal-idem-01'}
        deal_first = self.other.post('/api/space/deal', json=deal)
        deal_repeat = self.other.post('/api/space/deal', json=deal)
        self.assertEqual(deal_first.status_code, 200, deal_first.text)
        self.assertEqual(deal_repeat.status_code, 200, deal_repeat.text)
        self.assertEqual(deal_repeat.json()['id'], deal_first.json()['id'])
        follow = {'member': member, 'id': deal_first.json()['id'], 'revision': 1,
                  'stage': 'quote', 'note': 'next', 'request_id': 'space-follow-idem-01'}
        follow_first = self.other.post('/api/space/follow', json=follow)
        follow_repeat = self.other.post('/api/space/follow', json=follow)
        self.assertEqual(follow_first.status_code, 200, follow_first.text)
        self.assertEqual(follow_repeat.status_code, 200, follow_repeat.text)
        self.assertTrue(follow_repeat.json()['replayed'])

        snapshot = self.read(self.other)
        self.assertEqual(len(snapshot['businesses']), 2)
        self.assertEqual(len(snapshot['buyers']), 1)
        self.assertEqual(len(snapshot['deals']), 1)
        self.assertEqual(snapshot['deals'][0]['revision'], 2)
        audit = self.other.get('/api/space/audit?limit=100').json()['items']
        self.assertEqual([item['action'] for item in audit[:5]], ['follow', 'deal', 'buyer', 'business', 'start'])

    def test_concurrent_handover(self):
        record=dict(subject='Trial',stage='new',business_id=self.entry,buyer_id=self.create_buyer(),note='Initial')
        ident=self.write(self.op,'deal',record)['id']
        def update(i):
            with TestClient(self.f.app,cookies={'session':self.op.cookies['session']}) as c:
                r=c.post('/api/space/follow',headers={'X-CSRF-Token':self.op.headers['X-CSRF-Token']},
                         json=dict(member=self.member,id=ident,revision=1,stage='quote',note=str(i)))
                return r.status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(update,range(2))),[200,409])
        self.assertEqual(self.read(self.op)['deals'][0]['revision'],2)

