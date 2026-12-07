import re
import time
from typing import Optional

from openai import OpenAI

from .. import config
from . import indexer
from .transcriber import mmss

client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=600)

NOT_FOUND = "NOT_FOUND"

SYSTEM_PROMPT = f"""You answer questions about meetings using ONLY the numbered sources given.
Rules:
- Use only facts from the sources. Do not use outside knowledge. Do not guess.
- After each fact, cite its source number in square brackets, like [1] or [2].
- Keep the answer short: 1-5 sentences, or a short bullet list.
- The sources come from speech recognition, so some words may be misspelled.
- If the sources do not contain the answer, reply with exactly: {NOT_FOUND}
"""


def _not_found(question, message, start):
    return {
        "question": question,
        "found": False,
        "answer": message,
        "sources": [],
        "seconds": round(time.time() - start, 1),
    }


def ask(question: str, meeting_id: Optional[int] = None, k: int = 5) -> dict:
    """Question → search → Qwen answer with numbered sources."""
    start = time.time()

    # ---- 1. Retrieve: find the closest chunks ----
    hits = indexer.search(question, k=k, meeting_id=meeting_id)

    # ---- 2. Safety layer 1: drop weak matches ----
    sources = [h for h in hits if h["score"] >= config.RAG_MIN_SCORE]
    if not sources:
        return _not_found(question, "I couldn't find anything about that in your meetings.", start)

    # ---- 3. Build the "open book" for Qwen, with numbers ----
    context = "\n\n".join(
        f"[{i}] Meeting: {s['title']} ({s['meeting_date'] or 'no date'}), at {mmss(s['start'])}\n{s['text']}"
        for i, s in enumerate(sources, start=1)
    )

    # ---- 4. Generate: Qwen writes the answer ----
    response = client.chat.completions.create(
        model=config.LLM_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"Sources:\n{context}\n\nQuestion: {question}"},
        ],
        temperature=0,
    )
    answer = response.choices[0].message.content.strip()

    # ---- 5. Safety layer 2: Qwen says the sources don't answer it ----
    if NOT_FOUND in answer:
        return _not_found(question, "Your meetings don't seem to contain the answer to that.", start)

    # ---- 6. Which source numbers did Qwen actually cite? ----
    cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}

    return {
        "question": question,
        "found": True,
        "answer": answer,
        "sources": [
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
        "seconds": round(time.time() - start, 1),
    }