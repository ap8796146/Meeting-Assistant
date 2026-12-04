import shutil
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from . import config
from .database import create_db_and_tables, get_session
from .models import ActionItem, ActionItemCreate, ActionItemUpdate, Decision, Meeting

ALLOWED_EXTENSIONS = {".mp3", ".m4a", ".wav", ".ogg", ".webm", ".mp4"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs once when the server starts
    create_db_and_tables()
    yield


app = FastAPI(title="Offline Meeting Assistant", lifespan=lifespan)


# ---------- Health check ----------

@app.get("/api/health")
def health():
    """Quick check that the server is alive and which AI model it's set to use."""
    return {"status": "ok", "llm_model": config.LLM_MODEL}


# ---------- Meetings ----------

@app.post("/api/meetings")
def upload_meeting(
    title: str = Form(...),
    meeting_date: Optional[date] = Form(None),
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    """Upload a recording: save the file + create a meeting row."""
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    # 1. Create the row first, so the database gives us an id
    meeting = Meeting(title=title, meeting_date=meeting_date)
    session.add(meeting)
    session.commit()
    session.refresh(meeting)          # now meeting.id has a value

    # 2. Save the file with a safe name, e.g. meeting_1.m4a
    save_path = config.UPLOAD_DIR / f"meeting_{meeting.id}{ext}"
    with save_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    # 3. Remember the file name in the row
    meeting.audio_file = save_path.name
    session.add(meeting)
    session.commit()
    session.refresh(meeting)
    return meeting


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

    changes = data.model_dump(exclude_unset=True)   # only the fields the user actually sent
    item.sqlmodel_update(changes)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item