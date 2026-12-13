# 04 — Business rules (Meeting Assistant)

The code is the final truth; this file records the behaviour that must not change by accident.

## §1 Privacy and offline (global)

1. Everything runs on this machine. No recording, transcript, document or answer leaves it.
2. `data/` is private and never committed (`.gitignore` has `data/`). Old GitHub history still contains
   `data/app.db` — rewriting it (`git filter-repo` + force push) is a **developer decision**; never do it
   unasked.
3. Answers come **only** from the user's meetings/documents — prompts forbid outside knowledge and use the
   `NOT_FOUND` sentinel.

## §2 Meeting lifecycle

`uploaded → transcribing → extracting → indexing → done`, or `failed` (with `error`), `queued` on
reprocess (`backend/app/services/pipeline.py`, statuses also in `frontend/src/constants/status.ts`).
- Upload accepts `.mp3 .m4a .wav .ogg .webm .mp4` (`ALLOWED_EXTENSIONS` in `main.py`); the file is saved
  as `data/uploads/meeting_<id><ext>` and processed **after** the response (BackgroundTasks).
- **One meeting at a time** (`_pipeline_lock`).
- Reprocess reuses the saved transcript unless `retranscribe=true`; old action items and decisions of that
  meeting are deleted first, then re-extracted.
- No speech → `failed` with "No speech found in the recording."
- **Delete** (`DELETE /api/meetings/{id}`, red *Delete* → *Delete for good* in the meeting header) is
  permanent: search chunks, action items, decisions, the meeting row and `data/uploads/<audio_file>`.
  **409** while the pipeline is processing that exact meeting (`pipeline.processing_meeting_id`); a
  meeting stuck in a processing status after a backend restart *can* be deleted. SQLite **reuses ids**
  after a delete, so the delete must leave nothing behind for the next meeting with that id.

## §3 Extraction (summary, decisions, action items)

`extractor.py`: summary 2–4 sentences; decisions = agreed only; action items = someone agreed/was asked;
`owner` as spoken or null (never invented); `deadline` = finish date as `YYYY-MM-DD` resolved against the
meeting date, else null; priority `high | medium | low` (unknown → `medium`). Invalid JSON → retried
(2 retries).

## §4 Tasks (action items)

Status `pending | done`, priority `high | medium | low`. Manual tasks can be added to a meeting.
PATCH changes only the fields sent (`exclude_unset`). Filtering/sorting happens in the browser.

## §5 Search index

Chunks of ~120 words with 2-segment overlap; ids `meeting<id>-chunk<i>`; re-indexing a meeting deletes its
chunks first. `score = round(1 − cosine distance, 3)`. `indexed_chunks: 0` while meetings exist means the
index is empty/out of date → `POST /api/reindex-all`.

## §6 Ask (meeting questions)

Order of operations (`answerer.ask`):
1. **Follow-up rewrite** (`conversation.make_standalone`): only when there is history **and** the question
   has ≤ 15 words; last `CHAT_HISTORY_TURNS` (6) messages, each cut to 600 chars. Result shown as
   "Understood as: …" (`rewritten_question`). A rewrite that only changes case, spacing or trailing
   `?!.` is discarded (original kept → no "Understood as").
1b. **Vague check** (`answerer._is_vague`, no AI call): the standalone question is ≤ 2 words, all from
   `VAGUE_WORDS` (why, how, what, who, ok, kya, kyun …) → fixed reply "Why what? Ask a full question…",
   `found: false`, `mode: "search"`, no search. Meeting Ask only (not document chat).
2. **Routing** (`_route`): `mode="whole"`, or `auto` + a keyword (`summary, summarize, conclusion,
   overview, recap, key points, outcome, takeaway, gist, tl;dr, what happened, …`) → **whole meeting**;
   otherwise **search**.
3. **Search**: top-k chunks (frontend sends `ASK_TOP_K = 3`), keep `score ≥ RAG_MIN_SCORE` (0.50); none →
   not found (fast). Answer must cite `[n]`; `NOT_FOUND` → "Your meetings don't seem to contain…".
4. **Fallback**: `auto` + one meeting selected + search found nothing → whole meeting.
5. **Whole meeting**: one meeting → summary + decisions + tasks + full transcript (keep the **last**
   40,000 chars); all meetings → every meeting's summary/decisions/tasks, plus full transcripts newest-first while
   their total fits `MEETING_CONTEXT_CHARS` (16,000); a transcript that doesn't fit is skipped (never
   cut mid-meeting). `sources: []`. Both prompts: reply in the question's language/script (no Devanagari
   for Hinglish) or English; `NOT_FOUND` stays English. WHOLE_PROMPT lets summary + transcript end
   answer conclusion questions when no decisions exist.

Response fields: `question, rewritten_question, found, answer, mode ("search"|"whole_meeting"),
scope_title, sources, seconds`. History lives only in the browser; **New chat** forgets it.

## §7 Documents attached in the chat

- Formats: PDF, DOCX, XLSX, CSV, TXT, MD; max **20 MB**; old `.doc/.xls`, `.pptx`, images and scanned
  PDFs are rejected with a clear 400.
- Stored temporarily in `data/tmp_docs/<doc_id>/`; deleted on ✕, on New chat, and after
  `DOC_TTL_HOURS` (24) by `cleanup_old()` on the next upload. One document per chat.
- Split into blocks `B1…` (paragraph / heading / list / table row / sheet row). `.md/.txt` split at
  **blank lines only** (a heading plus its bullets is one block).
- Related to **one** meeting (the "Search in" selection); with All meetings the document is used alone
  and the UI shows a tip.
- `auto` picks **edit** when the instruction has an edit verb (update, add, change, remove, fix, …).
- Edits are **suggestions**: Pydantic-validated ops `replace | insert_after | delete` on existing block
  ids; unknown ids dropped; the user ticks which to apply; **the original file is never modified** —
  output is `<name>_updated.<ext>` (PDF → `.docx`).
- Answers on documents > 20,000 chars use only the most related blocks; edits run in sections of
  12,000 chars.

## §8 Model dashboard

Recent AI calls are kept **in memory** (last 200) and reset on backend restart. The speed test uses a
unique prompt each run (Ollama's prompt cache would otherwise inflate the reading speed ~10×).

## §9 Database schema (⚠ no migrations)

`database.py` creates tables with SQLModel `create_all`, which **never alters an existing table**. Adding
or renaming a column on `Meeting`, `ActionItem` or `Decision` breaks every existing `data/app.db`.
Any table change needs an explicit migration plan agreed with the developer (and a backup of `data/`).

## §10 High-risk areas

Approach in the smallest increment, full agent pipeline, executor never below Sonnet:
- `backend/app/services/answerer.py` + `conversation.py` (every Ask answer goes through them)
- `backend/app/services/pipeline.py`, `extractor.py`, `transcriber.py` (writes meeting data)
- `backend/app/models.py` **table classes** and `database.py` (§9)
- `backend/app/services/doc_store.py` / `doc_writers.py` (file paths from user input, writes files)
- `backend/app/config.py`, `backend/app/main.py` error mapping
- `frontend/src/services/http.ts`, `services/api.ts`, `types/api.ts` (every screen depends on them)
- `docker-compose.yml`, Dockerfiles, `frontend/nginx.conf`, `frontend/scripts/dev.sh`
- anything touching `data/`, `.gitignore`, git history, or the pinned Ollama version
