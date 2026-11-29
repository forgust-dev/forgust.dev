#!/usr/bin/env bash
# Runs measure.mjs in the Playwright image, on the host's network: the forges listen on 127.0.0.1.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p probe results
docker run --rm --network host --ipc host -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.65.1-noble \
  sh -c '[ -d node_modules/playwright ] || npm i --no-audit --no-fund >/dev/null 2>&1; node measure.mjs "$@"' -- "$@"
