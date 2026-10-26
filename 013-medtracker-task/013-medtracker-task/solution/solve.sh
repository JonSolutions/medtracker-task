#!/bin/bash
# Applies the reference solution patch to the running task's /app checkout,
# turning the broken state into the fixed state.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

APP_DIR="/app"
[ -d "$APP_DIR/backend" ] || APP_DIR="$(cd "$DIR/../environment/app" && pwd)"

cd "$APP_DIR"
git apply -p3 --ignore-whitespace "$DIR/patches/source_patch.diff" 2>/dev/null \
  || patch -p3 --forward < "$DIR/patches/source_patch.diff"

# Restart the app so the patched source takes effect if it was already running.
if [ -f /tmp/backend.pid ]; then
  kill "$(cat /tmp/backend.pid)" 2>/dev/null || true
fi
if [ -f /tmp/frontend.pid ]; then
  kill "$(cat /tmp/frontend.pid)" 2>/dev/null || true
fi

cd "$APP_DIR/backend"
nohup node server.js > /tmp/backend.log 2>&1 &
echo $! > /tmp/backend.pid

cd "$APP_DIR/frontend"
nohup env DANGEROUSLY_DISABLE_HOST_CHECK=true BROWSER=none PORT=3000 npx react-scripts start > /tmp/frontend.log 2>&1 &
echo $! > /tmp/frontend.pid

for i in $(seq 1 60); do curl -sf http://localhost:5000/api/patients >/dev/null 2>&1 && break; sleep 1; done
for i in $(seq 1 90); do curl -sf http://localhost:3000 >/dev/null 2>&1 && break; sleep 1; done

echo "Solution applied and app restarted."
