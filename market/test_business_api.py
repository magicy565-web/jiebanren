"""Commerce API and QuoteBuilder approval coverage for the local backend."""
import json
import sqlite3
import unittest
import uuid
from contextlib import closing
from datetime import datetime, timezone

from . import test_market as fixtures


class BusinessApiTests(unittest.TestCase):
    def setUp(self):
        self.f = fixtures.MarketTest()
        self.f.setUp()
        self.addCleanup(self.f.tearDown)
        self.op = self.f.op
        start = self.op.post('/api/space/start', json={
            'enterprise': 'Commerce test supplier', 'alias': 'Owner', 'name': 'Wholesale',
            'region': 'US', 'brand': 'Test brand', 'mode': 'B2B', 'memo': 'TEST',
        })
        self.assertEqual(start.status_code, 200, start.text)
        snapshot = self.op.get('/api/space').json()
        self.space_id = snapshot['team']['space_id']
        self.member_id = snapshot['team']['me']
        self.business_id = start.json()['id']
        self.product_id = str(uuid.uuid4())
        self.run_id = str(uuid.uuid4())
        self.agent_id = str(uuid.uuid4())
        self._seed_commerce()

    def _seed_commerce(self):
        now = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
        as_of = int(datetime.now(timezone.utc).timestamp())
        slug = 'jbr-' + __import__('hashlib').sha256(self.space_id.encode()).hexdigest()[:16]
        with closing(sqlite3.connect(self.f.path)) as con:
            con.execute('PRAGMA foreign_keys=ON')
            actor = str(con.execute("SELECT id FROM users WHERE email=?", ('buyer@example.invalid',)).fetchone()[0])
            con.execute("""INSERT INTO jbr_commerce_settings
                (space_id,business_id,company,region,currency,warehouse_name,freight_base_cents,
                 zip_prefixes_json,expires_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?)""", (
                    self.space_id, self.business_id, 'Commerce test supplier', 'US', 'USD',
                    'Central', 500, json.dumps(['33']), as_of + 3600, now))
            con.execute("""INSERT INTO jbr_commerce_products
                (space_id,business_id,id,sku,name,description,unit,unit_price_cents,
                 shipping_per_unit_cents,currency,moq,lead_days,asset_url,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
                    self.space_id, self.business_id, self.product_id, 'COPING', 'Pool coping',
                    'TEST product', 'case', 6500, 800, 'USD', 1, 7, '', now, now))
            con.execute("""INSERT INTO jbr_commerce_inventory
                (space_id,business_id,product_id,warehouse,stock,reserved,as_of,updated_at)
                VALUES(?,?,?,?,?,?,?,?)""", (
                    self.space_id, self.business_id, self.product_id, 'Central', 47, 0, as_of, now))
            con.execute("""INSERT INTO jbr_onboarding_runs
                (id,space_id,actor,request_id,enterprise,alias,goal,owner_email,owner_email_status,
                 status,needs_user_gate,workspace_slug,workspace_url,plan_json,plan_hash,plan_revision,
                 plan_status,omb_token_envelope_json,error,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
                    self.run_id, self.space_id, actor, str(uuid.uuid4()),
                    'Commerce test supplier', 'Owner', 'TEST commerce approval', 'owner@example.invalid',
                    'pairing_completed', 'ready', '', slug, '', '{}', '', 0, 'ready', '{}', '', now, now))
            department_id = str(uuid.uuid4())
            con.execute("""INSERT INTO jbr_departments
                (space_id,id,run_id,ref,name,scope,purpose,status,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?)""", (
                    self.space_id, department_id, self.run_id, 'sales', 'Sales', 'TEST', '', 'active', now, now))
            con.execute("""INSERT INTO jbr_department_businesses(space_id,department_id,business_id)
                VALUES(?,?,?)""", (self.space_id, department_id, self.business_id))
            con.execute("""INSERT INTO jbr_agents
                (space_id,id,run_id,department_id,ref,openmaus_bot_id,name,title,responsibilities,
                 work_style,personality,habits,approval_policy,status,greeting,thread_id,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'ask','active',?,?,?,?)""", (
                    self.space_id, self.agent_id, self.run_id, department_id, 'sales-agent', 'bot-1',
                    'Sales Agent', 'Sales', 'Review quotes', '', '', '', '已配置', '', now, now))
            con.execute("""INSERT INTO jbr_agent_businesses(space_id,agent_id,business_id)
                VALUES(?,?,?)""", (self.space_id, self.agent_id, self.business_id))
            con.commit()

    def test_catalog_inventory_quote_and_space_approval(self):
        base = f'/api/space/{self.space_id}?business_id={self.business_id}'
        catalog = self.op.get(base)
        self.assertEqual(catalog.status_code, 200, catalog.text)
        self.assertEqual(catalog.json()['products'][0]['available'], 47)
        self.assertEqual(catalog.json()['products'][0]['unit_price_cents'], 6500)

        inventory = self.op.get(f'/api/space/{self.space_id}/inventory?business_id={self.business_id}')
        self.assertEqual(inventory.status_code, 200, inventory.text)
        self.assertEqual(inventory.json()['products'][0]['warehouse'], 'Central')
        self.assertEqual(inventory.json()['products'][0]['available'], 47)

        ticket = self.op.post(
            f'/api/space/{self.space_id}/quote-ticket?business_id={self.business_id}',
            json={'sku': 'COPING', 'quantity': 1, 'retail_price': 80, 'zip': '33602'},
        )
        self.assertEqual(ticket.status_code, 200, ticket.text)
        ticket_data = ticket.json()
        self.assertEqual(ticket_data['quote']['goods_cents'], 6500)
        self.assertEqual(ticket_data['quote']['freight_cents'], 1300)
        self.assertEqual(ticket_data['quote']['total_cents'], 7800)

        submitted = self.op.post(
            f'/api/space/{self.space_id}/checkout?business_id={self.business_id}',
            json={'quote_id': ticket_data['id'], 'request_id': str(uuid.uuid4()),
                  'reference': 'PO-TEST-001', 'neutral': True, 'consent': True},
        )
        self.assertEqual(submitted.status_code, 200, submitted.text)
        request_data = submitted.json()
        self.assertEqual(request_data['status'], 'pending_approval')
        self.assertTrue(request_data['approval_id'])
        self.assertTrue(request_data['native_task_id'])

        snapshot = self.op.get('/api/space').json()
        approval = next(item for item in snapshot['approvals'] if item['id'] == request_data['approval_id'])
        self.assertEqual(approval['kind'], 'quote')
        self.assertEqual(approval['source'], 'native')
        self.assertEqual(approval['native_task_id'], request_data['native_task_id'])
        pending_task = next(item for item in snapshot['native_tasks'] if item['id'] == request_data['native_task_id'])
        self.assertEqual(pending_task['status'], 'needs_approval')
        self.assertEqual(pending_task['approval_id'], request_data['approval_id'])
        decision = self.op.post(
            f"/api/space/approvals/{request_data['approval_id']}/decision",
            json={'member': self.member_id, 'request_id': str(uuid.uuid4()),
                  'decision': 'approved', 'note': 'TEST approval'},
        )
        self.assertEqual(decision.status_code, 200, decision.text)
        self.assertEqual(decision.json()['status'], 'queued')
        self.assertEqual(decision.json()['runtime'], 'native')

        state = self.op.get(
            f"/api/space/{self.space_id}/quote-requests/{request_data['id']}?business_id={self.business_id}"
        )
        self.assertEqual(state.status_code, 200, state.text)
        self.assertEqual(state.json()['status'], 'pending_approval')
        self.assertEqual(state.json()['native_task_id'], request_data['native_task_id'])

    def test_scope_and_inventory_shortage_fail_closed(self):
        other = self.f.other
        path = f'/api/space/{self.space_id}?business_id={self.business_id}'
        self.assertEqual(other.get(path).status_code, 404)
        ticket = self.op.post(
            f'/api/space/{self.space_id}/quote-ticket?business_id={self.business_id}',
            json={'sku': 'COPING', 'quantity': 48, 'retail_price': 80, 'zip': '33602'},
        )
        self.assertEqual(ticket.status_code, 409)

    def test_owner_imports_products_and_inventory_idempotently(self):
        product_id = str(uuid.uuid4())
        product_payload = {
            'request_id': str(uuid.uuid4()), 'source': 'erp:test',
            'products': [{
                'id': product_id, 'sku': 'IMPORTED', 'name': 'Imported product',
                'description': 'Imported by the commerce API', 'unit': 'case',
                'unit_price_cents': 7200, 'shipping_per_unit_cents': 900,
                'currency': 'USD', 'moq': 2, 'lead_days': 12, 'asset_url': '',
            }],
        }
        products = self.op.post(
            f'/api/space/{self.space_id}/imports/products?business_id={self.business_id}',
            json=product_payload,
        )
        self.assertEqual(products.status_code, 200, products.text)
        product_result = products.json()
        self.assertEqual(product_result['created'], 1)
        self.assertEqual(product_result['updated'], 0)
        self.assertFalse(product_result.get('replayed', False))
        self.assertTrue(product_result['import_id'])

        replay = self.op.post(
            f'/api/space/{self.space_id}/imports/products?business_id={self.business_id}',
            json=product_payload,
        )
        self.assertEqual(replay.status_code, 200, replay.text)
        self.assertTrue(replay.json()['replayed'])
        self.assertEqual(replay.json()['import_id'], product_result['import_id'])

        inventory_payload = {
            'request_id': str(uuid.uuid4()), 'source': 'erp:test', 'as_of': 1700000000,
            'inventory': [{'sku': 'IMPORTED', 'warehouse': 'Central', 'stock': 32, 'reserved': 4}],
        }
        inventory = self.op.post(
            f'/api/space/{self.space_id}/imports/inventory?business_id={self.business_id}',
            json=inventory_payload,
        )
        self.assertEqual(inventory.status_code, 200, inventory.text)
        self.assertEqual(inventory.json()['created'], 1)
        self.assertEqual(inventory.json()['updated'], 0)

        catalog = self.op.get(
            f'/api/space/{self.space_id}?business_id={self.business_id}'
        )
        self.assertEqual(catalog.status_code, 200, catalog.text)
        imported = next(item for item in catalog.json()['products'] if item['sku'] == 'IMPORTED')
        self.assertEqual(imported['stock'], 32)
        self.assertEqual(imported['reserved'], 4)
        self.assertEqual(imported['available'], 28)

        inventory_view = self.op.get(
            f'/api/space/{self.space_id}/inventory?business_id={self.business_id}'
        )
        self.assertEqual(inventory_view.status_code, 200, inventory_view.text)
        imported_view = next(item for item in inventory_view.json()['products'] if item['sku'] == 'IMPORTED')
        self.assertEqual(imported_view['as_of'], 1700000000)


if __name__ == '__main__':
    unittest.main()
