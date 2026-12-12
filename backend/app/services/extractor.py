import time
from datetime import date
from typing import Optional

from openai import OpenAI
from pydantic import BaseModel, ValidationError, field_validator

from .. import config
from . import llm_stats

# timeout=900 → wait up to 15 minutes (long transcripts on CPU are slow)
client = OpenAI(base_url=config.LLM_BASE_URL, api_key="ollama", timeout=900)


# ---------- The exact format we expect from the AI ----------

class ExtractedActionItem(BaseModel):
    task: str
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: str = "medium"

    @field_validator("priority")
    @classmethod
    def normalize_priority(cls, value):
        """Accept 'High', ' HIGH ', etc. Anything unknown becomes 'medium'."""
        value = (value or "medium").strip().lower()
        return value if value in {"high", "medium", "low"} else "medium"


class MeetingExtraction(BaseModel):
    summary: str
    decisions: list[str]
    action_items: list[ExtractedActionItem]


# ---------- Instructions for the AI ----------

SYSTEM_PROMPT = """You extract information from meeting transcripts.
Return ONLY a JSON object with exactly these keys:
{
  "summary": "2-4 sentences about what the meeting covered",
  "decisions": ["each final decision the group agreed on"],
  "action_items": [
    {"task": "what must be done, starting with a verb",
     "owner": "person's name or null",
     "deadline": "YYYY-MM-DD, or null",
     "priority": "high | medium | low"}
  ]
}

Rules:
- Action items: only things someone agreed to do or was asked to do.
- owner: use the name as spoken. If it is unclear who will do it, use null. Never invent names.
- deadline: the date the task must be FINISHED by. "I'll start tomorrow" is NOT a deadline.
  Use the meeting date to convert words like "Friday", "tomorrow" or "this week" into YYYY-MM-DD.
  If no deadline was mentioned, use null.
- priority: "high" if called urgent / ASAP / important, "low" if optional, otherwise "medium".
- decisions: only things agreed as final, not ideas still being discussed.
- If there are no decisions or action items, return empty lists.
- The transcript comes from speech recognition, so some words may be wrong. Use the context.
"""


def extract(transcript_text: str, meeting_date: Optional[date], retries: int = 2) -> MeetingExtraction:
    """Transcript text → validated MeetingExtraction. Retries if the AI returns bad JSON."""
    if meeting_date:
        date_info = f"The meeting happened on {meeting_date.isoformat()} ({meeting_date.strftime('%A')})."
    else:
        date_info = "The meeting date is unknown, so use null for deadlines that are relative words."

    user_prompt = f"{date_info}\n\nTranscript:\n{transcript_text}"

    last_error = None
    for attempt in range(1, retries + 2):
        started = time.time()
        response = client.chat.completions.create(
            model=config.LLM_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        llm_stats.record("extract", config.LLM_MODEL, response, started)
        text = response.choices[0].message.content
        print("[extractor] AI reply:", text[:800])        
        try:
            return MeetingExtraction.model_validate_json(text)   # check the format
        except ValidationError as e:
            print(f"[extractor] attempt {attempt}: invalid JSON from model → retrying")
            last_error = e

    raise ValueError(f"Model returned invalid JSON {retries + 1} times. Last error: {last_error}")