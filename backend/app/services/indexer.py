import time

import chromadb
from chromadb.config import Settings
from openai import OpenAI

from .. import config
from . import llm_stats

client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=300)

# ---------- ChromaDB setup ----------
# PersistentClient = saves to disk (data/chroma), survives restarts
_chroma = chromadb.PersistentClient(
    path=str(config.CHROMA_DIR),
    settings=Settings(anonymized_telemetry=False),   # OFFLINE: don't send usage stats
)

collection = _chroma.get_or_create_collection(
    name="meeting_chunks",
    embedding_function=None,            # OFFLINE: we give our own embeddings (Chroma's default would download a model)
    metadata={"hnsw:space": "cosine"},  # compare vectors with cosine similarity, like in Step 8
)


# ---------- Chunking (same as the playground) ----------
def make_chunks(segments, max_words=120, overlap=2):
    chunks, current, new_since_flush = [], [], 0
    for seg in segments:
        current.append(seg)
        new_since_flush += 1
        if sum(len(s["text"].split()) for s in current) >= max_words:
            chunks.append(current)
            current = current[-overlap:]
            new_since_flush = 0
    if new_since_flush > 0:
        chunks.append(current)
    return [
        {"start": c[0]["start"], "end": c[-1]["end"], "text": " ".join(s["text"] for s in c)}
        for c in chunks
    ]


# ---------- Embeddings ----------
def embed(texts):
    started = time.time()
    response = client.embeddings.create(model=config.EMBED_MODEL, input=texts)
    llm_stats.record("embed", config.EMBED_MODEL, response, started)
    return [d.embedding for d in response.data]


# ---------- Write ----------
def remove_meeting(meeting_id: int):
    """Delete all chunks of one meeting (used before re-indexing)."""
    collection.delete(where={"meeting_id": meeting_id})


def index_meeting(meeting_id: int, title: str, meeting_date, segments) -> int:
    """Chunk + embed + store one meeting. Returns the number of chunks stored."""
    remove_meeting(meeting_id)                 # no duplicates if we index again
    chunks = make_chunks(segments)
    if not chunks:
        return 0

    collection.add(
        ids=[f"meeting{meeting_id}-chunk{i}" for i in range(len(chunks))],
        documents=[c["text"] for c in chunks],
        embeddings=embed(["search_document: " + c["text"] for c in chunks]),
        metadatas=[
            {
                "meeting_id": meeting_id,
                "title": title,
                "meeting_date": str(meeting_date or ""),   # Chroma doesn't accept None
                "start": c["start"],
                "end": c["end"],
            }
            for c in chunks
        ],
    )
    return len(chunks)


# ---------- Read ----------
def search(question: str, k: int = 5, meeting_id: int | None = None):
    """Find the k chunks closest in meaning to the question (optionally inside one meeting)."""
    total = collection.count()
    if total == 0:
        return []

    result = collection.query(
        query_embeddings=embed(["search_query: " + question]),
        n_results=min(k, total),
        where={"meeting_id": meeting_id} if meeting_id else None,
    )

    hits = []
    for doc, meta, distance in zip(result["documents"][0], result["metadatas"][0], result["distances"][0]):
        hits.append({
            "meeting_id": meta["meeting_id"],
            "title": meta["title"],
            "meeting_date": meta["meeting_date"],
            "start": meta["start"],
            "end": meta["end"],
            "score": round(1 - distance, 3),   # Chroma gives DISTANCE (0 = identical) → convert to similarity
            "text": doc,
        })
    return hits