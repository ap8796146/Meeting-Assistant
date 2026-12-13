# 03 — Design rules (Meeting Assistant)

Tailwind CSS v4 only (`src/index.css` is just `@import "tailwindcss";`). No CSS files per component, no
CSS-in-JS, no UI library. **Light theme only** — there is no dark mode; do not add `dark:` classes
unless a spec asks for dark mode.

## §1 Layout

- `AppShell`: `flex min-h-screen bg-slate-50 text-slate-900`; dark sidebar (`bg-slate-900`, `w-64`,
  sticky, `hidden … md:flex`) on desktop, `MobileNav` below `md`.
- Page content: `main` with `px-4 py-6 sm:px-8 lg:px-10 lg:py-8`; every page starts with `PageHeader`
  (`title`, `description`, optional `actions` on the right, wraps on small screens).
- Breakpoints in use: `sm`, `md` (sidebar switch), `lg`, `xl`. Grids: `sm:grid-cols-2 xl:grid-cols-4` for
  stat rows, `lg:grid-cols-2` for card pairs. Check **mobile (≈375 px), tablet (≈768 px), desktop**.

## §2 Colour language (complete class names only)

| Meaning | Classes |
|---|---|
| Base text / surfaces | `text-slate-900/700/500/400`, `bg-white`, `bg-slate-50`, borders `border-slate-200` |
| Primary action, brand, search answers, citations | **indigo** (`bg-indigo-600 hover:bg-indigo-700`, `bg-indigo-50 text-indigo-600`) |
| Whole-meeting answer badge, meeting badge | **violet** (`bg-violet-50 text-violet-700`) |
| Attached document chip/badge | **sky** (`border-sky-200`, `bg-sky-50 text-sky-700`) |
| Success / done / added text | **emerald** |
| In progress / medium / tips / "Change" op | **amber** |
| Error / failed / high / "Remove" op | **red** |
| Follow-up rewrite (Model tab) | **rose** |

Status/priority/op styles are `Record<Union, string>` maps in `constants/` (`STATUS_STYLES`,
`PRIORITY_STYLES`, `CHANGE_OP_STYLES`, `CALL_KIND_STYLES`) — pills use `rounded-full px-2 py-0.5 text-xs
font-medium` (+ `ring-1 ring-inset` for status/priority/op).

## §3 Shared primitives (reuse, don't re-create)

| Need | Use |
|---|---|
| Button | `Button` — `variant`: `primary` / `secondary` / `ghost` / `danger` / `dangerGhost` (red text, for a destructive action that still needs a confirm step); `size`: `sm` / `md` / `lg` |
| Section box | `Card` (`title`, `description`, always `mb-8`) |
| Big number | `StatCard` (`label`, `value`, `icon`, `tone`: indigo / amber / emerald / red) |
| Label → value rows | `InfoList` (`components/model/`) |
| Toggle between options | `SegmentedControl` (generic over a string union; options `{ id, label }`) |
| Dropdown | `Select` (`w-full`) |
| Loading | `Spinner` |
| Errors | `ErrorBanner` (page level), red text/bubble inline |
| Nothing yet | `EmptyState` |
| Chat bubbles | `AssistantBubble` (`tone`: default / muted / error) |

Icons: `lucide-react` only, `h-4 w-4` in buttons/text, `h-5 w-5` in larger controls, `h-3.5 w-3.5` in
pills.

## §4 Text

`text-base` body (chat answers `leading-7`), `text-sm` secondary, `text-xs` meta (times, counts).
`whitespace-pre-wrap` for AI text and transcripts. `tabular-nums` for numeric table columns.

## §5 Long-running AI actions (UX rule)

Every AI action shows progress immediately (pending bubble with `Spinner` + a "this can take N seconds
on CPU" text, or a disabled button saying `Testing…`), disables its trigger while running, and reports
the time it took (`Answered in Ns`). Never leave the user without feedback for a multi-minute call.

## §6 Browser support

`field-sizing-content` (auto-growing chat textarea) works in Chrome/Edge only; elsewhere it stays one
line and scrolls — accepted.

## §7 UI Definition of Done

Before finishing any UI change, in Chrome on http://localhost:8080:
1. Mobile, tablet and desktop widths — nothing overflows, sidebar ↔ mobile nav switch still works.
2. Loading, empty, error and success states of the changed screen.
3. Keyboard: Enter / Shift+Enter in the chat, buttons reachable, `aria-label` on icon-only buttons.
4. No console errors (`read_console_messages`, errors only).
5. Colours follow §2; no literal hex, no dynamic class strings.
