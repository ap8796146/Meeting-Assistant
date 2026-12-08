"""Compare every complete code block in the spec with the file in the project.

Usage:
  python3 frontend/scripts/compare_spec.py "<spec.md>"            # compare, exit 1 if anything differs
  python3 frontend/scripts/compare_spec.py "<spec.md>" --write C  # (re)write Part C files from the spec
Env SUPERSEDED="file1 file2": files a later change spec replaced; skipped here (compare_change.py checks them).
"""
import difflib
import os
import re
import sys

spec_path = sys.argv[1]
write_part = sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == "--write" else None
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
spec = open(spec_path, encoding="utf-8").read()

# Section → folder, for headings that give only a file name (e.g. ### `Button.tsx`)
FOLDERS = {
    "A7": "src/components/ui", "A8": "src/components/layout", "A9": "src/components/meetings",
    "A10": "src/pages", "B5": "src/components/ui", "B6": "src/components/tasks",
    "B7": "src/components/meetings", "C3": "src/components/ask",
}
# Blocks that a later section replaces
REPLACED_LATER = {
    ("A5", "src/services/api.ts"),                          # reprocessMeeting changed in B3
    ("A9", "MeetingCard.tsx"), ("A9", "MeetingGrid.tsx"),   # replaced in B8
    ("A10", "MeetingsPage.tsx"),                            # replaced in B8
    ("A10", "TasksPage.tsx"),                               # placeholder → B8
    ("A10", "AskPage.tsx"),                                 # placeholder → C4
}
PARTIAL = {"index.html", "tsconfig.app.json", "tsconfig.json"}  # spec shows only a snippet
SUPERSEDED = set(os.environ.get("SUPERSEDED", "").split())

sections = [(m.start(), m.group(1)) for m in re.finditer(r"^## ([ABC]\d+)\.", spec, re.M)]
# A heading (## or ###) naming a file in backticks, then (after optional text lines) its code block
block = re.compile(
    r"^#{2,3} [^\n]*?`([^`]+\.(?:tsx|ts|css|json|html))`[^\n]*\n(?:[^\n`]*\n)*?```(?:tsx|ts|css|json|html)\n(.*?)```",
    re.M | re.S,
)


def section_at(pos):
    current = None
    for start, name in sections:
        if start <= pos:
            current = name
    return current


same = diff = written = 0
for m in block.finditer(spec):
    name, code = m.group(1), m.group(2)
    sec = section_at(m.start())
    if sec is None or name in PARTIAL or (sec, name) in REPLACED_LATER:
        continue
    if sec == "B3":  # snippet inside api.ts
        ok = code.strip() in open("src/services/api.ts", encoding="utf-8").read()
        print(("  SAME " if ok else "  DIFF ") + "src/services/api.ts (reprocessMeeting)")
        same, diff = same + ok, diff + (not ok)
        continue
    path = name if "/" in name or name == "vite.config.ts" else f"{FOLDERS.get(sec, '?')}/{name}"

    if write_part and sec.startswith(write_part):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "w", encoding="utf-8").write(code)
        written += 1
        print(f"  wrote {path}")
        continue

    if path in SUPERSEDED and not write_part:
        print(f"  SKIP {path} (changed by a later change spec)")
        continue
    if not os.path.exists(path):
        print(f"  MISSING {path}")
        diff += 1
        continue
    actual = open(path, encoding="utf-8").read()
    if actual.strip() == code.strip():
        same += 1
    else:
        diff += 1
        print(f"  DIFF {path}")
        sys.stdout.writelines(difflib.unified_diff(code.splitlines(True), actual.splitlines(True), "spec", "file", n=1))

if write_part:
    print(f"  wrote {written} files for Part {write_part}")
    sys.exit(0)
print(f"  spec code blocks: {same} identical, {diff} different")
sys.exit(1 if diff else 0)
