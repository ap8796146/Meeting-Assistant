#!/usr/bin/env bash
# PreToolUse(Bash) guard for the read-only agents (reviewer, flow-verifier).
#
# Ported from CityWide-HRM. Blocks unambiguous mutations: git delivery/history ops,
# dependency installs, in-place file rewrites, recursive/forced deletes, writes into
# application source, and destructive Docker / data operations.
# Inspection and verification pass through: git diff/log/show/status, npx tsc -b,
# npx eslint, verify.sh, compare_change.py, grep, cat, ls, curl, and (for flow-verifier)
# `docker compose up -d --build backend|frontend`.
#
# Parser: the system python3 (node is installed via nvm here and may be missing from
# a hook's PATH). Fails CLOSED if python3 is missing.
#
# Exit 0 = allow, exit 2 = deny (stderr is returned to the agent).
set -u

deny() {
  printf 'BLOCKED by .claude/hooks/readonly-bash-guard.sh: %s\nThis agent is read-only with respect to the repository. Report the finding instead of changing the tree.\n' "$1" >&2
  exit 2
}

PY="$(command -v python3 || echo /usr/bin/python3)"
[ -x "$PY" ] || deny "guard cannot run (python3 not found)"

payload="$(cat 2>/dev/null)"
[ -z "$payload" ] && exit 0

cmd="$(printf '%s' "$payload" | "$PY" -c '
import json, sys
try:
    j = json.load(sys.stdin)
    sys.stdout.write(str((j.get("tool_input") or {}).get("command") or ""))
except Exception:
    sys.stdout.write("GUARD_PARSE_FAILED")
' 2>/dev/null)"

[ -z "$cmd" ] && exit 0
[ "$cmd" = "GUARD_PARSE_FAILED" ] && deny "guard could not parse the Bash command payload"

case "$cmd" in
  *"git commit"*|*"git push"*|*"git merge"*|*"git rebase"*|*"git reset"*|*"git revert"*|\
  *"git checkout"*|*"git switch"*|*"git cherry-pick"*|*"git stash"*|*"git apply"*|*"git clean"*|\
  *"git add"*|*"git rm"*|*"git restore"*|*"git branch "*|*"git tag "*|*"git filter-repo"*|\
  *"gh pr create"*|*"gh pr merge"*)
      deny "git write / delivery operation" ;;
  *"npm install"*|*"npm ci"*|*"npm uninstall"*|*"npm i "*|*"yarn add"*|*"pnpm add"*|\
  *"pip install"*|*"pip uninstall"*|*"prettier --write"*)
      deny "dependency install or repo-wide format" ;;
  *"sed -i"*|*"perl -i"*|*"rm -r"*|*"rm -f"*|*"truncate "*|\
  *"> frontend/src/"*|*">frontend/src/"*|*"tee frontend/src/"*|\
  *"> backend/app/"*|*">backend/app/"*|*"tee backend/app/"*|\
  *"> src/"*|*">src/"*|*"tee src/"*|*"> app/"*|*">app/"*)
      deny "in-place file modification or deletion" ;;
  *"docker compose down"*|*"docker-compose down"*|*"docker volume rm"*|*"docker system prune"*|\
  *"docker rm "*|*"docker compose rm"*|*"compose stop ollama"*|*"rm data"*|*" data/app.db"*" > "*|\
  *"pkill"*|*"killall"*|*"systemctl "*)
      deny "destructive Docker / data / process operation" ;;
esac

exit 0
