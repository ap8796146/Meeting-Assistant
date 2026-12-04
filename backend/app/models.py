from datetime import date, datetime
from typing import Optional
from sqlmodel import SQLModel, Field


# ---------- DATABASE TABLES (table=True) ----------

class Meeting(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    meeting_date: Optional[date] = None
    audio_file: str = ""
    # Where the meeting is in processing:
    # uploaded → transcribing → extracting → done   (or failed)
    status: str = "uploaded"
    transcript_json: Optional[str] = None   # Whisper segments with timestamps (Step 7)
    summary: Optional[str] = None           # filled by Qwen (Step 7)
    error: Optional[str] = None             # if processing fails, we save why
    created_at: datetime = Field(default_factory=datetime.now)


class ActionItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    meeting_id: int = Field(foreign_key="meeting.id", index=True)   # ← links to Meeting
    task: str
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: str = "medium"     # high / medium / low
    status: str = "pending"      # pending / done


class Decision(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    meeting_id: int = Field(foreign_key="meeting.id", index=True)
    text: str


# ---------- INPUT FORMATS FOR THE API (no table=True) ----------

class ActionItemCreate(SQLModel):
    """What the user sends to add a task by hand."""
    task: str
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: str = "medium"


class ActionItemUpdate(SQLModel):
    """What the user sends to change a task. Every field is optional:
    send only what you want to change, e.g. {"status": "done"}."""
    task: Optional[str] = None
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None