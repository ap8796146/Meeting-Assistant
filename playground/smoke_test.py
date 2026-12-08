import json
import os
import sys
import time

import requests

API = os.getenv("API_URL", "http://127.0.0.1:8000/api")

# Usage: python playground/smoke_test.py <audio file> "<title>"
audio_path = sys.argv[1]
title = sys.argv[2] if len(sys.argv) > 2 else "Smoke test"


def step(text):
    print(f"\n========== {text} ==========")


def mmss(seconds):
    return f"{int(seconds // 60):02d}:{int(seconds % 60):02d}"


# ---------- 1. Health ----------
step("1. Health check")
health = requests.get(f"{API}/health", timeout=10).json()
print(health)
chunks_before = health["indexed_chunks"]

# ---------- 2. Upload ----------
step("2. Upload")
with open(audio_path, "rb") as f:
    r = requests.post(
        f"{API}/meetings",
        data={"title": title, "meeting_date": time.strftime("%Y-%m-%d")},
        files={"file": f},
        timeout=120,
    )
r.raise_for_status()                       # stop here if the upload failed
meeting_id = r.json()["id"]
print(f"Uploaded → meeting id {meeting_id}")

# ---------- 3. Wait for the pipeline ----------
step("3. Pipeline progress")
start = time.time()
last_status = None
while True:
    data = requests.get(f"{API}/meetings/{meeting_id}", timeout=10).json()
    status = data["meeting"]["status"]
    if status != last_status:              # only print when the status changes
        print(f"  [{time.time() - start:5.0f}s] {status}")
        last_status = status
    if status in ("done", "failed"):
        break
    time.sleep(5)                          # check again every 5 seconds (polling)

if status == "failed":
    print("❌ Pipeline FAILED:", data["meeting"]["error"])
    sys.exit(1)

# ---------- 4. Results ----------
step("4. AI results")
meeting = data["meeting"]
segments = json.loads(meeting["transcript_json"])
print(f"Transcript: {len(segments)} segments. First 5 lines:")
for s in segments[:5]:
    print(f"  [{mmss(s['start'])}] {s['text']}")

print(f"\nSummary: {meeting['summary']}")

print(f"\nDecisions ({len(data['decisions'])}):")
for d in data["decisions"]:
    print(f"  - {d['text']}")

print(f"\nAction items ({len(data['action_items'])}):")
for a in data["action_items"]:
    print(f"  - [{a['priority']}] {a['task']}  (owner: {a['owner']}, deadline: {a['deadline']})")

# ---------- 5. Task update (mark done, then undo) ----------
step("5. Task board update")
task_update_ok = None                      # None = skipped (no tasks found)
if data["action_items"]:
    item_id = data["action_items"][0]["id"]
    done = requests.patch(f"{API}/action-items/{item_id}", json={"status": "done"}, timeout=10).json()
    undo = requests.patch(f"{API}/action-items/{item_id}", json={"status": "pending"}, timeout=10).json()
    task_update_ok = done["status"] == "done" and undo["status"] == "pending"
    print(f"Task {item_id}: pending → done → pending  {'OK' if task_update_ok else 'PROBLEM'}")
else:
    print("No action items found, skipping this test.")

# ---------- 6. Search ----------
step("6. Search index")
chunks_after = requests.get(f"{API}/health", timeout=10).json()["indexed_chunks"]
print(f"Indexed chunks: {chunks_before} → {chunks_after}")

question = "What problems happened during the meeting?"
hits = requests.get(f"{API}/search", params={"q": question, "meeting_id": meeting_id, "k": 3}, timeout=60).json()
print(f'Search: "{question}"')
for h in hits:
    print(f"  score {h['score']}  [{mmss(h['start'])}]  {h['text'][:120]}...")

# ---------- 7. Checklist ----------
step("7. Checklist")
checks = {
    "Pipeline finished (done)": status == "done",
    "Whisper produced text": len(segments) > 0,
    "Qwen wrote a summary": bool(meeting["summary"]),
    "Chunks added to search index": chunks_after > chunks_before,
    "Search returns results": len(hits) > 0,
}
if task_update_ok is not None:
    checks["Task can be marked done/undone"] = task_update_ok

for name, ok in checks.items():
    print(("✅ " if ok else "❌ ") + name)
print(f"\nTotal time: {time.time() - start:.0f}s")