import json
import re
import time
from typing import Optional

from openai import OpenAI
from sqlmodel import Session, select

from .. import config
from ..database import engine
from ..models import ActionItem, Decision, Meeting
from . import conversation, indexer, llm_stats
from .transcriber import mmss, segments_to_text

client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=900)

NOT_FOUND = "NOT_FOUND"

# ---------- Prompts ----------

SEARCH_PROMPT = f"""You answer questions about meetings using ONLY the numbered sources given.
Rules:
- Use only facts from the sources. Do not use outside knowledge. Do not guess.
- Reply in the same language and script as the question (for a Hinglish question, write Hinglish in Latin letters, not Devanagari), or in English. Never switch to another script.
- After each fact, cite its source number in square brackets, like [1] or [2].
- Keep the answer short: 1-5 sentences, or a short bullet list.
- The sources come from speech recognition, so some words may be misspelled.
- If the sources do not contain the answer, reply with exactly: {NOT_FOUND}
"""

WHOLE_PROMPT = f"""You answer questions about meetings using ONLY the meeting material given
(transcript, summary, decisions, action items).
Rules:
- Use only this material. Do not use outside knowledge. Do not guess.
- Reply in the same language and script as the question (for a Hinglish question, write Hinglish in Latin letters, not Devanagari), or in English. Never switch to another script.
- For questions about the conclusion, outcome or result: focus on what was agreed, decided
  and planned, and how the meeting ended (look at the END of the transcript). If no decisions
  are listed, the Summary and the end of the transcript are valid sources for the conclusion;
  answer from them. Only reply {NOT_FOUND} if neither says anything about it.
- When you refer to a specific moment, add its timestamp like (05:14).
- When the material has several meetings, name the meeting by its title when you use it, and put
  the title with the timestamp, like (Demo meeting, 05:14).
- Answer with 3-8 short bullet points, or a short paragraph.
- The transcript comes from speech recognition, so some words may be misspelled.
- If the material does not contain the answer, reply with exactly: {NOT_FOUND}
"""

# Questions about the WHOLE meeting (search can't answer these well)
WHOLE_MEETING_KEYWORDS = (
    "summary", "summarize", "summarise", "conclusion", "conclude", "overall", "overview",
    "recap", "key points", "main points", "outcome", "takeaway", "gist", "tl;dr", "what happened",
)

VAGUE_WORDS = {
    "why", "how", "what", "who", "when", "where", "which", "huh", "and", "so", "then", "really",
    "ok", "okay", "yes", "no", "ya", "kyun", "kyu", "kya", "kaise", "kaun", "kab", "kahan",
}
VAGUE_REPLY = 'Why what? Ask a full question, for example: "Why were there connectivity problems?"'

MAX_TRANSCRIPT_CHARS = 40_000   # ~10k tokens → fits meeting-qwen's 16k context with room to answer


def wants_whole_meeting(question: str) -> bool:
    q = question.lower()
    return any(keyword in q for keyword in WHOLE_MEETING_KEYWORDS)


# ---------- Helpers ----------

def _is_vague(question: str) -> bool:
    """A bare 'why?' / 'how' / 'ok' with nothing to search for."""
    words = question.lower().strip().rstrip("?!. ").split()
    return len(words) <= 2 and all(w in VAGUE_WORDS for w in words)


def _result(question, start, *, found, answer, mode, sources=None, scope_title=None):
    return {
        "question": question,
        "found": found,
        "answer": answer,
        "mode": mode,                 # "search" or "whole_meeting"
        "scope_title": scope_title,   # which meeting(s) a whole-meeting answer used
        "sources": sources or [],
        "seconds": round(time.time() - start, 1),
    }


def _chat(system_prompt: str, user_prompt: str) -> str:
    started = time.time()
    response = client.chat.completions.create(
        model=config.LLM_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0,
    )
    kind = "whole_meeting" if system_prompt == WHOLE_PROMPT else "answer"
    llm_stats.record(kind, config.LLM_MODEL, response, started)
    return response.choices[0].message.content.strip()


def meeting_material(
    session: Session,
    meeting: Meeting,
    include_transcript: bool,
    max_transcript_chars: int = MAX_TRANSCRIPT_CHARS,
) -> str:
    """Everything we know about one meeting, as text for Qwen."""
    decisions = session.exec(select(Decision).where(Decision.meeting_id == meeting.id)).all()
    items = session.exec(select(ActionItem).where(ActionItem.meeting_id == meeting.id)).all()

    parts = [f"Meeting: {meeting.title} ({meeting.meeting_date or 'no date'})"]
    if meeting.summary:
        parts.append(f"Summary: {meeting.summary}")
    if decisions:
        parts.append("Decisions:\n" + "\n".join(f"- {d.text}" for d in decisions))
    if items:
        parts.append("Action items:\n" + "\n".join(
            f"- {i.task} (owner: {i.owner or 'unknown'}, deadline: {i.deadline or 'none'})" for i in items
        ))
    if include_transcript and meeting.transcript_json:
        text = segments_to_text(json.loads(meeting.transcript_json))
        if len(text) > max_transcript_chars:
            # Keep the END: conclusions and next steps usually come last
            text = "(beginning omitted because the meeting is very long)\n" + text[-max_transcript_chars:]
        parts.append("Full transcript:\n" + text)
    return "\n\n".join(parts)


# ---------- Mode 1: whole meeting ----------

def ask_whole(question: str, meeting_id: Optional[int], start: float) -> dict:
    with Session(engine) as session:
        if meeting_id:
            meeting = session.get(Meeting, meeting_id)
            if not meeting or meeting.status != "done":
                return _result(question, start, found=False, mode="whole_meeting",
                               answer="This meeting isn't processed yet.")
            material = meeting_material(session, meeting, include_transcript=True)
            scope_title = meeting.title
        else:
            meetings = session.exec(
                select(Meeting).where(Meeting.status == "done").order_by(Meeting.created_at)
            ).all()
            if not meetings:
                return _result(question, start, found=False, mode="whole_meeting",
                               answer="There are no processed meetings yet.")
            # All meetings: full transcripts newest-first while they fit the budget, else summary/decisions/tasks
            remaining = config.MEETING_CONTEXT_CHARS
            with_transcript = set()
            for m in sorted(meetings, key=lambda m: m.created_at, reverse=True):
                size = len(segments_to_text(json.loads(m.transcript_json))) if m.transcript_json else 0
                if 0 < size <= remaining:
                    with_transcript.add(m.id)
                    remaining -= size
            print(f"[answerer] all-meetings: {len(with_transcript)} of {len(meetings)} transcripts included "
                  f"({config.MEETING_CONTEXT_CHARS - remaining} chars)")
            material = "\n\n---\n\n".join(
                meeting_material(session, m, m.id in with_transcript, config.MEETING_CONTEXT_CHARS)
                for m in meetings
            )
            scope_title = "All meetings"

    answer = _chat(WHOLE_PROMPT, f"{material}\n\nQuestion: {question}")
    if NOT_FOUND in answer:
        return _result(question, start, found=False, mode="whole_meeting", scope_title=scope_title,
                       answer="The meeting material doesn't seem to contain the answer to that.")
    return _result(question, start, found=True, mode="whole_meeting", scope_title=scope_title, answer=answer)


# ---------- Mode 2: search (RAG) ----------

def ask_search(question: str, meeting_id: Optional[int], k: int, start: float) -> dict:
    hits = indexer.search(question, k=k, meeting_id=meeting_id)
    sources = [h for h in hits if h["score"] >= config.RAG_MIN_SCORE]
    if not sources:
        return _result(question, start, found=False, mode="search",
                       answer="I couldn't find anything about that in your meetings.")

    context = "\n\n".join(
        f"[{i}] Meeting: {s['title']} ({s['meeting_date'] or 'no date'}), at {mmss(s['start'])}\n{s['text']}"
        for i, s in enumerate(sources, start=1)
    )
    answer = _chat(SEARCH_PROMPT, f"Sources:\n{context}\n\nQuestion: {question}")
    if NOT_FOUND in answer:
        return _result(question, start, found=False, mode="search",
                       answer="Your meetings don't seem to contain the answer to that.")

    cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
    return _result(
        question, start, found=True, mode="search", answer=answer,
        sources=[
            {
                "number": i,
                "meeting_id": s["meeting_id"],
                "title": s["title"],
                "meeting_date": s["meeting_date"],
                "time": mmss(s["start"]),
                "start": s["start"],
                "score": s["score"],
                "cited": i in cited,
                "text": s["text"],
            }
            for i, s in enumerate(sources, start=1)
        ],
    )


# ---------- Entry point ----------

def _route(question: str, meeting_id: Optional[int], k: int, mode: str, start: float) -> dict:
    """Pick whole-meeting or search for a STANDALONE question."""
    if mode == "whole" or (mode == "auto" and wants_whole_meeting(question)):
        return ask_whole(question, meeting_id, start)

    result = ask_search(question, meeting_id, k, start)

    # Search found nothing, but ONE meeting is selected → read that whole meeting instead of giving up
    if not result["found"] and meeting_id is not None and mode == "auto":
        return ask_whole(question, meeting_id, start)
    return result


def ask(
    question: str,
    meeting_id: Optional[int] = None,
    k: int = 5,
    mode: str = "auto",
    history: Optional[list] = None,
) -> dict:
    """mode: 'auto' | 'whole' | 'search'. history: previous ChatTurns (for follow-up questions)."""
    start = time.time()

    # 1. Follow-up → standalone question ("why?" → "Why were there connectivity problems …?")
    standalone = conversation.make_standalone(question, history or [])

    # 2. Too vague to search → ask for a full question (no search, no AI call)
    if _is_vague(standalone):
        result = _result(standalone, start, found=False, mode="search", answer=VAGUE_REPLY)
    else:
        result = _route(standalone, meeting_id, k, mode, start)

    # 3. Tell the UI what we understood
    result["question"] = question
    result["rewritten_question"] = standalone if standalone != question else None
    result["seconds"] = round(time.time() - start, 1)   # includes the rewrite time
    return result
