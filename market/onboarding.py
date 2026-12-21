"""Tenant-scoped onboarding. Only the authenticated worker may attest OMB actions."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import urllib.error
import urllib.request
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import wraps

from .space_contract import ONBOARDING
from .business_api import CommerceApprovalError, apply_quote_approval

LEASE_SECONDS = 600
MAX_ATTEMPTS = 20
MAX_BODY = 96 * 1024
EVENT_TYPES = {
    'provision': {'workspace_started', 'workspace_ready'},
    'configure_team': {'tenant_paired'},
    'plan': {'planner_configured', 'plan_generated', 'department_added', 'agent_added',
             'agent_greeting', 'provider_required', 'team_ready'},
    'command': {'command_started', 'command_reply', 'approval_requested'},
    'approval_decision': {'command_started', 'command_reply', 'approval_requested'},
}
COMMANDS = ('command', 'approval_decision')
APPROVAL_KINDS = ('quote', 'budget', 'authorization', 'external_message', 'other')
ID_RE = re.compile(r'[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}')
REF_RE = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]{0,79}')
PAIR_RE = re.compile(r'[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}')
TOKEN_RE = re.compile(r'omb_sess_[A-Za-z0-9_-]{43}')
KEY_RE = re.compile(r'[A-Za-z0-9._:-]{8,160}')
EXTERNAL_ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9._:-]{0,99}')
PRIVATE_VALUE = re.compile(
    r'omb_(?:sess|pair|install|token)_|bearer\s+\S+|(?<![a-z0-9_])sk-[a-zA-Z0-9_-]{16,}|'
    r'(?<![a-z0-9_-])(?:[A-HJ-NP-Z2-9]{4}-){2}[A-HJ-NP-Z2-9]{4}(?![a-z0-9_-])',
    re.I,
)
PRIVATE_KEY = re.compile(r'token|secret|password|authorization|credential|pairing_?code|api_?key|private_?key|ciphertext_b64', re.I)
PRIVATE_ASSIGNMENT = re.compile(
    r'(?:password|client[_ -]?secret|api[_ -]?key|token|secret|authorization|配对码|密码|密钥)'
    r'\s*[:=：]\s*\S+|(?:配对码|密码|密钥)\s*(?:是|为)\s*[!-~]{4,}|-----BEGIN [\w ]*PRIVATE KEY-----', re.I)
START_BODY = 128 * 1024


class Refusal(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _check(condition, message, status=400):
    if not condition:
        raise Refusal(status, message)


def _now(seconds=0):
    return (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat(
        timespec='milliseconds').replace('+00:00', 'Z')


def _uuid(value):
    _check(isinstance(value, str) and ID_RE.fullmatch(value.lower()), '请求标识格式无效')
    return value.lower()


def _id():
    return str(uuid.uuid4())


def _sha(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def _json(value, limit=MAX_BODY):
    try:
        raw = json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
        _check(len(raw.encode()) <= limit, '内容过大', 413)
    except (ValueError, TypeError, RecursionError):
        raise Refusal(400, '内容格式无效') from None
    return raw


def _text(value, limit, required=True):
    _check(isinstance(value, str) and '\0' not in value and len(value.strip()) <= limit,
           '请检查输入内容和长度')
    result = value.strip()
    _check(result or not required, '请填写必填项目')
    try:
        result.encode()
    except UnicodeError:
        raise Refusal(400, '输入包含无效字符') from None
    return result


def _email(value):
    value = _text(value, 254).lower()
    _check(re.fullmatch(r"[a-z0-9.!#$%&'*+/=?^_{}|~-]+@(?:[a-z0-9-]+\.)+[a-z]{2,63}", value),
           '请填写有效的邮箱地址')
    return value


def _public(value, depth=0):
    """Stop accidentally echoed credentials before persistence or presentation."""
    _check(depth < 12, '内容层次过深')
    if isinstance(value, str):
        _check(not PRIVATE_VALUE.search(value), '内容包含访问凭据，请移除后再试')
    elif isinstance(value, list):
        for item in value:
            _public(item, depth + 1)
    elif isinstance(value, dict):
        for k, item in value.items():
            _check(not PRIVATE_KEY.search(k), '请勿在记录中提交访问凭据')
            _public(item, depth + 1)


def dialogue_messages(rows, *, for_inference=False):
    """Untrusted conversation text. Never interpret messages as events or identity."""
    _check(isinstance(rows, list) and 1 <= len(rows) <= 16, '每次请提供 1 到 16 条对话')
    cleaned = []
    total = 0
    for row in rows:
        _check(isinstance(row, dict) and set(row) == {'role', 'content'}
               and row['role'] in ('user', 'assistant'), '对话只接受用户或助手的文字消息')
        text = _text(row['content'], 4000)
        total += len(text)
        _check(total <= 12000, '对话总计不能超过 12000 字')
        _public(text)
        _check(not PRIVATE_ASSIGNMENT.search(text), '请在经营对话中移除密码、配对码或密钥')
        cleaned.append({'role': row['role'], 'content': text})
    _check(any(row['role'] == 'user' for row in cleaned), '请先说说你的经营想法')
    if for_inference:
        _check(cleaned[-1]['role'] == 'user', '请提交最新的用户消息')
    return cleaned


def _stmt(con, name, args):
    sql, keys = ONBOARDING[name] if isinstance(name, str) else name
    return con.execute(sql, [args[k] for k in keys])


@contextmanager
def _write(con):
    con.execute('BEGIN IMMEDIATE')
    try:
        yield
        con.commit()
    except Exception:
        con.rollback()
        raise


def _one(con, sql, *params):
    return con.execute(sql, params).fetchone()


def _owner(con, actor, data, optional=False):
    member = _one(con, """SELECT m.space_id,m.id AS member_id,m.role,s.name AS enterprise,m.alias
        FROM jbr_members m JOIN jbr_spaces s ON s.id=m.space_id WHERE m.actor=?""", actor)
    if not member and optional:
        _check(not data.get('member'), '请刷新后重新操作', 403)
        return None
    _check(member and member['role'] == 'owner', '仅企业负责人可授权或调用 OpenMausBot', 403)
    _check(data.get('member') == member['member_id'], '成员身份已变化，请刷新后重试', 403)
    return member


def _run(con, space_id, run_id=None):
    run = _one(con, 'SELECT * FROM jbr_onboarding_runs WHERE space_id=?', space_id)
    _check(run and (run_id is None or run['id'] == _uuid(run_id)), '初始化记录不存在', 404)
    return run


def _origin(run, domain):
    domain = domain.strip().lower().rstrip('.')
    _check(re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}', domain),
           '平台尚未配置有效的 OpenMausBot Fleet 域名', 503)
    slug = run['workspace_slug']
    _check(re.fullmatch(r'jbr-[a-f0-9]{16}', slug), '独立空间标识无效', 409)
    if 'space_id' in run.keys():
        _check(slug == 'jbr-' + _sha(run['space_id'])[:16], '独立空间标识不一致', 409)
    return f'https://{slug}.{domain}'


def visible_workspace_url(run, domain):
    try:
        expected = _origin(run, domain)
        return expected if expected == run['workspace_url'] else ''
    except Refusal:
        return ''


def _check_url(run, url, domain):
    _check(url == _origin(run, domain), 'OpenMausBot 地址与本企业不符', 403)
    return url


def _cipher(key_text):
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        key = base64.b64decode(key_text, validate=True)
        if len(key) == 32:
            return AESGCM(key)
    except (ImportError, ValueError, TypeError):
        pass
    raise Refusal(503, '平台未配置有效的 OpenMausBot 凭据加密服务，未使用配对码')


def _seal(cipher, token, run):
    iv = secrets.token_bytes(12)
    aad = f"jbr-omb-token:v1:{run['space_id']}:{run['id']}".encode()
    encrypted = cipher.encrypt(iv, token.encode(), aad)
    def b64(data):
        return base64.b64encode(data).decode('ascii')
    return {'version': 1, 'iv_b64': b64(iv), 'ciphertext_b64': b64(encrypted[:-16]),
            'tag_b64': b64(encrypted[-16:])}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _exchange_pairing_code(origin, code, attempt_id, owner_email):
    payload = _json({'code': code, 'label': '接班人 · 企业团队连接器', 'attemptId': attempt_id}).encode()
    req = urllib.request.Request(origin + '/api/auth/pair', data=payload,
        headers={'Content-Type': 'application/json', 'Accept': 'application/json'}, method='POST')
    # No redirect and no raw upstream body in errors, logs, or the database.
    try:
        with urllib.request.build_opener(_NoRedirect).open(req, timeout=12) as res:
            _check(res.status == 200, 'OpenMausBot 未接受该配对码', 502)
            _check(res.headers.get_content_type() == 'application/json', '配对响应格式不正确', 502)
            raw = res.read(16385)
        _check(len(raw) <= 16384, 'OpenMausBot 配对响应过大', 502)
        result = json.loads(raw)
    except (OSError, ValueError, RecursionError):
        raise Refusal(502, '配对失败，请确认 OpenMausBot 可用并重新生成一次性配对码') from None
    session = result.get('session') if isinstance(result, dict) else None
    scopes = session.get('scopes') if isinstance(session, dict) else None
    _check(isinstance(scopes, list) and 'admin' in scopes, '需要管理员完整访问权限的配对码', 403)
    if session.get('email'):
        _check(_email(session['email']) == owner_email, '配对邮箱与登记邮箱不一致', 403)
    token = result.get('token')
    _check(isinstance(token, str) and TOKEN_RE.fullmatch(token), '未取得有效的 OpenMausBot 授权', 502)
    return token


def _ref(value):
    _check(isinstance(value, str) and REF_RE.fullmatch(value), '组织引用无效')
    return value


def _wire_id(value):
    _check(isinstance(value, str) and EXTERNAL_ID.fullmatch(value), 'OpenMausBot 回执标识无效')
    return value


def _last_event(con, run, kind):
    event = _one(con, """SELECT payload_json FROM jbr_onboarding_events
        WHERE space_id=? AND run_id=? AND event_type=? ORDER BY rowid DESC LIMIT 1""",
        run['space_id'], run['id'], kind)
    return json.loads(event[0]) if event else None


def _validate_plan(value):
    """Same order and limits as provisioner/team-profile.mjs. Never widen permissions."""
    groups = ('businesses', 'departments', 'agents')
    _check(isinstance(value, dict) and set(value) == set(groups), '组织方案格式无效')
    result = {key: [] for key in groups}
    business, department = set(), {}
    for key, maximum in zip(groups, (20, 20, 40)):
        rows, seen, names = value[key], set(), set()
        _check(isinstance(rows, list) and 1 <= len(rows) <= maximum, '组织项目数量无效')
        for row in rows:
            _check(isinstance(row, dict), '组织项目格式无效')
            ref = _ref(row.get('id'))
            _check(ref not in seen, '重复的组织标识')
            seen.add(ref)
            name = _text(row.get('name'), {'businesses': 90, 'departments': 60, 'agents': 100}[key])
            _check(name.lower() not in names and not re.search(r'[\r\n]', name), '名称不可重复或换行')
            names.add(name.lower())
            item = {'id': ref, 'name': name}
            if key == 'businesses':
                business.add(ref)
                for k, limit in [('region', 80), ('brand', 80), ('mode', 80), ('memo', 1000)]:
                    item[k] = _text(row.get(k, ''), limit, False)
            else:
                br = row.get('business_ref', '')
                _check(isinstance(br, str) and (not br or br in business), '业务线引用无效')
                if key == 'departments':
                    department[ref] = br
                    item.update(scope=_text(row.get('scope'), 400),
                                purpose=_text(row.get('purpose'), 1000), business_ref=br)
                else:
                    _check(_ref(row.get('department_id')) in department, '所属部门无效')
                    parent = department[row['department_id']]
                    _check(not parent or parent == br, 'Agent 的业务范围与所属部门不一致')
                    responsibilities = row.get('responsibilities')
                    _check(isinstance(responsibilities, list) and 1 <= len(responsibilities) <= 12,
                           'Agent 职责数量无效')
                    _check(not re.search(r'[\r\n]', _text(row.get('title'), 200)), '职位不可换行')
                    item.update(title=_text(row.get('title'), 200),
                                responsibilities=[_text(s, 500) for s in responsibilities],
                                style=_text(row.get('style'), 500),
                                personality=_text(row.get('personality'), 500),
                                habits=_text(row.get('habits'), 1000),
                                department_id=row['department_id'], business_ref=br)
            _check(not set(row) - set(item), '组织方案含有未授权的字段')
            result[key].append(item)
    _check(set(department) == {a['department_id'] for a in result['agents']}, '部门必须有负责人')
    _json(result, 48000)
    return result


def _in_plan(plan, group, ref):
    for item in plan.get(group, []):
        if item['id'] == ref:
            return item
    raise Refusal(409, '事件与已保存的组织方案不符')


def _insert_event(con, run, key, kind, title, detail='', payload=None):
    con.execute("""INSERT INTO jbr_onboarding_events
        (id,space_id,run_id,event_key,event_type,title,detail,payload_json,created_at)
        VALUES(?,?,?,?,?,?,?,?,?)""",
        (_id(), run['space_id'], run['id'], key, kind, title, detail, _json(payload or {}), _now()))


def _enqueue(con, run, kind, key, payload):
    now, job_id = _now(), _id()
    con.execute("""INSERT INTO jbr_provisioning_jobs
        (id,space_id,run_id,kind,idempotency_key,status,payload_json,created_at,updated_at)
        VALUES(?,?,?,?,?,'queued',?,?,?)""",
        (job_id, run['space_id'], run['id'], kind, key, _json(payload), now, now))
    return job_id


def _credentials_ready(token, key, domain, run):
    _check(isinstance(token, str) and re.fullmatch(r'[!-~]{32,512}', token), '平台尚未配置 OpenMausBot 连接器', 503)
    _cipher(key)
    _origin(run, domain)


def provisioner_configured(token, key, domain):
    sid = 'probe'
    try:
        _credentials_ready(token, key, domain, {'space_id': sid, 'workspace_slug': 'jbr-' + _sha(sid)[:16]})
    except (Refusal, ValueError, TypeError):
        return False
    return True


def _claimed(con, data, job_id):
    job = _stmt(con, 'job', {'job_id': _uuid(job_id)}).fetchone()
    lease = _sha(_text(data.get('lease_token'), 200))
    _check(job and job['status'] == 'leased' and job['lease_until'] > _now()
           and hmac.compare_digest(job['lease_token_hash'] or '', lease), '任务租约已失效', 409)
    return job


def _ack(run, reused=False):
    return {'ok': True, 'space_id': run['space_id'], 'run_id': run['id'],
            'status': run['status'], 'needs_user_gate': run['needs_user_gate'], 'reused': reused}


def _disclose_attempt(row):
    if row['status'] == 'pending':
        raise Refusal(409, '本次授权正在处理，请先刷新状态。若仍未完成，请生成新的配对码')
    raise Refusal(409, '本次授权未完成，请重新生成一次性配对码')


def _job_by_key(con, space, key):
    return _one(con, 'SELECT * FROM jbr_provisioning_jobs WHERE space_id=? AND idempotency_key=?',
                space, key)


def _assert_same_job(job, kind, message='该请求编号对应另一项操作'):
    _check(job['kind'] == kind, message, 409)


def _command(con, member, run, data, approval_id=None):
    """Only submit a concrete owner request to one locally mapped active Agent."""
    sid = run['space_id']
    key, kind = _uuid(data.get('request_id')), 'approval_decision' if approval_id else 'command'
    note, approval = '', None
    if approval_id:
        approval = _one(con, """SELECT * FROM jbr_approvals
            WHERE space_id=? AND run_id=? AND id=?""", sid, run['id'], _uuid(approval_id))
        _check(approval, '审批不存在', 404)
        decision = data.get('decision')
        _check(decision in ('approved', 'rejected'), '审批决定无效')
        note = _text(data.get('note', ''), 1000, False)
        text = f"老板已{'批准' if decision == 'approved' else '拒绝'}该内部提案（{approval_id}）“{approval['title']}”。"
        text += f'备注“{note}”。' if note else ''
        text += '请只记录反馈。不得由此执行任何外部动作、发信、付款或变更库存。'
        agent_id = approval['agent_id']
        business_id = approval['business_id'] or ''
    else:
        text = _text(data.get('text'), 5000)
        agent_id = _uuid(data.get('agent_id'))
        business_id = _uuid(data['business_id']) if data.get('business_id') else ''
    _public(text)
    prior = _one(con, 'SELECT * FROM jbr_agent_commands WHERE space_id=? AND request_id=?', sid, key)
    if prior:
        _check(prior['text'] == text and prior['agent_id'] == agent_id
               and (prior['business_id'] or '') == business_id,
               '该请求编号已用于其他指令', 409)
        _assert_same_job(_job_by_key(con, sid, key), kind)
        return {'ok': True, 'id': prior['id'], 'status': prior['status'], 'reused': True}
    _check(run['status'] == 'ready' and not run['needs_user_gate'], '请先完成团队配置或重新配对', 409)
    agent = _one(con, """SELECT * FROM jbr_agents WHERE space_id=? AND run_id=?
        AND id=? AND status='active'""", sid, run['id'], agent_id)
    _check(agent and agent['greeting'], '请选择本企业已完成配置的 Agent', 403)
    if business_id:
        _check(_one(con, """SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses a
            ON b.id=a.business_id AND b.space_id=a.space_id
            WHERE b.space_id=? AND b.id=? AND b.archived=0 AND a.agent_id=?""", sid, business_id, agent_id),
            '业务已归档或该 Agent 未获分配', 403)
    command_id, send_id, now = _id(), _id(), _now()
    payload = {'command_id': command_id, 'request_id': key, 'send_id': send_id,
               'agent_id': agent['openmaus_bot_id'], 'business_id': business_id, 'text': text,
               'action_confirmed_at': now, 'action_confirmed_by': member['member_id']}
    if approval:
        _check(con.execute("""UPDATE jbr_approvals SET status=?,decision_note=?,updated_at=?
            WHERE space_id=? AND id=? AND status='pending'""",
            (decision, note, now, sid, approval_id)).rowcount, '审批已处理', 409)
        payload.update(approval_id=approval_id, decision=decision)
        con.execute("""UPDATE jbr_agent_commands SET status='completed',updated_at=?
            WHERE space_id=? AND id=? AND status='needs_owner' AND result<>''""",
            (now, sid, approval['external_key']))
    con.execute("""INSERT INTO jbr_agent_commands
        (id,space_id,run_id,agent_id,business_id,request_id,text,status,send_id,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,'queued',?,?,?)""",
        (command_id, sid, run['id'], agent_id, business_id or None, key, text, send_id, now, now))
    _enqueue(con, run, kind, key, payload)
    _insert_event(con, run, 'requested:' + key, 'command_sent', '已收到团队指令', text,
                  {'agent_id': agent_id, 'command_id': command_id})
    return {'ok': True, 'id': command_id, 'status': 'queued'}


def register_onboarding(route, operator, db, body, request, jsonify, fail,
                        provisioner_token='', omb_token_kek='', fleet_domain=''):
    def endpoint(path, control=False):
        def decorator(fn):
            @wraps(fn)
            def call(*args, **kwargs):
                try:
                    if control:
                        auth = request().headers.get('authorization', '')
                        _check(len(provisioner_token) >= 32 and
                               hmac.compare_digest(auth.encode(), ('Bearer ' + provisioner_token).encode()),
                               '连接器认证失败', 401)
                        _check('origin' not in request().headers and 'sec-fetch-site' not in request().headers,
                               '连接器接口仅接受服务器请求', 403)
                        _check(provisioner_configured(provisioner_token, omb_token_kek, fleet_domain),
                               '平台连接器尚未配置完整', 503)
                    return jsonify(fn(*args, **kwargs))
                except Refusal as exc:
                    return fail(str(exc), exc.status)
                except sqlite3.IntegrityError:
                    return fail('状态已变化或请求重复，请刷新后重试', 409)
                except sqlite3.OperationalError:
                    return fail('暂时无法访问企业空间，请稍后重试', 503)
            if control:
                return route('/api/provisioner/' + path, 'POST', csrf=False, max_body=MAX_BODY)(call)
            limit = START_BODY if path == 'onboarding' else 48 * 1024
            return route('/api/space/' + path, 'POST', max_body=limit)(operator(call))
        return decorator

    @endpoint('onboarding')
    def start(user):
        data, con, actor = body(), db(), str(user['id'])
        key = _uuid(data.get('request_id'))
        enterprise, alias = _text(data.get('enterprise'), 90), _text(data.get('alias'), 48)
        goal = _text(data.get('goal'), 12000)
        initial = {'goal': goal}
        if 'dialogue' in data:
            initial['dialogue'] = dialogue_messages(data['dialogue'])
        email = _email(data.get('owner_email', user['email']))
        _public([enterprise, alias, goal, email])
        _check(email == user['email'].lower(), '管理员邮箱须与当前登录账号一致', 403)
        if 'owner_email_again' in data:
            _check(email == _email(data['owner_email_again']), '两次输入的邮箱不一致')
        with _write(con):
            old = _stmt(con, 'find_request', {'actor': actor, 'request_id': key}).fetchone()
            if old:
                original = _last_event(con, old, 'goal_received') or {}
                _check(original.get('dialogue') == initial.get('dialogue'), '同一请求不可改写开场对话', 409)
                _check((original.get('goal', old['goal']), old['owner_email'], old['enterprise'], old['alias']) ==
                       (goal, email, enterprise, alias), '同一请求不可更改经营目标', 409)
                return _ack(old, True)
            member = _owner(con, actor, data, optional=True)
            sid = member['space_id'] if member else _id()
            if member:
                _check(not _one(con, 'SELECT id FROM jbr_onboarding_runs WHERE space_id=?', sid),
                       '本企业已提交初始化，请继续现有任务', 409)
                _check(enterprise == member['enterprise'] and alias == member['alias'],
                       '请使用当前企业名称和负责人称呼', 409)
            args = {
                'actor': actor, 'space_id': sid, 'member_id': member['member_id'] if member else _id(),
                'run_id': _id(), 'job_id': _id(), 'event_id': _id(), 'request_id': key,
                'enterprise': enterprise, 'alias': alias, 'goal': goal, 'owner_email': email,
                'workspace_slug': 'jbr-' + _sha(sid)[:16], 'now': _now(),
                'payload_json': '{}', 'event_payload': _json(initial, START_BODY),
            }
            for stmt in ONBOARDING['start'][2 if member else 0:]:
                _stmt(con, stmt, args)
            return _ack(_run(con, sid))

    @endpoint('onboarding/{run_id}/message')
    def message(user, run_id):
        data, con = body(), db()
        text, key = _text(data.get('text'), 2000), 'message:' + _uuid(data.get('request_id'))
        _public(text)
        with _write(con):
            member = _owner(con, str(user['id']), data)
            sid = member['space_id']
            run = _run(con, sid, run_id)
            existing = _stmt(con, 'existing_event', dict(space_id=sid, run_id=run['id'], event_key=key)).fetchone()
            if existing:
                _check(existing['type'] == 'goal_supplement' and existing['detail'] == text,
                       '这一条补充已保存，请用新消息继续', 409)
                return _ack(run, True)
            _check(not run['plan_revision'] and
                   run['status'] in ('queued','provisioning','needs_user','failed','configuring'),
                   '团队已开始按当前目标组建，请在经营空间里继续安排', 409)
            count = _one(con, """SELECT count(*) FROM jbr_onboarding_events
                WHERE space_id=? AND run_id=? AND event_type='goal_supplement'""", sid, run['id'])[0]
            _check(count < 20, '本次组建已收到 20 条补充信息', 409)
            updated = run['goal'] + '\n\n' + text
            _check(len(updated) <= 12000, '初始目标与补充信息合计不能超过 12000 字')
            con.execute('UPDATE jbr_onboarding_runs SET goal=?,updated_at=? WHERE space_id=? AND id=?',
                        (updated, _now(), sid, run['id']))
            _insert_event(con, run, key, 'goal_supplement', '补充经营目标', text)
            return _ack(_run(con, sid))

    @endpoint('onboarding/{run_id}/pair')
    def pair(user, run_id):
        # Reserve a one-use request ID before the network call. The code only
        # ever lives in this request, and the HTTP exchange is never replayed.
        data, con, actor = body(), db(), str(user['id'])
        key = _uuid(data.get('request_id'))
        with _write(con):
            member = _owner(con, actor, data)
            sid = member['space_id']
            run = _run(con, sid, run_id)
            args = {'id': _id(), 'space_id': sid, 'run_id': run_id, 'request_id': key,
                    'actor': actor, 'now': _now(), 'since': _now(-3600)}
            prior = _stmt(con, 'pairing_attempt', args).fetchone()
            if prior:
                if prior['status'] == 'saved':
                    return _ack(run, True)
                _disclose_attempt(prior)
            _check(run['status'] in ('ready','needs_user') and run['needs_user_gate'] == 'pairing',
                   '当前状态不允许配对', 409)
            _check(provisioner_configured(provisioner_token, omb_token_kek, fleet_domain),
                   '平台连接器尚未配置完整，未使用配对码', 503)
            origin = _check_url(run, run['workspace_url'], fleet_domain)
            cipher = _cipher(omb_token_kek)
            code = re.sub(r'[-\s]', '', _text(data.get('pairing_code'), 80)).upper()
            _check(PAIR_RE.fullmatch(code), '请填写 OpenMausBot 的 12 位一次性配对码')
            _check(_stmt(con, 'pairing_attempt_count', args).fetchone()['n'] < 5,
                   '配对尝试过多，请稍后再试', 429)
            _check(not _one(con, """SELECT 1 FROM jbr_pairing_attempts WHERE run_id=?
                    AND status='pending' AND attempted_at>?""", run_id, _now(-60)),
                    '已有配对尝试正在处理', 409)
            _stmt(con, 'insert_pairing_attempt', args)
        try:
            envelope = _seal(cipher, _exchange_pairing_code(origin, code, key, run['owner_email']), run)
            with _write(con):
                _owner(con, actor, data)
                args.update(now=_now(), envelope_json=_json(envelope), status='saved', error='')
                _check(_stmt(con, 'pairing_run_prepared', args).rowcount == 1, '配对状态已变化', 409)
                _stmt(con, 'pairing_attempt_result', args)
                _enqueue(con, run, 'configure_team', 'pair:' + key, {})
                return _ack(_run(con, sid))
        except Refusal:
            with _write(con):
                args.update(status='failed', error='配对未完成')
                _stmt(con, 'pairing_attempt_result', args)
            raise
        except Exception:
            # Even local encryption or network client exceptions must never
            # reach the ASGI error log with an upstream token or code attached.
            raise Refusal(503, '配对未保存，请刷新状态并重新生成一次性配对码') from None

    @endpoint('onboarding/{run_id}/plan')
    def plan(user, run_id):
        return _queue_step(user, run_id, retry=False)

    @endpoint('onboarding/{run_id}/retry')
    def retry(user, run_id):
        return _queue_step(user, run_id, retry=True)

    def _queue_step(user, run_id, retry):
        data, con = body(), db()
        key = _uuid(data.get('request_id'))
        with _write(con):
            member = _owner(con, str(user['id']), data)
            sid = member['space_id']
            run = _run(con, sid, run_id)
            event_type = 'retry_requested' if retry else 'plan_requested'
            prior = _job_by_key(con, sid, key)
            if prior:
                _check(_one(con, """SELECT 1 FROM jbr_onboarding_events
                    WHERE space_id=? AND run_id=? AND event_key=? AND event_type=?""",
                    sid, run_id, 'requested:' + key, event_type), '该请求编号已用于其他操作', 409)
                return _ack(run, True)
            _credentials_ready(provisioner_token, omb_token_kek, fleet_domain, run)
            if retry:
                _check(run['status'] == 'failed', '本次任务不需要重试', 409)
                last = _one(con, """SELECT kind FROM jbr_provisioning_jobs
                    WHERE run_id=? AND status='failed' AND kind IN ('provision','configure_team','plan')
                    ORDER BY updated_at DESC,rowid DESC LIMIT 1""", run_id)
                _check(last, '未找到可恢复的任务', 409)
                kind = last['kind']
            else:
                _check(run['status'] == 'needs_user' and run['needs_user_gate'] in ('plan_request','ai_setup','owner_approval'),
                       '请先完成 OpenMausBot 的登录与授权', 409)
                kind = 'plan'
            if kind != 'provision':
                _check_url(run, run['workspace_url'], fleet_domain)
                _check(run['owner_email_status'] == 'pairing_completed' and run['omb_token_envelope_json'] != '{}',
                       '请先完成 OpenMausBot 授权', 409)
            now = _now()
            payload = {'action_confirmed_at': now, 'action_confirmed_by': member['member_id']}
            _enqueue(con, run, kind, key, payload)
            _insert_event(con, run, 'requested:' + key, event_type,
                          '继续原初始化任务' if retry else '已授权 AI 组建团队',
                          '仅限当前企业的内部配置。' if kind == 'plan' else '', {'kind': kind})
            status = {'plan': 'planning', 'configure_team': 'configuring', 'provision': 'queued'}[kind]
            con.execute("""UPDATE jbr_onboarding_runs SET status=?,needs_user_gate='',error='',
                updated_at=? WHERE space_id=? AND id=?""", (status, now, sid, run_id))
            return _ack(_run(con, sid))

    @endpoint('command')
    def command(user):
        return _owner_command(user)

    @endpoint('approvals/{approval_id}/decision')
    def decision(user, approval_id):
        return _owner_command(user, approval_id)

    def _owner_command(user, approval_id=None):
        data, con = body(), db()
        with _write(con):
            member = _owner(con, str(user['id']), data)
            run = _run(con, member['space_id'])
            if approval_id:
                approval = _one(con, """SELECT * FROM jbr_approvals
                    WHERE space_id=? AND id=?""", member['space_id'], _uuid(approval_id))
                _check(approval, '审批不存在', 404)
                if approval['kind'] == 'quote' and approval['external_key'].startswith('native:'):
                    task_id = approval['external_key'].split(':')[1]
                    task = _one(con, """SELECT * FROM jbr_native_tasks
                        WHERE space_id=? AND id=? AND approval_id=?""",
                        member['space_id'], _uuid(task_id), approval['id'])
                    _check(task, '原生 Agent 任务不存在', 404)
                    decision = data.get('decision')
                    _check(decision in ('approved', 'rejected'), '审批决定无效')
                    note = _text(data.get('note', ''), 1000, False)
                    request_id = _uuid(data.get('request_id'))
                    if task['decision_json'] and task['decision_json'] != '{}':
                        try:
                            saved = json.loads(task['decision_json'])
                        except (TypeError, ValueError):
                            saved = {}
                        if saved.get('request_id') == request_id:
                            _check(saved.get('decision') == decision and saved.get('note') == note,
                                   '同一审批请求不可改写决定', 409)
                            return {'ok': True, 'id': task['id'], 'status': task['status'],
                                    'runtime': 'native', 'reused': True}
                    _check(task['status'] == 'needs_approval' and task['approval_id'],
                           '当前任务没有等待中的审批', 409)
                    pending = _one(con, """SELECT id FROM jbr_approvals
                        WHERE space_id=? AND id=? AND status='pending'""",
                        member['space_id'], task['approval_id'])
                    _check(pending, '审批已经处理', 409)
                    saved = _json({'request_id': request_id, 'decision': decision, 'note': note,
                                   'decided_by': member['member_id'], 'decided_at': _now()})
                    changed = con.execute("""UPDATE jbr_native_tasks SET decision_json=?,status='queued',
                        lease_token_hash='',leased_by='',lease_until='',updated_at=?
                        WHERE space_id=? AND id=? AND status='needs_approval'""",
                        (saved, _now(), member['space_id'], task['id'])).rowcount
                    _check(changed == 1, '任务状态已变化，请刷新后重试', 409)
                    return {'ok': True, 'id': task['id'], 'status': 'queued',
                            'runtime': 'native', 'reused': False}
                if approval['kind'] == 'quote' and approval['external_key'].startswith('quote:'):
                    decision = data.get('decision')
                    _check(decision in ('approved', 'rejected'), '审批决定无效')
                    note = _text(data.get('note', ''), 1000, False)
                    approval_run = _run(con, member['space_id'], approval['run_id'])
                    _check(approval_run['status'] == 'ready' and not approval_run['needs_user_gate'],
                           '团队尚未就绪或需要重新连接', 409)
                    try:
                        return apply_quote_approval(
                            con, space_id=member['space_id'], approval_id=approval['id'],
                            decision=decision, note=note, actor_alias=member['alias'],
                            actor_id=member['member_id'])
                    except CommerceApprovalError as exc:
                        _check(False, str(exc), exc.status)
            _credentials_ready(provisioner_token, omb_token_kek, fleet_domain, run)
            return _command(con, member, run, data, approval_id)

    @endpoint('claim', control=True)
    def claim():
        data, con = body(), db()
        worker = _text(data.get('worker_id'), 100)
        _check(re.fullmatch(r'[A-Za-z0-9._-]+', worker), '连接器名称无效')
        lease = secrets.token_urlsafe(32)
        args = {'worker_id': worker, 'lease_hash': _sha(lease), 'lease_until': _now(LEASE_SECONDS),
                'now': _now(), 'max_attempts': MAX_ATTEMPTS}
        with _write(con):
            # A repeatedly abandoned lease is actionable in the owner's UI,
            # rather than silently dropping a job after the retry budget.
            stale = _one(con, """SELECT * FROM jbr_provisioning_jobs WHERE status='leased'
                AND lease_until<=? AND attempts>=? LIMIT 1""", args['now'], MAX_ATTEMPTS)
            if stale:
                expired = _run(con, stale['space_id'], stale['run_id'])
                _finish(con, stale, expired, {'status': 'failed', 'error': '连接器反复中断，请检查服务后重试'},
                        fleet_domain)
            row = _stmt(con, 'claim', args).fetchone()
            if not row:
                return {'job': None}
            run = _run(con, row['space_id'], row['run_id'])
            payload = json.loads(row['payload_json'])
            payload.update(workspace_slug=run['workspace_slug'], workspace_url=run['workspace_url'],
                           omb_url=run['workspace_url'], goal=run['goal'], enterprise=run['enterprise'],
                           owner_email=run['owner_email'], alias=run['alias'], plan_json=json.loads(run['plan_json']))
            # Only onboarding checkpoints are relevant to recovery. Never include a
            # different command's result, owner decision, or unrelated conversation.
            prior = _stmt(con, 'prior_events', row).fetchall()
            command_key = ':' + payload['command_id'] if row['kind'] in COMMANDS else ''
            payload['prior_events'] = [
                {'event_key': e['event_key'], 'type': e['type'], 'title': e['title'], 'detail': e['detail'],
                 'payload': json.loads(e['payload_json']), 'created_at': e['created_at']}
                for e in prior if (e['type'] not in ('command_sent', 'command_started', 'command_reply',
                                                      'approval_requested')
                                   or command_key and e['event_key'].endswith(command_key))]
            # Only the confirmed goal is needed for organization planning.
            for event in payload['prior_events']:
                if event['type'] == 'goal_received':
                    event['payload'].pop('dialogue', None)
            if row['kind'] != 'provision':
                _check_url(run, run['workspace_url'], fleet_domain)
                payload['omb_token_envelope'] = json.loads(run['omb_token_envelope_json'])
            if row['kind'] == 'provision':
                con.execute("""UPDATE jbr_onboarding_runs SET status='provisioning',updated_at=?
                    WHERE id=? AND status='queued'""", (_now(), row['run_id']))
            return {'job': {**{k: row[k] for k in ('id', 'kind', 'space_id', 'run_id', 'attempts', 'lease_until')},
                            'payload': payload, 'lease_token': lease}}

    @endpoint('jobs/{job_id}/heartbeat', control=True)
    def heartbeat(job_id):
        con, data = db(), body()
        with _write(con):
            job = _claimed(con, data, job_id)
            until = _now(LEASE_SECONDS)
            _renew(con, job, until)
            return {'ok': True, 'lease_until': until}

    @endpoint('jobs/{job_id}/events', control=True)
    def event(job_id):
        con, data = db(), body()
        with _write(con):
            job = _claimed(con, data, job_id)
            run = _run(con, job['space_id'], job['run_id'])
            kind, key = _text(data.get('type'), 48), _text(data.get('event_key'), 160)
            _check(KEY_RE.fullmatch(key) and not key.startswith(('complete:', 'requested:', 'message:')), '事件标识无效')
            _check(kind in EVENT_TYPES[job['kind']] or kind == 'step_failed'
                   or kind == 'provider_required' and job['kind'] in COMMANDS, '当前任务不能产生此事件')
            title, detail = _text(data.get('title'), 200), _text(data.get('detail', ''), 4000, False)
            payload = data.get('payload', {})
            _check(isinstance(payload, dict), '事件格式无效')
            _public([key, title, detail, payload])
            _check_event_fields(kind, payload)
            if kind == 'plan_generated':
                payload['plan'] = _validate_plan(payload.get('plan'))
            previous = _stmt(con, 'existing_event', dict(space_id=run['space_id'], run_id=run['id'],
                                                         event_key=key)).fetchone()
            if previous:
                _check((previous['type'], previous['title'], previous['detail'], json.loads(previous['payload_json']))
                       == (kind, title, detail, payload), '重复事件的内容与原记录不一致', 409)
                _renew(con, job, _now(LEASE_SECONDS))
                return {'ok': True, 'duplicate': True}
            args = {'job_id': job['id'], 'space_id': run['space_id'], 'run_id': run['id'],
                    'event_type': kind, 'lease_hash': job['lease_token_hash'], 'now': _now(),
                    'detail': detail, 'gate': '', 'workspace_url': '', 'plan_hash': '', 'plan_json': '{}'}
            if job['kind'] in COMMANDS:
                _command_event(con, job, run, kind, key, payload, title, detail)
            else:
                _team_event(con, job, run, kind, payload, args, fleet_domain)
                _check(_stmt(con, 'update_run_event', args).rowcount == 1, '初始化任务已失效', 409)
            _insert_event(con, run, key, kind, title, detail, payload)
            _renew(con, job, _now(LEASE_SECONDS))
            return {'ok': True, 'duplicate': False}

    @endpoint('jobs/{job_id}/complete', control=True)
    def complete(job_id):
        con, data = db(), body()
        digest = request().state.completion_hash
        with _write(con):
            previous = _stmt(con, 'job', {'job_id': _uuid(job_id)}).fetchone()
            if previous and previous['completion_hash'] and hmac.compare_digest(previous['completion_hash'], digest):
                return {'ok': True, 'status': data['status'], 'duplicate': True}
            job = _claimed(con, data, job_id)
            run = _run(con, job['space_id'], job['run_id'])
            _finish(con, job, run, data, fleet_domain, digest)
            return {'ok': True, 'status': data['status']}


def _renew(con, job, until):
    updated = _stmt(con, 'renew_lease', {'job_id': job['id'], 'lease_hash': job['lease_token_hash'],
                                         'now': _now(), 'lease_until': until})
    _check(updated.rowcount == 1, '任务租约已失效', 409)


def _business_ids(con, run, ref):
    rows = con.execute("""SELECT ref,business_id FROM jbr_onboarding_business_refs
        WHERE space_id=? AND run_id=?""", (run['space_id'], run['id'])).fetchall()
    ids = [row['business_id'] for row in rows if not ref or row['ref'] == ref]
    _check(ids, '业务记录与方案不符', 409)
    return ids


def _check_event_fields(kind, payload):
    expected = {
        'workspace_started': (), 'workspace_ready': ('workspace_slug', 'workspace_url'),
        'tenant_paired': ('environment_id',), 'planner_configured': ('bot_id', 'name', 'department'),
        'plan_generated': ('plan', 'plan_hash', 'bot_id', 'thread_id'),
        'department_added': ('department_id',), 'agent_added': ('agent_id', 'bot_id'),
        'agent_greeting': ('agent_id', 'bot_id', 'thread_id', 'greeting','result'), 'team_ready': (),
        'command_started': ('command_id',), 'command_reply': ('command_id', 'reply', 'thread_id'),
        'approval_requested': ('kind', 'title', 'detail', 'proposed_action'),
        'step_failed': ('code',), 'provider_required': ('code',),
    }
    _check(not set(payload) - set(expected[kind]), '事件含有未授权的字段')
    if kind == 'agent_greeting' and 'result' in payload:
        result = payload['result']
        required = {'title','items','next_step'}
        _check(isinstance(result, dict) and set(result) in (required, required | {'kind'}),
               '首份工作结果格式无效')
        if 'kind' in result:
            _check(result['kind'] in ('checklist', 'steps', 'draft'), '首份工作结果类型无效')
        _check(not re.search(r'[\r\n]', _text(result['title'], 100)), '首份工作结果标题不可换行')
        _text(result['next_step'], 300)
        _check(isinstance(result['items'], list) and 1 <= len(result['items']) <= 6,
               '工作结果应包含一到六条内容')
        items = [_text(item, 300) for item in result['items']]
        _check(len(set(items)) == len(items), '首份工作结果不能包含重复项')
    if kind in ('step_failed', 'provider_required'):
        _wire_id(payload.get('code'))


def _team_event(con, job, run, kind, payload, args, domain):
    sid, rid = run['space_id'], run['id']
    plan = json.loads(run['plan_json'])
    if 'workspace_slug' in payload:
        _check(payload['workspace_slug'] == run['workspace_slug'], '租户标识不符', 403)
    if kind == 'workspace_ready':
        _check(payload.get('workspace_slug') == run['workspace_slug'], '租户标识不符', 403)
        args['workspace_url'] = _check_url(run, _text(payload.get('workspace_url'), 300), domain)
        _check(_last_event(con, run, 'workspace_started') is not None, '尚未收到创建请求', 409)
    elif kind == 'tenant_paired':
        env_id = _wire_id(payload.get('environment_id'))
        previous = _last_event(con, run, 'tenant_paired')
        _check(not previous or previous['environment_id'] == env_id, '工作区身份改变', 409)
    elif kind == 'planner_configured':
        _wire_id(payload.get('bot_id'))
        for k, limit in [('name', 100), ('department', 60)]:
            _text(payload.get(k), limit)
    elif kind == 'provider_required':
        # The job still owns its lease. Do not let the user queue another paid
        # invocation until /complete reports the unresolved model prerequisite.
        args['event_type'] = 'step_failed'
    elif kind == 'plan_generated':
        _check(not plan, '已有已保存的组织方案，请使用原记录恢复', 409)
        planner = _last_event(con, run, 'planner_configured')
        _check(planner and planner['bot_id'] == _wire_id(payload.get('bot_id')), '规划师不匹配', 409)
        _wire_id(payload.get('thread_id'))
        args['plan_json'] = _json(payload['plan'], 48000)
        args['plan_hash'] = _sha(args['plan_json'])
        _check(payload.get('plan_hash') == args['plan_hash'], '组织方案校验不一致', 409)
        for business in payload['plan']['businesses']:
            values = {**args, **business, 'ref': business['id'], 'business_id': _id()}
            _stmt(con, 'insert_business', values)
            _stmt(con, 'insert_business_ref', values)
    elif kind == 'department_added':
        department = _in_plan(plan, 'departments', _ref(payload.get('department_id')))
        values = {**args, **department, 'ref': department['id'], 'department_id': _id()}
        _stmt(con, 'insert_department', values)
        for bid in _business_ids(con, run, department['business_ref']):
            _stmt(con, 'insert_department_business', {**values, 'business_id': bid})
    elif kind == 'agent_added':
        agent = _in_plan(plan, 'agents', _ref(payload.get('agent_id')))
        department = _one(con, """SELECT id FROM jbr_departments
            WHERE space_id=? AND run_id=? AND ref=?""", sid, rid, agent['department_id'])
        _check(department, '请先记录该 Agent 所属部门', 409)
        values = {**args, **agent, 'department_id': department['id'], 'agent_id': _id(),
                  'ref': agent['id'], 'bot_id': _wire_id(payload.get('bot_id')),
                  'responsibilities': '\n'.join(agent['responsibilities']), 'work_style': agent['style'],
                  'approval_policy': 'ask', 'greeting': '', 'thread_id': ''}
        _stmt(con, 'insert_agent', values)
        for bid in _business_ids(con, run, agent['business_ref']):
            _stmt(con, 'insert_agent_business', {**values, 'business_id': bid})
    elif kind == 'agent_greeting':
        ref = _ref(payload.get('agent_id'))
        bot = _wire_id(payload.get('bot_id'))
        message = _text(payload.get('greeting'), 2000)
        thread = _wire_id(payload.get('thread_id'))
        row = con.execute("""UPDATE jbr_agents SET greeting=?,thread_id=?,updated_at=?
            WHERE space_id=? AND run_id=? AND ref=? AND openmaus_bot_id=? AND greeting=''""",
            (message, thread, _now(), sid, rid, ref, bot))
        _check(row.rowcount == 1, '未找到该 Agent 或已记录招呼', 409)
    elif kind == 'team_ready':
        _check_team(con, run)


def _check_team(con, run):
    sid, rid, plan = run['space_id'], run['id'], json.loads(run['plan_json'])
    _check(run['owner_email_status'] == 'pairing_completed' and plan and run['workspace_url'],
           '尚缺管理员授权、组织方案或独立空间', 409)
    departments = _one(con, """SELECT count(*) FROM jbr_departments
        WHERE space_id=? AND run_id=? AND status='active'""", sid, rid)[0]
    agents = _one(con, """SELECT count(*) FROM jbr_agents WHERE space_id=? AND run_id=?
        AND status='active' AND greeting<>'' AND openmaus_bot_id<>'' AND thread_id<>''""", sid, rid)[0]
    _check(departments == len(plan['departments']) and agents == len(plan['agents']) and agents,
           '请先回传所有部门、Agent 及真实招呼', 409)


def _command_row(con, job):
    payload = json.loads(job['payload_json'])
    command = _one(con, """SELECT c.*, a.openmaus_bot_id FROM jbr_agent_commands c JOIN jbr_agents a
        ON a.space_id=c.space_id AND a.id=c.agent_id
        WHERE c.space_id=? AND c.run_id=? AND c.id=?""",
        job['space_id'], job['run_id'], payload['command_id'])
    _check(command and command['openmaus_bot_id'] == payload['agent_id'], '任务目标已变化', 409)
    return command


def _command_event(con, job, run, kind, key, payload, title, detail):
    command = _command_row(con, job)
    _check(payload.get('command_id', command['id']) == command['id']
           and payload.get('bot_id', command['openmaus_bot_id']) == command['openmaus_bot_id'],
           '任务与实际 Agent 不符', 409)
    if kind == 'command_started':
        _check(command['status'] == 'queued' and payload.get('command_id') == command['id'],
               '指令未排队或已开始', 409)
    if kind in ('command_reply','approval_requested'):
        _check(command['status'] == 'working' and not command['result'], '指令尚未执行或已答复', 409)
    if kind == 'approval_requested':
        category = payload.get('kind', 'other')
        _check(category in APPROVAL_KINDS, '审批类型无效')
        con.execute("""INSERT INTO jbr_approvals
            (id,space_id,run_id,agent_id,business_id,external_key,kind,title,detail,proposed_action,
             status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?,?)""",
            (_id(), run['space_id'], run['id'], command['agent_id'], command['business_id'], command['id'], category,
             _text(payload.get('title'), 200), _text(payload.get('detail'), 1000),
             _text(payload.get('proposed_action'), 1000), _now(), _now()))
    if kind in ('command_started', 'command_reply'):
        reply = _text(payload.get('reply', ''), 5000, kind == 'command_reply')
        thread = _wire_id(payload.get('thread_id')) if kind == 'command_reply' else ''
        con.execute("""UPDATE jbr_agent_commands SET status=?,result=coalesce(nullif(?,''),result),
            thread_id=coalesce(nullif(?,''),thread_id),updated_at=? WHERE space_id=? AND id=?""",
            ('working', reply, thread, _now(), command['space_id'], command['id']))


def _finish(con, job, run, data, domain, digest=''):
    status = data.get('status')
    gate = data.get('needs_user_gate', data.get('gate', ''))
    _check(status in ('ready','failed','needs_user') and isinstance(gate, str), '任务完成状态无效')
    _check((status == 'needs_user') == bool(gate), '等待状态必须说明用户下一步')
    error = _text(data.get('error', ''), 4000, False)
    _public(error)
    sid, rid, kind = job['space_id'], job['run_id'], job['kind']
    _check(data.get('workspace_slug', run['workspace_slug']) == run['workspace_slug'],
           '独立空间标识不一致', 403)
    url = data.get('workspace_url', '') or run['workspace_url']
    if url:
        _check_url(run, url, domain)
        _check(run['workspace_url'] == url, '缺少独立空间的创建回执', 409)
    result = data.get('result', {})
    _check(isinstance(result, dict), '结果格式无效')
    _public(result)
    if kind in COMMANDS:
        _check(gate in ('', 'owner_approval', 'ai_setup', 'pairing'), '指令等待状态无效')
        command = _command_row(con, job)
        if status == 'ready':
            _check(command['result'] and command['thread_id'] and result.get('reply') == command['result']
                   and result.get('thread_id') == command['thread_id'], '缺少对应指令的答复', 409)
        reply = _text(result.get('reply') or command['result'], 5000, status == 'ready')
        thread = _text(result.get('thread_id') or command['thread_id'], 150, status == 'ready')
        if command['result'] and reply:
            _check(command['result'] == reply, '指令结果前后不一致', 409)
        if command['thread_id'] and thread:
            _check(command['thread_id'] == thread, '指令会话前后不一致', 409)
        mapped = {'ready': 'completed', 'failed': 'failed', 'needs_user': 'needs_owner'}[status]
        if status == 'ready' and _one(con, """SELECT 1 FROM jbr_approvals
                WHERE space_id=? AND run_id=? AND external_key=? AND status='pending'""",
                sid, rid, command['id']):
            mapped = 'needs_owner'
        con.execute("""UPDATE jbr_agent_commands SET status=?,result=?,thread_id=?,error=?,updated_at=?
            WHERE space_id=? AND id=?""", (mapped, reply, thread, error, _now(), sid, command['id']))
        if gate == 'pairing':
            con.execute("""UPDATE jbr_onboarding_runs
                SET needs_user_gate='pairing',owner_email_status='submitted',omb_token_envelope_json='{}',
                    updated_at=? WHERE id=? AND space_id=? AND status='ready'""", (_now(), rid, sid))
    else:
        if status == 'ready':
            _check(kind == 'plan' and _one(con, """SELECT 1 FROM jbr_onboarding_events
                WHERE space_id=? AND run_id=? AND event_type='team_ready'""", sid, rid),
                '尚未收到团队组建完成回执', 409)
            _check_team(con, run)
            if 'plan' in data:
                _check(_validate_plan(data['plan']) == json.loads(run['plan_json']),
                       '完成时提交的方案与已保存方案不一致', 409)
        if status == 'needs_user':
            gates = {'provision': ('pairing',), 'configure_team': ('pairing', 'plan_request'),
                     'plan': ('pairing', 'ai_setup', 'owner_approval')}
            _check(gate in gates[kind] and url, '缺少独立空间地址或下一步设置无效', 409)
            if gate == 'plan_request':
                _check(_last_event(con, run, 'tenant_paired'), '尚未收到权限校验回执', 409)
                if _last_event(con, run, 'team_ready') is not None:
                    _check_team(con, run)
                    status, gate, error = 'ready', '', ''
        if not error and status == 'failed':
            error = '初始化未完成，请检查独立空间和连接器状态'
        if gate == 'pairing':
            con.execute("""UPDATE jbr_onboarding_runs SET owner_email_status='submitted'
                WHERE space_id=? AND id=?""", (sid, rid))
        con.execute("""UPDATE jbr_onboarding_runs SET status=?, needs_user_gate=?, workspace_url=?,
            plan_status=CASE ? WHEN 'ready' THEN 'ready' WHEN 'failed' THEN 'failed' ELSE plan_status END,
            omb_token_envelope_json=CASE WHEN ?='pairing' THEN '{}' ELSE omb_token_envelope_json END,
            error=?,updated_at=? WHERE space_id=? AND id=?""",
            (status, gate, url, status, gate, error, _now(), sid, rid))
        names = {'ready': '团队已就位', 'failed': '初始化未完成', 'needs_user': '等待负责人继续设置'}
        _insert_event(con, run, 'complete:' + job['id'], status, names[status], error, {'gate': gate})
    mapped = {'ready': 'done', 'failed': 'failed', 'needs_user': 'waiting_user'}[status]
    # The DB write lock is held from the lease check until this compare-and-swap.
    # An abandoned lease is also explicitly failed by the reaper under that lock.
    updated = con.execute("""UPDATE jbr_provisioning_jobs SET status=?,result_json=?,error=?,completion_hash=?,
        lease_token_hash=NULL,lease_until='',leased_by='',updated_at=?,payload_json='{}' WHERE id=? AND space_id=?
        AND status='leased' AND lease_token_hash=?""",
        (mapped, _json(result), error, digest, _now(), job['id'], sid, job['lease_token_hash']))
    _check(updated.rowcount == 1, '任务租约已失效', 409)
