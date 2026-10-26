#!/bin/bash
# Entry point for the verifier: installs test dependencies (Playwright)
# if needed, then hands off to run_script.sh to execute the suite.
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund @playwright/test >/dev/null 2>&1
fi

if [ ! -d node_modules/.bin ] || ! npx --no-install playwright --version >/dev/null 2>&1; then
  npx playwright install --with-deps chromium >/dev/null 2>&1 || npx playwright install chromium >/dev/null 2>&1
fi

bash "$DIR/run_script.sh"
exit $?
