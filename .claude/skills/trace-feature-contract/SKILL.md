---
name: trace-feature-contract
description: Use when tracing a named component/function/endpoint through Meeting Assistant (backend and frontend) before writing a contract or plan — confirms it exists, finds real callers, the real API shape on both sides, and the real data flow, citing file:line for load-bearing findings only.
---

Method for tracing one named thing through Meeting Assistant. Not a general codebase search — this is for
confirming and mapping a *specific* symbol the request (or change spec) already names.

1. **Confirm existence first.** `Grep` the exact identifier (component, function, endpoint path like
   `/api/ask`, constant) in `backend/app` and `frontend/src` before anything else. Zero hits → report
   NOT FOUND, do not substitute the nearest match. Multiple unrelated hits → AMBIGUOUS, list them.
2. **Find the real definition.** The file that defines it, not one that mentions it. Cite `path:line`.
   Endpoints are defined only in `backend/app/main.py`; request models in `backend/app/models.py`.
3. **Find callers that matter.** Backend: who imports the service function (`from . import answerer`,
   `answerer.meeting_material(`). Frontend: who calls the `api.*` function / imports the component or
   hook. Cite the callers that actually invoke it.
4. **API shape, from both ends — never from a type name.** Backend: the endpoint, its request model
   (validation → 422), the dict the service returns, the error mapping (`01-CODING_STANDARDS.md` §5).
   Frontend: the `api.ts` function, the TS type, and what the component reads. Compare field by field;
   a mismatch is a finding. Cite `path:line` on both sides.
5. **Data flow, real files.** User action → component → hook → `api.*` → `request()` → endpoint →
   service → Ollama / Chroma / SQLite / `data/tmp_docs` → response → UI.
6. **AI step (if any).** The prompt constant, the `NOT_FOUND`/validation handling, the `llm_stats.record`
   kind, and the expected time cost (`02-TESTING_VERIFICATION.md` §4).
7. **Existing pattern to copy.** Name one real file that already does the closest analogous thing.
8. **Tag every claim** VERIFIED (`path:line`) or ASSUMED (state what would confirm it).

Stop once the named thing's definition, callers, shape and one pattern are each VERIFIED or explicitly
ASSUMED — do not keep expanding the trace to files that don't bear on the request.
