import json
import shutil
import time
import uuid
from pathlib import Path

from .. import config


def folder(doc_id: str) -> Path:
    """Folder of one attached document. Raises FileNotFoundError if it's gone (expired / removed)."""
    if not doc_id.isalnum():                 # blocks tricks like "../../" in the URL
        raise ValueError("Invalid document id.")
    path = config.DOC_DIR / doc_id
    if not path.is_dir():
        raise FileNotFoundError(doc_id)
    return path


def create(filename: str, data: bytes) -> tuple[str, Path]:
    doc_id = uuid.uuid4().hex
    path = config.DOC_DIR / doc_id
    path.mkdir(parents=True)
    original = path / f"original{Path(filename).suffix.lower()}"
    original.write_bytes(data)
    return doc_id, original


def original_path(doc_id: str) -> Path:
    matches = list(folder(doc_id).glob("original.*"))
    if not matches:
        raise FileNotFoundError(doc_id)
    return matches[0]


def save_json(doc_id: str, name: str, data: dict) -> None:
    (folder(doc_id) / name).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


def load_json(doc_id: str, name: str) -> dict:
    path = folder(doc_id) / name
    if not path.exists():
        raise FileNotFoundError(name)
    return json.loads(path.read_text(encoding="utf-8"))


def output_file(doc_id: str, filename: str) -> Path:
    if Path(filename).name != filename:      # only plain file names, no folders
        raise ValueError("Invalid file name.")
    path = folder(doc_id) / "out" / filename
    if not path.is_file():
        raise FileNotFoundError(filename)
    return path


def delete(doc_id: str) -> None:
    if doc_id.isalnum():
        shutil.rmtree(config.DOC_DIR / doc_id, ignore_errors=True)


def cleanup_old() -> None:
    """Remove documents older than DOC_TTL_HOURS (chats that were never closed)."""
    limit = time.time() - config.DOC_TTL_HOURS * 3600
    for path in config.DOC_DIR.iterdir():
        if path.is_dir() and path.stat().st_mtime < limit:
            shutil.rmtree(path, ignore_errors=True)
