#!/bin/bash
# Starts the MedTracker backend (port 5000) and frontend dev server (port 3000)
# for interactive use inside the task container. Safe to re-run.
set -uo pipefail

APP_DIR="/app"
[ -d "$APP_DIR/backend" ] || APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/environment/app"

cd "$APP_DIR/backend"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
nohup node server.js > /tmp/backend.log 2>&1 &
echo $! > /tmp/backend.pid

cd "$APP_DIR/frontend"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
nohup env DANGEROUSLY_DISABLE_HOST_CHECK=true BROWSER=none PORT=3000 npx react-scripts start > /tmp/frontend.log 2>&1 &
echo $! > /tmp/frontend.pid

echo "Waiting for backend on :5000..."
for i in $(seq 1 60); do
  curl -sf http://localhost:5000/api/patients >/dev/null 2>&1 && break
  sleep 1
done

echo "Waiting for frontend on :3000..."
for i in $(seq 1 90); do
  curl -sf http://localhost:3000 >/dev/null 2>&1 && break
  sleep 1
done

echo "MedTracker is up: backend on :5000, frontend on :3000"
