"""Anonymous dialogue boundary exercised against an isolated loopback HTTP service."""
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import secrets
import sqlite3
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch

from starlette.testclient import TestClient

from .app import create_app
from .dialogue import _configured, _DialogueLimit
from .test_onboarding import OnboardingFixture, uid


PATH = '/api/space/dialogue'
MODEL_REPLY = dict(reply='需要我先梳理哪些交货条件？', goal='核对交期', enterprise='测试工厂',
                   alias='负责人', ready=True, local=False, model='test-engine')
USER = {'role':'user', 'content':'想先帮欧洲渠道做定制供货'}
ASSISTANT = {'role':'assistant', 'content':MODEL_REPLY['reply']}
SUGGESTION = {'title':'梳理首批规格', 'prompt':'帮我准备第一轮需要核对的问题。'}
PREVIEW = {'name':'供货协调员', 'task':'确认规格和最小起订量。'}


class Upstream(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        payload = self.rfile.read(int(self.headers['content-length']))
        self.server.calls.append((self.path, self.headers, json.loads(payload)))
        raw = self.server.response
        self.send_response(self.server.code)
        self.send_header('Content-Type', self.server.media_type)
        self.send_header('Content-Length', str(len(raw)))
        if self.server.code in (302, 307):
            self.send_header('Location', '/unexpected')
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        self.server.calls.append((self.path, self.headers, {}))
        self.send_error(403)


class AnonymousDialogue(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        server = self.server = ThreadingHTTPServer(('127.0.0.1', 0), Upstream)
        self.server.response = json.dumps(dict(MODEL_REPLY, extra='do not expose', usage={'cost': 99})).encode()
        self.server.code, self.server.media_type = 200, 'application/json; charset=utf-8'
        self.server.calls = []
        thread = threading.Thread(target=lambda:server.serve_forever(poll_interval=.03), daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 3)
        self.addCleanup(server.shutdown)
        self.token = secrets.token_hex(16)
        self.db = str(Path(folder.name) / 'market.db')
        service = f'http://127.0.0.1:{server.server_port}/private/conversation?locale=zh'
        self.settings = dict(SECRET_KEY=secrets.token_hex(32), DATABASE=self.db, JBR_DIALOGUE_IP_RPM=0,
                             JBR_DIALOGUE_SERVICE_URL=service, JBR_DIALOGUE_SERVICE_TOKEN=self.token)
        self.client = self.new_client()
        self.payload = dict(request_id=uid(), messages=[USER])

    def new_client(self, **changes):
        client = TestClient(create_app({**self.settings, **changes}))
        self.addCleanup(client.close)
        client.headers.update({'X-CSRF-Token':client.get('/api/session').json()['csrf'],
                               'Origin':'http://testserver', 'Sec-Fetch-Site':'same-origin'})
        return client

    def post(self, payload=None, status=200, client=None, **options):
        result = (client or self.client).post(PATH, json=self.payload if payload is None else payload, **options)
        self.assertEqual(result.status_code, status, result.text[:300])
        self.assertEqual(result.headers.get('cache-control'), 'no-store')
        return result.json()

    def test_exact_private_service_no_user_headers_no_storage_or_credits(self):
        with closing(sqlite3.connect(self.db)) as con:
            before = list(con.iterdump())
        data = self.post(dict(self.payload, owner_email='nobody@example.invalid',
                              space_id=uid(), user={'email':'nobody@example.invalid'}),
                         headers={'Authorization':'Bearer not-the-service-token', 'X-Extra':'never-forward'})
        self.assertEqual(data, MODEL_REPLY)
        self.assertEqual(len(self.server.calls), 1)
        path, headers, body = self.server.calls[0]
        self.assertEqual(path,'/private/conversation?locale=zh')
        self.assertEqual(headers['Authorization'], 'Bearer '+self.token)
        self.assertFalse(any(h in headers for h in ('Origin','Cookie','X-CSRF-Token','X-Extra','Sec-Fetch-Site')))
        self.assertEqual(body, self.payload)
        with closing(sqlite3.connect(self.db)) as con:
            self.assertEqual(before, list(con.iterdump()))
        result = self.client.post('/api/register',json=dict(name='Buyer', role='operator',
            email='private@example.invalid', password='TEST-unique-pass-12345'))
        self.assertEqual(result.status_code, 201)
        self.client.headers['X-CSRF-Token'] = result.json()['csrf']
        self.assertIs(self.client.get('/api/space').json()['dialogue_configured'], True)
        original = self.client.get('/api/session').json()['user']['credits']
        self.server.response = json.dumps(dict(MODEL_REPLY, ready=False, goal='', enterprise='', alias='')).encode()
        self.assertFalse(self.post(dict(request_id=uid(), messages=[USER, ASSISTANT, USER]))['ready'])
        self.assertEqual(self.client.get('/api/session').json()['user']['credits'], original)
        self.assertNotIn('private@example.invalid', str(self.server.calls[-1][2]))
        with closing(sqlite3.connect(self.db)) as con:
            self.assertNotIn(USER['content'], '\n'.join(con.iterdump()))
            self.assertEqual(con.execute('SELECT count(*) FROM credit_entries').fetchone()[0], 1)
            self.assertEqual(con.execute('SELECT count(*) FROM jbr_onboarding_runs').fetchone()[0], 0)

    def test_status_is_anonymous_configuration_only_and_checks_service_settings(self):
        session = self.client.get('/api/session').json()
        self.assertIs(session['ai_available'], True)
        self.assertIs(session['market_ai_available'], False)
        for token, url, configured in [
                (self.token, self.settings['JBR_DIALOGUE_SERVICE_URL'], True),
                (self.token, 'https://internal.example.invalid/service/dialogue', True),
                ('short', self.settings['JBR_DIALOGUE_SERVICE_URL'], False),
                (self.token, 'http://example.invalid/dialogue', False),
                ('', '', False)]:
            with TestClient(create_app({**self.settings, 'JBR_DIALOGUE_SERVICE_URL':url,
                                        'JBR_DIALOGUE_SERVICE_TOKEN':token})) as client:
                status = client.get(PATH+'/status')
                self.assertEqual(status.status_code, 200)
                self.assertEqual(status.json(), {'configured':configured})
                self.assertEqual(status.headers.get('cache-control'),'no-store')
                self.assertNotIn('set-cookie',status.headers)
        self.assertFalse(self.server.calls)
        with TestClient(create_app({**self.settings, 'JBR_DIALOGUE_SERVICE_URL':'',
                                    'JBR_DIALOGUE_SERVICE_TOKEN':'', 'AI_URL':'https://legacy.example.invalid/api',
                                    'AI_MODEL':'legacy-model'})) as legacy:
            session = legacy.get('/api/session').json()
            self.assertIs(session['ai_available'], False)
            self.assertIs(session['market_ai_available'], True)

    def test_native_cards_strict_fields_and_backward_compatibility(self):
        def response(**extra):
            self.server.response = json.dumps({**MODEL_REPLY,**extra}).encode()
        response(suggestions=[SUGGESTION], preview=[PREVIEW])
        self.assertEqual(self.post(), dict(MODEL_REPLY,suggestions=[SUGGESTION],preview=[PREVIEW]))
        response(suggestions=[SUGGESTION], ready=False, goal='', preview=[])
        early = self.post()
        self.assertEqual(early['suggestions'],[SUGGESTION])
        self.assertNotIn('preview',early)
        response(suggestions=[], preview=[])
        self.assertEqual(self.post(),dict(MODEL_REPLY,suggestions=[],preview=[]))
        response()
        self.assertEqual(self.post(), MODEL_REPLY)
        for key, card, title, detail in [('suggestions', SUGGESTION, 'title','prompt'),
                                         ('preview', PREVIEW, 'name','task')]:
            limit = {title:'🌎'*36, detail:'车'*200}
            response(**{key:[card,limit,card]})
            self.assertEqual(self.post()[key],[card,limit,card])
            invalid = [None,True,{},'text',[card]*4,[None],[{}],[{title:'abc'}],
                        [dict(card, extra='unknown')],[dict(card, action='create_agent')]]
            for name, length in [(title,36),(detail,200)]:
                invalid.extend([{**card,name:value}] for value in [
                    None, 1, [], {}, '', '  ', '🎯'*(length+1), '密码：secret', 'sk-'+'X'*20,
                    self.token,
                    '[查看](https://example.invalid)', '![x](url)', '[x][ref]', '<https://example.invalid>',
                    'ABC2-DEF3-GHJ4', 'Bearer abc', 'omb_sess_fake'])
            for bad in invalid:
                with self.subTest(key=key):
                    response(**{key:bad})
                    result = self.post(status=502)
                    self.assertEqual(set(result), {'error'})
                    self.assertNotIn(self.token,str(result))
        response(ready=False,goal='',preview=[PREVIEW])
        self.post(status=502)

    def test_rate_limit_per_client_before_service_and_no_spoofable_forwarded_headers(self):
        client = self.new_client(JBR_DIALOGUE_IP_RPM='2')
        self.post(dict(self.payload,messages=[]),400,client)
        with patch('market.dialogue.monotonic',return_value=100) as clock:
            self.post(client=client)
            self.post(client=client)
            clock.return_value=115
            blocked = client.post(PATH,json=self.payload,headers={'X-Forwarded-For':'198.51.100.35'})
            self.assertEqual(blocked.status_code,429)
            self.assertEqual(blocked.headers['Retry-After'],'45')
            self.assertEqual(len(self.server.calls),2)
            self.assertEqual(client.get(PATH+'/status').json(),{'configured':True})
            for ip, status in [('testclient',429), ('198.51.100.35',200)]:
                with TestClient(client.app,client=(ip,40000)) as other:
                    other.headers.update({'X-CSRF-Token':other.get('/api/session').json()['csrf'],
                                          'Origin':'http://testserver'})
                    self.post(client=other,status=status)
            clock.return_value=160
            self.post(client=client)
            self.assertEqual(len(self.server.calls),4)

    def test_admission_is_atomic_and_expires_in_memory(self):
        limit = _DialogueLimit('bad')
        with patch('market.dialogue.monotonic',return_value=10) as clock:
            with ThreadPoolExecutor(max_workers=8) as pool:
                waits = list(pool.map(limit.retry_after, ['192.0.2.1']*25))
            self.assertEqual(waits.count(0),12)
            self.assertEqual(waits.count(60),13)
            self.assertNotIn('192.0.2.1',str(limit.recent))
            clock.return_value=70
            self.assertEqual(limit.retry_after('192.0.2.2'),0)
            self.assertEqual(len(limit.recent),1)
            unlimited = _DialogueLimit('0')
            self.assertFalse(any(unlimited.retry_after('192.0.2.2') for _ in range(50)))
            self.assertFalse(unlimited.recent)

    def test_anonymous_csrf_origin_and_validation(self):
        for headers in [{'Origin':'http://foreign.invalid'}, {'Origin':'null'}, {'Origin':'https://testserver'},
                        {'Sec-Fetch-Site':'cross-site'}, {'X-CSRF-Token':''}, {'X-CSRF-Token':'wrong'}]:
            self.post(status=403, headers=headers)
        del self.client.headers['Origin']
        self.post(status=403)
        self.client.headers['Origin'] = 'http://testserver'
        self.post({'request_id':'not-a-uuid','messages':[USER]},400)
        for invalid in [[], [USER]*17, 'string', [None], [USER, ASSISTANT], [dict(USER, role='system')],
                        [dict(USER, role='tool')], [dict(USER, type='agent_added')], [dict(USER, content=0)],
                        [dict(USER, content=' ')], [dict(USER, content='X'*4001)], [dict(USER, content='Y'*3001)]*4,
                        [dict(USER, content='Bearer ABC')], [dict(USER, content='sk-'+'A'*24)],
                        [dict(USER, content='ABC2-DEF3-GHJ4')], [dict(USER, content='密码：do-not-send')],
                        [dict(USER, content='给你ABC2-DEF3-GHJ4谢谢')], [dict(USER, content='我的配对码是ABC2DEF3GHJ4')],
                        [dict(USER, content='请用sk-'+'x'*24)],
                        [dict(USER, content='api_key = hello')], [dict(USER, content='omb_sess_fake')]]:
            with self.subTest(invalid=str(invalid)[:60]):
                self.post(dict(self.payload, messages=invalid), 400)
        self.post(dict(self.payload, messages=[dict(USER, content='z'*82000)]), 413)
        self.assertFalse(self.server.calls)
        self.post(dict(self.payload, messages=[dict(USER, content='测'*4000)]*3))
        self.post(dict(self.payload, messages=[USER]*16))
        self.assertEqual(len(self.server.calls), 2)

    def test_bad_configuration_and_no_redirects(self):
        for url in ['', 'http://example.invalid/', 'http://127.0.0.1.evil.invalid/',
                    'http://localhost:90000/', 'http://user:pass@localhost/',
                    'https://test.invalid/#fragment', 'file:///foo', 'http://localhost\\@others.invalid/']:
            self.assertFalse(_configured(url,self.token))
        self.assertTrue(_configured('https://internal.example.invalid/dialogue', self.token))
        self.assertTrue(_configured('http://localhost:8765/dialogue', self.token))
        self.post(status=503, client=self.new_client(JBR_DIALOGUE_SERVICE_URL=''))
        self.post(status=503, client=self.new_client(JBR_DIALOGUE_SERVICE_TOKEN='short'))
        self.assertFalse(self.server.calls)
        for code, expected in [(302,502), (307,502), (401,502), (429,429), (503,503), (500,502)]:
            self.server.code = code
            self.server.response = self.token.encode()
            self.assertNotIn(self.token, str(self.post(status=expected)))
        self.assertEqual(len(self.server.calls), 6)
        self.assertTrue(all(call[0]=='/private/conversation?locale=zh' for call in self.server.calls))
        with patch('market.dialogue.urllib.request.build_opener') as opener:
            opener.return_value.open.side_effect = TimeoutError(self.token)
            self.assertNotIn(self.token, str(self.post(status=504)))
            self.assertEqual(opener.return_value.open.call_args.kwargs['timeout'], 100)

    def test_dialogue_service_over_real_http_with_model_transport_fixture(self):
        # Exercise the shipped service and the Starlette proxy together. Only
        # the final OpenAI-compatible inference server is a local test fixture.
        script = """
            import {startDialogueService} from './provisioner/dialogue.mjs'
            import {createInterface} from 'node:readline'
            const lines=createInterface({input:process.stdin})
            let server
            lines.on('line',line=>{
              if(line==='stop'){ server.close(); server.closeAllConnections(); lines.close(); return }
              server=startDialogueService(JSON.parse(line))
              server.on('listening',()=>console.log(server.address().port))
            })
        """
        node = subprocess.Popen(['node','--input-type=module','-e',script],
            cwd=Path(__file__).resolve().parents[1], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, text=True, encoding='utf-8')
        try:
            params = {'token':self.token, 'model':'test-chat', 'port':0,
                      'baseUrl':f'http://127.0.0.1:{self.server.server_port}/v1'}
            node.stdin.write(json.dumps(params)+'\n')
            node.stdin.flush()
            port = int(node.stdout.readline().strip())
            client = self.new_client(JBR_DIALOGUE_SERVICE_URL=f'http://127.0.0.1:{port}/dialogue')
            def answer(text):
                self.server.response = json.dumps({'choices':[{
                    'message':{'content':text}, 'finish_reason':'stop'}]}).encode()
            answer('你好，最近在忙什么？')
            greeting = {'role':'user','content':'你好'}
            first = self.post(dict(request_id=uid(),messages=[greeting]),client=client)
            self.assertEqual((first['reply'],first['local'],first['ready'],first['goal']),
                             ('你好，最近在忙什么？',False,False,''))
            answer(json.dumps({'reply':'先核对采购规格吧。', 'goal':'TEST', 'ready':True}))
            messages = [greeting,dict(role='assistant',content=first['reply']),USER]
            second = self.post(dict(request_id=uid(),messages=messages),client=client)
            self.assertEqual((second['reply'],second['model'],second['ready'],second['goal']),
                             ('先核对采购规格吧。','test-chat',True,USER['content']))
            follow_up = dict(role='user',content='采购方要求每批 200 件，先核实交期。')
            continued = [*messages,dict(role='assistant',content=second['reply']),follow_up]
            answer(json.dumps({'reply':'先确认工厂排产和运输周期。','goal':'TEST','ready':True}))
            third = self.post(dict(request_id=uid(),messages=continued),client=client)
            self.assertEqual(third['reply'],'先确认工厂排产和运输周期。')
            self.assertEqual(len(self.server.calls),3)
            for path, headers, body in self.server.calls:
                self.assertEqual(path,'/v1/chat/completions')
                self.assertNotIn('Authorization',headers)
                self.assertNotIn(self.token,str(body))
                self.assertEqual(body['messages'][0]['role'],'system')
            # The service may omit past pleasantries. Business corrections and
            # their immediate context must still reach the next model turn.
            self.assertEqual(self.server.calls[0][2]['messages'][-1],greeting)
            self.assertEqual(self.server.calls[1][2]['messages'][-1],USER)
            self.assertEqual(self.server.calls[-1][2]['messages'][-3:],continued[-3:])
        finally:
            try:
                node.communicate('stop\n',timeout=6)
            except subprocess.TimeoutExpired:
                node.kill()
                node.communicate()

    def test_upstream_protocol_is_validated_and_transport_errors_redacted(self):
        for value in [False, {}, dict(MODEL_REPLY,local=True), dict(MODEL_REPLY,reply='   '),
                      dict(MODEL_REPLY,ready='true'), dict(MODEL_REPLY,goal=''), dict(MODEL_REPLY,model=None),
                      dict(MODEL_REPLY,enterprise='A'*91), dict(MODEL_REPLY,alias='B'*49),
                      dict(MODEL_REPLY,reply='Bearer XXX'),dict(MODEL_REPLY,goal=self.token),
                      dict(MODEL_REPLY,reply='leaked_private_text', extra='X'*99000)]:
            self.server.response = json.dumps(value).encode()
            self.assertEqual(set(self.post(status=502)),{'error'})
        self.server.response = b'upstream-private-error'
        self.assertNotIn('private-error', str(self.post(status=502)))
        self.server.response = json.dumps(MODEL_REPLY).encode()
        self.server.media_type = 'text/plain'
        self.post(status=502)


class SavedDialogue(OnboardingFixture):
    def test_only_confirmed_goal_has_dialogue_and_cannot_forge_receipts(self):
        turns = [USER, ASSISTANT]
        path = '/api/space/onboarding'
        for bad in [None, [], [ASSISTANT], [USER, dict(ASSISTANT, event_type='team_ready')],
                    [dict(USER, role='owner')], [dict(USER,content='omb_sess_fake')]]:
            self.post(path, dict(self.info, dialogue=bad), 400)
        self.assertIsNone(self.snapshot()['team'])
        self.info['dialogue'] = turns
        self.start()
        self.assertTrue(self.post(path, self.info)['reused'])
        self.post(path, dict(self.info,dialogue=[USER]),409)
        self.post(path, {k:v for k,v in self.info.items() if k != 'dialogue'},409)
        state = self.snapshot()
        self.assertEqual(len(state['onboarding_events']), 1)
        event = state['onboarding_events'][0]
        self.assertEqual(event['type'], 'goal_received')
        self.assertEqual(event['payload'], {'goal':self.info['goal'], 'dialogue':turns})
        self.assertEqual(state['onboarding']['status'], 'queued')
        self.assertEqual(state['onboarding']['owner_email_status'], 'submitted')
        self.assertFalse(state['agents'])
        self.assertFalse(state['departments'])
        job = self.claim('provision')
        self.assertEqual(job['goal'],self.info['goal'])
        self.assertNotIn('dialogue',job['prior_events'][0]['payload'])
        self.assertNotIn(USER['content'],str(job))
        self.assertIsNone(self.snapshot(self.account('other'))['onboarding'])

    def test_large_valid_goal_and_history_preserved(self):
        self.info['goal'] = '测'*12000
        self.info['dialogue'] = [dict(USER,content='发'*4000),dict(ASSISTANT,content='优'*4000),
                                 dict(USER,content='问'*4000)]
        self.start()
        self.assertEqual(self.snapshot()['onboarding_events'][0]['payload']['dialogue'],self.info['dialogue'])
