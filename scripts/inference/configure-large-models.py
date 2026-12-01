#!/usr/bin/env python3
"""Verify pinned local weights and add tested models without replacing existing routes.
Run in the deployment folder: python3 configure-large-models.py --manifest=source/data/rtx-large-models.json [--apply]
The caller deploys compose.large-models.yml before --apply, and recreates only app afterwards.
"""
import argparse, hashlib, json, os, shutil, time, urllib.request
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--manifest',required=True);p.add_argument('--apply',action='store_true');args=p.parse_args()
root=Path.cwd();env_path=root/'app.env';content=env_path.read_text();lines=content.splitlines()
env=dict(line.split('=',1) for line in lines if '=' in line and not line.startswith('#'))
providers=json.loads(env['ASSISTANT_PROVIDERS_JSON']);provider=next(p for p in providers if p['id']=='llamacpp')
key=env.get(provider.get('apiKeyEnv','LLM_API_KEY'),'');assert key,'Missing private inference key'
models=json.loads(Path(args.manifest).read_text())
for model in models:
    file=root/'models'/'large'/model['file'];assert file.is_file() and file.stat().st_size==model['size'],'Missing complete weights'
    with file.open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==model['sha256'],'Weight hash mismatch'
    request=urllib.request.Request('http://127.0.0.1:'+str(model['port'])+'/v1/models',headers={'Authorization':'Bearer '+key})
    with urllib.request.urlopen(request,timeout=30) as response: data=json.load(response)
    assert any(row['id']==model['id'] for row in data['data']),'Runtime alias mismatch'
    item=dict(id=model['id'],label=model['label'],revision=model['sha256'],baseURL='http://127.0.0.1:'+str(model['port'])+'/v1',maxConcurrency=1,admissionGroup='rtx-large-tests',nativeVision=False)
    existing=next((row for row in provider['models'] if row['id']==item['id']),None)
    assert existing is None or existing==item,'Existing route differs; review manually'
    if existing is None: provider['models'].append(item)
    print('Verified:',model['id'],model['size'],'bytes')
if args.apply:
    history=root/'config-history'/('large-models-'+str(time.time_ns()));history.mkdir(parents=True,mode=0o700)
    shutil.copy2(env_path,history/'app.env');os.chmod(history/'app.env',0o600)
    value=json.dumps(providers,ensure_ascii=False,separators=(',',':'))
    result='\n'.join('ASSISTANT_PROVIDERS_JSON='+value if line.startswith('ASSISTANT_PROVIDERS_JSON=') else line for line in lines)+'\n'
    temp=env_path.with_suffix('.large.tmp');temp.write_text(result);os.chmod(temp,0o600);temp.replace(env_path)
    print('Catalogue updated. Existing assistant versions and routes retained. Recreate only app to apply.')
else: print('Preview only. Runtime and hashes verified; no configuration changed.')
