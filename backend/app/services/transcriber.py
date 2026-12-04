import subprocess
import threading

import numpy as np
from faster_whisper import WhisperModel

from .. import config

# The Whisper model is loaded ONCE and reused (loading takes several seconds)
_model = None
_model_lock = threading.Lock()


def get_model():
    """Load Whisper the first time it's needed, then reuse it."""
    global _model
    with _model_lock:
        if _model is None:
            print("[whisper] loading model...")
            _model = WhisperModel(
                config.WHISPER_MODEL_PATH,
                device="cpu",
                compute_type="int8",
                cpu_threads=8,
            )
    return _model


def load_audio(path):
    """Use ffmpeg to convert any audio file to raw 16 kHz mono sound for Whisper."""
    cmd = ["ffmpeg", "-nostdin", "-i", path, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"]
    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        raise RuntimeError("ffmpeg failed:\n" + result.stderr.decode()[-500:])
    return np.frombuffer(result.stdout, np.int16).astype(np.float32) / 32768.0


def transcribe(path, initial_prompt=None):
    """Audio file → list of segments: [{"start": 0.0, "end": 4.2, "text": "..."}, ...]"""
    segments, info = get_model().transcribe(
        load_audio(path),
        beam_size=5,
        vad_filter=True,
        initial_prompt=initial_prompt,
    )
    return [
        {"start": round(seg.start, 1), "end": round(seg.end, 1), "text": seg.text.strip()}
        for seg in segments
        if seg.text.strip()          # skip empty segments
    ]


def mmss(seconds):
    return f"{int(seconds // 60):02d}:{int(seconds % 60):02d}"


def segments_to_text(segments):
    """Segments → readable text for Qwen, with timestamps:
    [00:04] I think we should keep it on 20th January."""
    return "\n".join(f"[{mmss(s['start'])}] {s['text']}" for s in segments)