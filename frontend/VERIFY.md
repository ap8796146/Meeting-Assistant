# Frontend verification checklist (spec v2)

Two steps:
1. **Automated:** `bash frontend/scripts/verify.sh`. It checks files, coding rules, design colours, TypeScript, build, lint, git ignore and API/proxy. It must end with `FAIL 0`.
2. **Manual (browser):** go through the boxes below. A script cannot check these because they need real clicks, audio and Ollama.

## Before you start

```bash
# One command: Ollama + backend in Docker, Vite (hot reload) on :8080
cd ~/meeting-assistant/frontend && npm run dev
```
Open http://localhost:8080, press **Ctrl+0** (100 % zoom), and open DevTools (F12) with the **Console** and **Network** tabs.
**The Console must show no red errors during any step.**

---

## Part A: App shell, stats, upload, meeting cards

| # | Do this | Expected | ✔ |
|---|---|---|---|
| A1 | Look at the browser tab | Title "Meeting Assistant" | ☐ |
| A2 | Desktop width | Dark left sidebar: mic logo + "Meeting Assistant / Offline · Private · Local AI", 3 nav items with icons (Meetings, Tasks, Ask), status box at the bottom. Main area uses the full width | ☐ |
| A3 | Sidebar status box | Green dot "AI engine online" + Model `meeting-qwen`, Embeddings `nomic-embed-text`, Indexed chunks N | ☐ |
| A4 | Make the window narrow (< 768 px) or use DevTools device mode | Sidebar hidden; white top bar with mic + title + 3 icon buttons; active one is indigo | ☐ |
| A5 | Stats row | 4 cards: Total meetings (indigo), Processing (amber), Completed (green), Failed (red) | ☐ |
| A6 | Click Upload with no title or file | Red text "Please add a title and choose an audio file." | ☐ |
| A7 | Drag an .mp3 onto the dashed box | Box turns indigo while dragging; after the drop it shows the file name + size (e.g. "8.7 MB") | ☐ |
| A8 | Click the dashed box instead | File picker opens; the chosen file shows the same way | ☐ |
| A9 | Enter a title, click "Upload & process" | Button shows a spinner + "Uploading…" and is disabled. Then green "Uploaded! Meeting #N…"; title and dropzone are reset | ☐ |
| A10 | Watch the new card | Amber badge with spinner; 3-step bar Transcribe → Extract → Index (current step pulses indigo, finished steps green) → green "Done" badge, bar disappears | ☐ |
| A11 | Stats while processing | "Processing" counts up, then "Completed" goes up when done | ☐ |
| A12 | When Done | Summary shown on the card, max 3 lines; chunk count in the sidebar goes up (within 15 s) | ☐ |
| A13 | "Uploaded …" time on a card | Your **local** time, not UTC | ☐ |
| A14 | Network tab | `meetings` request about every 5 s **only** while something is processing | ☐ |
| A15 | Stop the backend | Sidebar box turns red "Backend offline" within 15 s; start it again → green | ☐ |
| A16 | Failed meeting (stop Ollama, upload) | Red error text on the card + "Retry" button. Clicking Retry does **not** open the detail view; status goes to Queued | ☐ |
| A17 | `git status` | No `frontend/node_modules` or `frontend/dist` | ☐ |

## Part B: Meeting details and task board (spec §B9)

| # | Do this | Expected | ✔ |
|---|---|---|---|
| B0 | Open a meeting → red **Delete** → **Cancel**, then **Delete** → **Delete for good** (use a throwaway meeting!) | Confirm box appears/disappears; after delete you are back on the list, counts updated; `DELETE` on a meeting that is processing → 409 | ☐ |
| B1 | Hover a Done meeting card | Border turns light indigo, title indigo, "View details ›" appears bottom-right | ☐ |
| B2 | Click the card (also try Tab to focus + Enter) | Detail page: big title, date, "Uploaded …" time, status badge, **Re-run AI** and **Re-transcribe** buttons | ☐ |
| B3 | Layout on a wide screen | Left 2/3: Summary, "Decisions (N)", "Action items (N)". Right 1/3: Transcript card that stays in view (sticky) as you scroll | ☐ |
| B4 | Transcript | "N segments", rows `00:12  text…` with indigo times, scrolls inside the card | ☐ |
| B5 | Type a word in "Search the transcript" | Only matching lines remain; nonsense word → "No lines match “…”." | ☐ |
| B6 | Decisions | Each decision has a small indigo gavel icon (or "No decisions were recorded.") | ☐ |
| B7 | Action items | Indigo note "AI-generated — please review owners and deadlines…" (only when there are tasks) | ☐ |
| B8 | "← Back to meetings" | Returns to the grid | ☐ |
| B9 | Tick a task | Struck through at once, moves below pending ones. **F5**, open again: still done | ☐ |
| B10 | Untick it | Back to pending; persists after F5 | ☐ |
| B11 | Pencil → change owner, deadline, priority → Save | Row updates. Network → PATCH body has **only** the changed fields. Persists after F5 | ☐ |
| B12 | Pencil → change nothing → Save | **No** PATCH request; form closes | ☐ |
| B13 | Pencil → clear the owner → Save | PATCH sends `"owner": null`; row shows "Unassigned" | ☐ |
| B14 | "+ Add task" → fill in → Add task | Form opens on click; new task appears in this meeting; form closes; persists after F5 | ☐ |
| B15 | Priority badge colours | High = red, Medium = amber, Low = grey | ☐ |
| B16 | Sort order | Pending before done → High, Medium, Low → earliest deadline (no deadline last) | ☐ |
| B17 | Stop the backend, tick a task | Checkbox flips, then **flips back**; red banner "Could not save the task: …". Start the backend again | ☐ |
| B18 | **Re-run AI** on a Done meeting (Ollama running) | Browser asks to confirm (warns your edits are replaced). OK → status Queued → Finding tasks → Indexing → Done, with the progress bar; buttons hidden while processing | ☐ |
| B19 | Click Cancel in that confirm dialog | Nothing happens (no request in Network) | ☐ |
| B20 | **Re-transcribe** | Network shows `POST /api/meetings/N/reprocess?retranscribe=true` | ☐ |
| B21 | Failed meeting → open it | Red error banner under the header; Re-run AI / Re-transcribe work **without** a confirm dialog | ☐ |
| B22 | **Tasks** tab | 3 stat cards: Pending (amber), Completed (green), High priority open (red); tasks from **all** meetings, each with a mic icon + meeting title | ☐ |
| B23 | Filter buttons | Opens on **Pending**; All / Done switch the list; stat cards do **not** change | ☐ |
| B24 | Type part of an owner name ("rah") | List narrows while typing, not case-sensitive; nothing matches → "No tasks match these filters." | ☐ |

## Part C: Ask your meetings (spec §C5, needs Ollama running)

| # | Do this | Expected | ✔ |
|---|---|---|---|
| C1 | Open **Ask** | Header "Ask your meetings"; on the right a **"Search in"** dropdown showing "All meetings (N)", N = number of Done meetings | ☐ |
| C2 | Empty chat | Sparkles icon, "Ask anything about your meetings", 4 chips (main decisions / problems / authentication issue / after the release) | ☐ |
| C3 | Click a chip | Indigo bubble on the right with the question; it is sent at once | ☐ |
| C4 | While waiting | Grey bubble with sparkles avatar: spinner + "Thinking… this can take 10–40 seconds on CPU."; Send button disabled | ☐ |
| C5 | Ask "What is wrong with the authentication?" | White answer bubble with small indigo number badges; "Answered in 14.2s · 3 sources searched"; **SOURCES** cards: number, meeting title, `mm:ss` time, 2-line text preview, "date · match NN%" | ☐ |
| C6 | Click a number badge in the answer | That source card gets an indigo border/ring, **expands** to the full text and scrolls into view | ☐ |
| C7 | Click a source card header | Expands / collapses the text (arrow rotates) | ☐ |
| C8 | Non-cited sources | Hidden under "Show N other matches"; click → they appear, link changes to "Hide …" | ☐ |
| C9 | Ask "What was the cricket match score?" | Grey bubble "I couldn't find anything about that in your meetings." + "Checked in 0.Xs", **no** sources, fast | ☐ |
| C10 | "Search in" → pick one meeting, ask | All source cards show **that** meeting's title | ☐ |
| C11 | Type, then Shift+Enter, then more text | Textarea gets a new line and **grows** (up to a max height, then scrolls). Enter sends | ☐ |
| C12 | `sudo systemctl stop ollama`, ask | Red bubble with a warning icon: "503: AI engine (Ollama) is not running. Start it with: …"; you can still type and ask. Run `sudo systemctl start ollama` afterwards | ☐ |
| C13 | Several questions | Chat scrolls to the newest message automatically | ☐ |
| C14 | "Clear" button (only visible when there are messages) | Conversation empties, chips are back; the button is disabled while waiting | ☐ |
| C15 | Switch to another tab and back | Conversation is gone (expected, spec says "fine for now") | ☐ |

> After the whole-meeting change: the chips are now *Summarize this meeting / What was the conclusion? / What problems were discussed? / Who is working on what?*, the thinking text says "10–60 seconds", and in C2/C3 the first two chips go to whole-meeting mode.

## Whole-meeting answer mode (change spec `meeting-assistant-whole-meeting-mode.md` §1.7)

| # | Ask tab settings | Question | Expected | ✔ |
|---|---|---|---|---|
| W0 | Open **Ask** | — | Header shows **"Answer from"** with Auto / Whole meeting / Search (Auto selected), then "Search in" | ☐ |
| W1 | Auto · one meeting | "make a conclusion of this meeting" | Violet badge **"Based on the full meeting: <title>"**; bullets about how the meeting **ended**, with `(mm:ss)` times; "Answered in Ns" with **no** "sources searched" and **no** source cards | ☐ |
| W2 | Auto · All meetings | "What was the conclusion?" | Whole-meeting answer; badge says **"All meetings"** | ☐ |
| W3 | Auto · any | "What is wrong with the authentication?" | Normal search answer: `[1]` badges + source cards (unchanged) | ☐ |
| W4 | Whole meeting · one meeting | any question, e.g. "Who is working on what?" | Always the violet badge (full transcript used) | ☐ |
| W5 | Search · one meeting | "Summarize this meeting" | Forced search: source cards, no violet badge | ☐ |
| W6 | Auto · All meetings | "What was the cricket match score?" | Not-found bubble, fast (search mode) | ☐ |
| W6b | Auto · **one** meeting | a broad question with no keyword, e.g. "How did it end?" (or one the search can't match) | Search finds nothing → falls back to the violet "Based on the full meeting" answer instead of the not-found bubble (slower) | ☐ |
| W6c | Auto · All meetings | "What was the conclusion?" | Whole-meeting answer grounded in the meeting (not the "doesn't seem to contain" bubble); badge "All meetings" | ☐ |
| W6d | New chat · Auto · All meetings | "why?" | Grey bubble "Why what? Ask a full question…", instant, no sources. With history, "why?" is still rewritten and answered | ☐ |
| W6e | Auto · any | "github access ke baare me kya bola gaya?" | Answer in Latin letters (Hinglish/English), not Devanagari | ☐ |
| W6f | Follow-up with history | a question the AI only re-cases (e.g. lower-case first letter) | No "Understood as" line; a real rewrite ("why?") still shows it | ☐ |
| W7 | Terminal | `curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:8080/api/ask -H 'Content-Type: application/json' -d '{"question":"x","mode":"banana"}'` | **422** | ☐ |
| W8 | — | Note W1's answer time | ~30–90 s for a 10-minute meeting on CPU | ☐ |

## Offline check (spec rule 1)

| # | Do this | Expected | ✔ |
|---|---|---|---|
| O1 | Wi-Fi off, reload | Everything loads, icons included; Network tab shows **no** requests to other hosts | ☐ |

---

## Known, intentional deviations from the spec text

**None in the code.** All Parts A, B and C (82 code blocks) are **identical** to the spec; `verify.sh` checks this with `scripts/compare_spec.py`.

- **ESLint `react-hooks/set-state-in-effect`** flags the "load on mount" effect in 4 data hooks. This is the spec's own pattern (state is set only after `await`). The verify script excludes only this rule.

## Known limitations in the spec's code (not changed, small fixes if you want them)

- **Detail page on load error:** if opening a meeting fails (backend down, or the meeting was deleted), the page shows the red error **and** "Loading meeting…", which never finishes. "Back to meetings" still works.
- **Chat textarea auto-grow** uses the CSS `field-sizing: content`, which works in Chrome/Edge 123+. In Firefox and Safari the box stays one line high and scrolls (still fully usable).
- **Enter while typing with an IME** (e.g. Hindi/Japanese input): Enter sends immediately instead of confirming the composed word, because `ChatInput` doesn't check `isComposing`.
