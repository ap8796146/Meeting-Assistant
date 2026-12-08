from datetime import date, datetime, timezone
from typing import Literal, Optional
from sqlmodel import SQLModel, Field


# ---------- DATABASE TABLES (table=True) ----------

class Meeting(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    meeting_date: Optional[date] = None
    audio_file: str = ""
    # uploaded → transcribing → extracting → done   (or failed / queued)
    status: str = "uploaded"
    transcript_json: Optional[str] = None
    summary: Optional[str] = None
    error: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ActionItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    meeting_id: int = Field(foreign_key="meeting.id", index=True)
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
    task: str
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: str = "medium"


class ActionItemUpdate(SQLModel):
    task: Optional[str] = None
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None

class AskRequest(SQLModel):
    """What the user sends to /api/ask."""
    question: str
    meeting_id: Optional[int] = None
    k: int = 5
    mode: Literal["auto", "search", "whole"] = "auto"
    k: int = 5                         # how many chunks to look at