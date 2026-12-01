"""Run in a NEW private deployment folder. Never reads production configuration."""
import hashlib
import json
import os
import pathlib
import re
import secrets
import sys

root = pathlib.Path.cwd()
if len(sys.argv) != 3:
    raise SystemExit('Usage: prepare.py HTTPS_HOST LLAMACPP_IMAGE_BY_DIGEST')
host, image = sys.argv[1:]
if not re.fullmatch(r'[a-z0-9.-]{1,220}\.sites\.escritorios\.ieselrincon\.es', host) or not re.fullmatch(r'ghcr\.io/ggml-org/llama\.cpp@sha256:[a-f0-9]{64}', image):
    raise SystemExit('Invalid development host or unpinned image')
if any((root / name).exists() for name in ['app.env', 'database.env', 'access-private.json']):
    raise SystemExit('Private configuration already exists; refusing to replace it')
os.umask(0o077)
password = secrets.token_hex(24)
access = {name: secrets.token_urlsafe(20) for name in ['josefranciscolorenzo', 'sistemas_docente', 'sistemas_alumna']}
version = json.loads((root / 'source/package.json').read_text())['version']
revision = lambda name: hashlib.file_digest((root / 'models' / name).open('rb'), 'sha256').hexdigest()
provider = [{'id': 'development', 'label': 'Laboratorio de sistemas', 'baseURL': 'http://llm:8080/v1', 'models': [{'id': 'mentoria-dev-qwen-coder', 'label': 'Qwen2.5 Coder 1.5B · laboratorio', 'revision': revision('qwen2.5-coder-1.5b.gguf'), 'maxConcurrency': 1}]}]
values = {
    'NODE_ENV': 'production', 'MENTORIA_ENVIRONMENT': 'development',
    'DATABASE_URL': 'postgresql://mentoria_development:' + password + '@postgres:5432/mentoria_development',
    'AUTH_SECRET': secrets.token_hex(32), 'AUTH_TRUST_HOST': 'true', 'NEXTAUTH_URL': 'https://' + host,
    'LLM_API_BASE_URL': 'http://llm:8080/v1', 'LLM_API_KEY': 'local-development',
    'LLM_MODEL_NAME': 'mentoria-dev-qwen-coder', 'ASSISTANT_PROVIDERS_JSON': json.dumps(provider, separators=(',', ':')),
    'EMBEDDING_API_BASE_URL': 'http://embeddings:8080/v1', 'LLM_EMBEDDING_MODEL': 'mentoria-dev-embed',
    'LLM_EMBEDDING_DIMENSIONS': '768', 'LLM_EMBEDDING_PREFIX_MODE': 'nomic-v1.5',
    'LLM_EMBEDDING_REVISION': revision('nomic-embed-text.gguf'),
    'INGESTION_CONCURRENCY': '1', 'OCR_CONCURRENCY': '1', 'TTS_CONCURRENCY': '1',
    'TTS_DATA_DIR': '/app/.local-inference/tts', 'NODE_OPTIONS': '--max-old-space-size=1024',
}
for name, text in {
    'app.env': ''.join(k + '=' + v + '\n' for k, v in values.items()),
    'database.env': 'POSTGRES_DB=mentoria_development\nPOSTGRES_USER=mentoria_development\nPOSTGRES_PASSWORD=' + password + '\n',
    'deploy.env': 'APP_VERSION=' + version + '\nLLAMACPP_IMAGE=' + image + '\n',
    'access-private.json': json.dumps({'url': 'https://' + host, 'accounts': access}, indent=2) + '\n',
    'Caddyfile': host + ' {\n encode gzip\n header X-Mentoria-Environment development\n header X-Robots-Tag "noindex, nofollow"\n reverse_proxy 127.0.0.1:3301 {\n header_down Location "^https?://(localhost|127[.]0[.]0[.]1):3301(/.*)$" "https://{http.request.host}$2"\n }\n}\n',
}.items():
    (root / name).write_text(text)
    (root / name).chmod(0o600)
print('Private development configuration created; no production data imported.')
