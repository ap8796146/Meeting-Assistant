import os
from dotenv import load_dotenv
from openai import OpenAI

# 1. Read the settings from the .env file
load_dotenv()

# 2. Create a client that points at Ollama (not OpenAI's internet servers)
client = OpenAI(
    base_url=os.getenv("LLM_BASE_URL"),
    api_key="ollama",  # Ollama doesn't need a key, but the library requires some text here
)

# 3. Send a question
response = client.chat.completions.create(
    model=os.getenv("LLM_MODEL"),
    messages=[
        {"role": "system", "content": "You are a helpful meeting assistant. Answer briefly."},
        {"role": "user", "content": "What is an action item in a meeting? Answer in one line."},
    ],
    temperature=0,
)

# 4. Print only the answer text
print(response.choices[0].message.content)