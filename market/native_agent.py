"""Native Agent task routes for the local market service.

The local service persists the same task contract as the Worker. Model execution
is owned by the private native runner, so this module only validates scope,
queues work, and records owner approval decisions.
"""
from __future__ import annotations

import re
import json
import sqlite3
from functools import wraps

from .onboarding import Refusal, _check, _id, _json, _now, _one, _text, _uuid

REF = re.compile(r'[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}')
SECRET = re.compile(
    r'(?:api[_-]?key|token|password|authorization|secret|credential|密钥|密码)\s*[:=：]\s*\S+', re.I)


def _refs(value):
    _check(isinstance(value, list) and len(value) <= 32, '业务记录引用格式无效')
    result = []
    for item in value:
        ref = _text(item, 160)
        _check(REF.fullmatch(ref) and not SECRET.search(ref), '业务记录引用格式无效')
        result.append(ref)
    return result


def _member(con, actor, data):
    member = con.execute("""SELECT m.space_id,m.alias,m.role,m.id AS me,s.name AS enterprise
        FROM jbr_members m JOIN jbr_spaces s ON s.id=m.space_id WHERE m.actor=?""", (actor,)).fetchone()
    _check(member and data.get('member') == member['me'], '请重新加载企业空间', 403)
    _check(member['role'] == 'owner', '仅企业负责人可操作', 403)
    return member


def register_native_agent(route, operator, db, body, jsonify, fail):
    def guarded(fn):
        @wraps(fn)
        def call(*args, **kwargs):
            try:
                return fn(*args, **kwargs)
            except Refusal as exc:
                return fail(str(exc), exc.status)
            except sqlite3.IntegrityError:
                return fail('状态已变化或请求重复，请刷新后重试', 409)
            except sqlite3.OperationalError:
                return fail('暂时无法访问企业空间，请稍后重试', 503)
        return call

    @route('/api/space/native-command', 'POST', max_body=48 * 1024)
    @operator
    @guarded
    def command(user):
        data, con = body(), db()
        actor = str(user['id'])
        member = _member(con, actor, data)
        request_id = _uuid(data.get('request_id'))
        objective = _text(data.get('text', data.get('objective')), 12000)
        done_when = _text(data.get('done_when', '给出可审阅的内部结果'), 2000)
        agent_id = _uuid(data.get('agent_id'))
        business_id = _uuid(data['business_id']) if data.get('business_id') else ''
        refs = _refs(data.get('context_refs', []))
        run = _one(con, 'SELECT * FROM jbr_onboarding_runs WHERE space_id=? ORDER BY created_at DESC LIMIT 1', member['space_id'])
        _check(run and run['status'] == 'ready' and not run['needs_user_gate'], '团队尚未就绪或需要重新连接', 409)
        agent = _one(con, """SELECT id FROM jbr_agents WHERE space_id=? AND run_id=? AND id=?
            AND status='active' AND greeting<>''""", member['space_id'], run['id'], agent_id)
        _check(agent, '请选择本企业已完成配置的 Agent', 403)
        if business_id:
            _check(_one(con, """SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses ab
                ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
                WHERE b.space_id=? AND b.id=? AND b.archived=0""", agent_id, member['space_id'], business_id),
                   '业务已归档或该 Agent 未获分配', 403)
        _check(not SECRET.search(objective) and not SECRET.search(done_when), '请勿在 Agent 指令中填写凭据')
        prior = _one(con, 'SELECT * FROM jbr_native_tasks WHERE space_id=? AND request_id=?', member['space_id'], request_id)
        if prior:
            _check((prior['agent_id'], prior['business_id'] or '', prior['objective'], prior['done_when'],
                    prior['context_refs_json']) == (agent_id, business_id, objective, done_when, _json(refs)),
                   '请求编号已用于其他原生 Agent 任务', 409)
            return jsonify(ok=True, id=prior['id'], status=prior['status'], runtime='native', reused=True)
        now = _now()
        task_id = _id()
        con.execute('BEGIN IMMEDIATE')
        try:
            con.execute("""INSERT INTO jbr_native_tasks
                (id,space_id,run_id,agent_id,business_id,request_id,idempotency_key,objective,done_when,
                 context_refs_json,runtime,status,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,'queued',?,?)""",
                (task_id, member['space_id'], run['id'], agent_id, business_id or None, request_id, request_id,
                 objective, done_when, _json(refs), 'native', now, now))
            con.commit()
        except Exception:
            con.rollback()
            raise
        return jsonify(ok=True, id=task_id, status='queued', runtime='native', reused=False)

    @route('/api/space/native-tasks/{task_id}/decision', 'POST', max_body=16 * 1024)
    @operator
    @guarded
    def decision(user, task_id):
        data, con = body(), db()
        actor = str(user['id'])
        member = _member(con, actor, data)
        task_id = _uuid(task_id)
        request_id = _uuid(data.get('request_id'))
        decision_value = data.get('decision')
        _check(decision_value in ('approved', 'rejected'), '审批决定无效')
        note = _text(data.get('note', ''), 1000, False)
        task = _one(con, 'SELECT * FROM jbr_native_tasks WHERE space_id=? AND id=?', member['space_id'], task_id)
        _check(task, '原生 Agent 任务不存在', 404)
        if task['decision_json'] and task['decision_json'] != '{}':
            try:
                saved_decision = json.loads(task['decision_json'])
            except (ValueError, TypeError):
                saved_decision = {}
            if saved_decision.get('request_id') == request_id:
                _check(saved_decision.get('decision') == decision_value and saved_decision.get('note') == note,
                       '同一审批请求不可改写决定', 409)
                return jsonify(ok=True, id=task_id, status=task['status'], runtime='native', reused=True)
        _check(task['status'] == 'needs_approval' and task['approval_id'], '当前任务没有等待中的审批', 409)
        approval = _one(con, """SELECT * FROM jbr_approvals WHERE space_id=? AND id=? AND status='pending'""",
                        member['space_id'], task['approval_id'])
        _check(approval, '审批已经处理', 409)
        saved = _json({'request_id': request_id, 'decision': decision_value, 'note': note,
                       'decided_by': member['me'], 'decided_at': _now()})
        con.execute('BEGIN IMMEDIATE')
        try:
            con.execute("""UPDATE jbr_native_tasks SET decision_json=?,status='queued',lease_token_hash='',
                leased_by='',lease_until='',updated_at=? WHERE space_id=? AND id=? AND status='needs_approval'""",
                (saved, _now(), member['space_id'], task_id))
            con.commit()
        except Exception:
            con.rollback()
            raise
        return jsonify(ok=True, id=task_id, status='queued', runtime='native', reused=False)

    @route('/api/space/native-tasks/{task_id}/retry', 'POST', max_body=16 * 1024)
    @operator
    @guarded
    def retry(user, task_id):
        data, con = body(), db()
        actor = str(user['id'])
        member = _member(con, actor, data)
        task_id = _uuid(task_id)
        request_id = _uuid(data.get('request_id'))
        note = _text(data.get('note', ''), 1000, False)
        task = _one(con, 'SELECT * FROM jbr_native_tasks WHERE space_id=? AND id=?', member['space_id'], task_id)
        _check(task, '原生 Agent 任务不存在', 404)
        try:
            saved = json.loads(task['decision_json'] or '{}')
        except (ValueError, TypeError):
            saved = {}
        if saved.get('retry_request_id') == request_id:
            return jsonify(ok=True, id=task_id, status=task['status'], runtime='native', reused=True)
        _check(task['status'] == 'failed' and task['approval_id'] and saved.get('decision') == 'approved',
               '当前任务没有可恢复的已批准动作', 409)
        _check(_one(con, """SELECT id FROM jbr_approvals
            WHERE space_id=? AND id=? AND status='approved'""", member['space_id'], task['approval_id']),
               '审批状态不允许重试', 409)
        count = saved.get('retry_count', 0) if isinstance(saved.get('retry_count', 0), int) else 0
        _check(count < 5, '该动作的重试次数已达上限', 409)
        now = _now()
        saved.update(retry_request_id=request_id, retry_count=count + 1, retry_note=note, retried_at=now)
        con.execute("""UPDATE jbr_native_tasks SET decision_json=?,status='queued',error='',lease_token_hash='',
            leased_by='',lease_until='',updated_at=? WHERE space_id=? AND id=? AND status='failed'""",
                    (_json(saved), now, member['space_id'], task_id))
        con.commit()
        return jsonify(ok=True, id=task_id, status='queued', runtime='native', reused=False)
