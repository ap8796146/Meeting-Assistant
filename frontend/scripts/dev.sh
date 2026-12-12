#!/usr/bin/env bash
# One command for development:  npm run dev   →  http://localhost:8080
#   1. Ollama + backend start in Docker (backend published on 127.0.0.1:8000)
#   2. Vite starts on :8080 with hot reload; /api/... is proxied to the backend
# Ctrl+C stops Vite only; the Docker services keep running (stop them with: docker compose down).
set -euo pipefail
cd "$(dirname "$0")/../.."          # project root (where docker-compose.yml is)

# Run docker directly, or through "sg docker" when this terminal was opened before
# the user was added to the docker group (works without logging out).
if docker info >/dev/null 2>&1; then
  dc() { docker compose "$@"; }
elif id -nG "$USER" | grep -qw docker && sg docker -c "docker info" >/dev/null 2>&1; then
  dc() { sg docker -c "docker compose $*"; }
else
  echo "❌ Can't talk to Docker. Run: sudo usermod -aG docker \$USER   (then log out and back in)"
  exit 1
fi

# Port 8000 must be free for the Docker backend (a hand-started uvicorn would take it)
if ss -ltnp 2>/dev/null | grep -q ':8000 .*uvicorn\|:8000 .*python'; then
  echo "❌ A local uvicorn is using port 8000. Stop it (Ctrl+C in its terminal) and run npm run dev again."
  exit 1
fi

echo "▶ Freeing port 8080 (stopping the nginx frontend container, if running)…"
dc stop frontend >/dev/null 2>&1 || true

echo "▶ Starting Ollama + backend in Docker (rebuilds the backend only if its code changed)…"
dc up -d --build ollama backend

echo -n "▶ Waiting for the backend"
for _ in $(seq 1 90); do
  if curl -sf http://127.0.0.1:8000/api/health >/dev/null; then
    echo " ✅"
    break
  fi
  echo -n "."
  sleep 2
done
curl -sf http://127.0.0.1:8000/api/health >/dev/null || { echo " ❌ backend did not start — see: docker compose logs backend"; exit 1; }

cd frontend
exec npx vite
