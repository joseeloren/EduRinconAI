"""Four original synthetic samples through the real private service, never user chats."""
import hashlib
import io
import json
import math
import os
from pathlib import Path
import struct
import time
import urllib.request
import wave

catalogue = json.loads((Path(__file__).resolve().parents[2] / 'data/omni-voices.json').read_text())
root = Path('.local-inference/omnivoice/evaluation')
root.mkdir(parents=True, exist_ok=True, mode=0o700)
root.chmod(0o700)
endpoint = os.environ.get('OMNIVOICE_URL', 'http://127.0.0.1:8091')
key = os.environ['OMNIVOICE_API_KEY']
assert endpoint.startswith('http://127.0.0.1:')
texts = {
    'es': 'Comprueba la memoria del equipo. Antes de cambiar una pieza, ¿qué prueba sencilla harías?',
    'en': 'Check the computer memory. Before replacing a component, what simple test would you try?',
}
records = []
report = {'modelRevision': catalogue['revision'], 'device': os.environ.get('OMNIVOICE_DEVICE', 'unknown'),
          'samples': records, 'listeners': 0, 'certifiesQuality': False, 'certifies25Users': False}
def save_report(status, error=None):
    report['status'] = status
    if error:
        report['error'] = {'type': type(error).__name__, 'httpStatus': getattr(error, 'code', None)}
    path = root / 'report.json'
    path.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    path.chmod(0o600)
try:
    for voice in catalogue['voices']:
        body = json.dumps({'text': texts[voice['language']], 'voiceId': voice['id'], 'rate': 1}).encode()
        request = urllib.request.Request(endpoint + '/speech', body, {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
        start = time.monotonic()
        with urllib.request.urlopen(request, timeout=125) as response:
            assert response.headers['Content-Type'] == 'audio/wav'
            audio = response.read(8 * 1024 * 1024 + 1)
        elapsed = time.monotonic() - start
        assert len(audio) <= 8 * 1024 * 1024
        with wave.open(io.BytesIO(audio)) as wav:
            assert wav.getnchannels() == 1 and wav.getsampwidth() == 2 and wav.getframerate() == 24000
            seconds = wav.getnframes() / wav.getframerate()
            samples = struct.unpack('<' + str(wav.getnframes()) + 'h', wav.readframes(wav.getnframes()))
            rms = math.sqrt(sum(value * value for value in samples) / len(samples)) / 32768
            assert 1 < seconds < 120 and .0001 < rms <= 1
        path = root / (voice['id'] + '.wav')
        path.write_bytes(audio)
        path.chmod(0o600)
        records.append({'voiceId': voice['id'], 'text': texts[voice['language']], 'seconds': seconds, 'elapsedSeconds': elapsed,
                        'rms': rms, 'sha256': hashlib.sha256(audio).hexdigest(), 'bytes': len(audio)})
        print('WAV verificado: ' + voice['id'], flush=True)
except Exception as error:
    save_report('failed', error)
    raise
else:
    save_report('passed')
