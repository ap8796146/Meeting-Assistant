# CLAUDE.md — Meeting Assistant

## Project

An **offline meeting assistant** that runs entirely on this laptop: upload a recording → Whisper
transcribes it → Qwen 2.5 7B (Ollama) writes the summary, decisions and action items → ChromaDB indexes
it → the **Ask** tab answers questions from the meetings (search with citations, whole-meeting mode,
follow-up memory, attached documents) → the **Model** tab shows how the AI is configured and how fast it
runs. FastAPI + SQLModel/SQLite backend, React 19 + TypeScript + Tailwind v4 frontend, Docker Compose.

> Start it with `npm run dev` (repo root or `frontend/`) → http://localhost:8080. CPU only: AI answers
> take 15 s to several minutes.

## The rule files

| File | When to read |
|---|---|
| [`.claude/rules/01-CODING_STANDARDS.md`](.claude/rules/01-CODING_STANDARDS.md) | Before writing any code (incl. how change specs are applied, §2) |
| [`.claude/rules/02-TESTING_VERIFICATION.md`](.claude/rules/02-TESTING_VERIFICATION.md) | Before claiming anything works |
| [`.claude/rules/03-DESIGN_RULES.md`](.claude/rules/03-DESIGN_RULES.md) | Any UI or Tailwind work |
| [`.claude/rules/04-BUSINESS_RULES.md`](.claude/rules/04-BUSINESS_RULES.md) | Any behaviour change (Ask, documents, pipeline, privacy) |
| [`.claude/rules/05-MODULE_GUIDE.md`](.claude/rules/05-MODULE_GUIDE.md) | To locate and understand a module |

## Development Agent Workflow

**Classify the task first, then use the project agents in `.claude/agents/` — the developer does not
have to ask for them. The pipeline is proportional to the task, not fixed.**

| Task | Flow |
|---|---|
| **Trivial** — typo, copy/label change, tiny Tailwind tweak, obvious one-liner, tightly-bounded rename | `executor` only (or main Claude directly); add `reviewer` if risk warrants. **Do not run the full pipeline for a spelling change.** |
| **Normal non-trivial** — feature, logic bug, API/prompt/state change, new component behaviour, multi-file, applying a change spec | `planner` → `contract` → `executor` → `reviewer` → `flow-verifier` (flow-verifier only skipped if `planner` states there is no user-facing flow, runtime state transition or AI/API behaviour — rare) |
| **High-risk** — `04-BUSINESS_RULES.md` §10: Ask routing/rewrite, pipeline/extraction, DB tables (no migrations), document file writing, `config.py`, `http.ts`/`api.ts`/`types/api.ts`, Docker/nginx/`dev.sh`, `data/`, git history | full pipeline **mandatory**, no stage skippable: `planner` → `contract` → Sonnet-or-Opus `executor` → `reviewer` → `flow-verifier`. Never skip a stage to save tokens. |

When the developer says *"implement X"* or *"check and do"* (a change spec) and it is non-trivial, **do
not start editing files.** Invoke `planner` first — it decides the exact path and states it.

- **`planner`** (opus, read-only) confirms the exact named target exists (and a spec's prerequisites are
  applied), decides the path, and produces a short plan with objective completion criteria.
- **`contract`** (sonnet, read-only) — skipped only on Trivial — traces callers, the backend↔frontend API
  contract, data flow, AI behaviour and patterns, tagging every claim VERIFIED (`path:line`) or ASSUMED,
  and checks the spec against the real code. Recommends the executor model.
- **`executor`** (sonnet) implements (spec blocks pasted verbatim), runs the dead-code check and the
  verification that exists here (`tsc -b`, eslint, backend import, `verify.sh`, `compare_change.py`).
- **`reviewer`** (sonnet, read-only) reviews the real `git diff` against the **Original Request** (and
  spec) plus business rules; PASS means "ready for a runtime check", not "done".
- **`flow-verifier`** (sonnet, read-only w.r.t. app source) rebuilds the backend when needed and
  exercises the real app on :8080 — real AI requests, file round trips, Chrome for UI. Returns PASS /
  UNVERIFIED / BLOCKED. This is the actual "done" whenever it runs.

**The Original Request travels verbatim through every handoff.**

On **CHANGES REQUIRED** from `reviewer`, or **UNVERIFIED/BLOCKED** from `flow-verifier`, send the findings
plus the relevant contract context back to `executor`, then re-run that same stage. **Maximum 2 automatic
correction cycles per stage** — then stop and report the unresolved findings to the developer.

Main Claude is the orchestrator: it classifies, delegates, carries the artifacts between agents
(including the Original Request, unmodified), stops the loop and reports. No agent commits, pushes,
merges, switches branches or rewrites history.

See [`.claude/agents/README.md`](.claude/agents/README.md) and the walkthrough
[`docs/CLAUDE_AGENT_WORKFLOW.md`](docs/CLAUDE_AGENT_WORKFLOW.md).

## Delegation and shell discipline

**Only `planner`, `contract`, `executor`, `reviewer` and `flow-verifier` may be delegated to.** A
`PreToolUse` guard (`.claude/hooks/agent-selection-guard.sh`, wired in `.claude/settings.json`) blocks
every other `subagent_type` — `general-purpose`, `Explore`, `Plan`, `claude`, `fork`, `web-fetch` — and
an **omitted** `subagent_type`. If none of the five fit, do the work directly in this conversation — do
not try another built-in agent.

**Keep shell calls few and cheap.**
- Prefer the file tools (`Read`/`Edit`/`Grep`/`Glob`) over shelling out.
- Batch independent inspection into one call.
- The frontend checks must run inside `frontend/` (`cd frontend && npx tsc -b`) — `npx` from the repo root
  finds no local `tsc` and would try the registry. The allowlisted verification commands are in
  `.claude/settings.json`.
- Docker: prefix `sg docker -c "…"` while the shell lacks the docker group.
- Long AI checks: `run_in_background`, sequential, wait for the notification.

## Mandatory Start Workflow

Before a non-trivial change (split across `planner` and `contract` when the agents are used):

1. **Understand the request** — carry it verbatim; for a spec, read its change map and prerequisites.
   Confirm the named target exists **before** identifying the wider module.
2. **Locate the module** — `05-MODULE_GUIDE.md` index (backend + frontend files).
3. **Read that module's doc** `docs/modules/<MODULE>_MODULE.md` if it exists.
4. **Read the governing business rules** in `04-BUSINESS_RULES.md`.
5. **Search for an existing implementation** (`01-CODING_STANDARDS.md` §4).
6. **Read the applicable coding standards** (`01`).
7. **For UI work, read `03-DESIGN_RULES.md`.**
8. **Decide the verification** — matrix in `02-TESTING_VERIFICATION.md` §5, including the runtime check.
9. **Plan the change** (`planner` → `contract`).
10. **Implement**, then verify, then report.

**For a small obvious change**, skip the ceremony — but still run `tsc -b` / eslint (frontend) or the
import check (backend).

## Implementation Rules

- **The existing code wins over generic best practice.** Match the module you are in.
- **Search before creating.** Reuse components, hooks, services, utils, types, constants.
- **Change specs are applied verbatim** — check them against the code first, report spec mistakes,
  list every deliberate deviation (`01` §2).
- **Do not add a dependency** (npm or pip) without asking.
- **Offline only** — no CDN, no network calls, no runtime model downloads.
- **Every AI call is recorded** for the Model tab (`llm_stats.record`) and keeps the `NOT_FOUND` rule.
- **No DB migrations exist** — never add/rename a table column without an agreed plan (`04` §9).
- **Do not change business behaviour accidentally.** If the task contradicts a documented rule, say so
  before proceeding.
- **Keep changes scoped.** No unrelated refactors, reformatting or renames.
- **Comments:** match the file's existing (learner-friendly, short) density; never restate the code.
- **Never assume an API contract** — compare the backend dict and the TS type field by field.
- **Never expose private data** — `data/`, `.env`, transcripts, the developer's personal details.
- **Never declare success without verification.**

## Production reliability, cost and status vocabulary

Apply by the change's real risk. `planner` names the scenarios that apply (or "none"), `executor`
handles them, `reviewer` and `flow-verifier` verify them.

| Scenario | Ask |
|---|---|
| Repeated action | Can a double click / Enter-then-click send a question, upload a file or apply edits twice? Disabled/in-flight guard that survives re-render. |
| Stale / out-of-order async | Can a slower earlier answer overwrite a newer one, or land after New chat? |
| False success | On a failed/timed-out AI call does the UI still show an answer or "applied"? A proxy timeout is not a failure — the backend may still be working. |
| Partial failure | Ollama down mid-pipeline, interrupted upload, half-written output file: visible recovery state? |
| Input and trust | Frontend validation is UX; the backend must validate (Pydantic/SQLModel, file type/size, doc ids). |
| Abuse / cost | Bounds on upload size (500 MB audio, 20 MB documents), prompt size (char caps), history length (6 turns), CPU time per request. |

**Cost and YAGNI.** Pick the simplest change the request justifies; every extra AI call costs seconds of
CPU on every request. YAGNI never removes validation, error handling or a needed safeguard.

**Status vocabulary** (final reports): `PASS` acceptance criteria verified · `FAIL` a required check or
criterion failed · `UNVERIFIED` not enough evidence · `BLOCKED` could not proceed or verify. A green
`tsc`/`verify.sh` alone is never `PASS`.

## Verification

See [`.claude/rules/02-TESTING_VERIFICATION.md`](.claude/rules/02-TESTING_VERIFICATION.md). No unit-test
runner exists. Meaningful checks: `cd frontend && npx tsc -b` (clean project-wide), `npx eslint <files>`
(baseline 5 `set-state-in-effect`), backend import check, `bash frontend/scripts/verify.sh`,
`compare_change.py` for specs, and **running it for real** on :8080 (rebuild the backend first — no code
mount). Report the command, the result, and anything not run.

## UI Changes

See [`.claude/rules/03-DESIGN_RULES.md`](.claude/rules/03-DESIGN_RULES.md) and its UI Definition of Done
(§7). Light theme only; mobile · tablet · desktop; complete Tailwind class names; reuse `components/ui`;
every AI action shows progress and its duration.

## Business Logic

See [`.claude/rules/04-BUSINESS_RULES.md`](.claude/rules/04-BUSINESS_RULES.md): privacy/offline (§1),
meeting lifecycle (§2), extraction (§3), tasks (§4), index (§5), Ask order of operations (§6), documents
(§7), Model stats (§8), **no migrations (§9)**, high-risk areas (§10).

## Document authority

| Document | Status |
|---|---|
| `CLAUDE.md` + `.claude/rules/01..05` | **Current and operative — the rule set.** |
| `docs/modules/<MODULE>_MODULE.md` | Per-module depth (created as modules are touched). |
| `docs/CLAUDE_AGENT_WORKFLOW.md` | Team-facing walkthrough of the agent pipeline. |
| `frontend/VERIFY.md` | Manual browser checklist (A, B, C, W checks). Current. |
| Change specs in `~/Downloads/meeting-assistant-*.md` | **History** — what was requested. The code is what exists now; a later spec may supersede an earlier one. |
| `frontend/README.md` | Vite template boilerplate — not project documentation. |

**If a document contradicts the code, the code wins.** Fix the stale document and say what you changed.

## Documentation Maintenance

After a meaningful change, update docs **in the same change** — only when it affects architecture, a
convention, business behaviour, module behaviour, an API contract, a verification procedure, the design
system, a workflow, a dependency or a known gotcha.

**Learning loop:** `executor` writes these updates directly but marks them provisional; they become
durable once `reviewer` or `flow-verifier` confirms them against the real diff and code.

| What changed | Update |
|---|---|
| **Anything inside a module you touched** | **`docs/modules/<MODULE>_MODULE.md`** |
| Module files/structure (index line) | `.claude/rules/05-MODULE_GUIDE.md` |
| Business behaviour, a status/workflow/AI rule | `.claude/rules/04-BUSINESS_RULES.md` |
| Architecture or a coding convention | `.claude/rules/01-CODING_STANDARDS.md` |
| A command, script or verification procedure | `.claude/rules/02-TESTING_VERIFICATION.md` (+ `frontend/VERIFY.md`) |
| Colours, layout, a shared primitive | `.claude/rules/03-DESIGN_RULES.md` |
| A change spec applied | `frontend/scripts/verify.sh` `CHANGES=(…)` + `frontend/VERIFY.md` |
| An agent's role or permissions | `.claude/agents/<agent>.md` (+ its README table) |
| **Any agent, skill, hook or workflow rule** | **`docs/CLAUDE_AGENT_WORKFLOW.md`**, in that same change |

No documentation noise for trivial changes. Architecturally significant changes get one line in
**Significant module changes** at the end of `05-MODULE_GUIDE.md`. `CLAUDE.md` itself changes only when
the global workflow changes.

### Per-module `<MODULE>_MODULE.md`

**Every module worked on carries its own doc: `docs/modules/<MODULE>_MODULE.md`** (a module spans backend
and frontend, so the doc lives in `docs/modules/`, not beside one side's code). Module names come from the
`05-MODULE_GUIDE.md` index: `MEETINGS`, `TASKS`, `ASK`, `DOCUMENTS`, `MODEL`, `SHELL`.

- If the module has no doc, the `executor` creates it in that same change (planner/contract are read-only).
- Keep it current in the same change. Only the module you touched. Do not log trivial changes.
- Sections and method: the `update-module-documentation` skill.
- Write it from the source: every path must exist; anything unverified is labelled **Needs confirmation**.
  Never invent an endpoint, field or rule.
- **One fact, one home:** `05-MODULE_GUIDE.md` is the index (one line per module); the module doc holds
  the depth.

## End-of-Task Protocol

Before saying work is complete:

1. Review every changed file (including untracked new files).
2. `git status` / `git diff` — no accidental modifications, no debug code, nothing from `data/`,
   `samples/`, `models/`, `.env`.
3. `cd frontend && npx tsc -b` and `npx eslint <changed files>`; backend import check.
4. `bash frontend/scripts/verify.sh` (and `compare_change.py` for a spec).
5. Rebuild the backend if it changed, and check the real flow on :8080.
6. Re-read the business rules you touched.
7. Walk the UI Definition of Done for affected screens.
8. Update documentation now if needed.
9. Review the diff once more as a reviewer would.
10. **Report exactly what changed and what verification passed or failed** — including what you did
    *not* verify.

**Do not commit or push unless explicitly asked.** Never commit `data/`, `.env`, `models/`, `samples/`,
`.claude/settings.local.json`, `.claude/tmp/`. ⚠ `origin/main` history on GitHub still contains
`data/app.db`; rewriting history is the developer's decision. Commit messages end with the
`Co-Authored-By` line the session specifies.

## Context Management

- Search narrowly; read the region you need.
- Read one representative implementation rather than surveying every example.
- Use the `contract` agent for broad investigation (all callers of a shared function, backend↔frontend
  contract sweeps). The built-in search agents are blocked here.
- Prefer a fresh session after an unrelated task — and after changing `.claude/agents` or skills (they
  load at session start).
