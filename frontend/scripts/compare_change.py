r"""Check a change spec (e.g. meeting-assistant-whole-meeting-mode.md) against the project.

Each `### \`path\` — ...` heading names a file (path from the repo root). A heading that says
"replace" with no more detail ("— replace", "replace the whole file") means its code block must
equal the whole file; any other heading means each block is an edit that must appear in the file.

Usage:
  python3 frontend/scripts/compare_change.py "<change.md>"          # check, exit 1 if anything differs
  python3 frontend/scripts/compare_change.py "<change.md>" --list   # print frontend files it changes
  python3 frontend/scripts/compare_change.py "<change.md>" --paths  # print every file it changes (from repo root)
Env SKIP="path1 path2": files a LATER change spec changed again (not checked against this spec).
The Model dashboard's call recording (llm_stats) is ignored when comparing.
"""
import difflib
import os
import re
import sys

spec_path = sys.argv[1]
list_only = "--list" in sys.argv[2:]
paths_only = "--paths" in sys.argv[2:]
SKIP = set(os.environ.get("SKIP", "").split())
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
spec = open(spec_path, encoding="utf-8").read()

# "### `path` — replace" or "### 5. `path` — new file" or "### 2. `path`" (no dash → edits)
heading = re.compile(r"^### (?:\d+\. )?`([^`]+)`(?: — (.*))?$", re.M)
code = re.compile(r"^```(?:python|tsx|ts|nginx)\n(.*?)^```", re.M | re.S)
WHOLE = ("replace", "replace the whole file", "new file")

heads = list(heading.finditer(spec))
items = []  # (path, whole_file, code)
for i, h in enumerate(heads):
    end = heads[i + 1].start() if i + 1 < len(heads) else len(spec)
    nxt = re.search(r"^(?:## \d|# PART)", spec[h.end():end], re.M)  # stop at the next section
    body = spec[h.end(): h.end() + nxt.start()] if nxt else spec[h.end():end]
    whole = (h.group(2) or "").strip() in WHOLE
    blocks = list(code.finditer(body))
    for j, m in enumerate(blocks):
        between = body[m.end(): blocks[j + 1].start() if j + 1 < len(blocks) else len(body)]
        if between.strip() in ("to", "to:"):
            continue          # "change THIS … to THAT": only THAT must be in the file
        items.append((h.group(1), whole, m.group(1)))

if paths_only:
    print("\n".join(sorted({p for p, _, _ in items})))
    sys.exit(0)

if list_only:
    for path in sorted({p for p, _, _ in items if p.startswith("frontend/")}):
        print(path.removeprefix("frontend/"))
    sys.exit(0)

def without_dashboard(text: str, block: str) -> str:
    """Remove the Model dashboard's call-recording lines (added on top of the specs)."""
    text = text.replace(", llm_stats", "")
    lines = [
        line for line in text.splitlines(True)
        if "llm_stats" not in line
        and line.strip() != "started = time.time()"
        and not (line.strip() == "import time" and "import time" not in block)
    ]
    return "".join(lines)


same = diff = skipped = 0
for path, whole, block in items:
    if path in SKIP:
        skipped += 1
        continue
    full = os.path.join(repo, path)
    if not os.path.exists(full):
        print(f"  MISSING {path}")
        diff += 1
        continue
    actual = without_dashboard(open(full, encoding="utf-8").read(), block)
    if whole:
        ok = actual.strip() == block.strip()
    else:   # an edit; a line with only "..." means "unchanged code here"
        parts = re.split(r"^\s*\.\.\.\s*$", block, flags=re.M)
        ok = all(part.strip() in actual for part in parts if part.strip())
    same, diff = same + ok, diff + (not ok)
    print(f"  {'OK  ' if ok else 'DIFF'} {path}") if "-v" in sys.argv else None
    if not ok:
        print(f"  DIFF {path} ({'whole file' if whole else 'edit not found'})")
        if whole:
            sys.stdout.writelines(difflib.unified_diff(block.splitlines(True), actual.splitlines(True), "spec", "file", n=1))
        else:
            print("    " + block.strip().replace("\n", "\n    "))

print(f"  change-spec blocks: {same} applied, {diff} different" + (f", {skipped} changed again by a later spec" if skipped else ""))
sys.exit(1 if diff else 0)
