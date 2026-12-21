"""Real Uvicorn/HTTP + Node connector, with isolated external-service fixtures."""
import json
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
from unittest.mock import patch

import uvicorn

from . import test_onboarding as fixtures


class HttpContract(fixtures.OnboardingFixture):
    def test_connector_works_over_http(self):
        plan = json.loads(json.dumps(fixtures.PLAN))
        plan['businesses'][0]['name'] = 'TEST · 生产与设计'
        self.info['goal'] = '设计与制造一批产品，分别开展批发和零售业务。'
        token = 'omb_sess_' + secrets.token_urlsafe(32)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
            origin = f'http://127.0.0.1:{port}'
            config = uvicorn.Config(self.app, host='127.0.0.1', port=port, log_level='error', access_log=False)
            server = uvicorn.Server(config)
            thread = threading.Thread(target=server.run, kwargs={'sockets':[sock]}, daemon=True)
            thread.start()
            bots = []

            def process(stage, expected):
                nonlocal bots
                # Synthetic credentials stay on stdin. The Node runner speaks the actual
                # protocol over loopback, checking admin scope, AES-GCM AAD and job receipts.
                args = dict(origin=origin,key=self.settings['JBR_OMB_TOKEN_KEK'],bearer=self.token,
                            stage=stage,plan=plan,domain=self.domain,expected=expected,
                            expectedGoal='也做定制供货',bots=bots,token=token)
                command = ['node', 'market/connector_fixture.mjs']
                proc = subprocess.run(command, input=json.dumps(args).encode(), cwd=Path(__file__).resolve().parents[1],
                                      capture_output=True, timeout=90)
                self.assertEqual(proc.returncode,0,stage+': '+proc.stderr.decode('utf-8','replace')[:1200])
                bots = json.loads(proc.stdout)['bots']

            try:
                for _ in range(120):
                    if server.started:
                        break
                    time.sleep(.05)
                self.assertTrue(server.started)
                self.start()
                process('provision','pairing')
                with patch('market.onboarding._exchange_pairing_code',return_value=token):
                    self.action('pair',pairing_code='ABC2-DEF3-GHJ4')
                process('pair','plan_request')
                self.action('plan')
                process('check-engine','ai_setup')
                self.assertFalse(self.snapshot()['agents'])
                self.action('message', text='也做定制供货')
                self.action('plan')
                process('build','ready')
                state = self.snapshot()
                self.assertEqual(state['onboarding']['status'],'ready')
                self.assertEqual(state['onboarding']['plan_json'],plan)
                self.assertEqual({a['name'] for a in state['agents']},{a['name'] for a in plan['agents']})
                self.assertTrue(all(a['greeting']=='TEST · 我是 '+a['name'] for a in state['agents']))
                cards = [e['payload'].get('result') for e in state['onboarding_events'] if e['type']=='agent_greeting']
                self.assertEqual(len(cards), 2)
                self.assertIn(None, cards)
                checklist = next(card for card in cards if card)
                self.assertEqual(checklist['kind'], 'checklist')
                self.assertEqual(checklist['items'], ['核实规格','确认交货日期'])
                target = state['agents'][0]['id']
                request = dict(member=self.member,agent_id=target,text='TEST command',request_id=fixtures.uid())
                self.post('/api/space/command', request)
                process('command','ready')
                state = self.snapshot()
                self.assertEqual(state['commands'][0]['status'],'needs_owner')
                self.assertEqual(state['approvals'][0]['status'],'pending')
                self.assertNotIn('command_started',[e['type'] for e in state['onboarding_events']])
                self.post('/api/space/approvals/'+state['approvals'][0]['id']+'/decision',
                          dict(member=self.member,request_id=fixtures.uid(),decision='approved'))
                process('decision','ready')
                self.assertEqual(self.snapshot()['commands'][0]['result'],'TEST feedback receipt')
                # A session expiring during a later command must never allocate a new
                # workspace or trigger a second paid organization setup.
                self.post('/api/space/command',dict(request,request_id=fixtures.uid()))
                process('expired','pairing')
                run = self.snapshot()['onboarding']
                self.assertEqual((run['status'],run['needs_user_gate']),('ready','pairing'))
                self.post('/api/space/command',dict(request,request_id=fixtures.uid()),409)
                with patch('market.onboarding._exchange_pairing_code',return_value=token):
                    self.action('pair',pairing_code='ABC2-DEF3-GHJ5')
                process('pair-again','plan_request')
                state = self.snapshot()
                self.assertEqual(state['onboarding']['status'],'ready')
                self.assertEqual(state['onboarding']['needs_user_gate'],'')
                self.assertEqual(len(state['agents']),2)
                self.assertEqual(state['onboarding']['plan_revision'],1)
                self.assertTrue(any(a['id']==target for a in state['agents']))
            finally:
                server.should_exit = True
                thread.join(timeout=10)
                self.assertFalse(thread.is_alive())
