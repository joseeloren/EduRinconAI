"""Install pinned vision OCR weights. No code from the model repository is executed."""
import hashlib, json, os, subprocess
from pathlib import Path
manifest=json.loads((Path(__file__).resolve().parents[2]/'data/vision-ocr-model.json').read_text())
root=Path(os.environ.get('VISION_MODEL_DIR','.local-inference/vision-model')).resolve()
root.mkdir(parents=True,exist_ok=True)
for item in manifest['files']:
    target=root/item['name']
    def verified():
        if not target.is_file() or target.stat().st_size!=item['size']: return False
        with target.open('rb') as handle: return hashlib.file_digest(handle,'sha256').hexdigest()==item['sha256']
    if not target.exists():
        part=target.with_suffix('.gguf.part')
        url='https://huggingface.co/'+manifest['repository']+'/resolve/'+manifest['revision']+'/'+item['name']
        subprocess.run(['curl','-4','--fail','--location','--retry','3','--continue-at','-','--output',str(part),url],check=True)
        if part.stat().st_size!=item['size']: raise RuntimeError('Incomplete weights')
        with part.open('rb') as handle:
            if hashlib.file_digest(handle,'sha256').hexdigest()!=item['sha256']: raise RuntimeError('Weight hash mismatch')
        part.rename(target)
    if not verified(): raise RuntimeError('Existing weight mismatch: '+item['name'])
    print('Verified',item['name'],item['size'],'bytes')
(root/'vision-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
