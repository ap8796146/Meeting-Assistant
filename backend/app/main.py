from openai import APIConnectionError
import shutil
import json
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from . import config
from .database import create_db_and_tables, get_session
from .models import ActionItem, ActionItemCreate, ActionItemUpdate, AskRequest, Decision, Meeting
from .services import answerer, indexer
from .services.pipeline import process_meeting

ALLOWED_EXTENSIONS = {".mp3", ".m4a", ".wav", ".ogg", ".webm", ".mp4"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(title="Offline Meeting Assistant", lifespan=lifespan)


# ---------- Health check ----------

@app.get("/api/health")
def health():
    """Quick check that the server is alive, which AI model it uses, and how much is indexed."""
    return {
        "status": "ok",
        "llm_model": config.LLM_MODEL,
        "embed_model": config.EMBED_MODEL,
        "indexed_chunks": indexer.collection.count(),
    }
# ---------- Meetings ----------

@app.post("/api/meetings")
def upload_meeting(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    meeting_date: Optional[date] = Form(None),
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    """Upload a recording. Returns immediately; AI processing runs in the background."""
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    meeting = Meeting(title=title, meeting_date=meeting_date)
    session.add(meeting)
    session.commit()
    session.refresh(meeting)

    save_path = config.UPLOAD_DIR / f"meeting_{meeting.id}{ext}"
    with save_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    meeting.audio_file = save_path.name
    session.add(meeting)
    session.commit()
    session.refresh(meeting)

    # Start the AI pipeline AFTER the response is sent
    background_tasks.add_task(process_meeting, meeting.id)
    return meeting


@app.post("/api/meetings/{meeting_id}/reprocess")
def reprocess_meeting(
    meeting_id: int,
    background_tasks: BackgroundTasks,
    retranscribe: bool = False,
    session: Session = Depends(get_session),
):
    """Run the AI again (e.g. after a failure, or after switching models).
    retranscribe=true also re-runs Whisper; otherwise the saved transcript is reused."""
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    if retranscribe:
        meeting.transcript_json = None
    meeting.status = "queued"
    meeting.error = None
    session.add(meeting)
    session.commit()

    background_tasks.add_task(process_meeting, meeting_id)
    return {"message": "Reprocessing started", "meeting_id": meeting_id}


@app.get("/api/meetings")
def list_meetings(session: Session = Depends(get_session)):
    """All meetings, newest first."""
    return session.exec(select(Meeting).order_by(Meeting.created_at.desc())).all()


@app.get("/api/meetings/{meeting_id}")
def get_meeting(meeting_id: int, session: Session = Depends(get_session)):
    """One meeting with its action items and decisions."""
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    action_items = session.exec(select(ActionItem).where(ActionItem.meeting_id == meeting_id)).all()
    decisions = session.exec(select(Decision).where(Decision.meeting_id == meeting_id)).all()
    return {"meeting": meeting, "action_items": action_items, "decisions": decisions}


# ---------- Action items ----------

@app.post("/api/meetings/{meeting_id}/action-items")
def add_action_item(meeting_id: int, data: ActionItemCreate, session: Session = Depends(get_session)):
    """Add a task by hand (for things the AI missed)."""
    if not session.get(Meeting, meeting_id):
        raise HTTPException(status_code=404, detail="Meeting not found")

    item = ActionItem(meeting_id=meeting_id, **data.model_dump())
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@app.get("/api/action-items")
def list_action_items(status: Optional[str] = None, owner: Optional[str] = None,
                      session: Session = Depends(get_session)):
    """All tasks across ALL meetings. Optional filters: ?status=pending&owner=Rahul"""
    query = select(ActionItem)
    if status:
        query = query.where(ActionItem.status == status)
    if owner:
        query = query.where(ActionItem.owner == owner)
    return session.exec(query).all()


@app.patch("/api/action-items/{item_id}")
def update_action_item(item_id: int, data: ActionItemUpdate, session: Session = Depends(get_session)):
    """Change a task, e.g. mark it done or fix a wrong deadline."""
    item = session.get(ActionItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    changes = data.model_dump(exclude_unset=True)
    item.sqlmodel_update(changes)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item
# ---------- Search (RAG) ----------

@app.get("/api/search")
def search_meetings(q: str, meeting_id: Optional[int] = None, k: int = 5):
    """Meaning-search across all meetings (or one meeting). Example: /api/search?q=budget"""
    return indexer.search(q, k=k, meeting_id=meeting_id)


@app.post("/api/reindex-all")
def reindex_all(session: Session = Depends(get_session)):
    """Index every meeting that already has a transcript (e.g. meetings processed before Step 9)."""
    meetings = session.exec(select(Meeting).where(Meeting.transcript_json.is_not(None))).all()
    chunks_per_meeting = {}
    for m in meetings:
        segments = json.loads(m.transcript_json)
        chunks_per_meeting[m.id] = indexer.index_meeting(m.id, m.title, m.meeting_date, segments)
    return {"indexed_meetings": len(chunks_per_meeting), "chunks_per_meeting": chunks_per_meeting}


# ---------- Ask (RAG answers) ----------

@app.post("/api/ask")
def ask_question(data: AskRequest):
    """Ask a question about your meetings. The answer comes with numbered sources (meeting + time)."""
    if not data.question.strip():
        raise HTTPException(status_code=400, detail="Question is empty")
    try:
        return answerer.ask(data.question, meeting_id=data.meeting_id, k=data.k, mode=data.mode)
    except APIConnectionError:
        # Ollama is off → a clear message instead of a confusing 500 error
        raise HTTPException(
            status_code=503,
            detail="AI engine (Ollama) is not running. Start it with: sudo systemctl start ollama",
        )