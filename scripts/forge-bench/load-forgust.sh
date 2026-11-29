#!/usr/bin/env bash
# Loads the fixture into Forgust, as forgust/bench/run.sh does: the repository, the merge request
# of 1,000 files and 2,000 issues. Usage: load-forgust.sh <fixture dir>
set -euo pipefail
FIX=$1
URL=http://127.0.0.1:18080
API=$URL/api/v1
JAR=$(mktemp)
LOGIN=$(curl -s -c "$JAR" -X POST "$API/auth/login" -H 'content-type: application/json' -d '{"login":"bench","password":"benchpassword"}')
CSRF=$(echo "$LOGIN" | python3 -c 'import sys,json; print(json.load(sys.stdin)["session"]["csrf_token"])')
call() { curl -sf -b "$JAR" -H "x-csrf-token: $CSRF" -H 'content-type: application/json' "$@"; }
TOKEN=$(call -X POST "$API/user/tokens" -d '{"name":"bench","scopes":["api","read_repository","write_repository"]}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
REMOTE="http://bench:$TOKEN@127.0.0.1:18080"
call -X POST "$API/projects" -d '{"name":"fixture"}' >/dev/null
git -C "$FIX" push -q "$REMOTE/bench/fixture.git" main big
call -X POST "$API/projects/bench%2Ffixture/merge_requests" -d '{"source_branch":"big","title":"Big"}' >/dev/null
python3 "$(dirname "$0")/issues.py" "$API/projects/bench%2Ffixture/issues" "private-token: $TOKEN" description
