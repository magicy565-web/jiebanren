"""Rebuild in isolation and run the existing test suites. Never edits this tree."""
from pathlib import Path
import hashlib
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def run(*args):
    subprocess.run(args, cwd=work, check=True)

if __name__ == '__main__':
    strict = '--original' in sys.argv
    if strict:
        for row in (ROOT/'SHA256SUMS').read_text(encoding='utf-8').splitlines():
            expected, name = row.split('  ', 1)
            if digest(ROOT/name) != expected:
                raise SystemExit('Changed file: '+name)
        print('Archive manifest verified.', flush=True)
    node = shutil.which('node')
    if not node:
        raise SystemExit('Install Node.js 24 to run these tests.')
    with tempfile.TemporaryDirectory(prefix='jbr-test-') as temp:
        work = Path(temp)
        for folder in ['site', 'geo', 'static', 'fixtures', 'market']:
            shutil.copytree(ROOT/folder,work/folder)
        for name in ['build.py','site_bay.py','verify.mjs','verify-goods.mjs','verify-trade.mjs','verify-sales.mjs']:
            shutil.copy2(ROOT/name, work/name)
        run(sys.executable, '-X', 'utf8', 'build.py')
        if strict:
            def outputs(base):
                def content(path):
                    raw=path.read_bytes()
                    return raw.replace(b'\r\n',b'\n') if sys.platform == 'win32' else raw
                return {p.relative_to(base):content(p) for p in (base/'dist').rglob('*') if p.is_file()}
            a,b=outputs(ROOT),outputs(work)
            diff=[str(p) for p in a.keys()|b.keys() if a.get(p)!=b.get(p)]
            if diff:
                raise SystemExit('Different build outputs: '+', '.join(diff))
            print('Clean build verified:',len(b),'static files.', flush=True)
        for path in sorted((work/'dist').rglob('*.js')):
            run(node,'--check',str(path))
        for name in ['verify.mjs','verify-goods.mjs','verify-trade.mjs','verify-sales.mjs']:
            run(node,name)
