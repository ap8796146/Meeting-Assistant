---
name: map-change-impact
description: Use when a change touches a shared/high-blast-radius Meeting Assistant file, or before deciding a change is safely scoped — finds every real caller of the shared code (backend and frontend) and states which ones the change could break.
---

Method for checking blast radius before (planner/contract) or after (reviewer) a change.

1. **Is it actually shared?** Check against the known shared set first:
   - Backend: `services/answerer.py` (`meeting_material`, `NOT_FOUND`, `ask`) — used by Ask and
     `doc_assistant.py`; `services/conversation.py` (`make_standalone`) — Ask and documents;
     `services/transcriber.py` (`mmss`, `segments_to_text`) — pipeline, answerer, indexer;
     `services/indexer.py` (`embed`, `search`); `services/llm_stats.py` (`record`) — every AI service;
     `models.py`; `config.py`; `database.py`; `main.py` error mapping.
   - Frontend: `services/http.ts`, `services/api.ts`, `types/api.ts`, `types/chat.ts`,
     `components/ui/*`, `components/layout/*`, `hooks/usePolling.ts`, `utils/format.ts`, `utils/cn.ts`,
     `constants/ask.ts`, `constants/navigation.ts`.
   - Runtime: `docker-compose.yml`, Dockerfiles, `frontend/nginx.conf`, `frontend/scripts/dev.sh`,
     root `package.json`, `frontend/vite.config.ts`, `frontend/scripts/verify.sh`.
   If the file isn't shared and has few callers, this skill is overkill — say so and skip it.
2. **Grep every real caller** of the changed export — across `backend/app` and `frontend/src`, not just
   the module being worked on. State the count.
3. **For each caller, state the concrete effect**: unaffected / needs no change / would break, with
   `path:line` reasoning. Adding a field/export is safe; changing a signature, return shape, response
   field name or default is not.
4. **Backend ↔ frontend contract**: a changed response dict must be matched in the TS type and every
   component that reads it (and vice versa). A renamed request field breaks the other side silently
   (extra JSON fields are ignored by SQLModel).
5. **Database**: a change to a `table=True` class breaks existing `data/app.db` files — no migrations
   (`04-BUSINESS_RULES.md` §9).
6. **AI cost**: a change that adds an AI call to a shared path (e.g. every Ask request) multiplies CPU
   time for every caller — state the added seconds (`02-TESTING_VERIFICATION.md` §4).
7. **Specs / verification**: if the file was written from a change spec, note that `compare_change.py`
   will report it as changed and whether `verify.sh`'s `CHANGES` order or the dashboard-line filter
   covers it.

Stop once every real caller has a stated effect. Do not enumerate hypothetical future callers.
