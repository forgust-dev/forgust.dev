#!/usr/bin/env bash
# Loads the fixture into Gitea or Forgejo: the repository, the pull request of 1,000 files (#1) and
# 2,000 issues (#2 and up). Usage: load-gitea.sh <gitea|forgejo> <fixture dir>
set -euo pipefail
FORGE=$1 FIX=$2
[[ $FORGE == gitea ]] && PORT=18081 || PORT=18082
URL=http://127.0.0.1:$PORT
cd "$(dirname "$0")"
dc() { docker compose -f "$FORGE.yml" exec -T -u git app "$@"; }
dc "$FORGE" admin user create --admin --username bench --password benchpassword --email bench@example.com --must-change-password=false
TOKEN=$(dc "$FORGE" admin user generate-access-token --username bench --token-name bench --scopes all --raw | tail -1)
call() { curl -sf -H "Authorization: token $TOKEN" -H 'content-type: application/json' "$@"; }
call -X POST "$URL/api/v1/user/repos" -d '{"name":"fixture","private":true}' >/dev/null
git -C "$FIX" push -q "http://bench:$TOKEN@127.0.0.1:$PORT/bench/fixture.git" main big
# refused while the push is still being taken in: asked again
for _ in 1 2 3 4 5; do call -X POST "$URL/api/v1/repos/bench/fixture/pulls" -d '{"head":"big","base":"main","title":"Big"}' >/dev/null && break; sleep 2; done
python3 issues.py "$URL/api/v1/repos/bench/fixture/issues" "Authorization: token $TOKEN" body
