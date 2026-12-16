"""Factory entry and separation between static samples and the market service."""
from pathlib import Path
import re
import tempfile
import unittest
from starlette.testclient import TestClient
from market.app import create_app


class FactoryTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        app = create_app({'DATABASE': str(Path(tmp.name) / 'market.db'),
                          'SECRET_KEY': 'only-for-tests'})
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_factory_assets(self):
        self.assertIn('/factory', self.client.get('/').text)
        response = self.client.get('/factory')
        self.assertEqual(response.status_code, 200)
        self.assertIn('生意大厅', response.text)
        assets = re.findall(r'(?:src|href)="(/factory-assets/[^"]+)"', response.text)
        self.assertIn('/factory-assets/factory.js', assets)
        self.assertIn('/factory-assets/factory.css', assets)
        for url in assets + ['/factory-assets/port.webp']:
            asset = self.client.get(url)
            self.assertEqual(asset.status_code, 200, url)
            self.assertTrue(asset.content)
            self.assertNotIn('text/html', asset.headers['content-type'])

    def test_no_examples_or_sample_applications(self):
        self.assertNotIn('examples.js', self.client.get('/factory').text)
        for name in ('examples.js', '0.webp', 'app.py'):
            self.assertEqual(self.client.get('/factory-assets/'+name).status_code, 404)
        self.assertEqual(self.client.get('/api/opportunities?kind=rfq&page=1').json()['items'], [])
        self.assertEqual(self.client.get('/api/my/applications').status_code, 401)
