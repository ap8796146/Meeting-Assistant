#!/usr/bin/env bash
# Automated checks for the frontend spec (meeting-assistant-frontend-spec.md).
# Run from anywhere:  bash frontend/scripts/verify.sh
# Needs: backend on :8000. Dev server (npm run dev) or Docker on :8080 is optional (proxy checks skipped if down).

cd "$(dirname "$0")/.." || exit 1
PASS=0; FAIL=0; SKIP=0
ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
bad()  { echo "  ❌ $1"; FAIL=$((FAIL+1)); }
skip() { echo "  ⏭️  $1"; SKIP=$((SKIP+1)); }
section() { echo; echo "== $1"; }

# ---------------------------------------------------------------- 1. files
section "1. Folder structure (spec v2 §5, Part B §B1, Part C §C1)"
FILES=(
  main.tsx App.tsx index.css
  types/api.ts types/navigation.ts types/tasks.ts types/chat.ts
  constants/config.ts constants/navigation.ts constants/status.ts constants/priority.ts constants/tasks.ts constants/ask.ts
  utils/cn.ts utils/errors.ts utils/format.ts utils/query.ts utils/transcript.ts utils/tasks.ts
  utils/id.ts utils/citations.ts
  services/http.ts services/api.ts
  hooks/usePolling.ts hooks/useMeetings.ts hooks/useHealth.ts
  hooks/useTaskMutations.ts hooks/useMeetingDetail.ts hooks/useActionItems.ts hooks/useAsk.ts
  components/ui/Button.tsx components/ui/Card.tsx components/ui/EmptyState.tsx components/ui/ErrorBanner.tsx
  components/ui/Input.tsx components/ui/Label.tsx components/ui/Spinner.tsx components/ui/StatCard.tsx
  components/ui/Checkbox.tsx components/ui/Select.tsx components/ui/SegmentedControl.tsx
  components/layout/AppShell.tsx components/layout/Sidebar.tsx components/layout/Brand.tsx
  components/layout/NavButton.tsx components/layout/MobileNav.tsx components/layout/HealthStatus.tsx
  components/layout/PageHeader.tsx
  components/meetings/UploadCard.tsx components/meetings/FileDropzone.tsx components/meetings/MeetingStats.tsx
  components/meetings/MeetingGrid.tsx components/meetings/MeetingCard.tsx components/meetings/PipelineProgress.tsx
  components/meetings/StatusBadge.tsx components/meetings/MeetingDetailView.tsx components/meetings/MeetingDetailHeader.tsx components/meetings/SummarySection.tsx
  components/meetings/DecisionList.tsx components/meetings/TranscriptView.tsx
  components/tasks/TaskList.tsx components/tasks/TaskRow.tsx components/tasks/TaskEditForm.tsx
  components/tasks/AddTaskForm.tsx components/tasks/TaskFilters.tsx components/tasks/PriorityBadge.tsx
  components/tasks/ReviewNotice.tsx components/tasks/TaskFields.tsx components/tasks/TaskStats.tsx
  components/ask/AssistantBubble.tsx components/ask/AnswerText.tsx components/ask/SourceCard.tsx
  components/ask/SourceList.tsx components/ask/AnswerBlock.tsx components/ask/AssistantMessage.tsx
  components/ask/MessageBubble.tsx components/ask/SuggestedQuestions.tsx components/ask/ChatWindow.tsx
  components/ask/ChatInput.tsx components/ask/MeetingScopeSelect.tsx
  pages/MeetingsPage.tsx pages/TasksPage.tsx pages/AskPage.tsx
)
missing=0
for f in "${FILES[@]}"; do [ -f "src/$f" ] || { bad "missing src/$f"; missing=1; }; done
[ $missing -eq 0 ] && ok "all ${#FILES[@]} spec files exist"
for f in src/App.css src/assets src/hooks/usePooling.ts src/constants/constant.ts src/constants/tabs.ts \
         src/components/ui/Tabs.tsx src/components/ask/ChatMessage.tsx src/components/layout/{Header,TabNav,HealthPill}.tsx src/components/meetings/{UploadForm,MeetingList,MeetingItem}.tsx; do
  [ -e "$f" ] && bad "leftover file should be removed: $f"
done
[ ! -e src/App.css ] && [ ! -e src/assets ] && ok "template files and v1 files (tabs, Header, UploadForm…) removed"

# ---------------------------------------------------------------- 1b. spec text
section "1b. Code identical to the spec's complete code (Parts A, B and C)"
SPEC="${SPEC:-$HOME/Downloads/meeting-assistant-frontend-spec (3).md}"
# Change specs, OLDEST first (each later one may change files again)
CHANGES=(
  "$HOME/Downloads/meeting-assistant-whole-meeting-mode (1).md"
  "$HOME/Downloads/meeting-assistant-memory-A-conversation.md"
  "$HOME/Downloads/meeting-assistant-document-chat.md"
)
SUPERSEDED=""
for c in "${CHANGES[@]}"; do
  [ -f "$c" ] && SUPERSEDED="$SUPERSEDED $(python3 -I scripts/compare_change.py "$c" --list | tr '\n' ' ')"
done
if [ -f "$SPEC" ]; then
  if SUPERSEDED="$SUPERSEDED" python3 -I scripts/compare_spec.py "$SPEC"; then ok "every spec code block matches the project file"; else bad "files differ from the spec (diff above)"; fi
else
  skip "spec not found at $SPEC (run with SPEC=/path/to/spec.md)"
fi
section "1c. Change specs applied (whole-meeting mode → memory A → document chat)"
LATER=""   # files changed by a newer spec are only checked against that newer spec
# …and files deliberately changed after their spec (scripts/spec_overrides.txt)
[ -f scripts/spec_overrides.txt ] && LATER="$(sed -e 's/#.*//' scripts/spec_overrides.txt | tr -s ' \n' ' ')"
for (( i=${#CHANGES[@]}-1; i>=0; i-- )); do
  c="${CHANGES[$i]}"
  if [ ! -f "$c" ]; then skip "change spec not found: $c"; continue; fi
  echo "  $(basename "$c"):"
  if SKIP="$LATER" python3 -I scripts/compare_change.py "$c"; then ok "$(basename "$c") applied"; else bad "$(basename "$c") not fully applied (see above)"; fi
  LATER="$LATER $(python3 -I scripts/compare_change.py "$c" --paths | tr '\n' ' ')"
done

# ---------------------------------------------------------------- 2. config
section "2. Config (spec v2 §A1, §4)"
grep -q "'/api': 'http://127.0.0.1:8000'" vite.config.ts && ok "vite proxy /api → :8000" || bad "vite proxy missing"
grep -q "tailwindcss()" vite.config.ts && ok "tailwind vite plugin" || bad "tailwind plugin missing"
grep -q '"@/\*"' tsconfig.app.json && ok "@/ path in tsconfig.app.json" || bad "@/ path missing in tsconfig.app.json"
grep -q '"@/\*"' tsconfig.json && ok "@/ path in tsconfig.json" || bad "@/ path missing in tsconfig.json"
grep -q "<title>Meeting Assistant</title>" index.html && ok "index.html title is 'Meeting Assistant'" || bad "index.html title wrong"
grep -q '"lucide-react"' package.json && [ -d node_modules/lucide-react ] && ok "lucide-react installed" || bad "lucide-react not installed"
grep -q '@import "tailwindcss"' src/index.css && ok "index.css imports tailwind" || bad "index.css wrong"

# ---------------------------------------------------------------- 3. rules
section "3. Coding rules (spec §1)"
r=$(grep -rnE "https?://" src index.html | grep -v "^src/.*//.*http" ); \
  [ -z "$r" ] && ok "offline: no external URLs in src/ or index.html" || { bad "external URL found:"; echo "$r"; }
r=$(grep -rn "fetch(" src --include=*.ts --include=*.tsx | grep -v "^src/services/"); \
  [ -z "$r" ] && ok "fetch() only used in services/" || { bad "fetch outside services:"; echo "$r"; }
r=$(grep -rnE "from '\.\./" src); \
  [ -z "$r" ] && ok "no ../ imports (uses @/ alias)" || { bad "relative ../ imports:"; echo "$r"; }
r=$(grep -rnE "^\s*(export\s+)?(const\s+)?enum\s" src); \
  [ -z "$r" ] && ok "no enum" || { bad "enum found:"; echo "$r"; }
r=$(grep -rnE '(bg|text|border|ring)-\$\{' src); \
  [ -z "$r" ] && ok "no dynamic Tailwind class names" || { bad "dynamic classes:"; echo "$r"; }
r=$(grep -rln "export default" src | grep -v "^src/App.tsx$"); \
  [ -z "$r" ] && ok "named exports everywhere except App.tsx" || { bad "default export in:"; echo "$r"; }
r=$(grep -rnE "(bg|text|border|ring)-blue-" src); \
  [ -z "$r" ] && ok "design: primary colour is indigo (no leftover blue classes)" || { bad "blue classes left:"; echo "$r"; }
r=$(grep -rn "setInterval" src | grep -v "^src/hooks/usePolling.ts"); \
  [ -z "$r" ] && ok "setInterval only in usePolling" || { bad "setInterval elsewhere:"; echo "$r"; }
grep -q "clearInterval" src/hooks/usePolling.ts && ok "usePolling clears its interval" || bad "no clearInterval"
r=$(grep -rn "created_at" src/components | grep -v formatDateTime); \
  [ -z "$r" ] && ok "timestamps shown via formatDateTime" || { bad "raw created_at shown:"; echo "$r"; }

# ---------------------------------------------------------------- 4. compile
section "4. TypeScript + build (spec §1 rule 9)"
if npx tsc -b >/tmp/verify-tsc.log 2>&1; then ok "npx tsc -b → no errors"; else bad "tsc errors:"; cat /tmp/verify-tsc.log; fi
if npm run build >/tmp/verify-build.log 2>&1; then ok "npm run build succeeds"; else bad "build failed:"; tail -20 /tmp/verify-build.log; fi
grep -q "field-sizing" dist/assets/*.css && ok "chat textarea auto-grow CSS (field-sizing) is in the build" || bad "field-sizing CSS missing from build"
r=$(grep -rlE "https?://(fonts|cdn|unpkg)" dist 2>/dev/null); \
  [ -z "$r" ] && ok "build output has no CDN / Google Fonts links" || bad "CDN link in dist: $r"
lint_other=$(npx eslint src --rule 'react-hooks/set-state-in-effect: off' 2>&1 | grep -E "error")
[ -z "$lint_other" ] && ok "eslint: no errors (set-state-in-effect rule excluded, see VERIFY.md)" \
  || { bad "eslint errors:"; echo "$lint_other"; }

# ---------------------------------------------------------------- 5. git
section "5. Git hygiene (spec §A12)"
cd ..
git check-ignore -q frontend/node_modules && ok "node_modules ignored" || bad "frontend/node_modules not ignored"
git check-ignore -q frontend/dist && ok "dist ignored" || bad "frontend/dist not ignored"
cd frontend

# ---------------------------------------------------------------- 6. API
section "6. Backend + proxy (spec §2)"
if curl -sf http://127.0.0.1:8000/api/health >/dev/null; then
  ok "backend reachable on :8000"
  if curl -sf http://localhost:8080/api/health >/dev/null; then
    ok "proxy: :8080/api/health → backend"
    for p in meetings action-items "action-items?status=pending"; do
      curl -sf "http://localhost:8080/api/$p" | python3 -c "import sys,json; assert isinstance(json.load(sys.stdin),list)" \
        && ok "GET /api/$p returns a list" || bad "GET /api/$p failed"
    done
    code=$(curl -s -o /dev/null -w "%{http_code}" -X POST localhost:8080/api/ask -H 'Content-Type: application/json' -d '{"question":"  "}')
    [ "$code" = "400" ] && ok "POST /api/ask empty question → 400" || bad "empty question gave $code (want 400)"
    code=$(curl -s -o /dev/null -w "%{http_code}" localhost:8080/api/meetings/999999)
    [ "$code" = "404" ] && ok "GET unknown meeting → 404" || bad "unknown meeting gave $code (want 404)"
  else
    skip "dev server not running on :8080 (start with: npm run dev) — proxy checks skipped"
  fi
else
  skip "backend not running on :8000 — API checks skipped"
fi

echo
echo "==================  PASS $PASS   FAIL $FAIL   SKIP $SKIP"
echo "Now do the manual browser checks in frontend/VERIFY.md"
[ $FAIL -eq 0 ]
