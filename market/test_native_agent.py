"""Native Agent task routes for the local market service."""
from .test_onboarding import OnboardingFixture
from .test_onboarding import uid


class NativeAgentRoutes(OnboardingFixture):
    def test_native_command_is_scoped_and_persisted(self):
        self.provision()
        self.pair()
        self.plan()
        self.org()
        state = self.snapshot()
        agent = next(row for row in state['agents'] if row['ref'] == 'sales-lead')
        business = agent['business_ids'][0]
        request = dict(member=self.member, request_id=uid(), agent_id=agent['id'],
                       business_id=business, text='读取当前业务记录并整理内部摘要。')
        queued = self.post('/api/space/native-command', request)
        self.assertEqual(queued['status'], 'queued')
        self.assertTrue(self.post('/api/space/native-command', request)['reused'])
        self.post('/api/space/native-command', dict(request, request_id=uid(), text='token: leaked'), 400)
        state = self.snapshot()
        self.assertEqual(len(state['native_tasks']), 1)
        self.assertEqual(state['native_tasks'][0]['runtime'], 'native')
