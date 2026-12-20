#!/usr/bin/env bash
# Every figure of the landing page, one forge at a time so that none is timed while another
# works: the pages and the memory (README), then CI (ci/README.md). all.sh [forge…]
#   FORGUST_IMAGE, FORGUST_RUNNER_IMAGE   the Forgust measured (default: the latest release)
#   RUNS                                  timed pipelines per CI scenario (default 10)
set -euo pipefail
cd "$(dirname "$0")"
FIX=$(mktemp -d)/fixture
python3 fixture.py "$FIX" >/dev/null
wait_for() { for _ in $(seq 1 "$2"); do curl -sf "$1" >/dev/null && return; sleep 2; done; echo "no answer from $1" >&2; exit 1; }
for f in "${@:-forgust gitea forgejo gitlab}"; do
  for forge in $f; do
    echo "== $forge: pages and memory"
    docker compose -f "$forge.yml" up -d >/dev/null
    case $forge in
    forgust)
      wait_for http://127.0.0.1:18080/health 60
      docker compose -f forgust.yml exec -T app forgust admin create-user --username bench --email bench@example.com \
        --password benchpassword --admin >/dev/null
      ./load-forgust.sh "$FIX" ;;
    gitea) wait_for http://127.0.0.1:18081/api/v1/version 90; ./load-gitea.sh gitea "$FIX" ;;
    forgejo) wait_for http://127.0.0.1:18082/api/v1/version 90; ./load-gitea.sh forgejo "$FIX" ;;
    gitlab) wait_for http://127.0.0.1:18083/users/sign_in 300; ./load-gitlab.sh "$FIX" ;;
    esac
    ./run-measure.sh "$forge" --out "results/$forge.json"
    ./ram.sh "fb-$forge" > "results/$forge.ram-after-run.txt"
    docker compose -f "$forge.yml" down -v >/dev/null
    echo "== $forge: CI"
    ci/run.sh "$forge" --runs "${RUNS:-10}"
  done
done
