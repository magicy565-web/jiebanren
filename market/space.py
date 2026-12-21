"""Factory Space endpoints. Reuse the market's authenticated session, CSRF and connection."""
from datetime import datetime, timedelta, timezone
import hashlib
import json
import re
import secrets
import sqlite3
import uuid

from .space_contract import AUDIT, FIELDS, HISTORY, IDEMPOTENT, MUTATION_INSERT, READS, REQUIRED, STAGES, VERSIONED, WRITES
from .business_api import register_business_api
from .onboarding import register_onboarding, provisioner_configured, visible_workspace_url
from .native_agent import register_native_agent

CONFLICT = '记录有变化、来源已关联或当前无权操作。请刷新后重试。'
JOIN_ERROR = '邀请码无效、已使用、已过期，或此账号已有企业。'
REQUEST_ID = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$')


def mutation_hash(action, payload):
    normalized = {key: value for key, value in payload.items() if key != 'request_id'}
    if action in ('start', 'join'):
        normalized.pop('member', None)
    raw = json.dumps({'action': action, 'payload': normalized}, ensure_ascii=False,
                     sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def register_space(route, operator, db, body, request, jsonify, fail,
                   provisioner_token='', omb_token_kek='', fleet_domain='', dialogue_configured=False):
    @route('/api/space', 'GET')
    @operator
    def snapshot(user):
        con = db()
        con.execute('BEGIN')
        args = {'actor': str(user['id'])}
        data = {k: [dict(r) for r in con.execute(sql, args)] for k,sql in READS.items()}
        data['team'] = next(iter(data['team']), None)
        data['dialogue_configured'] = dialogue_configured
        data['provisioner_configured'] = provisioner_configured(provisioner_token, omb_token_kek, fleet_domain)
        for key in ('departments','agents'):
            for row in data.get(key, []):
                row['business_ids'] = json_array(row.pop('business_ids_json','[]'))
        for row in data.get('onboarding_events',[]):
            row['payload'] = json_value(row.pop('payload_json','{}'),{})
        for row in data.get('native_tasks',[]):
            row['context_refs'] = json_array(row.pop('context_refs_json','[]'))
            row['plan'] = json_value(row.pop('plan_json','{}'),{})
            row['result'] = json_value(row.pop('result_json','{}'),{})
        for row in data.get('native_receipts',[]):
            row['input'] = json_value(row.pop('input_json','{}'),{})
            row['result'] = json_value(row.pop('result_json','{}'),{})
        data['onboarding'] = next(iter(data.get('onboarding',[])),None)
        if data['onboarding']:
            data['onboarding']['plan_json'] = json_value(data['onboarding']['plan_json'],{})
            data['onboarding']['workspace_url'] = visible_workspace_url(data['onboarding'], fleet_domain)
        con.commit()
        return jsonify(data)

    @route('/api/space/audit', 'GET')
    @operator
    def audit(user):
        try:
            limit = int(request().query_params.get('limit', '50'))
        except (TypeError, ValueError):
            return fail('分页参数无效')
        if not 0 < limit <= 100:
            return fail('分页参数无效')
        rows = db().execute(AUDIT, {'actor': str(user['id']), 'limit': limit})
        items = []
        for row in rows:
            item = dict(row)
            item['metadata'] = json_value(item.pop('metadata_json', '{}'), {})
            items.append(item)
        return jsonify(items=items)

    @route('/api/space/history/{id}', 'GET')
    @operator
    def history(user, id):
        before = int(request().query_params.get('before','2147483647'))
        if not 0 < before <= 2147483647:
            return fail('分页参数无效')
        rows = db().execute(HISTORY,dict(actor=str(user['id']), id=id, before=before))
        return jsonify(items=[dict(row) for row in rows])

    # Register specific POST routes before the generic action fallback.
    register_onboarding(route, operator, db, body, request, jsonify, fail,
                        provisioner_token=provisioner_token,
                        omb_token_kek=omb_token_kek, fleet_domain=fleet_domain)
    register_native_agent(route, operator, db, body, jsonify, fail)
    register_business_api(route, operator, db, body, request, jsonify, fail)

    @route('/api/space/{action}', 'POST')
    @operator
    def change(user, action):
        if action not in WRITES:
            return fail('操作不存在',404)
        payload = body()
        request_id = ''
        payload_hash = ''
        if action in IDEMPOTENT:
            request_id = payload.get('request_id', '')
            if request_id and (not isinstance(request_id, str) or not REQUEST_ID.fullmatch(request_id)):
                return fail('请求编号无效')
            request_id = request_id or str(uuid.uuid4())
            payload_hash = mutation_hash(action, payload)
        args = {}
        for k, limit in FIELDS[action].items():
            value = payload.get(k, '')
            if not isinstance(value, str) or len(value.strip()) > limit or '\x00' in value:
                return fail('请检查输入内容和长度')
            args[k] = value.strip()
            if not args[k] and k in REQUIRED:
                return fail('请填写必填项目')
        if action in VERSIONED:
            revision = payload.get('revision')
            if type(revision) is not int or not 0 < revision < 2147483647:
                return fail('记录版本无效')
            args['revision'] = revision
        if action in ('deal', 'follow'):
            if args['stage'] not in STAGES:
                return fail('跟进阶段无效')
            if not (args['note'] or args['next_step']):
                return fail('请填写进展或下一步')
            if args['due']:
                if not re.fullmatch(r'[1-9]\d{3}-\d\d-\d\d', args['due']):
                    return fail('日期无效')
                try:
                    datetime.strptime(args['due'], '%Y-%m-%d')
                except ValueError:
                    return fail('日期无效')
            if args['stage'] == 'closed':
                args['due'] = args['next_step'] = ''
                if not args['note']:
                    return fail('请记录结束原因')

        now = datetime.now(timezone.utc)
        args.update(actor=str(user['id']), now=now.isoformat(), new_id=str(uuid.uuid4()),
                    space_id=str(uuid.uuid4()), member_id=str(uuid.uuid4()), audit_id=str(uuid.uuid4()))
        if action in IDEMPOTENT:
            args.update(request_id=request_id, action=action, payload_hash=payload_hash,
                        mutation_space_id=args['space_id'] if action == 'start' else '')
        audit_metadata = {}
        if action == 'deal' and args.get('source'):
            audit_metadata['source'] = args['source']
        if action in VERSIONED:
            audit_metadata['revision'] = args['revision']
        args['audit_metadata'] = json.dumps(audit_metadata, ensure_ascii=False, separators=(',', ':'))
        result = {'ok': True}
        if action in ('start','deal','buyer','business'):
            result['id'] = args['new_id']
        if action in ('invite','join'):
            code = secrets.token_hex(16) if action == 'invite' else args['code']
            args['digest'] = hashlib.sha256(code.encode()).hexdigest()
            args['until'] = (now+timedelta(hours=24)).isoformat()
            if action == 'invite':
                result.update(code=code, until=args['until'])

        con = db()
        con.execute('BEGIN IMMEDIATE')
        member = con.execute(READS['team'],args).fetchone()
        if action not in ('start','join'):
            if member is None or payload.get('member') != member['me']:
                con.rollback()
                return fail('请重新加载企业空间',403)
            args['member'] = member['me']
            if action in IDEMPOTENT:
                args['mutation_space_id'] = member['space_id']
            if action in ('invite','cancel','rename','remove') and member['role'] != 'owner':
                con.rollback()
                return fail('仅企业负责人可操作',403)
        if action in IDEMPOTENT:
            prior = con.execute("""SELECT action,payload_hash,result_json
                FROM jbr_space_mutations WHERE actor=? AND request_id=?""",
                (str(user['id']), request_id)).fetchone()
            if prior:
                if prior['action'] != action or prior['payload_hash'] != payload_hash:
                    con.rollback()
                    return fail(CONFLICT,409)
                try:
                    replay = json.loads(prior['result_json'])
                except (TypeError, ValueError):
                    con.rollback()
                    return fail('业务请求回执损坏，请稍后重试',503)
                con.rollback()
                replay['replayed'] = True
                return jsonify(replay)
        # Only a previously unlocked RFQ may be linked. No private quote or contact is copied.
        if args.get('source'):
            m = re.fullmatch(r'market:([1-9]\d{0,17})', args['source'])
            if not m or not con.execute("""SELECT 1 FROM unlocks x JOIN opportunities o
                    ON x.opportunity_id=o.id WHERE x.user_id=? AND o.id=? AND o.kind='rfq'""",
                    (user['id'], int(m[1]))).fetchone():
                con.rollback()
                return fail('请先解锁对应的采购需求',403)
        try:
            for sql in WRITES[action]:
                if con.execute(sql,args).rowcount != 1:
                    con.rollback()
                    return fail(CONFLICT,409)
            if action in IDEMPOTENT:
                con.execute(MUTATION_INSERT, {**args, 'result_json': json.dumps(
                    result, ensure_ascii=False, separators=(',', ':'))})
            con.commit()
        except sqlite3.IntegrityError:
            con.rollback()
            return fail(JOIN_ERROR if action=='join' else CONFLICT,409)
        return jsonify(result)


def json_value(value, fallback):
    import json
    try:
        result = json.loads(value)
        return result if isinstance(result, (dict,list)) else fallback
    except (ValueError,TypeError):
        return fallback


def json_array(value):
    result=json_value(value,[])
    return result if isinstance(result,list) else []

