"""Isolated test database, no external requests or production data."""
import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path
from unittest.mock import patch, MagicMock
from starlette.testclient import TestClient
from market.app import create_app
from market.moderator import provision


def sample(**changes):
    d=dict(authorized=True,kind='rfq',title='TEST corporate gifts request',industry='Packaging',country='Germany',city='Berlin',summary='TEST opportunity, for automated test only',mode='Custom order',quantity='100',currency='EUR',budget='1000',delivery='Pickup',details='PRIVATE TERMS 123',contact='test-contact@example.invalid',evidence='PRIVATE EVIDENCE 123',expires_at=(datetime.now(timezone.utc)+timedelta(days=30)).isoformat())
    return dict(d,**changes)


class MarketTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.path=str(Path(self.tmp.name)/'market.db');self.app=create_app({'DATABASE':self.path,'SECRET_KEY':'only-for-testing','TRIAL_CREDITS':5})
        self.pub=self.account('publisher','pub@example.invalid');self.op=self.account('operator','buyer@example.invalid');self.other=self.account('operator','other@example.invalid');self.pub2=self.account('publisher','pub2@example.invalid');provision(self.path,'reviewer@example.invalid','test-review-password');self.admin=TestClient(self.app);csrf=self.admin.get('/api/session').json()['csrf'];r=self.admin.post('/api/login',json={'email':'reviewer@example.invalid','password':'test-review-password'},headers={'X-CSRF-Token':csrf});self.assertEqual(r.status_code,200,r.text);self.admin.headers['X-CSRF-Token']=r.json()['csrf'];self.assertTrue(r.json()['user']['moderator'])
    def tearDown(self):self.tmp.cleanup()
    def account(self,role,email):
        c=TestClient(self.app);s=c.get('/api/session').json();r=c.post('/api/register',json={'name':email.split('@')[0],'email':email,'password':'test-pass-1234','role':role},headers={'X-CSRF-Token':s['csrf']});self.assertEqual(r.status_code,201,r.text);c.headers['X-CSRF-Token']=r.json()['csrf'];return c
    def create(self,**changes):
        r=self.pub.post('/api/opportunities',json=sample(**changes));self.assertEqual(r.status_code,201,r.text);return r.json()['id']
    def publish(self,id):
        r=self.pub.post(f'/api/opportunities/{id}/status',json={'status':'published'});self.assertEqual(r.status_code,200,r.text);self.assertEqual(r.json()['review_state'],'pending');self.assertEqual(self.other.get(f'/api/opportunities/{id}').status_code,404);r=self.admin.post(f'/api/admin/reviews/{id}',json={'action':'approved','note':'TEST review'});self.assertEqual(r.status_code,200,r.text)
    def test_publish_unlock_application_and_isolation(self):
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0)
        id=self.create();self.assertEqual(self.op.get(f'/api/opportunities/{id}').status_code,404)
        self.assertEqual(self.pub2.patch(f'/api/opportunities/{id}',json=sample()).status_code,404)
        self.assertEqual(self.op.post('/api/opportunities',json=sample()).status_code,403)
        r=self.pub.patch(f'/api/opportunities/{id}',json=sample(title='TEST revised order'));self.assertEqual(r.status_code,200)
        self.publish(id)
        self.assertEqual(self.pub.patch(f'/api/opportunities/{id}',json=sample()).status_code,409)
        for url in ['/api/opportunities','/api/opportunities/'+str(id)]:
            data=self.op.get(url).text;self.assertNotIn('PRIVATE',data);self.assertNotIn('test-contact',data)
        self.assertEqual(self.op.get('/api/opportunities?country=Germany&kind=rfq&q=revised').json()['total'],1)
        self.assertEqual(self.op.get('/api/opportunities?country=France').json()['total'],0)
        self.assertEqual(self.op.post(f'/api/opportunities/{id}/apply',json={'message':'test'}).status_code,403)
        r=self.op.post(f'/api/opportunities/{id}/unlock',json={});self.assertEqual(r.status_code,200,r.text);self.assertEqual(r.json()['charged'],3);self.assertEqual(r.json()['user']['credits'],2);self.assertIn('PRIVATE',r.json()['opportunity']['details'])
        self.assertNotIn('PRIVATE',self.other.get(f'/api/opportunities/{id}').text)
        self.assertEqual(self.op.post(f'/api/opportunities/{id}/unlock',json={}).json()['charged'],0)
        r=self.op.post(f'/api/opportunities/{id}/apply',json={'message':'TEST application'});self.assertEqual(r.status_code,201,r.text);aid=r.json()['id']
        self.assertTrue(self.op.post(f'/api/opportunities/{id}/apply',json={'message':'again'}).json()['duplicate'])
        self.assertEqual(len(self.pub.get('/api/my/applications').json()['items']),1)
        self.assertEqual(self.pub2.get('/api/my/applications').json()['items'],[])
        self.assertEqual(self.other.get('/api/my/applications').json()['items'],[])
        self.assertEqual(self.other.post(f'/api/applications/{aid}/status',json={'status':'withdrawn'}).status_code,404)
        self.assertEqual(self.op.post(f'/api/applications/{aid}/status',json={'status':'accepted'}).status_code,403)
        self.assertEqual(self.pub.post(f'/api/applications/{aid}/status',json={'status':'accepted'}).status_code,200)
        self.assertEqual(self.op.get('/api/my/applications').json()['items'][0]['status'],'accepted')
        self.assertEqual(self.pub.post(f'/api/opportunities/{id}/status',json={'status':'closed'}).status_code,200)
        self.assertEqual(self.other.get(f'/api/opportunities/{id}').status_code,404)
        self.assertEqual(self.op.get(f'/api/opportunities/{id}').status_code,200)
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0)
        self.assertEqual(self.op.get('/api/my/credits').json()['balance'],2)
        self.assertEqual(len(self.op.get('/api/my/credits').json()['items']),2)
    def test_concurrent_unlock_and_balance(self):
        id=self.create(kind='supply');self.publish(id);id2=self.create();self.publish(id2)
        cookie=self.op.cookies.get('session');csrf=self.op.headers['X-CSRF-Token']
        def unlock():
            c=TestClient(self.app, cookies={'session':cookie},headers={'X-CSRF-Token':csrf});return c.post(f'/api/opportunities/{id}/unlock',json={})
        with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:unlock(),range(2)))
        self.assertEqual([x.status_code for x in results],[200,200]);self.assertEqual(sorted(x.json()['charged'] for x in results),[0,5]);self.assertEqual(self.op.get('/api/my/credits').json()['balance'],0)
        self.assertEqual(self.op.post(f'/api/opportunities/{id2}/unlock',json={}).status_code,409)
        with closing(sqlite3.connect(self.path)) as db:self.assertEqual(db.execute('select count(*) from unlocks').fetchone()[0],1)
    def test_validation_expiry_and_csrf(self):
        self.assertEqual(self.pub.post('/api/opportunities',json={}).status_code,400)
        self.assertEqual(self.pub.post('/api/opportunities',json=sample(expires_at='2020-01-01')).status_code,400)
        id=self.create();self.publish(id)
        with closing(sqlite3.connect(self.path)) as c:
            c.execute('update opportunities set expires_at=? where id=?',('2020-01-01T00:00:00+00:00',id));c.commit()
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0);self.assertEqual(self.op.post(f'/api/opportunities/{id}/unlock',json={}).status_code,409)
        anon=TestClient(self.app);self.assertEqual(anon.post('/api/register',json={}).status_code,403)
        self.assertEqual(self.pub.post('/api/opportunities',content='a'*40000,headers={'Content-Type':'application/json'}).status_code,413)
    def test_analysis_and_persistence(self):
        id=self.create(quantity='',delivery='');self.publish(id)
        r=self.op.post(f'/api/opportunities/{id}/analysis',json={'model':False});self.assertEqual(r.json()['mode'],'rules');self.assertIn('数量',r.json()['checks'][0]);self.assertEqual(self.op.post(f'/api/opportunities/{id}/analysis',json={'model':True}).status_code,503)
        app2=create_app({'DATABASE':self.path,'SECRET_KEY':'only-for-testing','AI_URL':'https://example.invalid/api','AI_MODEL':'test'})
        c=TestClient(app2);s=c.get('/api/session').json();r=c.post('/api/login',json={'email':'buyer@example.invalid','password':'test-pass-1234'},headers={'X-CSRF-Token':s['csrf']});self.assertEqual(r.status_code,200);c.headers['X-CSRF-Token']=r.json()['csrf'];self.assertEqual(c.get('/api/opportunities').json()['total'],1)
        mocked=MagicMock();mocked.__enter__.return_value.read.return_value=json.dumps({'choices':[{'message':{'content':'TEST model advice'}}]}).encode()
        with patch('market.app.urllib.request.urlopen',return_value=mocked) as urlopen:
            r=c.post(f'/api/opportunities/{id}/analysis',json={'model':True});self.assertEqual(r.json()['mode'],'model');sent=urlopen.call_args.args[0].data.decode();self.assertNotIn('PRIVATE',sent);self.assertNotIn('test-contact',sent)
        with patch('market.app.urllib.request.urlopen',side_effect=OSError('test')):self.assertEqual(c.post(f'/api/opportunities/{id}/analysis',json={'model':True}).status_code,502)

    def test_review_gate_rejection_revision_and_suspension(self):
        id=self.create();self.assertEqual(self.pub.post(f'/api/opportunities/{id}/status',json={'status':'review'}).json()['review_state'],'pending')
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0)
        self.assertEqual(self.op.post(f'/api/opportunities/{id}/unlock',json={}).status_code,409)
        self.assertEqual(self.op.get('/api/admin/reviews').status_code,403)
        self.assertEqual(self.pub.post(f'/api/admin/reviews/{id}',json={'action':'approved','note':'unauthorized'}).status_code,403)
        self.assertEqual(self.pub.patch(f'/api/opportunities/{id}',json=sample()).status_code,409)
        self.assertIn('PRIVATE EVIDENCE',self.admin.get('/api/admin/reviews').text)
        self.assertEqual(self.admin.post(f'/api/admin/reviews/{id}',json={'action':'rejected','note':'TEST missing info'}).status_code,200)
        self.assertEqual(self.pub.get(f'/api/opportunities/{id}').json()['review_note'],'TEST missing info')
        self.assertEqual(self.pub.patch(f'/api/opportunities/{id}',json=sample(title='Revised')).status_code,200)
        self.publish(id);self.assertEqual(self.op.get('/api/opportunities').json()['total'],1)
        self.assertEqual(self.admin.post(f'/api/admin/reviews/{id}',json={'action':'approved','note':'duplicate'}).status_code,409)
        self.assertEqual(self.admin.post(f'/api/admin/reviews/{id}',json={'action':'suspended','note':'TEST suspension'}).status_code,200)
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0);self.assertEqual(self.op.post(f'/api/opportunities/{id}/unlock',json={}).status_code,409)
        history=self.admin.get('/api/admin/reviews?state=suspended').json()['items'][0]['history'];self.assertEqual([x['action'] for x in history],['suspended','approved','submitted','rejected','submitted'])
    def test_manual_credits_idempotent_and_authorized(self):
        d={'email':'buyer@example.invalid','request_id':'test-001','reason':'TEST pilot grant','delta':15}
        self.assertEqual(self.op.post('/api/admin/credits',json=d).status_code,403)
        self.assertEqual(self.admin.post('/api/admin/credits',json=d).json()['balance'],20)
        self.assertTrue(self.admin.post('/api/admin/credits',json=d).json()['duplicate'])
        self.assertEqual(self.admin.post('/api/admin/credits',json=dict(d,delta=20)).status_code,409)
        self.assertEqual(self.admin.post('/api/admin/credits',json=dict(d,request_id='test-002',delta=-21)).status_code,409)
        self.assertEqual(self.admin.post('/api/admin/credits',json=dict(d,request_id='test-003',email='reviewer@example.invalid')).status_code,403)
        self.assertEqual(self.admin.post('/api/admin/credits',json=dict(d,request_id='test-004',delta=-3)).json()['balance'],17)
        ledger=self.op.get('/api/my/credits').json();self.assertEqual(ledger['balance'],17);self.assertEqual(sum(x['delta'] for x in ledger['items']),17)
        self.assertEqual(len(self.admin.get('/api/admin/credits').json()['items']),2)
    def test_legacy_unreviewed_hidden_without_data_loss(self):
        id=self.create()
        with closing(sqlite3.connect(self.path)) as con:
            con.execute("UPDATE opportunities SET status='published' WHERE id=?",(id,));con.commit()
        self.assertEqual(self.op.get('/api/opportunities').json()['total'],0)
        self.assertEqual(self.pub.get(f'/api/opportunities/{id}').json()['review_state'],'unreviewed')
        self.publish(id);self.assertEqual(self.op.get('/api/opportunities').json()['total'],1)

if __name__=='__main__':unittest.main(verbosity=2)
