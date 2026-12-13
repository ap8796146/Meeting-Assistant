from openai import APIConnectionError
import shutil
import json
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Optional

import httpx
from fastapi.responses import FileResponse
from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from . import config
from .database import create_db_and_tables, get_session
from .models import (
    ActionItem, ActionItemCreate, ActionItemUpdate, AskRequest,
    Decision, DocApplyRequest, DocAskRequest, Meeting,
)
from .services import answerer, doc_assistant, doc_parsers, doc_store, indexer, llm_stats, pipeline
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


# ---------- Model dashboard ----------

@app.get("/api/model")
def model_info():
    """Model configuration: app settings, Whisper, and what Ollama reports about the models."""
    return llm_stats.model_info()


@app.get("/api/model/stats")
def model_stats():
    """Token counts and timings of the recent AI calls (kept in memory since the last restart)."""
    return llm_stats.stats()


@app.post("/api/model/benchmark")
def model_benchmark():
    """Short speed test with exact timings from Ollama (tokens per second)."""
    try:
        return llm_stats.benchmark()
    except httpx.HTTPError:
        raise HTTPException(
            status_code=503,
            detail="AI engine (Ollama) is not running. Start it with: sudo systemctl start ollama",
        )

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


@app.delete("/api/meetings/{meeting_id}")
def delete_meeting(meeting_id: int, session: Session = Depends(get_session)):
    """Delete a meeting for good: its search chunks, tasks, decisions, the meeting itself and its audio file."""
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if pipeline.processing_meeting_id == meeting_id:
        raise HTTPException(
            status_code=409,
            detail="This meeting is being processed right now. Wait until it finishes, then delete it.",
        )

    # Search chunks first: if anything fails later, search never points at a deleted meeting
    indexer.remove_meeting(meeting_id)
    for model in (ActionItem, Decision):
        for row in session.exec(select(model).where(model.meeting_id == meeting_id)).all():
            session.delete(row)
    audio_file = meeting.audio_file
    session.delete(meeting)
    session.commit()

    if audio_file:
        (config.UPLOAD_DIR / Path(audio_file).name).unlink(missing_ok=True)
    return {"deleted": True, "meeting_id": meeting_id}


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
        return answerer.ask(
            data.question,
            meeting_id=data.meeting_id,
            k=data.k,
            mode=data.mode,
            history=data.history,
        )
    except APIConnectionError:
        # Ollama is off → a clear message instead of a confusing 500 error
        raise HTTPException(
            status_code=503,
            detail="AI engine (Ollama) is not running. Start it with: sudo systemctl start ollama",
        )


# ---------- Documents attached in the chat (temporary, per chat) ----------

OLLAMA_DOWN = "AI engine (Ollama) is not running. Start it with: sudo systemctl start ollama"
DOC_GONE = "The document was removed or expired. Attach it again."


@app.post("/api/documents")
def upload_document(file: UploadFile = File(...)):
    """Attach a document to the chat: save it temporarily and split it into blocks."""
    kind = doc_parsers.kind_for(file.filename or "")
    if not kind:
        supported = ", ".join(doc_parsers.SUPPORTED)
        raise HTTPException(status_code=400, detail=f"Unsupported file type. Supported: {supported}")

    data = file.file.read(config.DOC_MAX_BYTES + 1)
    if len(data) > config.DOC_MAX_BYTES:
        raise HTTPException(status_code=413, detail=f"File is larger than {config.DOC_MAX_BYTES // (1024 * 1024)} MB.")

    doc_store.cleanup_old()
    doc_id, path = doc_store.create(file.filename or "document", data)
    try:
        blocks = doc_parsers.parse(path, kind)
    except Exception as e:
        doc_store.delete(doc_id)
        raise HTTPException(status_code=400, detail=f"Could not read the document: {e}")
    if not blocks:
        doc_store.delete(doc_id)
        raise HTTPException(status_code=400, detail="No text found in this document.")

    meta = {
        "doc_id": doc_id,
        "filename": file.filename,
        "kind": kind,
        "output_format": doc_parsers.OUTPUT_EXT[kind],
        "blocks": blocks,
    }
    doc_store.save_json(doc_id, "doc.json", meta)
    return {
        "doc_id": doc_id,
        "filename": file.filename,
        "kind": kind,
        "output_format": meta["output_format"],
        "block_count": len(blocks),
        "chars": sum(len(b["text"]) for b in blocks),
    }


@app.post("/api/documents/{doc_id}/ask")
def ask_document(doc_id: str, data: DocAskRequest):
    """Question about the document (answer) or instruction to change it (suggested edits)."""
    if not data.question.strip():
        raise HTTPException(status_code=400, detail="Question is empty")
    try:
        return doc_assistant.ask_document(doc_id, data.question, data.meeting_id, data.action, data.history)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=DOC_GONE)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except APIConnectionError:
        raise HTTPException(status_code=503, detail=OLLAMA_DOWN)


@app.post("/api/documents/{doc_id}/apply")
def apply_document_changes(doc_id: str, data: DocApplyRequest):
    """Write the selected suggested changes into a copy of the file."""
    try:
        return doc_assistant.apply_changes(doc_id, data.change_ids)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=DOC_GONE)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/documents/{doc_id}/download/{filename}")
def download_document(doc_id: str, filename: str):
    try:
        path = doc_store.output_file(doc_id, filename)
    except (ValueError, FileNotFoundError):
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(path, filename=filename)


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    """Forget the document (✕ on the chip, or New chat)."""
    doc_store.delete(doc_id)
    return {"deleted": True}
