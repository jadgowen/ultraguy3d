#!/usr/bin/env bash
# Ship it: check, commit everything, push to GitHub, deploy to Pages, and wait until the live site has
# the new build.
#
#   scripts/ship.sh "What changed, in a line"
#
# Stops at the first thing that fails (the type check, the tests, nothing to commit, the push...).
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="https://jadgowen.github.io/ultraguy3d/"
MSG="${1:-}"
if [ -z "$MSG" ]; then
  echo "Usage: scripts/ship.sh \"What changed, in a line\"" >&2
  exit 1
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$branch" != "main" ]; then
  echo "On '$branch', not main: switch to main first." >&2
  exit 1
fi

echo "== Type check"
npx tsc --noEmit -p .
echo "== Tests"
npx vitest run

if [ -z "$(git status --porcelain)" ]; then
  echo "Nothing to commit." >&2
  exit 1
fi

# The game file the site serves (its name changes with the code)
live_js() { curl -fsS "$SITE" 2>/dev/null | grep -o 'assets/index-[^"]*\.js' | head -1 || true; }

echo "== Commit"
git add -A
git commit -q -F - <<EOF
$MSG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git log --oneline -1

echo "== Push"
git push origin main

echo "== Deploy"
npm run deploy

# The build just deployed (if the code didn't change, it's the same file as before, and live at once)
built="assets/$(basename "$(ls dist/assets/index-*.js | head -1)")"
echo "== Waiting for the live site to serve $built"
for _ in $(seq 1 40); do
  now="$(live_js)"
  if [ "$now" = "$built" ]; then
    echo "Live: $SITE ($now)"
    exit 0
  fi
  sleep 15
done
echo "Deployed, but the site still serves the old build after 10 minutes: check GitHub Pages." >&2
exit 1
