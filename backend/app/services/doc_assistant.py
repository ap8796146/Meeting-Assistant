import re
import time
from typing import Literal, Optional

import numpy as np
from openai import OpenAI
from pydantic import BaseModel, ValidationError
from sqlmodel import Session

from .. import config
from ..database import engine
from ..models import ChatTurn, Meeting
from . import conversation, doc_store, doc_writers, llm_stats
from .answerer import NOT_FOUND, meeting_material

client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=900)

EDIT_WORDS = re.compile(
    r"\b(update|edit|change|modify|rewrite|revise|add|insert|remove|delete|fix|correct|incorporate|apply|replace)\b",
    re.IGNORECASE,
)

ANSWER_PROMPT = f"""You answer questions using a DOCUMENT and, if given, a MEETING.
The document is given as blocks like [B12] text (spreadsheet rows show cells separated by " | ").
The meeting comes from speech recognition, so some words may be misspelled.
Rules:
- Use only the document and the meeting. Do not use outside knowledge. Do not guess.
- Cite document blocks like [B12] and meeting moments like (05:14).
- For comparisons, use these headings when they apply: Matches, Only in the meeting, Only in the document, Conflicts.
- Be clear and short; bullet points are fine.
- If the material does not contain the answer, reply with exactly: {NOT_FOUND}
"""

EDIT_PROMPT = """You edit a DOCUMENT following the user's INSTRUCTION, using facts from the MEETING when one is given.
The document is given as numbered blocks like [B12] text (spreadsheet rows show cells separated by " | ").
Return ONLY a JSON object:
{"summary": "1-2 sentences describing what you changed and why",
 "changes": [{"op": "replace" or "insert_after" or "delete",
              "block": "B12",
              "new_text": "the COMPLETE new text of the block (empty for delete)",
              "reason": "short reason; cite the meeting moment like (05:14) when possible"}]}
Rules:
- Only make changes the instruction asks for and the meeting or document supports. Never invent facts, names or dates.
- "replace" must contain the complete new text of that block, not only the changed words.
- Use "insert_after" to add new paragraphs, list items or spreadsheet rows after the most related block.
- Keep the document's language, tone and format: keep "- " bullets, "#" headings, numbering, and " | " between cells.
- Do not touch blocks that need no change.
- If nothing should change, return an empty "changes" list and explain why in "summary".
"""


class _Change(BaseModel):
    op: Literal["replace", "insert_after", "delete"]
    block: str
    new_text: str = ""
    reason: str = ""


class _EditResult(BaseModel):
    summary: str = ""
    changes: list[_Change]


def wants_edit(question: str) -> bool:
    return bool(EDIT_WORDS.search(question))


# ---------- Building the prompt ----------

def _format_blocks(blocks: list[dict]) -> str:
    lines = []
    for block in blocks:
        label = f" ({block['label']})" if block.get("label") else ""
        lines.append(f"[{block['id']}]{label} {block['text']}")
    return "\n".join(lines)


def _meeting(meeting_id: Optional[int]) -> tuple[Optional[str], Optional[str]]:
    if meeting_id is None:
        return None, None
    with Session(engine) as session:
        meeting = session.get(Meeting, meeting_id)
        if not meeting:
            raise ValueError("Meeting not found.")
        if meeting.status != "done":
            raise ValueError("The selected meeting isn't processed yet.")
        text = meeting_material(
            session, meeting, include_transcript=True, max_transcript_chars=config.MEETING_CONTEXT_CHARS
        )
        return meeting.title, text


def _material(doc_name: str, blocks: list[dict], meeting_title, meeting_text, note: str = "") -> str:
    parts = [f"DOCUMENT: {doc_name}{note}\n{_format_blocks(blocks)}"]
    if meeting_text:
        parts.append(f"MEETING: {meeting_title}\n{meeting_text}")
    else:
        parts.append("MEETING: (none selected — use the document and the instruction only)")
    return "\n\n=====\n\n".join(parts)


def _chat(system_prompt: str, user_prompt: str, json_mode: bool = False) -> str:
    extra = {"response_format": {"type": "json_object"}} if json_mode else {}
    started = time.time()
    response = client.chat.completions.create(
        model=config.LLM_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0,
        **extra,
    )
    llm_stats.record("document_edit" if json_mode else "document_answer", config.LLM_MODEL, response, started)
    return (response.choices[0].message.content or "").strip()


# ---------- Long documents: pick the most related blocks (for answers) ----------

def _embed(texts: list[str]) -> np.ndarray:
    vectors = []
    for i in range(0, len(texts), 64):
        response = client.embeddings.create(model=config.EMBED_MODEL, input=texts[i:i + 64])
        vectors.extend(d.embedding for d in response.data)
    return np.array(vectors, dtype=np.float32)


def _normalize(v: np.ndarray) -> np.ndarray:
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def _relevant_blocks(doc_id: str, blocks: list[dict], question: str) -> tuple[list[dict], bool]:
    if sum(len(b["text"]) for b in blocks) <= config.DOC_DIRECT_CHARS:
        return blocks, False

    cache = doc_store.folder(doc_id) / "vectors.npy"
    if cache.exists():
        vectors = np.load(cache)
    else:
        vectors = _embed(["search_document: " + b["text"] for b in blocks])
        np.save(cache, vectors)

    query = _embed(["search_query: " + question])[0]
    scores = _normalize(vectors) @ _normalize(query)

    picked, used = [], 0
    for index in np.argsort(scores)[::-1]:
        size = len(blocks[int(index)]["text"])
        if used + size > config.DOC_DIRECT_CHARS:
            continue
        picked.append(int(index))
        used += size
    return [blocks[i] for i in sorted(picked)], True     # keep document order


# ---------- Answer ----------

def _answer(doc_id, meta, question, meeting_title, meeting_text) -> dict:
    blocks, partial = _relevant_blocks(doc_id, meta["blocks"], question)
    note = " (only the parts most related to the question are shown)" if partial else ""
    prompt = f"{_material(meta['filename'], blocks, meeting_title, meeting_text, note)}\n\nQUESTION: {question}"
    answer = _chat(ANSWER_PROMPT, prompt)
    if NOT_FOUND in answer:
        return {"type": "answer", "found": False,
                "answer": "The document and the meeting don't seem to contain the answer to that."}
    return {"type": "answer", "found": True, "answer": answer}


# ---------- Suggest edits ----------

def _sections(blocks: list[dict]):
    section, size = [], 0
    for block in blocks:
        if section and size + len(block["text"]) > config.DOC_SECTION_CHARS:
            yield section
            section, size = [], 0
        section.append(block)
        size += len(block["text"])
    if section:
        yield section


def _edit_section(meta, blocks, instruction, meeting_title, meeting_text, index, total):
    note = f" (part {index} of {total})" if total > 1 else ""
    prompt = f"{_material(meta['filename'], blocks, meeting_title, meeting_text, note)}\n\nINSTRUCTION: {instruction}"
    valid_ids = {b["id"] for b in blocks}
    for _ in range(2):                         # one retry if the JSON is invalid
        try:
            parsed = _EditResult.model_validate_json(_chat(EDIT_PROMPT, prompt, json_mode=True))
            return parsed.summary.strip(), [c for c in parsed.changes if c.block in valid_ids]
        except ValidationError:
            continue
    raise ValueError("The AI returned invalid edit suggestions twice. Try a simpler instruction.")


def _edit(doc_id, meta, instruction, meeting_title, meeting_text) -> dict:
    by_id = {b["id"]: b for b in meta["blocks"]}
    sections = list(_sections(meta["blocks"]))
    summaries, changes = [], []

    for index, section in enumerate(sections, start=1):
        summary, found = _edit_section(meta, section, instruction, meeting_title, meeting_text, index, len(sections))
        if summary:
            summaries.append(summary)
        for change in found:
            old = by_id[change.block]["text"]
            new = change.new_text.strip()
            if change.op in ("replace", "insert_after") and not new:
                continue                          # nothing to write
            if change.op == "replace" and new == old:
                continue                          # not really a change
            changes.append({
                "id": f"c{len(changes) + 1}",
                "op": change.op,
                "block": change.block,
                "old_text": old,
                "new_text": "" if change.op == "delete" else new,
                "reason": change.reason.strip(),
            })

    doc_store.save_json(doc_id, "changes.json", {"changes": changes})
    summary = " ".join(summaries) or ("No changes are needed." if not changes else "Suggested changes:")
    return {"type": "edits", "summary": summary, "changes": changes, "sections": len(sections)}


# ---------- Public functions (used by main.py) ----------

def ask_document(
    doc_id: str,
    question: str,
    meeting_id: Optional[int],
    action: str,
    history: list[ChatTurn],
) -> dict:
    start = time.time()
    meta = doc_store.load_json(doc_id, "doc.json")
    standalone = conversation.make_standalone(question, history)
    meeting_title, meeting_text = _meeting(meeting_id)

    if action == "edit" or (action == "auto" and wants_edit(standalone)):
        result = _edit(doc_id, meta, standalone, meeting_title, meeting_text)
    else:
        result = _answer(doc_id, meta, standalone, meeting_title, meeting_text)

    result.update({
        "doc_id": doc_id,
        "question": question,
        "rewritten_question": standalone if standalone != question else None,
        "document": meta["filename"],
        "meeting_title": meeting_title,
        "seconds": round(time.time() - start, 1),
    })
    return result


def apply_changes(doc_id: str, change_ids: list[str]) -> dict:
    meta = doc_store.load_json(doc_id, "doc.json")
    try:
        all_changes = doc_store.load_json(doc_id, "changes.json")["changes"]
    except FileNotFoundError:
        raise ValueError("There are no suggested changes yet. Ask for edits first.")

    wanted = set(change_ids)
    selected = [c for c in all_changes if c["id"] in wanted]
    if not selected:
        raise ValueError("No changes selected.")

    out_dir = doc_store.folder(doc_id) / "out"
    out_dir.mkdir(exist_ok=True)
    path = doc_writers.write_output(meta, doc_store.original_path(doc_id), selected, out_dir)
    return {
        "filename": path.name,
        "download_url": f"/api/documents/{doc_id}/download/{path.name}",
        "applied": len(selected),
    }
