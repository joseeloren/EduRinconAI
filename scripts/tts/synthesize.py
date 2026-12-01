"""One bounded job, no network, no files containing private speech.
The open stdin pipe is a parent lease: EOF kills inference if Node disappears.
"""
import io
import json
import os
import sys
import threading
import wave
job = json.loads(sys.stdin.buffer.readline(16384))

def watch_parent():
    if os.name == 'nt':
        # Blocking CRT reads in a watchdog can deadlock DLL initialization on Windows.
        import ctypes
        import msvcrt
        import time
        handle = msvcrt.get_osfhandle(sys.stdin.fileno())
        peek = ctypes.windll.kernel32.PeekNamedPipe
        peek.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p]
        while peek(handle, None, 0, None, None, None):
            time.sleep(0.1)
    else:
        os.read(sys.stdin.fileno(), 1)
    os._exit(1)

threading.Thread(target=watch_parent, daemon=True).start()
from piper import PiperVoice, SynthesisConfig
from piper.config import PiperConfig
import onnxruntime as ort

options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
# Explicit CPU provider; does not contend for Qwen's GPU memory.
with open(job['model'] + '.json', encoding='utf-8') as config_file:
    config = PiperConfig.from_dict(json.load(config_file))
voice = PiperVoice(session=ort.InferenceSession(job['model'], sess_options=options, providers=['CPUExecutionProvider']), config=config)
audio = io.BytesIO()
with wave.open(audio, 'wb') as wav:
    voice.synthesize_wav(job['text'], wav, syn_config=SynthesisConfig(speaker_id=job.get('speakerId'), length_scale=1.0/job['rate'], volume=0.85))
sys.stdout.buffer.write(audio.getvalue())
sys.stdout.buffer.flush()
