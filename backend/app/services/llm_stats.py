"""Model dashboard: what the AI engine is, how it is configured, and how fast it runs.

- record(): called after every AI call the app makes (answers, extraction, embeddings, documents).
  The OpenAI-compatible API gives token counts but no timings, so speed = tokens / wall time
  (includes reading the prompt and network → a little lower than the pure generation speed).
- benchmark(): one short call to Ollama's NATIVE API, which reports exact timings.
- model_info(): settings + what Ollama says about the models (/api/show, /api/ps, /api/version).
Recent calls are kept in memory only (last 200; they reset when the backend restarts).
"""
import os
import threading
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from typing import Optional

import httpx

from .. import config

OLLAMA_URL = config.LLM_BASE_URL.rstrip("/").removesuffix("/v1")   # http://ollama:11434
# ~300 tokens, so the reading speed is measured on a realistic prompt (meeting-like text)
BENCHMARK_TEXT = (
    "George said the login fix is almost done but two edge cases still fail on mobile. "
    "Teresa will update the release notes and the color scheme documentation by Friday. "
    "The team agreed to ship a temporary workaround so the release is not delayed, "
    "and to review the authentication flow again after the release. "
) * 4
BENCHMARK_QUESTION = "Write three short sentences about why meeting notes are useful."
BENCHMARK_TOKENS = 64

_calls: deque = deque(maxlen=200)
_lock = threading.Lock()
_last_benchmark: Optional[dict] = None


def _round(value, digits=1):
    return round(value, digits) if value is not None else None


# ---------- Recording real calls ----------

def record(kind: str, model: str, response, started: float) -> None:
    """kind: 'answer' / 'whole_meeting' / 'extract' / 'embed' / 'document' …"""
    seconds = time.time() - started
    usage = getattr(response, "usage", None)
    prompt_tokens = getattr(usage, "prompt_tokens", None)
    output_tokens = getattr(usage, "completion_tokens", None) if kind != "embed" else 0
    total = (prompt_tokens or 0) + (output_tokens or 0)
    entry = {
        "at": datetime.now(timezone.utc).isoformat(),
        "kind": kind,
        "model": model,
        "prompt_tokens": prompt_tokens,
        "output_tokens": output_tokens,
        "seconds": _round(seconds, 2),
        "output_tps": _round(output_tokens / seconds) if output_tokens and seconds > 0 else None,
        "total_tps": _round(total / seconds) if total and seconds > 0 else None,
    }
    with _lock:
        _calls.append(entry)


def stats() -> dict:
    with _lock:
        calls = list(_calls)

    def summary(items: list[dict]) -> dict:
        generated = [c for c in items if c["output_tokens"]]
        seconds = [c["seconds"] for c in items]
        return {
            "count": len(items),
            "avg_seconds": _round(sum(seconds) / len(seconds), 2) if seconds else None,
            "max_seconds": max(seconds) if seconds else None,
            "prompt_tokens": sum(c["prompt_tokens"] or 0 for c in items),
            "output_tokens": sum(c["output_tokens"] or 0 for c in items),
            # (prompt + output tokens) / time: the honest speed for real calls, which spend
            # most of their time reading long prompts
            "avg_total_tps": _round(
                sum((c["prompt_tokens"] or 0) + c["output_tokens"] for c in generated)
                / sum(c["seconds"] for c in generated)
            ) if generated and sum(c["seconds"] for c in generated) > 0 else None,
        }

    kinds = sorted({c["kind"] for c in calls})
    return {
        "summary": summary(calls),
        "by_kind": {k: summary([c for c in calls if c["kind"] == k]) for k in kinds},
        "calls": list(reversed(calls))[:50],     # newest first
        "last_benchmark": _last_benchmark,
    }


# ---------- Speed test (exact timings from Ollama's native API) ----------

def benchmark() -> dict:
    global _last_benchmark
    response = httpx.post(
        f"{OLLAMA_URL}/api/generate",
        json={
            "model": config.LLM_MODEL,
            # A unique first line: Ollama reuses the cache of a prompt it has just read,
            # which would make the reading speed look ~10x faster than it really is
            "prompt": f"Test run {uuid.uuid4().hex}.\n\n{BENCHMARK_TEXT}\n\n{BENCHMARK_QUESTION}",
            "stream": False,
            "options": {"num_predict": BENCHMARK_TOKENS, "temperature": 0},
        },
        timeout=900,
    )
    response.raise_for_status()
    r = response.json()
    ns = 1e9
    prompt_s = r.get("prompt_eval_duration", 0) / ns
    output_s = r.get("eval_duration", 0) / ns
    result = {
        "at": datetime.now(timezone.utc).isoformat(),
        "model": config.LLM_MODEL,
        "load_seconds": _round(r.get("load_duration", 0) / ns, 2),
        "prompt_tokens": r.get("prompt_eval_count", 0),
        "prompt_seconds": _round(prompt_s, 2),
        "prompt_tps": _round(r.get("prompt_eval_count", 0) / prompt_s) if prompt_s else None,
        "output_tokens": r.get("eval_count", 0),
        "output_seconds": _round(output_s, 2),
        "output_tps": _round(r.get("eval_count", 0) / output_s) if output_s else None,
        "total_seconds": _round(r.get("total_duration", 0) / ns, 2),
        "text": (r.get("response") or "").strip(),
    }
    _last_benchmark = result
    return result


# ---------- Configuration ----------

def _parameters(text: str) -> dict:
    """Ollama's 'parameters' text ("num_ctx   16384\\nstop  <|im_end|>") → dict."""
    result: dict = {}
    for line in (text or "").splitlines():
        parts = line.split(None, 1)
        if len(parts) == 2:
            key, value = parts[0], parts[1].strip().strip('"')
            result[key] = f"{result[key]}, {value}" if key in result else value
    return result


def _describe(model: str, client: httpx.Client) -> dict:
    try:
        r = client.post(f"{OLLAMA_URL}/api/show", json={"model": model})
        r.raise_for_status()
        s = r.json()
    except httpx.HTTPError as e:
        return {"name": model, "error": str(e)}
    info = s.get("model_info") or {}
    arch = info.get("general.architecture", "")
    details = s.get("details") or {}
    return {
        "name": model,
        "parent_model": details.get("parent_model") or None,
        "family": details.get("family"),
        "format": details.get("format"),
        "parameter_size": details.get("parameter_size"),
        "parameter_count": info.get("general.parameter_count"),
        "quantization": details.get("quantization_level"),
        "base_model": info.get("general.base_model.0.name") or info.get("general.basename"),
        "license": info.get("general.license"),
        "max_context": info.get(f"{arch}.context_length"),
        "embedding_length": info.get(f"{arch}.embedding_length"),
        "layers": info.get(f"{arch}.block_count"),
        "attention_heads": info.get(f"{arch}.attention.head_count"),
        "capabilities": s.get("capabilities") or [],
        "parameters": _parameters(s.get("parameters", "")),
        "system_prompt": s.get("system") or None,
        "modified_at": s.get("modified_at"),
    }


def model_info() -> dict:
    from .answerer import MAX_TRANSCRIPT_CHARS   # here, not at the top: answerer imports this module

    app_settings = {
        "LLM_BASE_URL": config.LLM_BASE_URL,
        "LLM_MODEL": config.LLM_MODEL,
        "EMBED_MODEL": config.EMBED_MODEL,
        "RAG_MIN_SCORE": config.RAG_MIN_SCORE,
        "Answer temperature": 0,
        "AI request timeout (s)": 900,
        "Whole-meeting transcript limit (chars)": MAX_TRANSCRIPT_CHARS,
        "Document: send whole up to (chars)": config.DOC_DIRECT_CHARS,
        "Document: edit section size (chars)": config.DOC_SECTION_CHARS,
        "Document: max upload (MB)": config.DOC_MAX_BYTES // (1024 * 1024),
        "Document: kept for (hours)": config.DOC_TTL_HOURS,
    }
    whisper = {   # same values as transcriber.py
        "model_path": config.WHISPER_MODEL_PATH,
        "found": os.path.isdir(config.WHISPER_MODEL_PATH),
        "device": "cpu",
        "compute_type": "int8",
        "beam_size": 5,
        "vad_filter": True,
    }
    result = {"ollama_url": OLLAMA_URL, "reachable": False, "version": None,
              "llm": None, "embed": None, "loaded": [], "settings": app_settings, "whisper": whisper}
    try:
        with httpx.Client(timeout=10) as client:
            result["version"] = client.get(f"{OLLAMA_URL}/api/version").json().get("version")
            result["reachable"] = True
            result["llm"] = _describe(config.LLM_MODEL, client)
            result["embed"] = _describe(config.EMBED_MODEL, client)
            result["loaded"] = [
                {
                    "name": m.get("name"),
                    "size_bytes": m.get("size"),
                    "vram_bytes": m.get("size_vram"),
                    "context_length": m.get("context_length"),
                    "expires_at": m.get("expires_at"),
                    "processor": "GPU" if m.get("size_vram") else "CPU",
                }
                for m in client.get(f"{OLLAMA_URL}/api/ps").json().get("models", [])
            ]
    except httpx.HTTPError:
        pass   # Ollama down → the page shows "not reachable"
    return result
