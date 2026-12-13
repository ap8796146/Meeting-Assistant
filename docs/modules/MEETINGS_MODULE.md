# MEETINGS module

Upload a recording, process it (Whisper → Qwen → Chroma), view its summary, decisions, tasks and
transcript, reprocess it, and delete it. Index entry: `.claude/rules/05-MODULE_GUIDE.md`.

> Created 2026-12-12 with the *delete meeting* change. Sections below cover what was read or tested for
> that change; anything else is labelled **Needs confirmation**. **Provisional** until a reviewer /
> flow-verifier confirms it.

## Purpose
Turn an audio recording into a processed meeting the rest of the app (tasks, Ask, documents) works from.

## Features & user flows
- Upload (title, optional date, audio file) → card appears with live pipeline progress.
- Open a meeting → header (title, date, uploaded time, status) with *Re-run AI*, *Re-transcribe*, *Delete*.
- **Delete**: red *Delete* → inline red confirm box (*Cancel* / *Delete for good*) → back to the list.
  Observed in Chrome on :8080 (2026-12-12).

## Screens & navigation
`MeetingsPage` shows the list (stats, upload card, grid) or, when a meeting is selected,
`MeetingDetailView` (local `selectedId` state; `onBack` clears it and refreshes the list).

## Entry points
- Backend (`backend/app/main.py`): `POST /api/meetings`, `GET /api/meetings`, `GET /api/meetings/{id}`,
  `POST /api/meetings/{id}/reprocess`, **`DELETE /api/meetings/{id}`**.
- Frontend: `pages/MeetingsPage.tsx`; `hooks/useMeetings.ts`, `hooks/useMeetingDetail.ts`.

## Architecture & folder structure
- Backend: `services/pipeline.py` (`process_meeting` → `_process`, one at a time via `_pipeline_lock`;
  `processing_meeting_id` = the meeting being processed now), `services/transcriber.py`,
  `services/extractor.py`, `services/indexer.py`.
- Frontend: `components/meetings/*` (`MeetingDetailHeader`, `MeetingDetailView`, `MeetingCard`,
  `MeetingGrid`, `UploadCard`, `PipelineProgress`, `StatusBadge`, `SummarySection`, `DecisionList`,
  `TranscriptView`, …).

## State management
Hook-local `useState`. `useMeetingDetail` exposes `deleting` and `remove()` (returns `true` when the
meeting is gone). The confirm box is local state (`confirmingDelete`) in `MeetingDetailHeader`.

## API dependencies & request/response contracts
Read from the code:
- `DELETE /api/meetings/{id}` → `200 {"deleted": true, "meeting_id": id}`; `404 {"detail": "Meeting not
  found"}`; `409 {"detail": "This meeting is being processed right now. Wait until it finishes, then
  delete it."}`. Frontend: `api.deleteMeeting(id)` in `services/api.ts`.
- Other endpoints: **Needs confirmation** (not re-read for this change).

## AI behaviour
None in the delete path. Processing: see `.claude/rules/04-BUSINESS_RULES.md` §2–§3.

## Business rules
`.claude/rules/04-BUSINESS_RULES.md` §2 (lifecycle, delete rules). Delete order: search chunks →
action items → decisions → meeting row (commit) → audio file (`Path(audio_file).name` under
`config.UPLOAD_DIR`, `missing_ok`).

## Validation rules
Upload extensions: `ALLOWED_EXTENSIONS` in `main.py`. Delete: only the 404/409 checks above.

## Privacy & data storage
Delete removes the meeting from `data/app.db`, `data/chroma/` and `data/uploads/`. It is permanent —
there is no trash. Ids are reused by SQLite after a delete (observed: a new meeting got the deleted id).

## UI states (loading/empty/success/error) & styling conventions
Delete button `Button variant="dangerGhost"`; confirm box `border-red-200 bg-red-50`; *Delete for good*
`variant="danger"` with a `Spinner` while deleting; both confirm buttons disabled while deleting; errors
go to the page `ErrorBanner` ("Could not delete the meeting: …").

## Shared dependencies
`components/ui/Button` (new `dangerGhost` variant), `components/ui/Spinner`, `services/http.ts`,
`indexer.remove_meeting`.

## Cross-module dependencies
Deleting removes the meeting's tasks (tasks module) and its search chunks (ask module). The Ask page's
meeting list refreshes when the page mounts. **Needs confirmation:** behaviour of an open Ask chat that
still has the deleted meeting selected in "Search in".

## Known gotchas & technical decisions
- Inline confirm instead of `window.confirm` (which *Re-run AI* uses): browser dialogs block testing and
  this action is irreversible.
- Narrow race: if the pipeline picks the meeting up between the 409 check and the commit, its later
  status write fails on the deleted row (logged in the backend; no data left behind). Accepted.
- `processing_meeting_id` is a module-level variable — correct for the single backend process the app
  runs; not shared across multiple workers.

## Known limitations & pending functionality
No delete from the meeting card (detail view only). No undo.

## Testing & verification
2026-12-12, on throwaway meetings only: 404 (unknown id), 409 (delete during processing), Chrome flow
(Delete → Cancel → Delete → Delete for good → list shows 2 meetings), full cleanup (1 task, 1 decision,
1 chunk, audio file → all removed; index 19 → 18), real meetings 1 and 2 untouched.

## Representative files
`backend/app/main.py` (`delete_meeting`), `backend/app/services/pipeline.py`,
`frontend/src/components/meetings/MeetingDetailHeader.tsx`, `frontend/src/hooks/useMeetingDetail.ts`.
