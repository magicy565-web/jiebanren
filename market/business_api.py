"""Server-side catalog, inventory and quote APIs for Business App components.

The endpoints are scoped to the authenticated Space member and an active
business. They read only server-side commerce records. This module deliberately
does not seed products, prices or inventory.
"""
from __future__ import annotations

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from datetime import datetime, timezone
import hashlib
import json
import re
import sqlite3
import time
import uuid
from contextlib import contextmanager
from functools import wraps


TOKEN_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._:-]{7,159}$')
ID_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$')
REQUEST_ID_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$')
IMPORT_SOURCE_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._:/@ -]{0,159}$')
IMPORT_SECRET_RE = re.compile(r'(?:token|password|secret|credential|authorization|api[_-]?key)\s*[:=]\s*\S+', re.I)
IMPORT_MAX_ROWS = 1000
MAX_JSON = 512 * 1024
QUOTE_LIFETIME = 15 * 60


class CommerceError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


class CommerceApprovalError(CommerceError):
    pass


@contextmanager
def _write(con):
    con.execute('BEGIN IMMEDIATE')
    try:
        yield
        con.commit()
    except Exception:
        con.rollback()
        raise


def _text(value, name, maximum, required=True):
    if not isinstance(value, str) or '\x00' in value or len(value.strip()) > maximum:
        raise CommerceError(f'{name} 格式无效')
    result = value.strip()
    if required and not result:
        raise CommerceError(f'请填写 {name}')
    return result


def _integer(value, name, minimum=0):
    if isinstance(value, bool) or not isinstance(value, int) or value < minimum:
        raise CommerceError(f'{name} 格式无效')
    return value


def _money_cents(value, name='retail_price'):
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise CommerceError(f'{name} 格式无效')
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise CommerceError(f'{name} 格式无效') from None
    if not amount.is_finite() or amount < 0 or amount > Decimal('100000'):
        raise CommerceError(f'{name} 格式无效')
    cents = (amount * 100).to_integral_value(rounding=ROUND_HALF_UP)
    if Decimal(cents) != amount * 100:
        raise CommerceError(f'{name} 必须精确到分')
    return int(cents)


def _epoch_now():
    return int(time.time())


def _iso_now():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def _json_hash(value):
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def _json_list(value):
    try:
        parsed = json.loads(value or '[]')
    except (TypeError, ValueError):
        return []
    return parsed if isinstance(parsed, list) else []


def _owner(member):
    if member['role'] != 'owner':
        raise CommerceError('仅企业负责人可导入商品和库存', 403)


def _import_header(payload, kind, fields):
    if not isinstance(payload, dict):
        raise CommerceError('导入请求必须是 JSON 对象')
    allowed = {'request_id', 'source', kind}
    if kind == 'inventory':
        allowed.add('as_of')
    unknown = set(payload) - allowed
    if unknown:
        raise CommerceError('导入请求包含不支持的字段')
    request_id = _text(payload.get('request_id'), 'request_id', 200)
    if not REQUEST_ID_RE.fullmatch(request_id):
        raise CommerceError('导入 request_id 格式无效')
    source = _text(payload.get('source'), 'source', 160)
    if not IMPORT_SOURCE_RE.fullmatch(source) or IMPORT_SECRET_RE.search(source):
        raise CommerceError('导入 source 格式无效')
    rows = payload.get(kind)
    if not isinstance(rows, list) or not 0 < len(rows) <= IMPORT_MAX_ROWS:
        raise CommerceError(f'{kind} 必须包含 1 到 {IMPORT_MAX_ROWS} 条记录')
    return request_id, source, rows


def _import_prior(con, member, business, request_id, kind, payload_hash):
    prior = con.execute("""SELECT * FROM jbr_commerce_imports
        WHERE space_id=? AND request_id=?""", (member['space_id'], request_id)).fetchone()
    if not prior:
        return None
    if (prior['business_id'], prior['kind'], prior['payload_hash']) != (business['id'], kind, payload_hash):
        raise CommerceError('同一导入 request_id 不可改写业务、类型或内容', 409)
    try:
        result = json.loads(prior['result_json'] or '{}')
    except (TypeError, ValueError):
        raise CommerceError('导入回执损坏，请重新发起导入', 503) from None
    if not isinstance(result, dict):
        raise CommerceError('导入回执损坏，请重新发起导入', 503)
    return {**result, 'replayed': True}


def _product_import_row(row):
    if not isinstance(row, dict):
        raise CommerceError('商品记录必须是 JSON 对象')
    allowed = {'id', 'sku', 'name', 'description', 'unit', 'unit_price_cents',
               'shipping_per_unit_cents', 'currency', 'moq', 'lead_days', 'asset_url'}
    if set(row) - allowed:
        raise CommerceError('商品记录包含不支持的字段')
    product_id = _text(row.get('id', ''), 'product.id', 200, False)
    if product_id and not ID_RE.fullmatch(product_id):
        raise CommerceError('product.id 格式无效')
    sku = _text(row.get('sku'), 'product.sku', 200)
    if not ID_RE.fullmatch(sku):
        raise CommerceError('product.sku 格式无效')
    name = _text(row.get('name'), 'product.name', 240)
    description = _text(row.get('description', ''), 'product.description', 2000, False)
    unit = _text(row.get('unit'), 'product.unit', 64)
    unit_price = _integer(row.get('unit_price_cents'), 'product.unit_price_cents')
    shipping = _integer(row.get('shipping_per_unit_cents', 0), 'product.shipping_per_unit_cents')
    currency = _text(row.get('currency', 'USD'), 'product.currency', 12).upper()
    if not re.fullmatch(r'[A-Z]{3}', currency):
        raise CommerceError('product.currency 格式无效')
    moq = _integer(row.get('moq', 1), 'product.moq', 1)
    lead_days = _integer(row.get('lead_days', row.get('days', 0)), 'product.lead_days')
    asset_url = _text(row.get('asset_url', ''), 'product.asset_url', 2048, False)
    return {
        'id': product_id, 'sku': sku, 'name': name, 'description': description,
        'unit': unit, 'unit_price_cents': unit_price,
        'shipping_per_unit_cents': shipping, 'currency': currency, 'moq': moq,
        'lead_days': lead_days, 'asset_url': asset_url,
    }


def _inventory_import_row(row, default_as_of):
    if not isinstance(row, dict):
        raise CommerceError('库存记录必须是 JSON 对象')
    allowed = {'product_id', 'sku', 'warehouse', 'stock', 'reserved', 'as_of'}
    if set(row) - allowed:
        raise CommerceError('库存记录包含不支持的字段')
    product_id = _text(row.get('product_id', ''), 'inventory.product_id', 200, False)
    sku = _text(row.get('sku', ''), 'inventory.sku', 200, False)
    if not product_id and not sku:
        raise CommerceError('库存记录必须提供 sku 或 product_id')
    if product_id and not ID_RE.fullmatch(product_id):
        raise CommerceError('inventory.product_id 格式无效')
    if sku and not ID_RE.fullmatch(sku):
        raise CommerceError('inventory.sku 格式无效')
    warehouse = _text(row.get('warehouse'), 'inventory.warehouse', 200)
    stock = _integer(row.get('stock'), 'inventory.stock')
    reserved = _integer(row.get('reserved', 0), 'inventory.reserved')
    if reserved > stock:
        raise CommerceError('inventory.reserved 不能大于 stock')
    as_of = row.get('as_of', default_as_of)
    as_of = _integer(as_of, 'inventory.as_of', 1)
    return {'product_id': product_id, 'sku': sku, 'warehouse': warehouse,
            'stock': stock, 'reserved': reserved, 'as_of': as_of}


def _record_import(con, member, business, *, kind, request_id, source, payload_hash,
                   row_count, result, now):
    import_id = str(uuid.uuid4())
    stored_result = {**result, 'import_id': import_id}
    con.execute("""INSERT INTO jbr_commerce_imports
        (id,space_id,business_id,request_id,kind,source,payload_hash,row_count,result_json,
         created_by,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""", (
            import_id, member['space_id'], business['id'], request_id, kind, source,
            payload_hash, row_count, json.dumps(stored_result, ensure_ascii=False, separators=(',', ':')),
            str(member['member_id']), now, now))
    return import_id


def _import_products(con, member, business, payload):
    request_id, source, rows = _import_header(payload, 'products', None)
    normalized = [_product_import_row(row) for row in rows]
    if len({row['sku'] for row in normalized}) != len(normalized):
        raise CommerceError('商品导入中存在重复 SKU')
    payload_hash = _json_hash({'kind': 'products', 'source': source, 'products': normalized})
    prior = _import_prior(con, member, business, request_id, 'products', payload_hash)
    if prior:
        return prior
    now = _iso_now()
    created = updated = 0
    for item in normalized:
        existing = con.execute("""SELECT id FROM jbr_commerce_products
            WHERE space_id=? AND business_id=? AND sku=?""",
                               (member['space_id'], business['id'], item['sku'])).fetchone()
        if existing:
            if item['id'] and item['id'] != existing['id']:
                raise CommerceError('现有 SKU 的 product.id 不一致', 409)
            con.execute("""UPDATE jbr_commerce_products SET name=?,description=?,unit=?,
                unit_price_cents=?,shipping_per_unit_cents=?,currency=?,moq=?,lead_days=?,
                asset_url=?,updated_at=? WHERE space_id=? AND business_id=? AND sku=?""", (
                item['name'], item['description'], item['unit'], item['unit_price_cents'],
                item['shipping_per_unit_cents'], item['currency'], item['moq'], item['lead_days'],
                item['asset_url'], now, member['space_id'], business['id'], item['sku']))
            updated += 1
            continue
        product_id = item['id'] or str(uuid.uuid4())
        conflict = con.execute('SELECT 1 FROM jbr_commerce_products WHERE id=?', (product_id,)).fetchone()
        if conflict:
            raise CommerceError('product.id 已属于其他商品', 409)
        con.execute("""INSERT INTO jbr_commerce_products
            (space_id,business_id,id,sku,name,description,unit,unit_price_cents,
             shipping_per_unit_cents,currency,moq,lead_days,asset_url,created_at,updated_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
            member['space_id'], business['id'], product_id, item['sku'], item['name'], item['description'],
            item['unit'], item['unit_price_cents'], item['shipping_per_unit_cents'], item['currency'],
            item['moq'], item['lead_days'], item['asset_url'], now, now))
        created += 1
    result = {'kind': 'products', 'status': 'imported', 'row_count': len(normalized),
              'created': created, 'updated': updated}
    import_id = _record_import(con, member, business, kind='products', request_id=request_id,
                               source=source, payload_hash=payload_hash, row_count=len(normalized),
                               result=result, now=now)
    result.update(import_id=import_id)
    _audit(con, member, 'commerce_import_products', 'commerce_import', import_id,
           {'business_id': business['id'], 'source': source, 'row_count': len(normalized),
            'created': created, 'updated': updated})
    return result


def _import_inventory(con, member, business, payload):
    request_id, source, rows = _import_header(payload, 'inventory', None)
    default_as_of = payload.get('as_of')
    if default_as_of is not None:
        default_as_of = _integer(default_as_of, 'as_of', 1)
    normalized = [_inventory_import_row(row, default_as_of) for row in rows]
    resolved = []
    for item in normalized:
        if item['product_id']:
            product = con.execute("""SELECT id,sku FROM jbr_commerce_products
                WHERE space_id=? AND business_id=? AND id=?""",
                (member['space_id'], business['id'], item['product_id'])).fetchone()
        else:
            product = con.execute("""SELECT id,sku FROM jbr_commerce_products
                WHERE space_id=? AND business_id=? AND sku=?""",
                (member['space_id'], business['id'], item['sku'])).fetchone()
        if not product:
            raise CommerceError('库存记录引用了当前业务不存在的商品', 404)
        resolved.append({**item, 'product_id': product['id'], 'sku': product['sku']})
    if len({(row['product_id'], row['warehouse']) for row in resolved}) != len(resolved):
        raise CommerceError('库存导入中存在重复商品和仓库组合')
    payload_hash = _json_hash({'kind': 'inventory', 'source': source, 'inventory': resolved})
    if default_as_of is not None:
        payload_hash = _json_hash({'kind': 'inventory', 'source': source, 'as_of': default_as_of,
                                   'inventory': resolved})
    prior = _import_prior(con, member, business, request_id, 'inventory', payload_hash)
    if prior:
        return prior
    now = _iso_now()
    created = updated = 0
    for item in resolved:
        existing = con.execute("""SELECT 1 FROM jbr_commerce_inventory
            WHERE space_id=? AND business_id=? AND product_id=? AND warehouse=?""",
            (member['space_id'], business['id'], item['product_id'], item['warehouse'])).fetchone()
        if existing:
            con.execute("""UPDATE jbr_commerce_inventory SET stock=?,reserved=?,as_of=?,updated_at=?
                WHERE space_id=? AND business_id=? AND product_id=? AND warehouse=?""", (
                item['stock'], item['reserved'], item['as_of'], now, member['space_id'], business['id'],
                item['product_id'], item['warehouse']))
            updated += 1
        else:
            con.execute("""INSERT INTO jbr_commerce_inventory
                (space_id,business_id,product_id,warehouse,stock,reserved,as_of,updated_at)
                VALUES(?,?,?,?,?,?,?,?)""", (
                member['space_id'], business['id'], item['product_id'], item['warehouse'],
                item['stock'], item['reserved'], item['as_of'], now))
            created += 1
    result = {'kind': 'inventory', 'status': 'imported', 'row_count': len(resolved),
              'created': created, 'updated': updated}
    import_id = _record_import(con, member, business, kind='inventory', request_id=request_id,
                               source=source, payload_hash=payload_hash, row_count=len(resolved),
                               result=result, now=now)
    result.update(import_id=import_id)
    _audit(con, member, 'commerce_import_inventory', 'commerce_import', import_id,
           {'business_id': business['id'], 'source': source, 'row_count': len(resolved),
            'created': created, 'updated': updated})
    return result


def _scope(con, actor, space_token, business_id=''):
    token = _text(space_token, 'spaceToken', 160)
    if not TOKEN_RE.fullmatch(token):
        raise CommerceError('spaceToken 格式无效')
    member = con.execute("""SELECT m.space_id,m.id AS member_id,m.alias,m.role,s.name AS enterprise
        FROM jbr_members m JOIN jbr_spaces s ON s.id=m.space_id
        WHERE m.actor=? AND s.id=?""", (str(actor), token)).fetchone()
    if not member:
        raise CommerceError('商业空间不存在或当前账号无权访问', 404)
    businesses = con.execute("""SELECT id,name,region,brand,mode,memo,archived
        FROM jbr_businesses WHERE space_id=? AND archived=0 ORDER BY updated DESC,id""",
                             (member['space_id'],)).fetchall()
    if business_id:
        business_id = _text(business_id, 'businessId', 200)
        if not ID_RE.fullmatch(business_id):
            raise CommerceError('businessId 格式无效')
        business = next((row for row in businesses if row['id'] == business_id), None)
        if not business:
            raise CommerceError('业务不存在或已归档', 404)
    elif len(businesses) == 1:
        business = businesses[0]
    elif not businesses:
        raise CommerceError('当前 Space 尚未建立业务', 409)
    else:
        raise CommerceError('存在多个业务，请明确 businessId')
    return member, business


def _settings(con, space_id, business_id, business):
    row = con.execute("""SELECT * FROM jbr_commerce_settings
        WHERE space_id=? AND business_id=?""", (space_id, business_id)).fetchone()
    if row:
        return dict(row)
    return {
        'space_id': space_id,
        'business_id': business_id,
        'company': business['name'],
        'region': business['region'],
        'currency': 'USD',
        'warehouse_name': '',
        'freight_base_cents': None,
        'zip_prefixes_json': '[]',
        'expires_at': None,
        'updated_at': '',
    }


def _catalog_rows(con, space_id, business_id):
    return con.execute("""SELECT p.id,p.sku,p.name,p.description,p.unit,p.unit_price_cents,
        p.shipping_per_unit_cents,p.currency,p.moq,p.lead_days,p.asset_url,
        coalesce(sum(i.stock),0) AS stock,coalesce(sum(i.reserved),0) AS reserved,
        group_concat(DISTINCT i.warehouse) AS warehouses,max(i.as_of) AS as_of
        FROM jbr_commerce_products p
        LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
          AND i.business_id=p.business_id AND i.product_id=p.id
        WHERE p.space_id=? AND p.business_id=?
        GROUP BY p.space_id,p.business_id,p.id
        ORDER BY p.updated_at DESC,p.id""", (space_id, business_id)).fetchall()


def _warehouse_name(settings, rows):
    if settings.get('warehouse_name'):
        return settings['warehouse_name']
    for row in rows:
        if row['warehouses']:
            return str(row['warehouses']).split(',')[0]
    return ''


def _public_product(row, currency):
    stock = int(row['stock'] or 0)
    reserved = int(row['reserved'] or 0)
    return {
        'id': row['id'],
        'sku': row['sku'],
        'name': row['name'],
        'description': row['description'],
        'unit': row['unit'],
        'unit_price_cents': int(row['unit_price_cents']),
        'shipping_per_unit_cents': int(row['shipping_per_unit_cents']),
        'currency': row['currency'] or currency,
        'available': max(stock - reserved, 0),
        'stock': stock,
        'reserved': reserved,
        'moq': int(row['moq']),
        'lead_days': int(row['lead_days']),
        'days': int(row['lead_days']),
        'wh': row['warehouses'] or '',
        'warehouse': row['warehouses'] or '',
        'asset_url': row['asset_url'],
        'as_of': row['as_of'],
    }


def _catalog_payload(con, member, business):
    settings = _settings(con, member['space_id'], business['id'], business)
    rows = _catalog_rows(con, member['space_id'], business['id'])
    currency = settings['currency'] or (rows[0]['currency'] if rows else 'USD')
    products = [_public_product(row, currency) for row in rows]
    as_of = max((int(row['as_of']) for row in rows if row['as_of']), default=None)
    warehouse = _warehouse_name(settings, rows)
    return {
        'company': settings['company'] or business['name'],
        'region': settings['region'] or business['region'],
        'currency': currency,
        'supply_fresh': bool(products and as_of),
        'as_of': as_of,
        'expires': settings['expires_at'],
        'warehouse': {'name': warehouse, 'as_of': as_of},
        'shipping': {
            'base_per_order_cents': settings['freight_base_cents'],
            'zip_prefixes': _json_list(settings['zip_prefixes_json']),
        },
        'products': products,
    }


def _inventory_payload(con, member, business):
    settings = _settings(con, member['space_id'], business['id'], business)
    rows = con.execute("""SELECT p.id,p.sku,p.name,p.description,p.unit,p.unit_price_cents,
        p.shipping_per_unit_cents,p.currency,p.moq,p.lead_days,p.asset_url,
        i.warehouse,i.stock,i.reserved,i.as_of
        FROM jbr_commerce_products p
        LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
          AND i.business_id=p.business_id AND i.product_id=p.id
        WHERE p.space_id=? AND p.business_id=?
        ORDER BY p.updated_at DESC,p.id,i.warehouse""", (member['space_id'], business['id'])).fetchall()
    currency = settings['currency'] or (rows[0]['currency'] if rows else 'USD')
    products = []
    for row in rows:
        stock = int(row['stock'] or 0)
        reserved = int(row['reserved'] or 0)
        products.append({
            'id': row['id'], 'sku': row['sku'], 'name': row['name'],
            'description': row['description'], 'unit': row['unit'],
            'unit_price_cents': int(row['unit_price_cents']),
            'shipping_per_unit_cents': int(row['shipping_per_unit_cents']),
            'currency': row['currency'] or currency,
            'available': max(stock - reserved, 0), 'stock': stock, 'reserved': reserved,
            'moq': int(row['moq']), 'lead_days': int(row['lead_days']),
            'days': int(row['lead_days']), 'wh': row['warehouse'] or '',
            'warehouse': row['warehouse'] or '', 'asset_url': row['asset_url'],
            'as_of': row['as_of'],
        })
    as_of = max((int(row['as_of']) for row in rows if row['as_of']), default=None)
    return {
        'company': settings['company'] or business['name'],
        'region': settings['region'] or business['region'],
        'currency': currency,
        'supply_fresh': bool(products and as_of),
        'as_of': as_of,
        'expires': settings['expires_at'],
        'warehouse': {'name': _warehouse_name(settings, _catalog_rows(con, member['space_id'], business['id'])),
                      'as_of': as_of},
        'products': products,
    }


def _supply_payload(con, member, business):
    catalog = _catalog_payload(con, member, business)
    return {
        'warehouse': catalog['warehouse'],
        'fresh': catalog['supply_fresh'],
        'as_of': catalog['as_of'],
        'expires': catalog['expires'],
        'assets': [],
        'launches': [],
    }


def _freight_cents(settings, product, zip_code, quantity):
    base = settings.get('freight_base_cents')
    if base is None:
        return None
    prefixes = [item for item in _json_list(settings.get('zip_prefixes_json'))
                if isinstance(item, str) and item]
    if not prefixes or not any(zip_code.startswith(prefix) for prefix in prefixes):
        return None
    return int(base) + int(product['shipping_per_unit_cents']) * quantity


def _quote_product(con, space_id, business_id, sku):
    row = con.execute("""SELECT p.id,p.sku,p.name,p.unit,p.unit_price_cents,
        p.shipping_per_unit_cents,p.moq,coalesce(sum(i.stock),0) AS stock,
        coalesce(sum(i.reserved),0) AS reserved
        FROM jbr_commerce_products p
        LEFT JOIN jbr_commerce_inventory i ON i.space_id=p.space_id
          AND i.business_id=p.business_id AND i.product_id=p.id
        WHERE p.space_id=? AND p.business_id=? AND p.sku=?
        GROUP BY p.space_id,p.business_id,p.id""", (space_id, business_id, sku)).fetchone()
    if not row:
        raise CommerceError('SKU 不存在或不属于当前业务', 404)
    return row


def _audit(con, member, action, entity_type, entity_id, metadata):
    con.execute("""INSERT INTO jbr_business_audit
        (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
        VALUES(?,?,?,?,?,?,?,?,?)""", (
            str(uuid.uuid4()), member['space_id'], str(member['member_id']), member['alias'],
            action, entity_type, entity_id,
            json.dumps(metadata, ensure_ascii=False, separators=(',', ':')), _iso_now()))


def _quote_preview(con, member, business, payload):
    sku = _text(payload.get('sku'), 'sku', 200)
    quantity = _integer(payload.get('quantity'), 'quantity', 1)
    retail_price_cents = _money_cents(payload.get('retail_price'))
    zip_code = _text(payload.get('zip'), 'zip', 64)
    product = _quote_product(con, member['space_id'], business['id'], sku)
    available = max(int(product['stock'] or 0) - int(product['reserved'] or 0), 0)
    if quantity < int(product['moq']):
        raise CommerceError('数量低于该商品的起订量', 409)
    if quantity > available:
        raise CommerceError('当前可售库存不足，请重新核对库存', 409)
    goods_cents = int(product['unit_price_cents']) * quantity
    settings = _settings(con, member['space_id'], business['id'], business)
    freight_cents = _freight_cents(settings, product, zip_code, quantity)
    total_cents = None if freight_cents is None else goods_cents + freight_cents
    margin_cents = None if total_cents is None else retail_price_cents * quantity - total_cents
    now = _epoch_now()
    quote_id = str(uuid.uuid4())
    expires = now + QUOTE_LIFETIME
    con.execute("""INSERT INTO jbr_quote_tickets
        (id,space_id,business_id,product_id,sku,quantity,retail_price_cents,zip,goods_cents,
         freight_cents,total_cents,margin_cents,expires_at,status,created_by,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'open',?,?,?)""", (
            quote_id, member['space_id'], business['id'], product['id'], sku, quantity,
            retail_price_cents, zip_code, goods_cents, freight_cents, total_cents, margin_cents,
            expires, str(member['member_id']), _iso_now(), _iso_now()))
    _audit(con, member, 'quote_preview', 'quote_ticket', quote_id,
           {'business_id': business['id'], 'sku': sku, 'quantity': quantity})
    return {
        'id': quote_id,
        'expires': expires,
        'quote': {
            'goods_cents': goods_cents,
            'freight_cents': freight_cents,
            'total_cents': total_cents,
            'margin_cents': margin_cents,
        },
    }


def _native_quote_task_rows(member, business, run, agent_id, request_pk, quote_id, request_id,
                            approval_id, detail, proposed, now):
    task_id = str(uuid.uuid4())
    input_data = {'quote_request_id': request_pk}
    plan = {
        'reply': '报价申请已准备，等待负责人确认后由原生 Agent 执行。',
        'steps': [{'kind': 'tool', 'tool': 'quote.submit', 'reason': detail, 'input': input_data}],
    }
    approval = {
        'id': approval_id, 'taskId': task_id, 'spaceId': member['space_id'],
        'agentId': agent_id, 'businessId': business['id'], 'tool': 'quote.submit',
        'input': input_data, 'kind': 'quote', 'title': '确认报价提交', 'detail': detail,
        'reason': detail, 'proposed_action': proposed, 'status': 'pending',
        'createdAt': now, 'step': 0,
    }
    result = {
        'version': 1, 'runtime': 'native', 'taskId': task_id, 'idempotencyKey': request_id,
        'status': 'needs_approval', 'reply': plan['reply'], 'plan': plan, 'receipts': [],
        'approval': approval, 'createdAt': now, 'replayed': False,
    }
    return task_id, input_data, plan, approval, result


def _quote_submit(con, member, business, payload):
    quote_id = _text(payload.get('quote_id', payload.get('quoteId')), 'quote_id', 200)
    request_id = _text(payload.get('request_id', payload.get('requestId')), 'request_id', 200)
    if not REQUEST_ID_RE.fullmatch(request_id):
        raise CommerceError('quote request_id 格式无效')
    reference = _text(payload.get('reference'), 'reference', 200)
    if payload.get('neutral') is not True or payload.get('consent') is not True:
        raise CommerceError('提交报价前需要明确同意和中性发货条款')
    request_payload = {
        'quote_id': quote_id, 'reference': reference,
        'neutral': True, 'consent': True, 'business_id': business['id'],
    }
    payload_hash = _json_hash(request_payload)
    prior = con.execute("""SELECT * FROM jbr_quote_requests
        WHERE space_id=? AND request_id=?""", (member['space_id'], request_id)).fetchone()
    if prior:
        if prior['payload_hash'] != payload_hash:
            raise CommerceError('同一 request_id 不可提交不同报价', 409)
        native_task = con.execute('SELECT id FROM jbr_native_tasks WHERE space_id=? AND approval_id=?',
                                  (member['space_id'], prior['approval_id'])).fetchone()
        return {
            'id': prior['id'], 'status': prior['status'], 'approval_id': prior['approval_id'],
            'quote_id': prior['quote_id'], 'native_task_id': native_task['id'] if native_task else '',
            'replayed': True,
        }
    quote = con.execute("""SELECT * FROM jbr_quote_tickets
        WHERE id=? AND space_id=? AND business_id=?""", (quote_id, member['space_id'], business['id'])).fetchone()
    if not quote:
        raise CommerceError('报价票据不存在或不属于当前业务', 404)
    now = _epoch_now()
    if quote['status'] != 'open':
        raise CommerceError('报价票据已经提交或失效', 409)
    if int(quote['expires_at']) <= now:
        con.execute("UPDATE jbr_quote_tickets SET status='expired',updated_at=? WHERE id=?", (_iso_now(), quote_id))
        raise CommerceError('报价票据已过期，请重新计算', 409)
    if quote['total_cents'] is None:
        raise CommerceError('当前配送范围无法给出可提交的报价', 409)
    product = _quote_product(con, member['space_id'], business['id'], quote['sku'])
    available = max(int(product['stock'] or 0) - int(product['reserved'] or 0), 0)
    if int(quote['quantity']) > available:
        raise CommerceError('当前可售库存已变化，请重新计算报价', 409)
    run = con.execute("""SELECT * FROM jbr_onboarding_runs WHERE space_id=?
        ORDER BY created_at DESC,id DESC LIMIT 1""", (member['space_id'],)).fetchone()
    if not run or run['status'] != 'ready' or run['needs_user_gate']:
        raise CommerceError('团队尚未就绪，暂时不能提交报价', 409)
    agent = con.execute("""SELECT a.id FROM jbr_agents a
        JOIN jbr_agent_businesses ab ON ab.space_id=a.space_id AND ab.agent_id=a.id
          AND ab.business_id=?
        WHERE a.space_id=? AND a.run_id=? AND a.status='active' AND a.greeting<>''
        ORDER BY a.created_at,a.id LIMIT 1""", (business['id'], member['space_id'], run['id'])).fetchone()
    if not agent:
        raise CommerceError('当前业务没有可接收报价审批的 Agent', 409)
    request_pk = str(uuid.uuid4())
    approval_id = str(uuid.uuid4())
    detail = f"SKU {quote['sku']} × {quote['quantity']}，参考号 {reference}。请核对供货条件后决定是否进入商家处理。"
    proposed = f"quote.submit quote_request_id={request_pk} business_id={business['id']}"
    task_id, input_data, plan, approval_data, task_result = _native_quote_task_rows(
        member, business, run, agent['id'], request_pk, quote_id, request_id, approval_id, detail, proposed, now)
    con.execute("""INSERT INTO jbr_quote_requests
        (id,space_id,business_id,quote_id,request_id,payload_hash,reference,neutral,consent,
         approval_id,status,created_by,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,'pending_approval',?,?,?)""", (
            request_pk, member['space_id'], business['id'], quote_id, request_id, payload_hash,
            reference, 1, 1, approval_id, str(member['member_id']), _iso_now(), _iso_now()))
    con.execute("""INSERT INTO jbr_approvals
        (id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,proposed_action,
         status,decision_note,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?, 'pending','',?,?)""", (
            approval_id, member['space_id'], run['id'], agent['id'], business['id'],
            'native:' + task_id + ':0', 'quote', '确认报价提交', detail, proposed, _iso_now(), _iso_now()))
    con.execute("""INSERT INTO jbr_native_tasks
        (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,
         context_refs_json,runtime,status,plan_json,result_json,approval_id,decision_json,
         lease_token_hash,leased_by,lease_until,attempts,error,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
        task_id, member['space_id'], run['id'], agent['id'], business['id'], request_id, request_id,
        '核对并提交报价申请', '报价申请经负责人批准后完成提交',
        json.dumps(['quote_request:' + request_pk, 'quote:' + quote_id], separators=(',', ':')),
        'native', 'needs_approval', json.dumps(plan, ensure_ascii=False, separators=(',', ':')),
        json.dumps(task_result, ensure_ascii=False, separators=(',', ':')), approval_id, '{}', '', '', '', 0, '', now, now))
    con.execute("UPDATE jbr_quote_tickets SET status='submitted',updated_at=? WHERE id=?", (_iso_now(), quote_id))
    _audit(con, member, 'quote_submit', 'quote_request', request_pk,
           {'business_id': business['id'], 'quote_id': quote_id, 'approval_id': approval_id,
            'native_task_id': task_id})
    return {'id': request_pk, 'status': 'pending_approval', 'approval_id': approval_id,
            'quote_id': quote_id, 'native_task_id': task_id}


def apply_quote_approval(con, *, space_id, approval_id, decision, note, actor_alias, actor_id):
    """Finalize a QuoteBuilder request through the existing Space approval route."""
    row = con.execute("""SELECT r.*,q.sku,q.quantity,q.status AS quote_status
        FROM jbr_quote_requests r JOIN jbr_quote_tickets q ON q.id=r.quote_id
        WHERE r.space_id=? AND r.approval_id=?""", (space_id, approval_id)).fetchone()
    if not row:
        return None
    if row['status'] != 'pending_approval':
        if row['status'] == ('approved' if decision == 'approved' else 'rejected'):
            return {'ok': True, 'id': approval_id, 'status': decision,
                    'quote_request_id': row['id'], 'quote_id': row['quote_id'], 'replayed': True}
        raise CommerceApprovalError('该报价审批已经处理', 409)
    if decision not in ('approved', 'rejected'):
        raise CommerceApprovalError('审批决定无效')
    now = _iso_now()
    request_status = 'approved' if decision == 'approved' else 'rejected'
    quote_status = 'approved' if decision == 'approved' else 'rejected'
    con.execute("""UPDATE jbr_quote_requests SET status=?,updated_at=?
        WHERE space_id=? AND id=? AND status='pending_approval'""",
                (request_status, now, space_id, row['id']))
    con.execute("UPDATE jbr_quote_tickets SET status=?,updated_at=? WHERE id=?", (quote_status, now, row['quote_id']))
    con.execute("""UPDATE jbr_approvals SET status=?,decision_note=?,updated_at=?
        WHERE space_id=? AND id=? AND status='pending'""", (decision, note, now, space_id, approval_id))
    con.execute("""INSERT INTO jbr_business_audit
        (id,space_id,actor,actor_alias,action,entity_type,entity_id,metadata_json,created_at)
        VALUES(?,?,?,?,?,?,?,?,?)""", (
            str(uuid.uuid4()), space_id, str(actor_id), actor_alias, 'quote_approval',
            'quote_request', row['id'],
            json.dumps({'quote_id': row['quote_id'], 'decision': decision}, separators=(',', ':')), now))
    return {'ok': True, 'id': approval_id, 'status': decision,
            'quote_request_id': row['id'], 'quote_id': row['quote_id']}


def register_business_api(route, operator, db, body, request, jsonify, fail):
    def guarded(fn):
        @wraps(fn)
        def call(*args, **kwargs):
            try:
                return fn(*args, **kwargs)
            except CommerceError as exc:
                return fail(str(exc), exc.status)
            except sqlite3.IntegrityError:
                return fail('商业记录状态已变化，请刷新后重试', 409)
            return None
        return call

    def business_id_from_query():
        return request().query_params.get('business_id', '')

    @route('/api/space/{space_token}/imports/products', 'POST', max_body=512 * 1024)
    @operator
    @guarded
    def import_products(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        _owner(member)
        with _write(con):
            return jsonify(_import_products(con, member, business, body()))

    @route('/api/space/{space_token}/imports/inventory', 'POST', max_body=512 * 1024)
    @operator
    @guarded
    def import_inventory(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        _owner(member)
        with _write(con):
            return jsonify(_import_inventory(con, member, business, body()))

    @route('/api/space/{space_token}', 'GET')
    @operator
    @guarded
    def catalog(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        return jsonify(_catalog_payload(con, member, business))

    @route('/api/space/{space_token}/inventory', 'GET')
    @operator
    @guarded
    def inventory(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        return jsonify(_inventory_payload(con, member, business))

    @route('/api/space/{space_token}/supply', 'GET')
    @operator
    @guarded
    def supply(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        return jsonify(_supply_payload(con, member, business))

    @route('/api/space/{space_token}/quote-ticket', 'POST', max_body=32 * 1024)
    @operator
    @guarded
    def quote_ticket(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        with _write(con):
            return jsonify(_quote_preview(con, member, business, body()))

    @route('/api/space/{space_token}/checkout', 'POST', max_body=32 * 1024)
    @operator
    @guarded
    def checkout(user, space_token):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        with _write(con):
            return jsonify(_quote_submit(con, member, business, body()))

    @route('/api/space/{space_token}/quote-requests/{quote_request_id}', 'GET')
    @operator
    @guarded
    def quote_request(user, space_token, quote_request_id):
        con = db()
        member, business = _scope(con, user['id'], space_token, business_id_from_query())
        quote_request_id = _text(quote_request_id, 'quote_request_id', 200)
        row = con.execute("""SELECT r.id,r.quote_id,r.reference,r.status,r.approval_id,
            n.id AS native_task_id,
            r.created_at,r.updated_at,q.sku,q.quantity,q.goods_cents,q.freight_cents,
            q.total_cents,q.margin_cents,q.expires_at
            FROM jbr_quote_requests r JOIN jbr_quote_tickets q ON q.id=r.quote_id
            LEFT JOIN jbr_native_tasks n ON n.space_id=r.space_id AND n.approval_id=r.approval_id
            WHERE r.space_id=? AND r.business_id=? AND r.id=?""",
                          (member['space_id'], business['id'], quote_request_id)).fetchone()
        if not row:
            raise CommerceError('报价申请不存在', 404)
        return jsonify(dict(row))
