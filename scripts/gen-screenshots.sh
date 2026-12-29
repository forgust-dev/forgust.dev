#!/bin/sh
# Retakes public/screenshots, the app as the landing page and the docs show it, from a seeded instance: the
# shots are listed in scripts/screenshots.mjs.
#
#   scripts/gen-screenshots.sh <instance URL> [name...]   # all of them, or only those named
#
# The instance is one filled by Forgust's `deploy/seed.py` (with SEED_HISTORY=1 for the analytics), then
# by scripts/app-demo/seed-tree.py (for the commits),
# reachable from this machine: http://127.0.0.1:8080. DEMO_LOGIN and DEMO_PASSWORD choose who looks
# (alice, the seed's password). Needs Docker: Playwright's image takes them.
set -eu

instance=${1:?the URL of a seeded instance, such as http://127.0.0.1:8080}
shift
site=$(cd "$(dirname "$0")/.." && pwd)
# the image and the library of the same version
playwright=1.65.1

docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$site/scripts/screenshots.mjs:/screenshots.mjs:ro" -v "$site/scripts/app-demo/afternoon.mjs:/afternoon.mjs:ro" \
  -v "$site/public/screenshots:/out" \
  "mcr.microsoft.com/playwright:v$playwright-noble" sh -c '
    set -e
    npm install --prefix /tmp/deps --no-audit --no-fund --silent "playwright@$0" sharp@0.34
    exec node /screenshots.mjs "$@"' \
  "$playwright" "$instance" "${DEMO_LOGIN:-alice}" "${DEMO_PASSWORD:-forgust-demo-pass}" "$@"
