"""Bundle the existing frontend assets and the Space worker without Node dependencies."""
from base64 import b64encode
import gzip
import json
import mimetypes
from pathlib import Path
from market.space_contract import CONTRACT


def build(root):
    out = root / 'dist'
    config = root / '.openai' / 'hosting.json'
    assets = {}
    for file in sorted(out.rglob('*')):
        name = file.relative_to(out)
        if not file.is_file() or name.parts[0] not in ('factory-assets','geo') and len(name.parts)>1:
            continue
        if file.suffix not in ('.css','.html','.js','.json','.svg','.webp','.txt'):
            continue
        media = mimetypes.guess_type(str(name))[0] or 'application/octet-stream'
        if media.startswith('text/'):
            media += '; charset=utf-8'
        assets['/' + name.as_posix()] = [media,b64encode(gzip.compress(file.read_bytes(),compresslevel=5,mtime=0)).decode()]
    code = (root/'worker/index.js').read_text(encoding='utf-8')
    code = code.replace('/*NATIVE_AGENT*/', (root/'worker/native-agent.js').read_text(encoding='utf-8'))
    code = code.replace('/*NATIVE_GATEWAY*/', (root/'worker/native-gateway.js').read_text(encoding='utf-8'))
    code = code.replace('/*ONBOARDING_API*/', (root/'worker/onboarding.js').read_text(encoding='utf-8'))
    code = code.replace('/*BUSINESS_API*/', (root/'worker/business-api.js').read_text(encoding='utf-8'))
    schema = (root/'provisioner/plan-schema.mjs').read_text(encoding='utf-8')
    code = code.replace('/*PLAN_SCHEMA*/', schema.replace('export function validatePlan(', 'function validatePlan('))
    code = code.replace('/*SPACE_CONTRACT*/null',json.dumps(CONTRACT,ensure_ascii=False))
    code = code.replace('/*SITE_FILES*/null',json.dumps(assets,separators=(',',':')))
    (out/'server').mkdir(exist_ok=True)
    (out/'.openai').mkdir(exist_ok=True)
    (out/'server/index.js').write_text(code,encoding='utf-8')
    (out/'.openai/hosting.json').write_bytes(config.read_bytes())

