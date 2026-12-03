import sys
import json
import time
import subprocess
import numpy as np
from faster_whisper import WhisperModel


def load_audio(path):
    """Use ffmpeg to convert any audio file (mp3, m4a, wav...) to raw 16 kHz mono sound,
    which is exactly the format Whisper expects."""
    cmd = [
        "ffmpeg", "-nostdin",     # don't wait for keyboard input
        "-i", path,               # input file
        "-f", "s16le",            # output raw 16-bit numbers
        "-ac", "1",               # 1 audio channel (mono)
        "-ar", "16000",           # 16,000 samples per second
        "-",                      # send output to Python instead of a file
    ]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    # Convert bytes → numbers between -1 and 1
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0


def mmss(seconds):
    """Turn 75.4 into '01:15'."""
    return f"{int(seconds // 60):02d}:{int(seconds % 60):02d}"


# 1. Which audio file? (we pass it when running the script)
audio_path = sys.argv[1]

# 2. Load Whisper from OUR folder (no internet needed)
model = WhisperModel(
    "models/whisper-small",
    device="cpu",
    compute_type="int8",   # compressed numbers → faster on CPU
    cpu_threads=8,         # use 8 of your 16 threads
)

# 3. Transcribe (we pass sound data, not a file name → faster-whisper skips 'av')
start = time.time()
audio = load_audio(audio_path)
segments, info = model.transcribe(
    audio,
    beam_size=5,           # checks 5 possible word sequences, picks the best
    vad_filter=True,       # skips silent parts → faster, fewer made-up words
)

print(f"Language: {info.language} ({info.language_probability:.0%} sure)")
print(f"Audio length: {info.duration:.0f} seconds\n")

# 4. Go through each segment
results = []
for seg in segments:
    print(f"[{mmss(seg.start)} → {mmss(seg.end)}] {seg.text.strip()}")
    results.append({
        "start": round(seg.start, 1),
        "end": round(seg.end, 1),
        "text": seg.text.strip(),
    })

print(f"\nDone in {time.time() - start:.0f} seconds, {len(results)} segments")

# 5. Save as JSON next to the audio file
out_path = audio_path.rsplit(".", 1)[0] + "_transcript.json"
with open(out_path, "w") as f:
    json.dump(results, f, indent=2, ensure_ascii=False)
print("Saved:", out_path)