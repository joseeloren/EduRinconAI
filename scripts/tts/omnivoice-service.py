"""Private loopback service, one killable resident model and a bounded queue.

Four built-in presets and server-authorized personal references are accepted.
No URLs, file paths, pickle prompts, text logs or saved chat audio are allowed.
"""
import hashlib
import base64
import re
import wave
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import multiprocessing as mp
import os
from pathlib import Path
import select
import socket
import subprocess
import threading
import time

ROOT = Path(__file__).resolve().parents[2]
CATALOGUE = json.loads((ROOT / 'data/omni-voices.json').read_text())
VOICES = {voice['id']: voice for voice in CATALOGUE['voices']}
MODEL = Path(os.environ['OMNIVOICE_MODEL_DIR']).resolve()
KEY = os.environ['OMNIVOICE_API_KEY']
assert len(KEY) >= 32
JOBS = threading.BoundedSemaphore(8)
SERIAL = threading.Lock()
worker = None
pipe = None


def gpu_available():
    # A running HTTP process can lose its NVIDIA devices after a host/runtime change.
    # Check the container's actual device access without loading another model.
    if not os.environ.get('OMNIVOICE_DEVICE', 'cpu').startswith('cuda'):
        return True
    try:
        result = subprocess.run(['nvidia-smi', '--query-gpu=uuid', '--format=csv,noheader'],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                timeout=2, check=False)
        return result.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def validate_model():
    manifest = json.loads((MODEL / 'manifest.json').read_text())
    assert manifest['revision'] == CATALOGUE['revision']
    assert manifest['files'] == CATALOGUE['files']
    for name, expected in CATALOGUE['files'].items():
        path = MODEL / name
        assert path.stat().st_size == expected['size']
        with path.open('rb') as file:
            assert hashlib.file_digest(file, 'sha256').hexdigest() == expected['sha256']


def validate_reference(job):
    if not re.fullmatch(r'personal:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', job.get('voiceId', '')):
        return False
    ref = job.get('reference')
    if not isinstance(ref, dict) or set(ref) != {'audio','sha256','transcript','language'}:
        return False
    if ref['language'] not in ('es','en') or not isinstance(ref['transcript'],str) or not 10 <= len(ref['transcript'].strip()) <= 2000:
        return False
    if not isinstance(ref['audio'],str) or len(ref['audio']) > 1920200:
        return False
    try:
        raw = base64.b64decode(ref['audio'], validate=True)
        if not 144044 <= len(raw) <= 1440100 or hashlib.sha256(raw).hexdigest() != ref['sha256']:
            return False
        with wave.open(io.BytesIO(raw)) as wav:
            return wav.getnchannels()==1 and wav.getsampwidth()==2 and wav.getframerate()==24000 and 72000 <= wav.getnframes() <= 720000
    except Exception:
        return False


def model_worker(channel):
    # Suppress upstream progress and exception messages, which could contain speech.
    import sys
    if os.name == 'posix':
        # Linux PDEATHSIG follows the creator *thread*. HTTP handler threads end
        # after each response, so it would kill a healthy resident worker.
        parent = os.getppid()
        def watch_parent():
            while True:
                time.sleep(.5)
                if os.getppid() != parent:
                    os._exit(1)
        threading.Thread(target=watch_parent, daemon=True).start()
    sys.stdout = open(os.devnull, 'w')
    sys.stderr = open(os.devnull, 'w')
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['TRANSFORMERS_OFFLINE'] = '1'
    import numpy as np
    import soundfile as sf
    import torch
    from omnivoice import OmniVoice
    device = os.environ.get('OMNIVOICE_DEVICE', 'cuda:0')
    torch.set_num_threads(2)
    if device.startswith('cuda'):
        fraction=float(os.environ.get('OMNIVOICE_GPU_MEMORY_FRACTION','.08'))
        assert .02 <= fraction <= .25
        torch.cuda.set_per_process_memory_fraction(fraction,device)
    model = OmniVoice.from_pretrained(str(MODEL), device_map=device,
                                     dtype=torch.float16 if device.startswith('cuda') else torch.float32)
    while True:
        job = channel.recv()
        try:
            if 'reference' in job:
                reference = job['reference']
                samples, rate = sf.read(io.BytesIO(base64.b64decode(reference['audio'])), dtype='float32')
                torch.manual_seed(20261023)
                output = model.generate(text=job['text'], ref_audio=(torch.from_numpy(samples).unsqueeze(0),rate),
                                        ref_text=reference['transcript'], language=reference['language'],
                                        speed=job['rate'], num_step=32)
            else:
                voice = VOICES[job['voiceId']]
                torch.manual_seed(voice['seed'])
                output = model.generate(text=job['text'], instruct=voice['instruct'],
                                        language=voice['language'], speed=job['rate'], num_step=32)
            audio = np.asarray(output[0], dtype=np.float32)
            if audio.ndim != 1 or not np.isfinite(audio).all() or not 2400 <= audio.size <= 24000 * 120:
                raise ValueError('Invalid audio')
            wav = io.BytesIO()
            sf.write(wav, audio, 24000, format='WAV', subtype='PCM_16')
            channel.send_bytes(wav.getvalue())
        except Exception:
            channel.send_bytes(b'ERROR')


def stop_worker():
    global worker, pipe
    if worker:
        worker.terminate()
        worker.join(timeout=3)
        if worker.is_alive():
            worker.kill()
            worker.join()
    if pipe:
        pipe.close()
    worker, pipe = None, None


def disconnected(connection):
    try:
        if select.select([connection], [], [], 0)[0]:
            return connection.recv(1, socket.MSG_PEEK) == b''
    except OSError:
        return True
    return False


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'

    def log_message(self, *_):
        pass

    def authorized(self):
        return hmac.compare_digest(self.headers.get('Authorization', ''), 'Bearer ' + KEY)

    def reply(self, status, body=b'', content='application/json'):
        try:
            self.send_response(status)
            self.send_header('Content-Type', content)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'private, no-store')
            self.send_header('Connection', 'close')
            self.end_headers()
            self.wfile.write(body)
        except OSError:
            pass

    def do_GET(self):
        if not self.authorized():
            return self.reply(401)
        if self.path != '/health':
            return self.reply(404)
        if not gpu_available():
            return self.reply(503, b'{"engine":"omnivoice","ready":false,"code":"VOICE_GPU_UNAVAILABLE"}')
        self.reply(200, b'{"engine":"omnivoice","ready":true}')

    def do_POST(self):
        global worker, pipe
        if not self.authorized():
            return self.reply(401)
        if self.path != '/speech':
            return self.reply(404)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 2000000:
                return self.reply(413)
            self.connection.settimeout(5)
            job = json.loads(self.rfile.read(size))
            if not isinstance(job,dict):
                return self.reply(400)
            builtin=set(job)=={'text','voiceId','rate'} and isinstance(job['voiceId'],str) and job['voiceId'] in VOICES
            personal=set(job)=={'text','voiceId','rate','reference'} and validate_reference(job)
            if not (builtin or personal):
                return self.reply(400)
            if not isinstance(job['text'], str) or not 1 <= len(job['text']) <= 500 or type(job['rate']) not in (int,float) or not .75 <= job['rate'] <= 1.5:
                return self.reply(400)
        except Exception:
            return self.reply(400)
        if not gpu_available():
            return self.reply(503, b'{"error":"VOICE_GPU_UNAVAILABLE"}')
        if not JOBS.acquire(blocking=False):
            return self.reply(429)
        locked = False
        try:
            deadline = time.monotonic() + 120
            while not locked:
                if disconnected(self.connection):
                    return
                if time.monotonic() >= deadline:
                    return self.reply(504)
                locked = SERIAL.acquire(timeout=.1)
            if worker is None or not worker.is_alive():
                stop_worker()
                context = mp.get_context('spawn')
                pipe, child_pipe = context.Pipe()
                worker = context.Process(target=model_worker, args=(child_pipe,), daemon=True)
                worker.start()
                child_pipe.close()
            pipe.send(job)
            while not pipe.poll(.1):
                if disconnected(self.connection):
                    stop_worker()
                    return
                if not worker.is_alive() or time.monotonic() >= deadline:
                    stop_worker()
                    return self.reply(504)
            audio = pipe.recv_bytes(8 * 1024 * 1024)
            if not audio.startswith(b'RIFF'):
                return self.reply(503)
            self.reply(200, audio, 'audio/wav')
        except Exception:
            if locked:
                stop_worker()
            self.reply(503)
        finally:
            if locked:
                SERIAL.release()
            JOBS.release()


if __name__ == '__main__':
    validate_model()
    # SIGTERM/container stop also terminates the resident child (daemon process).
    server = ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('OMNIVOICE_PORT', '8091'))), Handler)
    server.daemon_threads = True
    import signal
    def shutdown_signal(_number,_frame):
        raise SystemExit(0)
    signal.signal(signal.SIGTERM,shutdown_signal)
    try:
        server.serve_forever()
    finally:
        server.server_close()
        stop_worker()
