import json
import threading
import time
import traceback

from sqlmodel import Session, select

from .. import config
from ..database import engine
from ..models import ActionItem, Decision, Meeting
from . import extractor,indexer, transcriber

# Only ONE meeting is processed at a time (the CPU can't do several AI jobs well)
_pipeline_lock = threading.Lock()
processing_meeting_id = None   # the meeting the pipeline is working on right now (None = idle)


def _set_status(session, meeting, status, error=None):
    """Update the status and save immediately, so the API shows progress."""
    meeting.status = status
    meeting.error = error
    session.add(meeting)
    session.commit()
    session.refresh(meeting)
    print(f"[pipeline] meeting {meeting.id}: {status}")


def process_meeting(meeting_id: int):
    """Run the pipeline for one meeting (one meeting at a time)."""
    global processing_meeting_id
    with _pipeline_lock:
        processing_meeting_id = meeting_id
        try:
            _process(meeting_id)
        finally:
            processing_meeting_id = None


def _process(meeting_id: int):
    """Full pipeline: audio → transcript → AI extraction → database."""
    with Session(engine) as session:          # our own session (the request's session is already closed)
        meeting = session.get(Meeting, meeting_id)
        if not meeting:
            return

        try:
            # ---- 1. Transcribe (skip if we already have a transcript, e.g. when reprocessing) ----
            if not meeting.transcript_json:
                _set_status(session, meeting, "transcribing")
                start = time.time()
                audio_path = str(config.UPLOAD_DIR / meeting.audio_file)
                segments = transcriber.transcribe(audio_path)
                meeting.transcript_json = json.dumps(segments, ensure_ascii=False)
                session.add(meeting)
                session.commit()
                print(f"[pipeline] transcribed {len(segments)} segments in {time.time() - start:.0f}s")

            segments = json.loads(meeting.transcript_json)
            if not segments:
                raise ValueError("No speech found in the recording.")

            # ---- 2. Extract with the AI ----
            _set_status(session, meeting, "extracting")
            start = time.time()
            result = extractor.extract(transcriber.segments_to_text(segments), meeting.meeting_date)
            print(f"[pipeline] extracted {len(result.action_items)} action items in {time.time() - start:.0f}s")

            # ---- 3. Save (remove old results first, in case this is a reprocess) ----
            for old in session.exec(select(ActionItem).where(ActionItem.meeting_id == meeting_id)).all():
                session.delete(old)
            for old in session.exec(select(Decision).where(Decision.meeting_id == meeting_id)).all():
                session.delete(old)

            meeting.summary = result.summary
            for item in result.action_items:
                session.add(ActionItem(meeting_id=meeting_id, **item.model_dump()))
            for text in result.decisions:
                session.add(Decision(meeting_id=meeting_id, text=text))

                            # ---- 4. Index for search (RAG) ----
            _set_status(session, meeting, "indexing")   # this commit saves the AI results above
            start = time.time()
            n_chunks = indexer.index_meeting(meeting.id, meeting.title, meeting.meeting_date, segments)
            print(f"[pipeline] indexed {n_chunks} chunks in {time.time() - start:.0f}s")

            _set_status(session, meeting, "done")

        except Exception as e:
            traceback.print_exc()                      # full error in the terminal, for you
            session.rollback()                         # cancel any half-finished save
            meeting = session.get(Meeting, meeting_id)
            _set_status(session, meeting, "failed", error=f"{type(e).__name__}: {e}")