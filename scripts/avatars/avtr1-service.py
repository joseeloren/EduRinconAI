"""Loopback-only AVTR-1 adapter for an existing, prepared Linux installation."""

import hmac
import io
import json
import os
import select
import socket
import sys
import tempfile
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import imageio_ffmpeg
import torch
from avtr1_renderer.pipeline import Pipeline
from avtr1_renderer.types import Chunk, RenderOptions

sys.path.insert(0, str(Path.cwd() / 'scripts'))
from generate_offline import FPS, _align_tracks, _chunk_step, _chunk_window, _load_mono_16k, _slice_chunks

MAX_AUDIO = 8 * 1024 * 1024
MAX_VIDEO = 16 * 1024 * 1024
MIN_FREE_VRAM = 8 * 1024 ** 3
RENDER_SECONDS = 65
IDLE_SECONDS = 180


class Renderer:
    def __init__(self, portrait):
        self.portrait = portrait
        self.pipeline = None
        self.avatar = None
        self.last_used = 0
        self.lock = threading.Lock()

    def unload(self):
        self.avatar = self.pipeline = None
        torch.cuda.empty_cache()

    def render(self, audio, cancelled, *, include_audio=True):
        try:
            with wave.open(io.BytesIO(audio), 'rb') as wav:
                if not 0 < wav.getnframes() / wav.getframerate() <= 35:
                    raise ValueError('Invalid audio duration')
        except (wave.Error, EOFError, ZeroDivisionError) as error:
            raise ValueError('Invalid WAV') from error

        deadline = time.monotonic() + RENDER_SECONDS
        if self.pipeline is None:
            pipeline, registry = Pipeline.from_artifacts(
                avatar_ids=[self.portrait.stem], portraits_dir=self.portrait.parent, download_workers=1
            )
            self.avatar = registry[self.portrait.stem]
            self.pipeline = pipeline

        with tempfile.TemporaryDirectory(prefix='mentoria-avtr1-') as directory:
            wav_path = Path(directory) / 'speech.wav'
            video_path = Path(directory) / 'avatar.mp4'
            wav_path.write_bytes(audio)
            speech, silence = _align_tracks(_load_mono_16k(wav_path), None, None)
            height, width = self.avatar.source.shape[-2:]
            options = RenderOptions(pixel_format='yuv_i420', bg_id='plain_white', stream_frames=True)
            writer = imageio_ffmpeg.write_frames(
                str(video_path), size=(width, height), fps=FPS, codec='libx264',
                pix_fmt_in='yuv420p', pix_fmt_out='yuv420p', macro_block_size=1,
                audio_path=str(wav_path) if include_audio else None, audio_codec='aac',
                output_params=['-preset', 'ultrafast', '-movflags', '+faststart'],
            )
            writer.send(None)
            state = None
            frames_written = 0
            window, step = _chunk_window(self.pipeline), _chunk_step(self.pipeline)
            try:
                for own, other in zip(_slice_chunks(speech, window, step), _slice_chunks(silence, window, step), strict=True):
                    if time.monotonic() >= deadline or cancelled():
                        raise TimeoutError('Render expired')
                    state, frames = self.pipeline.process_chunk(
                        self.avatar, Chunk(audio_speech=own, audio_listen=other), state, options
                    )
                    for frame in frames:
                        writer.send(frame.data.tobytes())
                        frames_written += 1
            finally:
                writer.close()

            if not frames_written or not 0 < video_path.stat().st_size <= MAX_VIDEO:
                raise RuntimeError('Invalid render size')
            return video_path.read_bytes()


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def service_actions(self):
        renderer = self.renderer
        if renderer.pipeline is None or time.monotonic() - renderer.last_used < IDLE_SECONDS:
            return
        if renderer.lock.acquire(blocking=False):
            try:
                if time.monotonic() - renderer.last_used >= IDLE_SECONDS:
                    renderer.unload()
            finally:
                renderer.lock.release()


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(5)
        super().setup()

    def log_message(self, *_args):
        pass

    def reply(self, status, body=b'', media_type='text/plain'):
        self.send_response(status)
        self.send_header('Content-Type', media_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        provided = self.headers.get('Authorization', '').encode('utf-8')
        return hmac.compare_digest(provided, self.server.authorization)

    def do_GET(self):
        if not self.authorized():
            return self.reply(401)
        if self.path == '/health':
            body = json.dumps({'engine': 'avtr-1'}).encode('utf-8')
            return self.reply(200, body, 'application/json')
        if self.path == '/portrait':
            return self.reply(200, self.server.poster, 'image/png')
        if self.path == '/idle':
            return self.reply(200, self.server.idle, 'video/mp4')
        return self.reply(404)

    def disconnected(self):
        readable, _, _ = select.select([self.connection], [], [], 0)
        return bool(readable) and not self.connection.recv(1, socket.MSG_PEEK)

    def do_POST(self):
        if not self.authorized():
            return self.reply(401)
        if self.path != '/render':
            return self.reply(404)
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            return self.reply(400)
        if self.headers.get_content_type() != 'audio/wav' or not 44 <= length <= MAX_AUDIO:
            return self.reply(400)

        renderer = self.server.renderer
        if not renderer.lock.acquire(blocking=False):
            return self.reply(429)
        try:
            audio = self.rfile.read(length)
            if len(audio) != length:
                return self.reply(400)
            if torch.cuda.mem_get_info()[0] < MIN_FREE_VRAM:
                return self.reply(503)
            result = renderer.render(audio, self.disconnected)
            self.reply(200, result, 'video/mp4')
        except (BrokenPipeError, ConnectionResetError):
            return
        except ValueError:
            self.reply(400)
        except TimeoutError:
            if not self.disconnected():
                self.reply(504)
        except Exception as error:
            print(f'AVTR-1 render failed ({type(error).__name__})', file=sys.stderr, flush=True)
            renderer.unload()
            self.reply(503)
        finally:
            renderer.last_used = time.monotonic()
            renderer.lock.release()


def main():
    portrait = Path(os.environ['AVTR1_PORTRAIT']).resolve(strict=True)
    if portrait.suffix != '.png' or not 8 <= portrait.stat().st_size <= 4 * 1024 * 1024:
        raise SystemExit('AVTR1_PORTRAIT must be a PNG of at most 4 MiB')
    poster = portrait.read_bytes()
    if not poster.startswith(b'\x89PNG\r\n\x1a\n') or not torch.cuda.is_available():
        raise SystemExit('AVTR-1 needs a valid PNG and CUDA')
    renderer = Renderer(portrait)
    idle_path = Path(os.environ['AVTR1_IDLE_VIDEO'])
    if sys.argv[1:] == ['--make-idle']:
        if torch.cuda.mem_get_info()[0] < MIN_FREE_VRAM:
            raise SystemExit('Not enough free CUDA memory')
        audio = io.BytesIO()
        with wave.open(audio, 'wb') as wav:
            wav.setparams((1, 2, 16000, 0, 'NONE', 'not compressed'))
            wav.writeframes(bytes(6 * 16000 * 2))
        idle = renderer.render(audio.getvalue(), lambda: False, include_audio=False)
        temporary = idle_path.with_suffix('.tmp')
        temporary.write_bytes(idle)
        temporary.replace(idle_path)
        return

    key = os.environ['AVTR1_API_KEY']
    if len(key) < 32:
        raise SystemExit('AVTR1_API_KEY must have at least 32 characters')
    if not 8 <= idle_path.stat().st_size <= MAX_VIDEO:
        raise SystemExit('AVTR1_IDLE_VIDEO must be a valid MP4')
    idle = idle_path.read_bytes()
    if idle[4:8] != b'ftyp':
        raise SystemExit('AVTR1_IDLE_VIDEO must be a valid MP4')
    with Server(('127.0.0.1', int(os.environ.get('AVTR1_PORT', '8094'))), Handler) as server:
        server.authorization = ('Bearer ' + key).encode('utf-8')
        server.renderer = renderer
        server.poster = poster
        server.idle = idle
        print('AVTR-1 ready on loopback', flush=True)
        server.serve_forever()


if __name__ == '__main__':
    main()
