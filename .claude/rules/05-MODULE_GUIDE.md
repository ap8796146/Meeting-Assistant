# 05 — Module guide (Meeting Assistant)

The **index**. Each module's depth lives in `docs/modules/<MODULE>_MODULE.md` (created by `executor`
the first time the module is touched — see `CLAUDE.md` → *Per-module `<MODULE>_MODULE.md`*). A module
here spans backend **and** frontend, so its doc lives in `docs/modules/`, not next to one side's code.

## Module index

| Module | Doc | Backend | Frontend | Notes |
|---|---|---|---|---|
| **meetings** — upload, pipeline, detail, transcript, delete | [`docs/modules/MEETINGS_MODULE.md`](../../docs/modules/MEETINGS_MODULE.md) | `main.py` `/api/meetings*`; `services/pipeline.py`, `transcriber.py`, `extractor.py`, `indexer.py` (index side) | `pages/MeetingsPage.tsx`, `components/meetings/*`, `hooks/useMeetings.ts`, `useMeetingDetail.ts`, `constants/status.ts`, `utils/transcript.ts` | Polls only while a meeting is processing. High-risk backend (`04` §10). |
| **tasks** — action items | `docs/modules/TASKS_MODULE.md` (not yet created) | `main.py` `/api/action-items*`, `/api/meetings/{id}/action-items` | `pages/TasksPage.tsx`, `components/tasks/*`, `hooks/useActionItems.ts`, `useTaskMutations.ts`, `utils/tasks.ts`, `constants/priority.ts`, `constants/tasks.ts`, `types/tasks.ts` | Optimistic updates; filtering in the browser. |
| **ask** — RAG search, whole-meeting mode, follow-up memory | `docs/modules/ASK_MODULE.md` | `main.py` `/api/ask`, `/api/search`, `/api/reindex-all`; `services/answerer.py`, `conversation.py`, `indexer.py` (search side) | `pages/AskPage.tsx`, `components/ask/*` (answer/source/chat parts), `hooks/useAsk.ts`, `utils/citations.ts`, `utils/chat.ts`, `constants/ask.ts`, `types/chat.ts` | Specs: whole-meeting mode, memory Part A. Rules in `04` §6. |
| **documents** — attach a document in the chat | `docs/modules/DOCUMENTS_MODULE.md` (not yet created) | `main.py` `/api/documents*`; `services/doc_store.py`, `doc_parsers.py`, `doc_writers.py`, `doc_assistant.py` | `components/ask/DocumentChip.tsx`, `DocContextBadge.tsx`, `DocAnswerBlock.tsx`, `DocEditsBlock.tsx`, `ChangeCard.tsx`; `hooks/useChatDocument.ts`; `constants/documents.ts`; `types/documents.ts` | Spec: document-chat. Rules in `04` §7. Shares `AskPage`/`useAsk` with **ask**. |
| **model** — Model dashboard | `docs/modules/MODEL_MODULE.md` (not yet created) | `main.py` `/api/model*`; `services/llm_stats.py` (+ `record()` calls in every AI service) | `pages/ModelPage.tsx`, `components/model/*`, `hooks/useModelDashboard.ts`, `constants/model.ts`, `types/model.ts` | Stats in memory only. |
| **shell & infrastructure** | `docs/modules/SHELL_MODULE.md` (not yet created) | `config.py`, `database.py`, `models.py`, `main.py` (app, CORS, health) | `App.tsx`, `main.tsx`, `components/layout/*`, `components/ui/*`, `services/http.ts`, `services/api.ts`, `types/api.ts`, `constants/navigation.ts`, `constants/config.ts`, `hooks/usePolling.ts`, `useHealth.ts` | Plus `docker-compose.yml`, Dockerfiles, `frontend/nginx.conf`, `frontend/scripts/dev.sh`, root `package.json`. High-risk. |
| **verification tooling** | — | — | `frontend/scripts/verify.sh`, `compare_spec.py`, `compare_change.py`, `frontend/VERIFY.md` | Keep in step with every spec applied. |

`playground/` holds the learning scripts the backend grew from (`smoke_test.py` is still used for
end-to-end checks; reads `API_URL`).

## Cross-module architecture

```
Upload (meetings) ─► pipeline ─► transcript ─► extractor ─► Meeting.summary / ActionItem / Decision ─► tasks
                                   └─► indexer (Chroma) ─► ask (search) ─┐
Ask page ─► useAsk ─┬─ no document ─► /api/ask ─► conversation ─► answerer (search | whole) ─► answer
                    └─ document ───► /api/documents/{id}/ask ─► conversation ─► doc_assistant (+ answerer.meeting_material)
Every AI call ─► llm_stats.record ─► Model tab
```

Shared dependencies worth a blast-radius check: `answerer.meeting_material` (ask + documents),
`conversation.make_standalone` (ask + documents), `transcriber.mmss/segments_to_text` (pipeline, ask,
indexer), `services/http.ts` + `services/api.ts` (every page), `components/ui/*`.

## Significant module changes

Architectural memory, not an activity log — one line per significant change.

- Step 12: Docker Compose (ollama + backend + nginx); `data/` untracked.
- Whole-meeting answer mode with keyword router + fallback (spec `meeting-assistant-whole-meeting-mode.md`).
- `npm run dev` → Ollama + backend in Docker, Vite on 8080 (`frontend/scripts/dev.sh`, root `package.json`).
- Model dashboard (`llm_stats.py`, Model tab).
- Conversation memory Part A — follow-up rewriting (spec `meeting-assistant-memory-A-conversation.md`).
- Document chat (spec `meeting-assistant-document-chat.md`).
- Agent workflow ported from CityWide-HRM (`.claude/`, `CLAUDE.md`, `docs/CLAUDE_AGENT_WORKFLOW.md`).
