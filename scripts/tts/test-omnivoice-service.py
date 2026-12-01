"""Real HTTP transport tests with a synthetic worker; no model/GPU needed."""
import http.client
import importlib.util
import io
import json
import os
from pathlib import Path
import threading
import time
import unittest
from unittest.mock import Mock, patch
import wave
import base64
import hashlib

os.environ['OMNIVOICE_MODEL_DIR'] = str(Path('.local-inference/omnivoice/model').resolve())
os.environ['OMNIVOICE_API_KEY'] = 'synthetic-key-for-transport-tests-0000'
spec = importlib.util.spec_from_file_location('omni_service', Path(__file__).with_name('omnivoice-service.py'))
service = importlib.util.module_from_spec(spec)
spec.loader.exec_module(service)


class Transport(unittest.TestCase):
    def setUp(self):
        self.gpu_patch = patch.object(service, 'gpu_available', return_value=True)
        self.gpu_check = self.gpu_patch.start()
        stream = io.BytesIO()
        with wave.open(stream, 'wb') as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(24000)
            wav.writeframes(b'\0\0' * 2400)
        self.audio = stream.getvalue()
        self.worker = Mock()
        self.worker.is_alive.return_value = True
        self.pipe = Mock()
        self.pipe.poll.return_value = True
        self.pipe.recv_bytes.return_value = self.audio
        service.worker, service.pipe = self.worker, self.pipe
        service.JOBS = threading.BoundedSemaphore(8)
        service.SERIAL = threading.Lock()
        self.server = service.ThreadingHTTPServer(('127.0.0.1', 0), service.Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.gpu_patch.stop()

    def connection(self):
        return http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)

    def request(self, path='/speech', body=None, auth=True, method='POST'):
        connection = self.connection()
        headers = {'Content-Type': 'application/json'}
        if auth:
            headers['Authorization'] = 'Bearer ' + service.KEY
        connection.request(method, path, json.dumps(body) if body is not None else None, headers)
        response = connection.getresponse()
        result = response.status, response.read(), dict(response.getheaders())
        connection.close()
        return result

    def test_health_auth_and_no_speech(self):
        self.assertEqual(self.request('/health', method='GET', auth=False)[0], 401)
        status, body, _ = self.request('/health', method='GET')
        self.assertEqual(status, 200)
        self.assertTrue(json.loads(body)['ready'])
        self.pipe.send.assert_not_called()

    def test_missing_gpu_is_not_reported_as_ready_and_does_not_start_speech(self):
        self.gpu_check.return_value = False
        status, body, _ = self.request('/health', method='GET')
        self.assertEqual(status, 503)
        self.assertFalse(json.loads(body)['ready'])
        self.assertEqual(json.loads(body)['code'], 'VOICE_GPU_UNAVAILABLE')
        self.assertEqual(self.request(body={'text': 'Prueba', 'voiceId': 'omni-es-male', 'rate': 1})[0], 503)
        self.pipe.send.assert_not_called()

    def test_strict_presets_and_private_wav(self):
        job = {'text': 'Pregunta de prueba.', 'voiceId': 'omni-es-female', 'rate': 1}
        status, audio, headers = self.request(body=job)
        self.assertEqual(status, 200)
        self.assertEqual(audio, self.audio)
        self.assertEqual(headers['Cache-Control'], 'private, no-store')
        for extra in [{'ref_audio': 'person.wav'}, {'instruct': 'arbitrary'}, {'model': 'remote'}]:
            self.assertEqual(self.request(body={**job, **extra})[0], 400)
        self.assertEqual(self.request(body={**job, 'voiceId': '../../file'})[0], 400)
        self.assertEqual(self.request(body={**job, 'rate': True})[0], 400)
        self.assertEqual(self.request(body={**job, 'text': 'x'*501})[0], 400)

    def test_full_queue_is_rejected(self):
        for _ in range(8):
            self.assertTrue(service.JOBS.acquire(blocking=False))
        self.assertEqual(self.request(body={'text': 'Prueba', 'voiceId': 'omni-en-male', 'rate': 1})[0], 429)
        self.pipe.send.assert_not_called()

    def test_personal_reference_is_authenticated_bounded_and_verified(self):
        stream = io.BytesIO()
        with wave.open(stream, 'wb') as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(24000)
            wav.writeframes(b'\x00\x08' * 72000)
        audio = stream.getvalue()
        reference = {'audio': base64.b64encode(audio).decode(), 'sha256': hashlib.sha256(audio).hexdigest(), 'transcript': 'Referencia de voz sintética.', 'language': 'es'}
        job = {'text': 'Pregunta sintética.', 'voiceId': 'personal:00000000-0000-4000-8000-000000000001', 'rate': 1, 'reference': reference}
        self.assertEqual(self.request(body=job, auth=False)[0], 401)
        self.assertEqual(self.request(body=job)[0], 200)
        for changed in [{**reference, 'sha256': '0'*64}, {**reference, 'audio': 'not base64'}, {**reference, 'path': '/etc/passwd'}, {**reference, 'language': 'unknown'}]:
            self.assertEqual(self.request(body={**job, 'reference': changed})[0], 400)
        self.assertEqual(self.request(body={**job, 'voiceId': 'omni-es-female'})[0], 400)
        self.assertEqual(self.request(body={k:v for k,v in job.items() if k != 'reference'})[0], 400)

    def test_disconnection_stops_the_active_worker(self):
        self.pipe.poll.side_effect = lambda _timeout: (time.sleep(.05) or False)
        self.worker.is_alive.side_effect = lambda: not self.worker.terminate.called
        connection = self.connection()
        connection.request('POST', '/speech', json.dumps({'text': 'Prueba', 'voiceId': 'omni-es-male', 'rate': 1}), {'Authorization': 'Bearer '+service.KEY})
        deadline = time.monotonic()+3
        while not self.pipe.send.called and time.monotonic()<deadline:
            time.sleep(.02)
        self.assertTrue(self.pipe.send.called)
        connection.close()
        while not self.worker.terminate.called and time.monotonic()<deadline:
            time.sleep(.02)
        self.assertTrue(self.worker.terminate.called)
        while service.SERIAL.locked() and time.monotonic()<deadline:
            time.sleep(.02)
        self.assertFalse(service.SERIAL.locked())


class GPUAvailability(unittest.TestCase):
    def test_cpu_does_not_require_nvidia_tools(self):
        with patch.dict(os.environ, {'OMNIVOICE_DEVICE': 'cpu'}), patch.object(service.subprocess, 'run') as run:
            self.assertTrue(service.gpu_available())
            run.assert_not_called()

    def test_cuda_requires_device_access_and_handles_runtime_failure(self):
        with patch.dict(os.environ, {'OMNIVOICE_DEVICE': 'cuda:0'}), patch.object(service.subprocess, 'run') as run:
            run.return_value.returncode = 0
            self.assertTrue(service.gpu_available())
            self.assertEqual(run.call_args.kwargs['timeout'], 2)
            run.return_value.returncode = 1
            self.assertFalse(service.gpu_available())
            run.side_effect = FileNotFoundError()
            self.assertFalse(service.gpu_available())
            run.side_effect = service.subprocess.TimeoutExpired('nvidia-smi', 2)
            self.assertFalse(service.gpu_available())


if __name__ == '__main__':
    unittest.main()
