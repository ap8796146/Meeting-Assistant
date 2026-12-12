# Meeting Assistant development agents

Five project agents, ported from CityWide-HRM so this repo gets the same workflow. They are addressed by
the names below (`planner`, `contract`, `executor`, `reviewer`, `flow-verifier`). Project knowledge stays
in `.claude/rules/01..05`, the global workflow in `CLAUDE.md`.

| Agent | Model | Effort | Can write code? | Bash |
|---|---|---|---|---|
| `planner` | opus | medium | **No** | no |
| `contract` | sonnet | medium | **No** | no |
| `executor` | sonnet | medium | Yes | yes |
| `reviewer` | sonnet | medium | **No** | inspect only (guarded) |
| `flow-verifier` | sonnet | medium | Scratch harnesses only, never app source | yes (guarded) |

Claude Code's `effort` values are `low | medium | high | xhigh | max`. Keep this table in step with the
frontmatter — if they disagree, the frontmatter is what runs.

Granting `Bash` to an agent can remove `Grep`/`Glob` from its toolset on some Claude Code builds —
`executor`, `reviewer` and `flow-verifier` then search with shell `grep`/`find` instead.

## Enforced: only these five agents

`.claude/settings.json` registers a `PreToolUse` guard on the `Agent` tool
(`.claude/hooks/agent-selection-guard.sh`). It allows `subagent_type` `planner`, `contract`, `executor`,
`reviewer`, `flow-verifier` and **blocks every other type** — `general-purpose`, `Explore`, `Plan`,
`claude`, `fork`, `web-fetch`, an **omitted** type (the Agent tool defaults to `general-purpose`), an
ambiguous payload, and an unreadable one. The built-ins carry none of this repo's rules, so each call
re-inlines instructions and re-derives context. To permit another type, add its name to `ALLOWED` at the
top of the script.

`reviewer` and `flow-verifier` additionally carry their own `PreToolUse(Bash)` hook in their frontmatter,
`.claude/hooks/readonly-bash-guard.sh`. It blocks git write/delivery operations (incl. `git filter-repo`),
dependency installs (npm/pip), in-place edits and forced/recursive deletes, writes into
`frontend/src/` / `backend/app/`, and destructive Docker/data/process operations (`docker compose down`,
volume removal, `pkill`, `systemctl`). It allows inspection, verification, `curl`, and
`docker compose up -d --build backend|frontend` (flow-verifier needs that — the backend has no code mount).

**Difference from HRM:** both hooks parse the payload with the system **`python3`** instead of `node`.
Here `node` comes from nvm and may be missing from a hook's `PATH`; HRM's node-based guard would then
fail closed and block every agent. Tested with an empty `PATH`: still correct. Both remain fail-closed
if `python3` itself is missing.

⚠ **A hook only runs in a trusted workspace.** If the folder is not trusted, or `disableAllHooks` is set,
hooks are skipped silently. Trust the repo when Claude Code asks, and do not set `disableAllHooks`.

## ⚠ If the agent names are not available in your session

Agents load at **session start** — a session that was already open when these files were added will not
see them; start a fresh session. **Do not** substitute `general-purpose`. Confirm the file lives at
`.claude/agents/<name>.md`, its frontmatter is valid (`name:`, `description:`, `tools:`, `model:`), and
`name:` matches exactly. If names still don't resolve, do the work directly in the main conversation
under `CLAUDE.md` and `.claude/rules/`.

---

## The proportional pipeline

```
request → planner (confirms named target, decides path, short plan)
              │
              ├─ Trivial ─────────────────────────────► executor ─────────────────► done
              │
              ├─ Non-trivial ──► contract ──► executor ──► reviewer ──► flow-verifier* ──► done
              │
              └─ High-risk ────► contract ──► executor ──► reviewer ──► flow-verifier ───► done
                                                 ▲              │             │
                                                 └── CHANGES REQUIRED ────────┘   (findings back to executor)
```

\* on Non-trivial, `flow-verifier` runs whenever the change has a user-facing flow, a runtime state
transition, or AI/API behaviour — which is nearly always.

| Path | Stages | Trigger |
|---|---|---|
| **Trivial** | `executor` only (`reviewer` added if risk warrants) | Typo, copy/label change, tiny Tailwind tweak, obvious one-liner, bounded rename |
| **Non-trivial** | `contract → executor → reviewer → flow-verifier` | Feature, bug fix, API change, component behaviour, prompt change, multi-file, applying a change spec |
| **High-risk** | full pipeline, no stage skippable | `04-BUSINESS_RULES.md` §10: Ask routing/rewrite, pipeline/extraction, DB tables (no migrations), document file writing, `config.py`, `http.ts`/`api.ts`/`types/api.ts`, Docker/nginx/`dev.sh`, `data/`, git history |

### Executor model

Default Sonnet. `contract` (or `planner` on the Trivial path) recommends per task: Haiku only for
near-mechanical work (e.g. pasting verified spec blocks); Opus when real architectural, prompt or
business-rule reasoning remains. Never below Sonnet on a high-risk area.

## The Original Request is the source of truth, end to end

Every stage carries the user's request **verbatim** (and the change spec path, when there is one).
`contract` flags — not silently resolves — any place the plan narrows it or the spec contradicts the
code; `reviewer`'s first check is the request (and `compare_change.py` on the spec) against the diff.

## Correction loop

Reviewer findings go back to `executor`, then review again — **max 2 automatic cycles**. Same limit for
`flow-verifier` findings. After a second failed cycle at either stage, stop and report the unresolved
findings to the developer.

## Learning loop — verified findings only, no unbounded growth

`executor` may write into `.claude/rules/*` or `docs/modules/<MODULE>_MODULE.md` when persistent knowledge
changed, but marks it **provisional**. It becomes durable only when `reviewer` (item 20) or
`flow-verifier` confirms it against the real diff and code. One fact, one home; no separate log file; an
unconfirmed edit is not deleted mid-cycle.

## Skills

Four pipeline skills (`.claude/skills/<name>/SKILL.md`), invoked via the `Skill` tool:

| Skill | Used by | Trigger |
|---|---|---|
| `trace-feature-contract` | `contract` (primary), `planner` (Step 1 only) | Tracing a named symbol/endpoint across backend and frontend |
| `map-change-impact` | `contract`, `reviewer`, `executor` | Change touches a shared/high-blast-radius file |
| `check-unused-code` | `executor` (mandatory before done), `reviewer` (item 14) | Any new export/function/prop/component/endpoint in the diff |
| `update-module-documentation` | `executor` | The change lands in a module needing `docs/modules/<MODULE>_MODULE.md` created/updated |

Plus one session-control skill, `pause` (`/pause`) — see `docs/CLAUDE_AGENT_WORKFLOW.md` §10.

**Every agent's output has a "Skills Used" line** naming exactly what it invoked, or `none`.

## No autonomous git

None of these agents commit, push, merge, open a PR, switch branches or rewrite history. "Done" means
the working tree is ready for the developer's own git workflow — and requires a `flow-verifier` PASS
whenever `flow-verifier` runs for that path.

## Invoking one explicitly

Normally not needed — `CLAUDE.md` makes the sequence the default. To force a stage: "use the planner to
plan X" / "run flow-verifier on the current diff". `/agents` lists them.

## Handoff between agents

No shared `ACTIVE_TASK.md`. Contracts, reports and findings are ordinary subagent inputs/results, kept
short (file:line citations for load-bearing findings only). A persistent per-run artifact, if ever
needed, goes in git-ignored `.claude/tmp/<run-id>/`.

## Repository knowledge stays out of these agents

| Layer | Lives in |
|---|---|
| Project knowledge | `.claude/rules/01`–`05` |
| Global workflow rules | `CLAUDE.md` |
| Team-facing walkthrough of the live pipeline | `docs/CLAUDE_AGENT_WORKFLOW.md` |
| Agent role & behaviour | `.claude/agents/*.md` |
| Reusable investigation method | `.claude/skills/*/SKILL.md` |
| Per-module depth | `docs/modules/<MODULE>_MODULE.md` |
| Task-specific decisions | the plan / context contract |
| Code | `executor` |
| Diff-level approval | `reviewer` |
| Runtime approval | `flow-verifier` |

Where a rules file disagrees with the source, **the source wins**.

---

## Worked examples

### A. Small fix — "the Model tab says '1 calls'"

1. **`planner`**: greps `calls ·` in `frontend/src/pages/ModelPage.tsx` → CONFIRMED, one template string,
   no logic → **Trivial**. Completion criterion: "1 → 'call', other counts → 'calls'."
2. **`executor`**: edits the string, runs `check-unused-code` (nothing new — N/A), `npx tsc -b`,
   `npx eslint src/pages/ModelPage.tsx`, reports MET.
3. Done.

### B. Bug — "Suggest edits on a .md plan drops the '## Tasks' heading" (real, found 2026-12-12)

1. **`planner`**: CONFIRMED `_paragraphs()` in `backend/app/services/doc_parsers.py` splits only at blank
   lines, so a heading + its bullets is one block. Path **High-risk** (document file writing, `04` §10).
   Criteria: headings and list items become separate blocks for `.md`/`.txt`; an edit to one bullet
   leaves the heading and the other bullets byte-identical; DOCX/XLSX/CSV/PDF parsing unchanged.
2. **`contract`**: traces `_paragraphs` callers (`_parse_text`, `_parse_pdf`), `apply_to_texts` and
   `_write_*` (block text ↔ output), notes the `.md` writer joins blocks with blank lines (output spacing
   will change — ASSUMED acceptable, flag to the developer).
3. **`executor`**: implements, writes `docs/modules/DOCUMENTS_MODULE.md` (provisional), runs import check,
   a scratch parse/write harness, rebuilds the backend.
4. **`reviewer`**: request vs diff; `map-change-impact` (PDF shares `_paragraphs`); confirms the doc.
5. **`flow-verifier`**: uploads `samples/project_plan.md`, asks "Update this plan with the owners…",
   applies all but one change, downloads, diffs against the original — only the ticked bullets differ.

---

## Validation performed on this setup (2026-12-12)

- `agent-selection-guard.sh`: the 5 names → allowed; `general-purpose`, `Explore`, `Plan`, `claude`,
  `web-fetch`, an omitted type and non-JSON → blocked. Also correct with an **empty `PATH`**.
- `readonly-bash-guard.sh`: inspection/verification commands, `curl`, `docker compose up -d --build
  backend`, killing a tracked PID → allowed; `git commit`, `git filter-repo`, `sed -i`, `rm -rf data`,
  `pip install`, redirect into `frontend/src/`, `docker compose down`, `pkill` → blocked.
- `settings.json` parses as JSON.
- **Not yet verified:** that the five agents and five skills register in a **fresh** session here (they
  load at session start), and any end-to-end run of the pipeline on a real task. Run example B (a real
  open bug) through the pipeline before relying on it for other high-risk work.
