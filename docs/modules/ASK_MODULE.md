# ASK module

Ask questions about meetings (search or whole-meeting mode, follow-up memory). Index entry:
`.claude/rules/05-MODULE_GUIDE.md`. Rules: `.claude/rules/04-BUSINESS_RULES.md` §6.

> Created 2026-12-12 with the Ask fixes (all-meetings conclusion, vague questions, Hinglish, case-only
> rewrite). Covers only what was read or changed in that task; the rest is **Needs confirmation**.
> **Provisional** until a reviewer / flow-verifier confirms it. Runtime behaviour not yet verified.

## Purpose
Answer a question from the user's meetings, with citations (search) or from whole-meeting material.

## Features & user flows
Auto / Whole / Search modes, "Search in" one meeting or all, follow-ups rewritten to standalone questions.

## Screens & navigation
`pages/AskPage.tsx`, `components/ask/*` (`AssistantMessage.tsx` renders `found: false` as a muted bubble).

## Entry points
`POST /api/ask` in `backend/app/main.py` (only caller of `answerer.ask`); frontend `hooks/useAsk.ts`.

## Architecture & folder structure
`backend/app/services/answerer.py` (prompts, routing, `meeting_material`, `ask`),
`backend/app/services/conversation.py` (`make_standalone`, `_norm`).

## State management
History lives in the browser only. **Needs confirmation** for frontend details.

## API dependencies & request/response contracts
Response: `question, rewritten_question, found, answer, mode ("search"|"whole_meeting"), scope_title,
sources, seconds`. Unchanged by this task. Read from `answerer.py` `_result`.

## AI behaviour
- `ask()` order: `make_standalone` → `_is_vague` → `_route` (read from `answerer.py`).
- `_is_vague`: deterministic, ≤ 2 words all in `VAGUE_WORDS` → fixed `VAGUE_REPLY`, `found:false`,
  `mode:"search"`, no search, no answer-model call.
- All-meetings whole mode: newest-first, a full transcript is included only if it fits the remaining
  `config.MEETING_CONTEXT_CHARS` (16,000); others get summary/decisions/tasks only. Logs
  `[answerer] all-meetings: N of M transcripts included (X chars)`. Single meeting: last 40,000 chars.
- `SEARCH_PROMPT` and `WHOLE_PROMPT` carry a language/script rule (Hinglish in Latin letters or English);
  `WHOLE_PROMPT` accepts summary + transcript end for conclusion questions and names the meeting title
  with timestamps. `NOT_FOUND` stays English.
- `llm_stats` kinds unchanged: `rewrite`, `answer`, `whole_meeting` (`_chat` detects `system_prompt == WHOLE_PROMPT`).

## Business rules
See `04` §6.

## Validation rules
None added.

## Privacy & data storage
No new storage. Local Ollama only.

## UI states & styling conventions
No frontend change.

## Shared dependencies
`conversation.make_standalone` is also used by `doc_assistant.ask_document`: the case-only normalisation
applies there too (its `!= question` compare then yields `None`). `meeting_material` is shared with
`doc_assistant.py`; signature unchanged. `llm_stats.py` imports `MAX_TRANSCRIPT_CHARS`.

## Cross-module dependencies
documents (shared helpers above), meetings (transcripts, `status == "done"`).

## Known gotchas & technical decisions
- Vague words are a fixed list; a vague no-history question is never searched.
- Transcript budget reuses `MEETING_CONTEXT_CHARS`; no new constant.

## Known limitations & pending functionality
Speaker names for "who" questions, `(mm:ss)` times, citation badge placement: out of scope.

## Testing & verification
Mocked check of `_is_vague` and `_norm` in the venv (2026-12-12). Model-dependent behaviour: **Needs
confirmation** (flow-verifier). Checklist: `frontend/VERIFY.md` W6c-W6f.

## Representative files
`backend/app/services/answerer.py`, `backend/app/services/conversation.py`.
