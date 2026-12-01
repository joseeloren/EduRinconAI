"""Download only the pinned model files. No speech or credentials are logged."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import shutil
import json
import os
from pathlib import Path
import sys
import urllib.request

# Optional per-process IPv4 preference for hosts without working IPv6 egress.
# This does not change the system resolver or certificate verification.
if os.environ.get('OMNIVOICE_DOWNLOAD_IPV4') == '1':
    import socket
    lookup = socket.getaddrinfo
    def ipv4_lookup(host, port, family=0, type=0, proto=0, flags=0):
        return lookup(host, port, socket.AF_INET, type, proto, flags)
    socket.getaddrinfo = ipv4_lookup

catalogue = json.loads((Path(__file__).resolve().parents[2] / 'data/omni-voices.json').read_text())
root = Path(os.environ.get('OMNIVOICE_MODEL_DIR', '.local-inference/omnivoice/model')).resolve()
root.mkdir(parents=True, exist_ok=True)
for name, expected in catalogue['files'].items():
    target = root / name
    if target.exists() and target.stat().st_size == expected['size']:
        with target.open('rb') as source:
            if hashlib.file_digest(source, 'sha256').hexdigest() == expected['sha256']:
                continue
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(target.name + '.partial')
    url = 'https://huggingface.co/' + catalogue['model'] + '/resolve/' + catalogue['revision'] + '/' + name
    if os.environ.get('OMNIVOICE_DOWNLOAD_CURL') == '1':
        import subprocess
        subprocess.run(['curl', '--ipv4', '--fail', '--location', '--silent', '--show-error',
                        '--retry', '3', '--connect-timeout', '15', '--max-time', '1200',
                        '--max-filesize', str(expected['size']), '--continue-at', '-',
                        '--output', str(temporary), url], check=True)
        with temporary.open('rb') as source:
            digest = hashlib.file_digest(source, 'sha256')
        size = temporary.stat().st_size
    elif expected['size'] > 64*1024*1024:
        parts = target.with_name(target.name+'.parts')
        parts.mkdir(exist_ok=True)
        block_size = 32*1024*1024
        def download_part(index):
            start = index*block_size
            end = min(expected['size'], start+block_size)-1
            part = parts/str(index)
            if part.exists() and part.stat().st_size == end-start+1:
                return part
            request = urllib.request.Request(url, headers={'Range': f'bytes={start}-{end}'})
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(request, timeout=120) as source, part.open('wb') as output:
                        assert source.status == 206 and source.headers['Content-Range'] == f"bytes {start}-{end}/{expected['size']}"
                        shutil.copyfileobj(source, output, 1024*1024)
                    assert part.stat().st_size == end-start+1
                    part.chmod(0o600)
                    print(f'Tramo verificado por tamaño: {name} {index+1}', flush=True)
                    return part
                except Exception:
                    if attempt==2:
                        raise
        count = (expected['size']+block_size-1)//block_size
        with ThreadPoolExecutor(max_workers=4) as executor:
            paths = list(executor.map(download_part, range(count)))
        with temporary.open('wb') as output:
            for part in paths:
                with part.open('rb') as source:
                    shutil.copyfileobj(source, output, 1024*1024)
        with temporary.open('rb') as source:
            digest = hashlib.file_digest(source, 'sha256')
        size = temporary.stat().st_size
    else:
        digest, size = hashlib.sha256(), 0
        with urllib.request.urlopen(url, timeout=120) as source, temporary.open('wb') as output:
            while block := source.read(1024 * 1024):
                size += len(block)
                if size > expected['size']:
                    raise RuntimeError('Tamaño inesperado')
                digest.update(block)
                output.write(block)
    if size != expected['size'] or digest.hexdigest() != expected['sha256']:
        raise RuntimeError('Huella incorrecta: ' + name)
    temporary.chmod(0o600)
    temporary.replace(target)
    if expected['size'] > 64*1024*1024 and os.environ.get('OMNIVOICE_DOWNLOAD_CURL') != '1':
        for part in paths:
            part.unlink()
        parts.rmdir()
    print('Verificado: ' + name, flush=True)
(root / 'manifest.partial').write_text(json.dumps({'model': catalogue['model'], 'revision': catalogue['revision'], 'files': catalogue['files']}, indent=2) + '\n')
(root / 'manifest.partial').chmod(0o600)
(root / 'manifest.partial').replace(root / 'manifest.json')
print('Modelo preparado; no se descarga nada al sintetizar.')
