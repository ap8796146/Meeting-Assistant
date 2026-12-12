# 01 — Coding standards (Meeting Assistant)

Read before writing any code. Where this file and the source disagree, **the source wins** — flag the
discrepancy and fix this file.

## §1 Architecture at a glance

Offline meeting assistant: upload a recording → Whisper transcribes → Qwen (via Ollama) extracts summary,
decisions and action items → ChromaDB indexes chunks → the Ask tab answers questions from the meetings.

| Layer | Tech | Where |
|---|---|---|
| Frontend | React 19, TypeScript 6 (strict), Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), lucide-react | `frontend/src/` |
| Backend | FastAPI, SQLModel (SQLite), ChromaDB, faster-whisper, `openai` client pointed at Ollama | `backend/app/` |
| AI engine | Ollama 0.40.19 — `meeting-qwen` (Qwen2.5 7B Q4_K_M, `num_ctx 16384`, temperature 0), `nomic-embed-text` | Docker service `ollama` |
| Run | Docker Compose: `ollama` + `backend` (127.0.0.1:8000) + `frontend` (nginx on 8080) | `docker-compose.yml` |
| Dev | `npm run dev` (root or `frontend/`) → Ollama + backend in Docker, Vite with hot reload on **8080** | `frontend/scripts/dev.sh` |
| Data | `data/app.db` (SQLite), `data/uploads/`, `data/chroma/`, `data/tmp_docs/` — **git-ignored, private** | `data/` |

**Offline is a hard rule:** no CDN, no external fonts/scripts, no runtime calls to the internet. Every AI
call goes to Ollama (`config.LLM_BASE_URL`); Chroma gets our own embeddings (`embedding_function=None`)
because its default would download a model.

## §2 Change specs drive the work

Most work arrives as a **change spec** (`~/Downloads/meeting-assistant-*.md`) with a change map and full
code blocks. "check and do / check and continue" means:
1. Check the spec against the real code first (prerequisites applied? names/paths/functions it assumes
   actually exist? does its own test table match its own code?). Report mismatches — do not silently
   "fix" the spec.
2. Apply the code blocks **verbatim** (copy from the spec text, not retyped). Deliberate deviations are
   listed in the report with the reason.
3. Verify (`02-TESTING_VERIFICATION.md`), including `frontend/scripts/compare_change.py` against the spec.

A later spec may replace files an earlier one created; `compare_change.py` + `verify.sh` know the order.

## §3 Frontend rules (from the frontend spec — still operative)

- **Strict TS** with `verbatimModuleSyntax` and `erasableSyntaxOnly`: types imported with `import type`;
  **no `enum`** (use `as const` arrays/objects + unions); no `namespace`, no parameter properties.
- **`@/` alias** for everything under `src/` (`@/components/ui/Button`), relative imports only for
  siblings in the same folder (`./AnswerText`).
- **Named exports everywhere except `App.tsx`** (default export).
- **Complete Tailwind class names only** — never build class names from strings (`bg-${color}-50`).
  Variant styles live in `Record<Union, string>` maps in `constants/` (see `constants/status.ts`).
- Join classes with `cn()` from `@/utils/cn` (a simple filter/join — it does **not** merge conflicting
  Tailwind classes; `Card`'s `mb-8` cannot be overridden by passing `mb-0`).
- One component per file; a file exporting a component must not export non-components
  (react-refresh `only-export-components`) — helpers go to `utils/`.

### Folder roles (`frontend/src/`)
| Folder | Holds |
|---|---|
| `pages/` | One page per nav tab (`MeetingsPage`, `TasksPage`, `AskPage`, `ModelPage`) |
| `components/ui/` | Generic primitives (Button, Card, StatCard, SegmentedControl, Select, Checkbox, Spinner, ErrorBanner, EmptyState, Input, Label) |
| `components/layout/` | AppShell, Sidebar, MobileNav, NavButton, PageHeader, Brand, HealthStatus |
| `components/<feature>/` | `meetings/`, `tasks/`, `ask/`, `model/` |
| `hooks/` | Data hooks (`useMeetings`, `useAsk`, `useChatDocument`, `useModelDashboard`, `usePolling`, …) |
| `services/` | `http.ts` (`request<T>()`, `jsonBody()`, `ApiError`) and `api.ts` (the one `api` object) |
| `types/` | `api.ts`, `chat.ts`, `documents.ts`, `model.ts`, `tasks.ts`, `navigation.ts` |
| `constants/` | config, labels, style maps, suggested questions |
| `utils/` | pure helpers (`format`, `citations`, `chat`, `tasks`, `query`, `errors`, `id`, `cn`) |

### Data access
- **All HTTP goes through `api` in `services/api.ts`** → `request<T>()` in `services/http.ts`, which
  **throws `ApiError`** (`"<status>: <detail>"`, reading FastAPI's `{"detail": …}`) on non-2xx.
  Components never call `fetch` directly. Show errors with `getErrorMessage(e)` from `@/utils/errors`.
- `API_BASE = '/api'` — Vite (dev) and nginx (Docker) proxy `/api/` to the backend. Never hard-code a host.
- Polling only while something is in progress (`usePolling` + `PROCESSING_STATUSES`), except the health
  check (15 s) and the Model dashboard stats (5 s).
- Optimistic task updates live in `useTaskMutations`; tasks are filtered in the browser.

### Navigation
No router. `App.tsx` switches on `TabId` from `constants/navigation.ts` (`NAV_ITEMS`). A new page =
add to `NAV_ITEMS` + one line in `App.tsx`.

## §4 Search before creating

Before adding a helper/component/hook/type/constant, grep `frontend/src` and `backend/app` for an
existing one (`formatBytes`, `formatDateTime`, `formatTime` in `utils/format.ts`; `StatCard`, `Card`,
`InfoList`, `SegmentedControl`; `mmss`/`segments_to_text` in `transcriber.py`; `meeting_material` in
`answerer.py`; `doc_store.folder()` for any doc path).

## §5 Backend rules

- **Endpoints only in `backend/app/main.py`**, logic in `backend/app/services/*.py`. Request bodies are
  `SQLModel` classes without `table=True` in `models.py` (validation → automatic **422**).
- **Error mapping in endpoints** (keep it consistent):
  `openai.APIConnectionError` / `httpx.HTTPError` → **503** with the standard text
  *"AI engine (Ollama) is not running. Start it with: sudo systemctl start ollama"*;
  `ValueError` from a service → **400** with its message; `FileNotFoundError` (gone doc) → **404**;
  missing DB row → **404** `"… not found"`; empty question → **400** `"Question is empty"`.
- **Settings only via `config.py`** (`os.getenv` with a default). `load_dotenv` does **not** override
  variables already set — Docker's `environment:` wins over `.env`. `ROOT_DIR` = `parents[2]` of
  `config.py` (= `/app` in the container).
- **Every AI call** uses an `OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=…)` client,
  `temperature=0`, and is recorded for the Model dashboard:
  `started = time.time()` before, `llm_stats.record("<kind>", model, response, started)` after.
  Kinds in use: `answer`, `whole_meeting`, `extract`, `embed`, `rewrite`, `document_answer`,
  `document_edit` (labels in `frontend/src/constants/model.ts`). A new kind needs a label there.
- **Structured AI output** = Pydantic model + `model_validate_json` + `response_format={"type":
  "json_object"}` + a bounded retry (see `extractor.py`, `doc_assistant._edit_section`). Never trust the
  model's JSON without validation; drop references to ids that don't exist.
- **Never-answer-from-outside-knowledge prompts** end with the `NOT_FOUND` sentinel rule; the code turns
  `NOT_FOUND` into a friendly not-found reply (`answerer.py`, `doc_assistant.py`).
- Embeddings use the nomic prefixes: `search_document: ` when indexing, `search_query: ` when searching.
- Background work: `BackgroundTasks` + `pipeline.process_meeting`, serialized by `_pipeline_lock`
  (one meeting at a time — CPU bound).
- Paths built from user input go through a validator (`doc_store.folder()` requires `isalnum()` ids;
  `output_file()` refuses names with folders).

## §6 Docker / runtime rules

- Backend image has **no code mount**: a backend change is live only after
  `docker compose up -d --build backend` (prefix `sg docker -c "…"` while the shell lacks the docker
  group). Rebuilding restarts the backend → in-memory Model stats reset, running AI calls die.
- The Ollama image is **pinned to 0.40.19** because the host models folder is mounted read-only; do not
  bump it casually.
- nginx (`frontend/nginx.conf`): `client_max_body_size 500m`, `proxy_read/send_timeout 1800s` — long AI
  calls need them.
- `npm run dev` stops the nginx `frontend` container (both use 8080) and never stops anything else.

## §7 Dependencies

Do not add a dependency (npm or pip) when the project already has a way. Ask the developer first. A new
pip package must be in `backend/requirements.txt` (`pip freeze`, review the diff — only additions) and
needs a backend rebuild.

## §8 Comments

Default to no comments. The existing code is written for a learner and carries short explanatory
comments on non-obvious lines (`# Chroma gives DISTANCE …`); match that density — a comment earns its
place for a non-obvious rule, external constraint or workaround, never for restating the next line, and
never a multi-line essay.

## §9 Formatting

No Prettier/formatter is configured. Match the file you edit (2-space TS, no semicolons, single quotes;
4-space Python). Do not reformat code you did not change.

## §10 Secrets and private data

- `data/` (meetings, transcripts, tasks, uploads, vector index, temp documents), `.env`, `models/`,
  `samples/` are git-ignored and private. Never commit them, never print transcripts into commits, PRs
  or external services. ⚠ Old commits on GitHub still contain `data/app.db` (history rewrite pending a
  developer decision).
- Never put the developer's personal details into requests to outside services.
