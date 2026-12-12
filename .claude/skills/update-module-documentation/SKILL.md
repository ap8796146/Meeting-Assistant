---
name: update-module-documentation
description: Use when a Meeting Assistant change lands in a module and its docs/modules/<MODULE>_MODULE.md needs creating or updating — writes only from verified source, labels anything unconfirmed, and keeps depth out of 05-MODULE_GUIDE.md.
---

Method for writing/updating a module's own doc, per `CLAUDE.md` → *Per-module `<MODULE>_MODULE.md`*.

1. **Locate/name it correctly**: `docs/modules/<MODULE>_MODULE.md`, module name from the index in
   `.claude/rules/05-MODULE_GUIDE.md`, upper-cased (`ask` → `ASK_MODULE.md`, `documents` →
   `DOCUMENTS_MODULE.md`, `shell & infrastructure` → `SHELL_MODULE.md`).
2. **Only the module you touched.** Never backfill another module's doc as a side effect.
3. **Only log what actually changed or was newly learned this task** — not a full rewrite of an existing
   accurate doc, and never an entry for a trivial change.
4. **Section order** (write `None` under one that doesn't apply): `Purpose` · `Features & user flows` ·
   `Screens & navigation` · `Entry points` (backend endpoints + frontend page/hook) ·
   `Architecture & folder structure` · `State management` ·
   `API dependencies & request/response contracts` · `AI behaviour` (prompts, routing, sentinel,
   validation, `llm_stats` kind, measured timing) · `Business rules` · `Validation rules` ·
   `Privacy & data storage` · `UI states (loading/empty/success/error) & styling conventions` ·
   `Shared dependencies` · `Cross-module dependencies` · `Known gotchas & technical decisions` ·
   `Known limitations & pending functionality` · `Testing & verification` · `Representative files`.
5. **Every path cited must exist** — you just read it or wrote it. Label anything you could not verify
   **Needs confirmation** rather than guessing.
6. **Separate observed behaviour from code-read contracts** explicitly — "observed in a real request on
   :8080 (date)" vs. "read from `answerer.py:…`".
7. **Don't duplicate `05-MODULE_GUIDE.md`.** That file stays the index (one line + the doc path); this
   file holds the depth. Update the index line's "(not yet created)" to point at the new doc.
8. **Change specs are history, not docs** — cite the spec file name for provenance, but describe the
   behaviour the code has now (a later spec may have changed it).
9. **Mark it provisional** in the executor's own report — it becomes durable once `reviewer` or
   `flow-verifier` confirms it against the real diff and code (see `.claude/agents/README.md` →
   Learning Loop).
