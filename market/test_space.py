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

