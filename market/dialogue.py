"""Anonymous, same-origin opening conversation. Only a confirmed owner saves it."""
from __future__ import annotations

from collections import OrderedDict, deque
from hashlib import blake2s
import http.client
import json
import math
import re
import secrets
from threading import Lock
from time import monotonic
import urllib.error
import urllib.parse
import urllib.request

from .onboarding import (PRIVATE_ASSIGNMENT, Refusal, _check, _json, _NoRedirect, _public,
                         _text, _uuid, dialogue_messages)

MAX_REPLY_BODY = 96 * 1024
UNAVAILABLE = '经营顾问还没有连接到模型服务，请稍后再试'
FAILED = '暂时无法取得经营顾问的回复，请稍后重试'
CARD_LINK = re.compile(
    r'\[[^\]]*\]\s*(?:\(|\[)|^\s*\[[^\]]+\]:\s*\S|<(?:[a-z][a-z0-9+.-]*:|a\s|[^<>\s]+@)',
    re.I | re.M)
DEFAULT_IP_RPM = 12


class _DialogueLimit:
    """Rolling per-IP limit for one ASGI process, with bounded ephemeral state."""
    def __init__(self, value):
        raw = str(value).strip()
        self.rpm = int(raw) if re.fullmatch(r'0|[1-9][0-9]{0,2}', raw) else DEFAULT_IP_RPM
        self.recent = OrderedDict()
        self.lock = Lock()
        self.salt = secrets.token_bytes(16)

    def retry_after(self, peer):
        if not self.rpm:
            return 0
        key = blake2s(peer.encode(), digest_size=16, key=self.salt).digest()
        with self.lock:
            now = monotonic()
            # Entries are ordered by their most recent admitted request.
            while self.recent and next(iter(self.recent.values()))[-1] <= now - 60:
                self.recent.popitem(last=False)
            if key not in self.recent and len(self.recent) >= 8192:
                return 60
            calls = self.recent.setdefault(key, deque())
            while calls and calls[0] <= now - 60:
                calls.popleft()
            if len(calls) >= self.rpm:
                return max(1, math.ceil(calls[0] + 60 - now))
            calls.append(now)
            self.recent.move_to_end(key)
            return 0


def _configured(url, token):
    if not isinstance(url, str) or not isinstance(token, str):
        return False
    if not re.fullmatch(r'[!-~]{32,512}', token) or not re.fullmatch(r'[!-~]+', url):
        return False
    if '\\' in url or '#' in url:
        return False
    try:
        parts = urllib.parse.urlsplit(url)
        if not parts.hostname or parts.username is not None or parts.password is not None or parts.port == 0:
            return False
        return parts.scheme == 'https' or (parts.scheme == 'http' and parts.hostname in ('localhost', '127.0.0.1'))
    except ValueError:
        return False


def _cards(rows, label, detail, token):
    _check(isinstance(rows, list) and len(rows) <= 3, FAILED, 502)
    cards = []
    for row in rows:
        _check(isinstance(row, dict) and set(row) == {label, detail}, FAILED, 502)
        card = {label: _text(row[label], 36), detail: _text(row[detail], 200)}
        for value in card.values():
            _check(token not in value and not PRIVATE_ASSIGNMENT.search(value)
                   and not CARD_LINK.search(value), FAILED, 502)
        cards.append(card)
    return cards


def _reply(result, token):
    """Drop all unrecognized keys. Never expose a raw model or transport response."""
    try:
        _check(isinstance(result, dict) and isinstance(result.get('ready'), bool)
               and result.get('local') is False, FAILED, 502)
        reply = {
            'reply': _text(result.get('reply'), 4000),
            'goal': _text(result.get('goal'), 12000, result['ready']),
            'enterprise': _text(result.get('enterprise'), 90, False),
            'alias': _text(result.get('alias'), 48, False),
            'ready': result['ready'],
            'local': False,
            'model': _text(result.get('model'), 200),
        }
        if 'suggestions' in result:
            reply['suggestions'] = _cards(result['suggestions'], 'title', 'prompt', token)
        if 'preview' in result:
            preview = _cards(result['preview'], 'name', 'task', token)
            _check(reply['ready'] or not preview, FAILED, 502)
            if reply['ready']:
                reply['preview'] = preview
        _public(reply)
        _check(all(token not in value and not PRIVATE_ASSIGNMENT.search(value)
                   for value in reply.values() if isinstance(value, str)), FAILED, 502)
        return reply
    except Refusal:
        raise Refusal(502, FAILED) from None


def _consult(url, token, request_id, messages):
    _check(_configured(url, token), UNAVAILABLE, 503)
    # No cookies, profile, wallet, request headers, browser origin or user identifier
    # are part of the service contract. Do not retain prompts outside this call.
    encoded = _json({'request_id': request_id, 'messages': messages}).encode('utf-8')
    try:
        req = urllib.request.Request(url, data=encoded, method='POST', headers={
            'Content-Type': 'application/json', 'Accept': 'application/json',
            'Authorization': 'Bearer ' + token,
        })
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect)
        with opener.open(req, timeout=100) as response:
            _check(response.status == 200 and response.headers.get_content_type() == 'application/json',
                   FAILED, 502)
            raw = response.read(MAX_REPLY_BODY + 1)
        _check(len(raw) <= MAX_REPLY_BODY, FAILED, 502)
        result = json.loads(raw)
    except urllib.error.HTTPError as error:
        error.close()
        if error.code == 429:
            raise Refusal(429, '经营顾问正在处理其他对话，请稍后再试') from None
        if error.code == 503:
            raise Refusal(503, UNAVAILABLE) from None
        raise Refusal(502, FAILED) from None
    except (TimeoutError, urllib.error.URLError) as error:
        if isinstance(getattr(error, 'reason', error), TimeoutError):
            raise Refusal(504, '经营顾问响应超时，请重试') from None
        raise Refusal(502, FAILED) from None
    except (OSError, ValueError, RecursionError, http.client.HTTPException):
        raise Refusal(502, FAILED) from None
    return _reply(result, token)


def register_dialogue(route, body, request, jsonify, fail, url, token, ip_rpm=DEFAULT_IP_RPM):
    configured = _configured(url, token)
    limit = _DialogueLimit(ip_rpm)

    @route('/api/space/dialogue/status', 'GET')
    def dialogue_status():
        return jsonify(configured=configured)

    @route('/api/space/dialogue', 'POST', max_body=80 * 1024)
    def dialogue():
        # This route uses the regular session CSRF guard even before registration.
        req = request()
        try:
            _check(req.headers.get('content-type', '').split(';', 1)[0].strip().lower() == 'application/json',
                   '仅接受 JSON 请求', 415)
            origin = f'{req.url.scheme}://{req.url.netloc}'
            _check(req.headers.getlist('origin') == [origin]
                   and req.headers.get('sec-fetch-site', 'same-origin') == 'same-origin',
                   '请在当前业务空间页面中继续对话', 403)
            data = body()
            request_id = _uuid(data.get('request_id'))
            messages = dialogue_messages(data.get('messages'), for_inference=True)
            _check(configured, UNAVAILABLE, 503)
            # Trust only the client supplied by the ASGI server. A trusted
            # reverse proxy, if used, must be configured at that server.
            retry = limit.retry_after(req.client.host if req.client else 'unknown')
            if retry:
                response = fail('对话请求较多，请稍后再试', 429)
                response.headers['Retry-After'] = str(retry)
                return response
            return jsonify(_consult(url, token, request_id, messages))
        except Refusal as error:
            return fail(str(error), error.status)

    return configured
