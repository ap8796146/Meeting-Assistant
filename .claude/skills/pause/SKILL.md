---
name: pause
description: Use when the developer invokes /pause or explicitly asks Claude to stop everything and check in — halts new work, stops this session's own background subagents/commands via supported controls, and reports a checkpoint. Does not touch the developer's dev server, Docker stack or other processes, and cannot interrupt a tool call already in progress.
---

# /pause — stop and checkpoint

Invoked when the developer wants Claude to stop expanding scope right now and tell them exactly where
things stand. This is a deliberate brake, not an emergency kill switch — read the limitation below before
using it, and state that limitation to the developer every time.

## What to do, in order

1. **Stop starting anything new immediately.** No new `Agent` calls, `Bash` commands, `Edit`/`Write`
   calls, or verification commands from this point on, until the developer explicitly says to resume.
2. **Inventory what this session actually has running**, using only supported controls:
   - `ListAgents` — any subagents this session spawned, still active.
   - Any background `Bash` (`run_in_background`) or `Monitor` calls started earlier in this
     conversation (long AI test runs, a dev server a flow-verifier started) — you already have their
     task IDs. There is no tool that enumerates arbitrary OS processes, so this inventory is scoped to
     what *this session* started and tracked.
3. **Stop what this session owns, using `TaskStop`** — pass the task/agent ID for each item from step 2.
   Report per item whether it succeeded.
4. **Do not stop anything this session did not start.** Never run `pkill`/`killall`/a process scan, never
   `docker compose down`/`stop`, never touch the developer's `npm run dev` on :8080 or the Docker
   backend/Ollama. If they are running, leave them and just note that they're up. (An AI request already
   sent to Ollama keeps running inside the container until it finishes — say so.)
5. **Produce the checkpoint** (format below) and then stop. Wait for the developer's explicit next
   instruction — do not keep investigating, do not "just finish this one thing."

## Checkpoint format

# PAUSE CHECKPOINT

## Changed So Far
`git status --short` / `git diff --stat` — what's actually different on disk right now.

## Was Running
Every subagent/background command/monitor this session had active, from step 2's inventory.

## Stopped
Each one from above → stopped (via `TaskStop`) or not applicable (nothing was running).

## Could Not Stop
Anything that failed to stop, or was already finished/not stoppable by these tools — with why.

## Unfinished
What the current task still needs, in plain terms — so the developer can decide whether to resume,
redirect, or drop it.

## Limitation — read this every time
**This skill cannot interrupt a tool call already in progress, and it cannot act while your `/pause`
message is still queued behind Claude's current turn.** A skill only runs once Claude reads your message
— if a long `Bash` command (e.g. a multi-minute AI check), an in-flight `Agent` call, or a large edit is
executing when you type `/pause`, that call runs to completion (or until it errors) before this skill's
stop logic gets a turn. Never claim `/pause` guarantees an immediate or complete stop.

**For an actual immediate interrupt, use your editor's own control, not a skill:**
- The **Esc key** while Claude is generating (documented CLI/interactive behaviour; should also work when
  the chat panel has focus in the VS Code extension).
- In the VS Code extension, the **Stop/Cancel button in the chat input area** while a response streams.
- If neither is obvious: Command Palette (`Ctrl+Shift+P`) → search "Claude" for a stop/cancel command,
  or **Preferences: Open Keyboard Shortcuts** → search "Claude".
- **The exact button label and keybinding have not been visually confirmed for this VS Code build** —
  Claude cannot see your UI.
