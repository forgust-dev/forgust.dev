#!/usr/bin/env bash
# Loads the fixture into GitLab: the repository, the merge request of 1,000 files and 2,000 issues.
# Usage: load-gitlab.sh <fixture dir>
set -euo pipefail
FIX=$1
URL=http://127.0.0.1:18083
TOKEN=glpat-benchbenchbenchbench
cd "$(dirname "$0")"
docker compose -f gitlab.yml exec -T app gitlab-rails runner "
  token = User.find_by_username('root').personal_access_tokens.create!(name: 'bench', scopes: %w[api write_repository], expires_at: 30.days.from_now)
  token.set_token('$TOKEN'); token.save!"
call() { curl -sf -H "PRIVATE-TOKEN: $TOKEN" -H 'content-type: application/json' "$@"; }
# 2,000 issues in a minute are over the default limit of issues an account opens
call -X PUT "$URL/api/v4/application/settings?issues_create_limit=0" >/dev/null
# and the 35 searches of a run are over the default limit of 30 searches a minute
call -X PUT "$URL/api/v4/application/settings?search_rate_limit=100000" >/dev/null
# each of GitLab's processes keeps its settings cached for a minute
sleep 65
call -X POST "$URL/api/v4/projects" -d '{"name":"fixture","visibility":"private"}' >/dev/null
git -C "$FIX" push -q "http://root:$TOKEN@127.0.0.1:18083/root/fixture.git" main big
call -X POST "$URL/api/v4/projects/root%2Ffixture/merge_requests" -d '{"source_branch":"big","target_branch":"main","title":"Big"}' >/dev/null
python3 issues.py "$URL/api/v4/projects/root%2Ffixture/issues" "PRIVATE-TOKEN: $TOKEN" description
