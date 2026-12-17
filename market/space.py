"""Factory Space endpoints. Reuse the market's authenticated session, CSRF and connection."""
from datetime import datetime, timedelta, timezone
import hashlib
import re
import secrets
import sqlite3
import uuid

from .space_contract import FIELDS, HISTORY, READS, REQUIRED, STAGES, VERSIONED, WRITES

CONFLICT = '记录有变化、来源已关联或当前无权操作。请刷新后重试。'
JOIN_ERROR = '邀请码无效、已使用、已过期，或此账号已有企业。'


def register_space(route, operator, db, body, request, jsonify, fail):
    @route('/api/space', 'GET')
    @operator
    def snapshot(user):
        con = db()
        con.execute('BEGIN')
        args = {'actor': str(user['id'])}
        data = {k: [dict(r) for r in con.execute(sql, args)] for k,sql in READS.items()}
        data['team'] = next(iter(data['team']), None)
        con.commit()
        return jsonify(data)

    @route('/api/space/history/{id}', 'GET')
    @operator
    def history(user, id):
        before = int(request().query_params.get('before','2147483647'))
        if not 0 < before <= 2147483647:
            return fail('分页参数无效')
        rows = db().execute(HISTORY,dict(actor=str(user['id']), id=id, before=before))
        return jsonify(items=[dict(row) for row in rows])

    @route('/api/space/{action}', 'POST')
    @operator
    def change(user, action):
        if action not in WRITES:
            return fail('操作不存在',404)
        payload = body()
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
                    space_id=str(uuid.uuid4()), member_id=str(uuid.uuid4()))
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
                return fail('请重新加载企业空间',403)
            args['member'] = member['me']
            if action in ('invite','cancel','rename','remove') and member['role'] != 'owner':
                return fail('仅企业负责人可操作',403)
        # Only a previously unlocked RFQ may be linked. No private quote or contact is copied.
        if args.get('source'):
            m = re.fullmatch(r'market:([1-9]\d{0,17})', args['source'])
            if not m or not con.execute("""SELECT 1 FROM unlocks x JOIN opportunities o
                    ON x.opportunity_id=o.id WHERE x.user_id=? AND o.id=? AND o.kind='rfq'""",
                    (user['id'], int(m[1]))).fetchone():
                return fail('请先解锁对应的采购需求',403)
        try:
            for sql in WRITES[action]:
                if con.execute(sql,args).rowcount != 1:
                    con.rollback()
                    return fail(CONFLICT,409)
            con.commit()
        except sqlite3.IntegrityError:
            con.rollback()
            return fail(JOIN_ERROR if action=='join' else CONFLICT,409)
        return jsonify(result)

