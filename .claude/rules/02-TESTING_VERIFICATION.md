# 02 — Testing & verification (Meeting Assistant)

## §1 What exists (and what does not)

- **No unit-test runner** — no pytest, no vitest/jest/RTL. Never say "tests pass".
- **What does exist and is meaningful:**

| Check | Command (from repo root unless noted) | Notes |
|---|---|---|
| Typecheck (whole frontend) | `cd frontend && npx tsc -b` | Must print nothing. Project-wide is clean — any error is real. |
| Lint | `cd frontend && npx eslint <files>` or `npx eslint src` | Baseline: **5 `react-hooks/set-state-in-effect` errors** from the spec's load-on-mount pattern (`useEffect(() => void load(), [load])`). Not yours unless the count rises. `verify.sh` runs with that rule off. |
| Build | `cd frontend && npm run build` | When config, dependencies or many files changed. |
| Spec conformance + config + rules | `bash frontend/scripts/verify.sh` | Last known: **PASS 36, FAIL 0, SKIP 1** (the skip = frontend spec (3) not in Downloads). |
| One change spec | `python3 -I frontend/scripts/compare_change.py "<spec.md>" [-v]` | Whole-file blocks must match; edit blocks must appear; dashboard `llm_stats` lines are ignored. `SKIP="paths"` for files a later spec changed. A file deliberately changed **after** its spec (a bug fix, not a spec) goes in `frontend/scripts/spec_overrides.txt` with a reason — `verify.sh` then skips it in the spec comparison. |
| Backend imports | `cd backend && ../.venv/bin/python -c "import app.main"` | Catches syntax/import errors without Docker. |
| Python syntax only | `.venv/bin/python -m py_compile <file>` | |
| Compose file | `docker compose config --quiet` | |
| Backend logic without AI | `backend/` + `.venv` + `unittest.mock.patch` on `_chat` / `ask_search` / `ask_whole` | Proven pattern for routing/fallback logic (see the whole-meeting and memory work). Scratch scripts go in the session scratchpad, never the repo root. |
| API end-to-end | `curl` against `http://localhost:8080/api/...` | Needs the stack running. |
| Full smoke test | `API_URL=http://localhost:8080/api .venv/bin/python playground/smoke_test.py samples/<audio> "title"` | Upload → pipeline → ask. Slow (minutes). |
| UI | Chrome (claude-in-chrome tools) on http://localhost:8080 + `frontend/VERIFY.md` checklist | Only real evidence for rendering/interaction. |

## §2 Ports and what serves them

| Port | Served by | Notes |
|---|---|---|
| 8080 | Vite dev server (`npm run dev`) **or** nginx container (`docker compose up -d`) | Same address either way; check which with `curl -s localhost:8080/ \| grep -o @vite/client`. |
| 8000 | Docker backend, bound to 127.0.0.1 | A hand-started `uvicorn --reload` on 8000 conflicts — `dev.sh` refuses to start then. |
| 11434 | Ollama **inside** Docker only (not published) | The host's systemd Ollama is stopped; `.env`'s `localhost:11434` is only for running uvicorn by hand. |

⚠ **Vite can cache an empty module.** A script that rewrites a file in place (truncate → write, e.g.
Python `write_text`) while `npm run dev` runs can be read by Vite mid-write; it then serves that module
empty and the page goes blank (*"does not provide an export named …"* in the console). Fix: `touch` the
edited files and reload. Prevention: edit with the Edit tool, or write to a temp file and `os.replace()`
it. Check: `curl -s localhost:8080/src/<file> | grep -c export` must be > 0. (Seen 2026-12-12.)

Health: `curl -s localhost:8080/api/health` → `indexed_chunks` must be > 0 when meetings exist; if it is
0, `curl -X POST localhost:8080/api/reindex-all`.

## §3 Docker access

The shell may not have the `docker` group yet (it was added; old terminals predate it). Use
`sg docker -c "docker compose …"` — `dev.sh` does this automatically.

## §4 AI timing reality (CPU only, measured)

Qwen reads prompts at **~11–19 tok/s** and writes at **~3.5–5.6 tok/s** (Model tab → Run speed test).
- Search answer (≈1,000 prompt tokens): **15–65 s**. Follow-up rewrite adds ~5–10 s.
- Whole-meeting answer (≈3,000-token transcript): **150–200 s**.
- Document answer: **~150 s**; suggested edits: **minutes**; long documents run section by section.
- A laptop sleep during a call inflates its recorded time (Model stats).

Run long AI checks in the background (`run_in_background`) and wait for the notification; do not poll.
Two AI checks at once just queue in Ollama — run them sequentially.

## §5 Verification matrix

| Change touches | Minimum checks |
|---|---|
| Frontend component/hook/type | `npx tsc -b`, `npx eslint <files>`, Chrome check of the affected screen |
| `services/api.ts`, `services/http.ts`, `types/api.ts` | + every caller compiles (`tsc -b`) + one real request per changed function |
| Backend service logic | import check + mocked-logic harness + backend rebuild + one real `curl` |
| `models.py` (request bodies) | + a 422 check with a bad payload |
| `models.py` (**table** classes) | ⚠ no migrations: `create_all` never alters existing tables — see `04-BUSINESS_RULES.md` §9 |
| Prompts / routing (`answerer.py`, `conversation.py`, `doc_assistant.py`) | real AI calls on both meetings, including a not-found question |
| Docker / nginx / `dev.sh` | `docker compose config`, rebuild, `npm run dev` from root and `frontend/`, health on 8080 |
| A change spec | `compare_change.py` on that spec + `verify.sh` |

## §6 Honest reporting

Report command + real output. State what you did **not** run (and why). A pre-existing error is named
as pre-existing; yours is never hidden. A green `tsc`/`verify.sh` is not evidence a feature works.
