FROM python:3.12-slim

# Print logs immediately (so [pipeline] lines show in `docker compose logs`)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# ffmpeg is needed to read audio files (our transcriber calls it)
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Same folder layout as on the laptop: /app/backend/app/config.py → ROOT_DIR = /app
WORKDIR /app/backend

# 1) Libraries first (cached layer — only rebuilt when requirements.txt changes)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2) Then our code
COPY app ./app

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
