import json
import os
import sqlite3
import sys

import numpy as np
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
client = OpenAI(base_url=os.getenv("LLM_BASE_URL"), api_key="ollama")
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")

# Usage: python playground/rag_playground.py <meeting_id> "<question>"
meeting_id = int(sys.argv[1])
question = sys.argv[2]


# ---------- 1. Load the transcript from our SQLite database ----------
con = sqlite3.connect("data/app.db")
row = con.execute("SELECT title, transcript_json FROM meeting WHERE id = ?", (meeting_id,)).fetchone()
if not row or not row[1]:
    sys.exit(f"Meeting {meeting_id} not found or has no transcript yet.")
title, transcript_json = row
segments = json.loads(transcript_json)
print(f"Meeting {meeting_id} '{title}': {len(segments)} segments")


# ---------- 2. Chunking ----------
def make_chunks(segments, max_words=120, overlap=2):
    """Join consecutive segments until ~max_words.
    Each new chunk starts with the last `overlap` segments of the previous one."""
    chunks, current, new_since_flush = [], [], 0
    for seg in segments:
        current.append(seg)
        new_since_flush += 1
        if sum(len(s["text"].split()) for s in current) >= max_words:
            chunks.append(current)
            current = current[-overlap:]      # keep the last 2 segments for overlap
            new_since_flush = 0
    if new_since_flush > 0:                   # leftover segments at the end
        chunks.append(current)

    return [
        {"start": c[0]["start"], "end": c[-1]["end"], "text": " ".join(s["text"] for s in c)}
        for c in chunks
    ]


chunks = make_chunks(segments)
print(f"Made {len(chunks)} chunks\n")


# ---------- 3. Embeddings ----------
def embed(texts):
    """Text(s) → list of 768-number vectors."""
    response = client.embeddings.create(model=EMBED_MODEL, input=texts)
    return np.array([d.embedding for d in response.data])


# nomic-embed-text works best with these little labels (from its documentation):
#   "search_document: " for the stored pieces, "search_query: " for the question
chunk_vectors = embed(["search_document: " + c["text"] for c in chunks])
question_vector = embed(["search_query: " + question])[0]
print(f"Each embedding has {len(question_vector)} numbers. First 5: {np.round(question_vector[:5], 3)}\n")


# ---------- 4. Cosine similarity ----------
def normalize(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

scores = normalize(chunk_vectors) @ normalize(question_vector)   # one score per chunk


# ---------- 5. Show the best 3 chunks ----------
def mmss(seconds):
    return f"{int(seconds // 60):02d}:{int(seconds % 60):02d}"

print(f'Question: "{question}"\n')
best = np.argsort(scores)[::-1][:3]          # indexes of the 3 highest scores
for rank, i in enumerate(best, start=1):
    c = chunks[i]
    print(f"#{rank}  score {scores[i]:.3f}  [{mmss(c['start'])} → {mmss(c['end'])}]")
    print(f"    {c['text'][:300]}...\n")

print("Lowest-scoring chunk (for comparison):")
worst = int(np.argmin(scores))
print(f"    score {scores[worst]:.3f}  [{mmss(chunks[worst]['start'])}]  {chunks[worst]['text'][:150]}...")