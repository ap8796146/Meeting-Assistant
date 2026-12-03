import os
import json
import time
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
client = OpenAI(base_url=os.getenv("LLM_BASE_URL"), api_key="ollama")

# A small fake meeting transcript
transcript = """
Amit: Okay team, let's plan the college fest.
Priya: I think we should keep it on 20th January.
Amit: Agreed, 20th January is final.
Amit: Rahul, can you prepare the budget sheet by Friday?
Rahul: Sure, I'll send it by Friday.
Priya: I will book the auditorium this week.
Amit: Also someone needs to contact sponsors... Sneha, can you take that? It's urgent.
Sneha: Yes, I'll start tomorrow.
"""

prompt = f"""Read this meeting transcript and return ONLY JSON in this format:
{{
  "summary": "one or two sentences",
  "decisions": ["..."],
  "action_items": [
    {{"task": "...", "owner": "...", "deadline": "... or null", "priority": "high/medium/low"}}
  ]
}}

Transcript:
{transcript}
"""

start = time.time()
response = client.chat.completions.create(
    model=os.getenv("LLM_MODEL"),
    messages=[{"role": "user", "content": prompt}],
    temperature=0,
    response_format={"type": "json_object"},  # forces the model to reply in valid JSON
)
seconds = time.time() - start

text = response.choices[0].message.content
data = json.loads(text)  # turns the JSON text into a Python dictionary

print(json.dumps(data, indent=2))
print(f"\nFound {len(data['action_items'])} action items in {seconds:.1f} seconds")