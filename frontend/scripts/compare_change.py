r"""Check a change spec (e.g. meeting-assistant-whole-meeting-mode.md) against the project.

Each `### \`path\` — ...` heading names a file (path from the repo root). A heading that says
"replace" with no more detail ("— replace", "replace the whole file") means its code block must
equal the whole file; any other heading means each block is an edit that must appear in the file.

Usage:
  python3 frontend/scripts/compare_change.py "<change.md>"          # check, exit 1 if anything differs
  python3 frontend/scripts/compare_change.py "<change.md>" --list   # print frontend files it changes
"""
import difflib
import os
import re
import sys

spec_path = sys.argv[1]
list_only = "--list" in sys.argv[2:]
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
spec = open(spec_path, encoding="utf-8").read()

heading = re.compile(r"^### `([^`]+)` — (.*)$", re.M)
code = re.compile(r"^```(?:python|tsx|ts)\n(.*?)^```", re.M | re.S)

heads = list(heading.finditer(spec))
items = []  # (path, whole_file, code)
for i, h in enumerate(heads):
    end = heads[i + 1].start() if i + 1 < len(heads) else len(spec)
    nxt = re.search(r"^(?:## \d|# PART)", spec[h.end():end], re.M)  # stop at the next section
    body = spec[h.end(): h.end() + nxt.start()] if nxt else spec[h.end():end]
    whole = h.group(2).strip() in ("replace", "replace the whole file")
    for m in code.finditer(body):
        items.append((h.group(1), whole, m.group(1)))

if list_only:
    for path in sorted({p for p, _, _ in items if p.startswith("frontend/")}):
        print(path.removeprefix("frontend/"))
    sys.exit(0)

same = diff = 0
for path, whole, block in items:
    full = os.path.join(repo, path)
    if not os.path.exists(full):
        print(f"  MISSING {path}")
        diff += 1
        continue
    actual = open(full, encoding="utf-8").read()
    ok = actual.strip() == block.strip() if whole else block.strip() in actual
    same, diff = same + ok, diff + (not ok)
    print(f"  {'OK  ' if ok else 'DIFF'} {path}") if "-v" in sys.argv else None
    if not ok:
        print(f"  DIFF {path} ({'whole file' if whole else 'edit not found'})")
        if whole:
            sys.stdout.writelines(difflib.unified_diff(block.splitlines(True), actual.splitlines(True), "spec", "file", n=1))
        else:
            print("    " + block.strip().replace("\n", "\n    "))

print(f"  change-spec blocks: {same} applied, {diff} different")
sys.exit(1 if diff else 0)
