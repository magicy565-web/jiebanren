"""Single-process Linux entry point for the public Starlette application."""
from __future__ import annotations

import base64
import ipaddress
import os
from pathlib import Path
import re

import uvicorn
from market.app import create_app


def _secret(name, filename):
    text = os.getenv(name)
    file = os.getenv(name + '_FILE')
    if text is not None and file:
        raise SystemExit(f'Set only {name} or {name}_FILE.')
    if text is None:
        path = Path(file) if file else Path(os.environ['JBR_SECRETS_DIR']) / filename
        try:
            text = path.read_text(encoding='ascii').strip()
        except (OSError, UnicodeError):
            raise SystemExit(f'Cannot read {name} from its private file.') from None
    if not re.fullmatch(r'[!-~]{32,512}', text):
        raise SystemExit(f'Invalid {name}.')
    return text


def settings():
    if os.getenv('JBR_HTTPS') != '1':
        raise SystemExit('The server deployment requires JBR_HTTPS=1 and an HTTPS proxy.')
    if os.getenv('JBR_ALLOW_NETWORK', '0') not in ('0', '1'):
        raise SystemExit('Invalid JBR_ALLOW_NETWORK flag.')
    if not re.fullmatch(r'[1-9][0-9]{0,2}', os.getenv('JBR_DIALOGUE_IP_RPM', '12')):
        raise SystemExit('JBR_DIALOGUE_IP_RPM must be between 1 and 999.')
    url = os.getenv('JBR_DIALOGUE_SERVICE_URL', 'http://127.0.0.1:8071/dialogue')
    if url != 'http://127.0.0.1:8071/dialogue':
        raise SystemExit('Only the private loopback dialogue service is allowed.')
    session = _secret('JBR_SECRET_KEY', 'session_key')
    dialogue = _secret('JBR_DIALOGUE_SERVICE_TOKEN', 'dialogue_token')
    if dialogue == session:
        raise SystemExit('Session and dialogue credentials must differ.')
    config = dict(SECRET_KEY=session, JBR_DIALOGUE_SERVICE_TOKEN=dialogue, JBR_DIALOGUE_SERVICE_URL=url,
                  JBR_PROVISIONER_TOKEN='', JBR_OMB_TOKEN_KEK='', OMB_FLEET_DOMAIN='',
                  AI_URL='', AI_KEY='', AI_MODEL='')
    domain = os.getenv('OPENMAUSBOT_FLEET_DOMAIN', '').strip().lower()
    if domain:
        if not re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}', domain):
            raise SystemExit('Invalid OPENMAUSBOT_FLEET_DOMAIN.')
        token = _secret('JBR_PROVISIONER_TOKEN', 'provisioner_token')
        kek = _secret('JBR_OMB_TOKEN_KEK', 'omb_token_kek')
        if len({session, dialogue, token, kek}) != 4:
            raise SystemExit('Use separate session, dialogue, provisioner and encryption keys.')
        try:
            decoded = base64.b64decode(kek, validate=True)
        except ValueError:
            decoded = b''
        if len(decoded) != 32 or base64.b64encode(decoded).decode() != kek:
            raise SystemExit('Invalid JBR_OMB_TOKEN_KEK.')
        config.update(OPENMAUSBOT_FLEET_DOMAIN=domain, JBR_PROVISIONER_TOKEN=token, JBR_OMB_TOKEN_KEK=kek)
    return config


def bind_options():
    try:
        proxy = ipaddress.ip_address(os.getenv('JBR_TRUSTED_PROXY_IP', '127.0.0.1'))
    except ValueError:
        raise SystemExit('Set JBR_TRUSTED_PROXY_IP to one trusted proxy address.') from None
    if not proxy.is_private or proxy.is_unspecified or proxy.is_multicast:
        raise SystemExit('Use a private reverse proxy address.')
    return dict(host='0.0.0.0' if os.getenv('JBR_ALLOW_NETWORK') == '1' else '127.0.0.1',
                port=8765, workers=1, proxy_headers=True, forwarded_allow_ips=str(proxy),
                access_log=False, timeout_graceful_shutdown=110)


if __name__ == '__main__':
    os.umask(0o077)
    options = bind_options()
    uvicorn.run(create_app(settings()), **options)
