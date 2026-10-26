#!/bin/bash
# Runs the behavioral test suite against a MedTracker instance that is
# already up (backend on :5000, frontend on :3000 by default) and prints
# a parsed pass/fail summary per declared F2P/P2P test.
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

export FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
export BACKEND_URL="${BACKEND_URL:-http://localhost:5000}"

rm -f "$DIR/test-results.json"

# Reporters (including the JSON file output) are configured in
# playwright.config.js; passing --reporter on the CLI would override that
# config and lose the outputFile setting, so we deliberately don't.
npx playwright test
TEST_EXIT=$?

python3 "$DIR/parser.py" "$DIR/test-results.json"

exit $TEST_EXIT
