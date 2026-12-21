"""Initialize private host-side files and start the two Compose services."""
from __future__ import annotations

import argparse
import base64
import getpass
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import sys
import warnings

ROOT = Path(__file__).resolve().parents[1]
SECRET_NAMES = ('session_key', 'dialogue_token', 'provisioner_token', 'omb_token_kek', 'fastai_api_key')
PROVIDER_ENV = ('FASTAI_API_KEY', 'FASTAI_API_KEY_FILE')


def provider_key():
    key, file = (os.environ.get(name) for name in PROVIDER_ENV)
    if key is not None and file:
        raise SystemExit('Choose FASTAI_API_KEY_FILE or FASTAI_API_KEY, not both.')
    if file:
        try:
            key = Path(file).read_text(encoding='ascii').strip()
        except (OSError, UnicodeError):
            raise SystemExit('Could not read the FastAIToken key file.') from None
    if key is None:
        if not sys.stdin.isatty():
            raise SystemExit('Supply FASTAI_API_KEY_FILE for non-interactive initialization.')
        with warnings.catch_warnings():
            warnings.simplefilter('error', getpass.GetPassWarning)
            try:
                key = getpass.getpass('FastAIToken API key (hidden): ').strip()
            except (getpass.GetPassWarning, EOFError):
                raise SystemExit('Cannot obtain the key privately. Use FASTAI_API_KEY_FILE.') from None
    if not re.fullmatch(r'[!-~]{12,4096}', key):
        raise SystemExit('Invalid FastAIToken key format.')
    return key


def runtime_user():
    if os.getuid() == 0:
        return 10001, 10001
    return os.getuid(), os.getgid()


def secret_directory():
    path = Path(os.getenv('JBR_SECRETS_DIR', str(Path.home() / '.config' / 'jiebanren' / 'server')))
    if not path.is_absolute() or path.is_symlink() or path.resolve().is_relative_to(ROOT):
        raise SystemExit('JBR_SECRETS_DIR must be a private absolute path outside the source tree.')
    return path.resolve()


def prepare(directory: Path, uid: int, gid: int):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    if directory.is_symlink() or not directory.is_dir():
        raise SystemExit('Use a dedicated private secrets directory.')
    if os.name == 'posix':
        info = directory.stat()
        if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
            raise SystemExit('The secrets directory must belong to this operator with permissions 0700.')
    files = [directory / name for name in SECRET_NAMES]
    if any(p.is_symlink() for p in files):
        raise SystemExit('Linked secret files are not allowed.')
    if any(p.exists() for p in files):
        for file in files:
            if not file.is_file() or file.stat().st_nlink != 1 or file.stat().st_size == 0:
                raise SystemExit('Incomplete credentials. Restore the original set before starting.')
            info = file.stat()
            if os.name == 'posix' and (info.st_uid != uid or stat.S_IMODE(info.st_mode) not in (0o400, 0o600)):
                raise SystemExit('Check the runtime owner and private permissions on the secret files.')
        if any(os.getenv(name) for name in PROVIDER_ENV):
            if files[-1].read_text(encoding='ascii').strip() != provider_key():
                raise SystemExit('A different FastAIToken key is already installed. Follow the key rotation instructions.')
        return
    values = [secrets.token_hex(32) for _ in range(3)]
    values.extend([base64.b64encode(secrets.token_bytes(32)).decode(), provider_key()])
    for file, value in zip(files, values):
        with os.fdopen(os.open(file, os.O_CREAT | os.O_WRONLY | os.O_EXCL, 0o400), 'w', encoding='ascii') as out:
            out.write(value + '\n')
            if os.name == 'posix' and os.getuid() == 0:
                os.fchown(out.fileno(), uid, gid)
    print('Private files created. Back up the entire secret directory before accepting users.')


def compose_environment(directory, uid, gid):
    # Compose receives paths and public options only. It never needs a plaintext key.
    env = {k: v for k, v in os.environ.items() if not k.startswith(
        ('FASTAI_', 'JBR_', 'OPENMAUSBOT_', 'OMB_', 'COMPOSE_'))}
    for name in ('JBR_BRIDGE_SUBNET', 'JBR_BRIDGE_GATEWAY', 'FASTAI_BASE_URL', 'FASTAI_MODEL',
                 'OPENMAUSBOT_FLEET_DOMAIN', 'JBR_DIALOGUE_IP_RPM'):
        if os.getenv(name):
            env[name] = os.environ[name]
    return {**env, 'JBR_RUNTIME_UID': str(uid), 'JBR_RUNTIME_GID': str(gid),
            'JBR_SECRETS_DIR': str(directory), 'COMPOSE_DISABLE_ENV_FILE': '1'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', nargs='?', default='up',
                        choices=('init', 'up', 'check', 'ps', 'stop', 'logs', 'backup'))
    args = parser.parse_args()
    if sys.platform != 'linux':
        raise SystemExit('Run this deployment entry point on Linux.')
    os.umask(0o077)
    directory = secret_directory()
    uid, gid = runtime_user()
    if args.action in ('init', 'up'):
        prepare(directory, uid, gid)
    if args.action == 'init':
        return
    env = compose_environment(directory, uid, gid)
    base = ['docker', 'compose', '--env-file', '/dev/null', '-f', str(ROOT / 'deploy' / 'compose.yaml')]

    def compose(*parts):
        subprocess.run([*base, *parts], env=env, cwd=ROOT, check=True)

    try:
        if args.action in ('check', 'up'):
            compose('config', '--quiet')
        if args.action == 'up':
            compose('up', '--build', '--detach', '--wait', '--wait-timeout', '180')
        elif args.action == 'backup':
            from datetime import datetime, timezone
            name = 'market-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '.sqlite3'
            path = '/app/local-data/market/' + name
            destination = directory.parent / 'backups'
            destination.mkdir(mode=0o700, exist_ok=True)
            if destination.is_symlink() or (destination / name).exists():
                raise SystemExit('Choose a private backup path and preserve existing snapshots.')
            compose('exec', '-T', 'market', 'python', '-m', 'deploy.db_backup', path)
            compose('cp', 'market:' + path, str(destination / name))
            print('Snapshot copied to', destination / name)
        elif args.action == 'logs':
            compose('logs', '--tail=100')
        elif args.action in ('ps', 'stop'):
            compose(args.action)
    except FileNotFoundError:
        raise SystemExit('Docker CLI with the Compose plugin is required.') from None
    except subprocess.CalledProcessError as error:
        raise SystemExit(error.returncode) from None


if __name__ == '__main__':
    main()
