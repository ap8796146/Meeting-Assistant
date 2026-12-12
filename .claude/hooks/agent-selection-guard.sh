#!/usr/bin/env bash
# PreToolUse(Agent) guard: ONLY this repo's project agents may be delegated to.
#
# Ported from CityWide-HRM. Policy is DEFAULT DENY. The call is allowed only if the
# payload positively identifies exactly one subagent_type and that type is in ALLOWED.
# Everything else is blocked: the built-in catch-alls (general-purpose, Explore, Plan,
# claude, fork, web-fetch, …), an unknown type, an OMITTED type (the Agent tool defaults
# to general-purpose when subagent_type is absent), an ambiguous payload, and an
# unreadable payload.
#
# Rationale: the built-ins arrive knowing nothing about this repo, so each call
# re-inlines instructions and re-derives context the five project agents already carry.
#
# Parser: the system python3 (always on PATH on this machine). node is NOT used because
# it is installed via nvm here and may be missing from a hook's PATH — HRM's node-based
# version would then fail closed and block every agent.
#
# Exit 0 = allow, exit 2 = deny (stderr is returned to the model).
# To permit another agent, add its name to ALLOWED.

set -u

ALLOWED="planner contract executor reviewer flow-verifier"

deny() {
  printf 'BLOCKED by .claude/hooks/agent-selection-guard.sh: %s

Only this repository'"'"'s own agents may be delegated to: planner, contract, executor,
reviewer, flow-verifier (see .claude/agents/README.md). The built-in agents — general-purpose,
Explore, Plan, claude, fork — are blocked here on purpose: they carry none of this repo'"'"'s
rules, so each call re-inlines instructions and re-derives context the five project agents
already have.

Do NOT retry with a different built-in agent, and do NOT omit subagent_type (that defaults to
general-purpose). Either delegate to planner / contract / executor / reviewer / flow-verifier,
or do the work directly in the main conversation under CLAUDE.md.
' "$1" >&2
  exit 2
}

payload="$(cat 2>/dev/null)" || deny "could not read the hook payload"
[ -z "${payload:-}" ] && deny "empty hook payload — cannot confirm the requested agent"

sub=""
PY="$(command -v python3 || echo /usr/bin/python3)"

if [ -x "$PY" ]; then
  sub="$(printf '%s' "$payload" | "$PY" -c '
import json, sys
try:
    j = json.load(sys.stdin)
    t = (j.get("tool_input") or {}).get("subagent_type")
    sys.stdout.write(t if isinstance(t, str) else "")
except Exception:
    sys.stdout.write("__PARSE_FAILED__")
' 2>/dev/null)" || sub="__PARSE_FAILED__"
  [ -z "$sub" ] && sub="__ABSENT__"
else
  # Fallback with no interpreter: scan for the key directly. Require exactly one
  # distinct value, so a prompt echoing the key cannot smuggle a different one past us.
  vals="$(printf '%s' "$payload" \
    | grep -oE '"subagent_type"[[:space:]]*:[[:space:]]*"[^"]*"' \
    | sed -E 's/.*:[[:space:]]*"([^"]*)"$/\1/' \
    | sort -u)"
  count="$(printf '%s' "$vals" | grep -c . || true)"
  if [ "$count" = "1" ]; then
    sub="$vals"
  elif [ "$count" = "0" ]; then
    sub="__ABSENT__"
  else
    deny "payload names more than one subagent_type — ambiguous, refusing to guess"
  fi
fi

case "$sub" in
  __PARSE_FAILED__) deny "hook payload was not valid JSON — cannot confirm the requested agent" ;;
  __ABSENT__)       deny "no subagent_type was given (the Agent tool defaults to general-purpose)" ;;
esac

for a in $ALLOWED; do
  [ "$sub" = "$a" ] && exit 0
done

deny "subagent_type \"$sub\" is not one of this repository's agents"
