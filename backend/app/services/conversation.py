import time

from openai import OpenAI

from .. import config
from ..models import ChatTurn
from . import llm_stats

client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=300)

MAX_CHARS_PER_TURN = 600      # long answers are cut so the prompt stays small
MAX_WORDS_TO_REWRITE = 15     # long questions are usually already standalone → skip the extra AI call

REWRITE_PROMPT = """You rewrite follow-up questions about meetings into standalone questions.
Given the conversation and the user's latest question, write ONE question that can be understood
without the conversation: replace words like "it", "that", "they", "this", or a bare "why?",
with what they refer to in the conversation.
Keep names, numbers and technical terms exactly as written.
If the latest question is already standalone, return it unchanged.
Output ONLY the question, nothing else."""


def _norm(text: str) -> str:
    return " ".join(text.casefold().split()).rstrip("?!. ")


def _format_history(history: list[ChatTurn]) -> str:
    lines = []
    for turn in history[-config.CHAT_HISTORY_TURNS:]:
        speaker = "User" if turn.role == "user" else "Assistant"
        text = " ".join(turn.content.split())          # one line, no extra spaces
        if len(text) > MAX_CHARS_PER_TURN:
            text = text[:MAX_CHARS_PER_TURN] + "…"
        lines.append(f"{speaker}: {text}")
    return "\n".join(lines)


def make_standalone(question: str, history: list[ChatTurn]) -> str:
    """'why?' + conversation → 'Why were there connectivity problems in the CRM demo?'"""
    if not history or len(question.split()) > MAX_WORDS_TO_REWRITE:
        return question

    started = time.time()
    response = client.chat.completions.create(
        model=config.LLM_MODEL,
        messages=[
            {"role": "system", "content": REWRITE_PROMPT},
            {
                "role": "user",
                "content": f"Conversation:\n{_format_history(history)}\n\n"
                           f"Latest question: {question}\n\nStandalone question:",
            },
        ],
        temperature=0,
    )
    llm_stats.record("rewrite", config.LLM_MODEL, response, started)
    text = (response.choices[0].message.content or "").strip()
    rewritten = text.splitlines()[0].strip().strip('"').strip() if text else ""

    # Safety: if the model returned nothing useful, keep the original question
    if not rewritten or len(rewritten) > 400:
        return question

    # Only case / spacing / trailing punctuation changed → not a real rewrite
    if _norm(rewritten) == _norm(question):
        return question

    print(f'[conversation] "{question}" → "{rewritten}"')
    return rewritten
