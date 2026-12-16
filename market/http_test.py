"""Real loopback HTTP smoke test, independent cookies, temporary data."""
from datetime import datetime, timezone, timedelta
from pathlib import Path
import json, os, socket, subprocess, sys, tempfile, time
from http.cookiejar import CookieJar
from market.moderator import provision
from urllib.request import build_opener, HTTPCookieProcessor, Request
from urllib.error import HTTPError

def run():
    with tempfile.TemporaryDirectory() as temp:
        with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
        env={**os.environ,'JBR_DB':str(Path(temp)/'test.db'),'JBR_SECRET_KEY':'http-test-only','JBR_AI_URL':'','JBR_AI_MODEL':'','JBR_HTTPS':'0'}
        provision(env['JBR_DB'],'reviewer@example.invalid','test-review-password')
        process=subprocess.Popen([sys.executable,'-m','market.app','--port',str(port)],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        url=f'http://127.0.0.1:{port}'
        class Client:
            def __init__(self):self.opener=build_opener(HTTPCookieProcessor(CookieJar()));self.csrf=''
            def request(self,path,method='GET',data=None,expected=200):
                headers={'Accept':'application/json'};raw=None
                if method!='GET':headers.update({'X-CSRF-Token':self.csrf,'Content-Type':'application/json'});raw=json.dumps(data or {}).encode()
                try:res=self.opener.open(Request(url+path,data=raw,headers=headers,method=method),timeout=5)
                except HTTPError as e:res=e
                with res:
                    content=res.read();assert res.status==expected,(path,res.status,content)
                    if path.startswith('/api'):
                        assert res.headers.get('Cache-Control')=='no-store'
                        obj=json.loads(content)
                        if obj.get('csrf'):self.csrf=obj['csrf']
                        return obj
                    assert res.headers.get('Content-Security-Policy')
                    return content
            def register(self,email,role):self.request('/api/session');return self.request('/api/register','POST',{'email':email,'name':role,'role':role,'password':'test-password'},201)
        try:
            pub=Client();op=Client();guest=Client();admin=Client()
            for _ in range(60):
                try:guest.request('/api/session');break
                except OSError:time.sleep(.1)
            else:raise RuntimeError('Server did not start')
            assert b'/assets/app.js' in guest.request('/');assert b'async function api' in guest.request('/assets/app.js');assert b'.hero' in guest.request('/assets/style.css')
            assert guest.request('/api/opportunities')['total']==0;assert b'Publisher workspace' in guest.request('/publish-en');assert b'Submit for review' in guest.request('/assets/publisher.js');admin.request('/api/session');admin.request('/api/login','POST',{'email':'reviewer@example.invalid','password':'test-review-password'})
            pub.register('pub@example.invalid','publisher');op.register('op@example.invalid','operator')
            d=dict(authorized=True,kind='supply',title='TEST opportunity',industry='Outdoor',country='UAE',city='Dubai',summary='Test only',mode='Wholesale',quantity='10',currency='AED',budget='100',delivery='Pickup',details='TEST private terms',contact='test@example.invalid',evidence='Test source',expires_at=(datetime.now(timezone.utc)+timedelta(days=30)).isoformat());id=pub.request('/api/opportunities','POST',d,201)['id']
            pub.request(f'/api/opportunities/{id}/status','POST',{'status':'review'});assert op.request('/api/opportunities')['total']==0;assert admin.request('/api/admin/reviews')['items'][0]['id']==id;admin.request(f'/api/admin/reviews/{id}','POST',{'action':'approved','note':'TEST reviewer approval'});assert op.request('/api/opportunities')['total']==1;assert 'details' not in guest.request(f'/api/opportunities/{id}')
            unlocked=op.request(f'/api/opportunities/{id}/unlock','POST');assert unlocked['user']['credits']==15;assert unlocked['opportunity']['details']=='TEST private terms';assert op.request(f'/api/opportunities/{id}/unlock','POST')['charged']==0
            a=op.request(f'/api/opportunities/{id}/apply','POST',{'message':'TEST apply'},201);assert len(pub.request('/api/my/applications')['items'])==1;pub.request(f"/api/applications/{a['id']}/status",'POST',{'status':'accepted'});assert op.request('/api/my/applications')['items'][0]['status']=='accepted'
            adjustment={'email':'op@example.invalid','request_id':'http-test-1','delta':10,'reason':'TEST grant'};assert admin.request('/api/admin/credits','POST',adjustment)['balance']==25;assert admin.request('/api/admin/credits','POST',adjustment)['duplicate'];assert op.request('/api/my/credits')['balance']==25
            print('PASS | Actual HTTP server, English publisher assets, separate sessions, review gate, publish, unlock, apply, accept, credit audit')
        finally:process.terminate();process.wait(timeout=10)
if __name__=='__main__':run()
