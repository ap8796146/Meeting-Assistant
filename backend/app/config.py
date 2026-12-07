import os
from pathlib import Path
from dotenv import load_dotenv

# Project root folder: config.py → app → backend → meeting-assistant
ROOT_DIR = Path(__file__).resolve().parents[2]

# Read settings from meeting-assistant/.env
load_dotenv(ROOT_DIR / ".env")

# Where we keep the database and uploaded audio
DATA_DIR = ROOT_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)   # create the folders if missing

# Settings (value from .env, or the default after the comma)
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'app.db'}")
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "http://localhost:11434/v1")
LLM_MODEL = os.getenv("LLM_MODEL", "qwen2.5:7b")
WHISPER_MODEL_PATH = os.getenv("WHISPER_MODEL_PATH", str(ROOT_DIR / "models" / "whisper-small"))
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")
CHROMA_DIR = DATA_DIR / "chroma"
RAG_MIN_SCORE = float(os.getenv("RAG_MIN_SCORE", "0.50"))