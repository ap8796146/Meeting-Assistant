# Meeting Assistant — Claude Agent Workflow

How a request to Claude Code moves through this repo, end to end. Written from the live `CLAUDE.md`,
`.claude/agents/*.md`, `.claude/skills/*/SKILL.md`, `.claude/hooks/*.sh` and `.claude/settings.json`.
If this guide and one of those files disagree, **the source file wins**; fix this guide.

> **Keep this current.** Whenever an agent, skill, hook or workflow rule changes, update this file in the
> same change (`CLAUDE.md` → *Documentation Maintenance*).

Ported from **CityWide-HRM** (`~/CityWide-HRM/.claude`, `docs/CLAUDE_AGENT_WORKFLOW.md`): same five
agents, same proportional pipeline, same loops, same skills and guards — with this project's facts
(FastAPI + React, Docker, CPU-only AI, change specs) in place of HRM's. Differences are listed in §11.

---

## 1. The five agents

| Agent | Model | Read-only? | Responsibility |
|---|---|---|---|
| [`planner`](../.claude/agents/planner.md) | opus | Yes (`Read`,`Grep`,`Glob`,`TodoWrite`,`Skill`) | Confirms the named target (and a spec's prerequisites) exists **before** anything else; decides the path; writes a short plan with objective completion criteria. |
| [`contract`](../.claude/agents/contract.md) | sonnet | Yes | Skipped only on Trivial. Traces callers, backend↔frontend API contract, data flow, AI behaviour and patterns, tagging every claim **VERIFIED** (`path:line`) or **ASSUMED**; checks a spec against the real code; recommends the executor model. |
| [`executor`](../.claude/agents/executor.md) | sonnet | No — `Write`,`Edit`,`Bash` | Implements (spec blocks pasted verbatim), dead-code check, minimal diff, provisional docs, runs `tsc -b` / eslint / import check / `verify.sh` / `compare_change.py`. |
| [`reviewer`](../.claude/agents/reviewer.md) | sonnet | Yes — `Bash` guarded to inspection | Re-reads the real diff against the **Original Request** and spec + a 20-point checklist. PASS = ready for a runtime check. |
| [`flow-verifier`](../.claude/agents/flow-verifier.md) | sonnet | Scratch harnesses only, never app source | The "done" gate: rebuilds the backend if needed, real AI requests on :8080, file round trips, Chrome for UI. PASS / UNVERIFIED / BLOCKED. |

**Enforcement:** `.claude/settings.json` wires `PreToolUse(Agent)` →
`.claude/hooks/agent-selection-guard.sh` (default-deny everything but these five, including an omitted
`subagent_type`). `reviewer` and `flow-verifier` carry `PreToolUse(Bash)` →
`.claude/hooks/readonly-bash-guard.sh` in their frontmatter (blocks git writes, installs, in-place edits,
writes into `frontend/src/`/`backend/app/`, `docker compose down`, `pkill`, …).

## 2. The four pipeline skills

| Skill | Used by | Triggers on |
|---|---|---|
| [`trace-feature-contract`](../.claude/skills/trace-feature-contract/SKILL.md) | `contract`, `planner` (existence only) | Tracing one named symbol/endpoint across backend and frontend |
| [`map-change-impact`](../.claude/skills/map-change-impact/SKILL.md) | `contract`, `reviewer`, `executor` | Shared files: `answerer.meeting_material`, `conversation`, `transcriber`, `llm_stats`, `models.py`, `config.py`, `http.ts`, `api.ts`, `types/api.ts`, `components/ui/*`, Docker/nginx/`dev.sh`, … |
| [`check-unused-code`](../.claude/skills/check-unused-code/SKILL.md) | `executor` (mandatory), `reviewer` | Any new export/function/prop/component/endpoint |
| [`update-module-documentation`](../.claude/skills/update-module-documentation/SKILL.md) | `executor` | Creating/updating `docs/modules/<MODULE>_MODULE.md` |

Every agent's output has a **Skills Used** line.

## 3. The proportional pipeline

```
request → planner (confirm named target · decide path · short plan)
              │
              ├─ Trivial ─────────────────────────────────► executor ─────────► done
              │
              ├─ Non-trivial ──► contract ──► executor ──► reviewer ──► flow-verifier* ──► done
              │
              └─ High-risk ────► contract ──► executor ──► reviewer ──► flow-verifier ────► done
                                                 ▲              │             │
                                                 └─ CHANGES REQUIRED ─────────┘  (max 2 cycles/stage)
```

| Path | Trigger | Stages |
|---|---|---|
| **Trivial** | Typo, label, tiny Tailwind tweak, one-liner, bounded rename | `executor` only |
| **Non-trivial** | Feature, bug fix, API/prompt/state change, multi-file, applying a change spec | `contract → executor → reviewer → flow-verifier` |
| **High-risk** | `04-BUSINESS_RULES.md` §10 | Full pipeline, no stage skippable; executor never below Sonnet |

## 4. The Original Request is the source of truth, end to end

Every stage carries the developer's request **verbatim** — and the change spec path. `contract` flags spec
mistakes and narrowing; `reviewer` starts with the request and `compare_change.py` against the diff.

## 5. Corrections and the learning loop

- **Correction loop:** CHANGES REQUIRED / UNVERIFIED / BLOCKED → back to `executor` → same stage again.
  **Max 2 automatic cycles per stage**, then stop and report.
- **Learning loop:** `executor` writes into `.claude/rules/*` or `docs/modules/*` marked **provisional**;
  durable only after `reviewer` (item 20) or `flow-verifier` confirms it. No separate log file.

## 6. Verification reality in this repo

- **No unit-test runner** (no pytest/vitest). `cd frontend && npx tsc -b` is clean project-wide (any
  error is real); ESLint baseline is 5 `react-hooks/set-state-in-effect` errors; `verify.sh` last PASS 36 /
  FAIL 0 / SKIP 1.
- **Backend:** import check without Docker; logic harnesses with `unittest.mock` in the venv; the
  container has **no code mount** → rebuild before any runtime claim (restarts the backend).
- **Runtime:** :8080 (Vite via `npm run dev`, or the nginx build), backend :8000 (Docker, localhost
  only). AI is CPU-only: search answers 15–65 s, whole meeting 150–200 s, document edits minutes —
  long checks run in the background, sequentially.
- **UI:** Chrome via the claude-in-chrome tools when the session has them; otherwise UNVERIFIED with
  exact manual steps (`frontend/VERIFY.md`).

## 7. Completion statuses, precisely

- `reviewer`: **PASS** (ready for a runtime check) / **CHANGES REQUIRED**.
- `flow-verifier`: **PASS** (done) / **UNVERIFIED** / **BLOCKED**.
- **"Done" for anything that reaches `flow-verifier` means its PASS.** Final-report vocabulary:
  `PASS` / `FAIL` / `UNVERIFIED` / `BLOCKED`.

## 8. Comment discipline

Match the file's existing short, learner-friendly comments; never a comment that restates the next line,
never an essay (`01-CODING_STANDARDS.md` §8). `reviewer` item 16.

## 9. What's still unverified about this workflow itself

- Guards: exercised with synthetic payloads (incl. an empty `PATH`) — see `.claude/agents/README.md` →
  *Validation*.
- **Not yet confirmed:** that the five agents and five skills register in a **fresh** session (they load
  at session start — the session that created them cannot see them); `readonly-bash-guard.sh` inside a
  real subagent run.
- **Not yet run end-to-end on a real task.** Suggested first run: the open `.md` block-splitting bug
  (README worked example B).

## 10. `/pause` — stopping mid-task

[`pause`](../.claude/skills/pause/SKILL.md) stops starting new work, stops only this session's own
background tasks/subagents (`ListAgents` + `TaskStop`), never touches the developer's `npm run dev`,
Docker stack or Ollama, and writes a checkpoint. **It cannot interrupt a tool call already running**
(e.g. a multi-minute AI check) — use **Esc** or the Stop button in the VS Code chat input for that.
An AI request already sent to Ollama finishes inside the container regardless.

## 11. Differences from CityWide-HRM (deliberate)

| HRM | Here | Why |
|---|---|---|
| Hooks parse JSON with `node`, fail closed without it | Hooks parse with system `python3` | `node` is under nvm here and may be missing from a hook's PATH → HRM's guard would block every agent |
| Module docs in `src/pages/<module>/` | `docs/modules/<MODULE>_MODULE.md` | A module here spans `backend/app` and `frontend/src` |
| Per-file `tsc` recipe; `npm run lint` useless | Project-wide `npx tsc -b` (clean); eslint with a known 5-error baseline | This codebase is small and strict |
| Dev servers 8081/5173, `npm start` | `npm run dev` → :8080; backend Docker rebuild for backend changes | Docker Compose setup |
| Read-only guard: git/install/in-place edits | + `git filter-repo`, `pip install`, writes into `backend/app`, `docker compose down`, volume removal, `pkill`, `systemctl` | Private `data/` and the Docker stack must survive a review |
| Dark mode, AntD, SCSS scoping, Redux persistence, federation | Not applicable — Tailwind, light theme, no router/store | Different stack |
| — | Change specs (`~/Downloads/meeting-assistant-*.md`) are first-class: planner checks prerequisites, contract checks the spec against the code, reviewer runs `compare_change.py` | That is how work arrives in this project |
