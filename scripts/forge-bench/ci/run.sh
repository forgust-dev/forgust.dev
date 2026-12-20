#!/usr/bin/env bash
# CI on one forge, with its own runner: ci/run.sh <forgust|gitlab|gitea|forgejo> [ci.py options]
#
# The forge comes up with its compose file and ci/<forge>.ci.yml (its URL on BENCH_HOST, this
# machine's address, so the jobs' containers reach it; Actions on). Its runner runs as its
# documentation runs it, in a container with the engine's socket, SLOTS jobs at once, images
# pulled only when missing, its default network. The jobs' image comes from a local registry, the
# same for every forge. Then ci.py runs the pipelines, and everything is taken down.
#
#   BENCH_HOST     this machine's address (default: its first one)
#   SLOTS          jobs at once (default 8)
#   FORGUST_IMAGE, FORGUST_RUNNER_IMAGE   the Forgust images measured
#   GITLAB_RUNNER_IMAGE, GITEA_RUNNER_IMAGE, FORGEJO_RUNNER_IMAGE
set -euo pipefail
cd "$(dirname "$0")/.."
FORGE=$1; shift
export BENCH_HOST=${BENCH_HOST:-$(hostname -I | awk '{print $1}')}
SLOTS=${SLOTS:-8}
FORGUST_RUNNER_IMAGE=${FORGUST_RUNNER_IMAGE:-ghcr.io/forgust-dev/forgust-runner:0.14}
GITLAB_RUNNER_IMAGE=${GITLAB_RUNNER_IMAGE:-gitlab/gitlab-runner:v19.6.2}
GITEA_RUNNER_IMAGE=${GITEA_RUNNER_IMAGE:-gitea/runner:6.2.1}
FORGEJO_RUNNER_IMAGE=${FORGEJO_RUNNER_IMAGE:-data.forgejo.org/forgejo/runner:12.13.3}
REG=127.0.0.1:5001
IMAGE=$REG/bench/ci:1
RUNNER=fb-$FORGE-runner
WORK=$(mktemp -d)
COMPOSE=(docker compose -f "$FORGE.yml" -f "ci/$FORGE.ci.yml")

cleanup() {
  set +e
  docker rm -f "$RUNNER" >/dev/null 2>&1
  "${COMPOSE[@]}" down -v >/dev/null 2>&1
  docker volume rm -f "$RUNNER" >/dev/null 2>&1
  # what the runners left (jobs' caches and builds), as root
  docker run --rm -v "$WORK:/w" alpine:3.22 rm -rf /w/runner >/dev/null 2>&1
  rm -rf "$WORK"
}
trap cleanup EXIT

# the jobs' image, in a registry of our own
docker inspect fb-registry >/dev/null 2>&1 || docker run -d --name fb-registry -p "$REG:5000" registry:2 >/dev/null
docker build -q -t "$IMAGE" -f ci/image.Dockerfile ci >/dev/null && docker push -q "$IMAGE" >/dev/null
docker pull -q valkey/valkey:9.2.0-alpine >/dev/null

"${COMPOSE[@]}" up -d >/dev/null
wait_for() { for _ in $(seq 1 "$2"); do curl -sf "$1" >/dev/null && return; sleep 2; done; echo "no answer from $1" >&2; exit 1; }

case $FORGE in
forgust)
  URL=http://$BENCH_HOST:18080; USER=bench
  wait_for "$URL/health" 60
  "${COMPOSE[@]}" exec -T app forgust admin create-user --username bench --email bench@example.com \
    --password benchpassword --admin >/dev/null
  JAR=$WORK/jar
  CSRF=$(curl -s -c "$JAR" -X POST "$URL/api/v1/auth/login" -H 'content-type: application/json' \
    -d '{"login":"bench","password":"benchpassword"}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["session"]["csrf_token"])')
  call() { curl -sf -b "$JAR" -H "x-csrf-token: $CSRF" -H 'content-type: application/json' "$@"; }
  TOKEN=$(call -X POST "$URL/api/v1/user/tokens" -d '{"name":"bench","scopes":["api","read_repository","write_repository"]}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
  RTOKEN=$(call -X POST "$URL/api/v1/admin/runners" -d '{"description":"bench"}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
  docker run --rm -v "$RUNNER:/etc/forgust-runner" "$FORGUST_RUNNER_IMAGE" register --url "$URL" --token "$RTOKEN" --name bench >/dev/null
  docker run -d --name "$RUNNER" -v /var/run/docker.sock:/var/run/docker.sock -v "$RUNNER:/etc/forgust-runner" \
    -e FORGUST_RUNNER_DOCKER__SLOTS="$SLOTS" -e FORGUST_RUNNER_DOCKER__PULL_POLICY=if-not-present "$FORGUST_RUNNER_IMAGE" >/dev/null
  ;;
gitlab)
  URL=http://$BENCH_HOST:18083; USER=root
  wait_for "$URL/users/sign_in" 300
  # it answers before all its parts do: its readiness check (from inside, the only place it answers), then a rest
  for _ in $(seq 1 60); do "${COMPOSE[@]}" exec -T app curl -sf "http://127.0.0.1:18083/-/readiness?all=1" >/dev/null && break; sleep 2; done
  sleep 30
  TOKEN=glpat-bench-$(date +%s)0000
  "${COMPOSE[@]}" exec -T app gitlab-rails runner "
    t = User.find_by_username('root').personal_access_tokens.create!(name: 'bench', scopes: %w[api write_repository create_runner], expires_at: 30.days.from_now)
    t.set_token('$TOKEN'); t.save!" >/dev/null
  RTOKEN=$(curl -sf -H "PRIVATE-TOKEN: $TOKEN" -X POST "$URL/api/v4/user/runners" -d runner_type=instance_type -d run_untagged=true | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
  docker pull -q "registry.gitlab.com/gitlab-org/gitlab-runner/gitlab-runner-helper:x86_64-${GITLAB_RUNNER_IMAGE##*:}" >/dev/null
  mkdir -p "$WORK/runner"
  docker run --rm -v "$WORK/runner:/etc/gitlab-runner" "$GITLAB_RUNNER_IMAGE" register --non-interactive \
    --url "$URL" --token "$RTOKEN" --executor docker --docker-image "$IMAGE" --docker-pull-policy if-not-present \
    --request-concurrency "$SLOTS" --limit "$SLOTS" --name bench >/dev/null
  docker run --rm -v "$WORK/runner:/c" alpine:3.22 sed -i "s/^concurrent = .*/concurrent = $SLOTS/" /c/config.toml
  docker run -d --name "$RUNNER" -v /var/run/docker.sock:/var/run/docker.sock -v "$WORK/runner:/etc/gitlab-runner" \
    "$GITLAB_RUNNER_IMAGE" >/dev/null
  ;;
gitea|forgejo)
  PORT=$([ "$FORGE" = gitea ] && echo 18081 || echo 18082); URL=http://$BENCH_HOST:$PORT; USER=bench
  wait_for "$URL/api/v1/version" 90
  dc() { "${COMPOSE[@]}" exec -T -u git app "$FORGE" "$@"; }
  dc admin user create --admin --username bench --password benchpassword --email bench@example.com --must-change-password=false >/dev/null
  TOKEN=$(dc admin user generate-access-token --username bench --token-name bench --scopes all --raw | tail -1)
  RTOKEN=$(dc actions generate-runner-token | tail -1)
  mkdir -p "$WORK/runner"
  cat > "$WORK/runner/config.yaml" <<YAML
log: { level: warn }
runner: { file: /data/.runner, capacity: $SLOTS, timeout: 1h }
cache: { enabled: true, host: "$BENCH_HOST" }
container: { network: "", force_pull: false }
YAML
  LABELS=bench:docker://$IMAGE
  if [ "$FORGE" = gitea ]; then
    docker run -d --name "$RUNNER" -v /var/run/docker.sock:/var/run/docker.sock -v "$WORK/runner:/data" \
      -e CONFIG_FILE=/data/config.yaml -e GITEA_INSTANCE_URL="$URL" -e GITEA_RUNNER_REGISTRATION_TOKEN="$RTOKEN" \
      -e GITEA_RUNNER_NAME=bench -e GITEA_RUNNER_LABELS="$LABELS" "$GITEA_RUNNER_IMAGE" >/dev/null
  else
    docker run --rm -u 0 -v "$WORK/runner:/data" -w /data "$FORGEJO_RUNNER_IMAGE" forgejo-runner register --no-interactive \
      --instance "$URL" --token "$RTOKEN" --name bench --labels "$LABELS" --config /data/config.yaml >/dev/null
    docker run -d --name "$RUNNER" -u 0 -v /var/run/docker.sock:/var/run/docker.sock -v "$WORK/runner:/data" -w /data \
      "$FORGEJO_RUNNER_IMAGE" forgejo-runner daemon --config /data/config.yaml >/dev/null
  fi
  ;;
*) echo "unknown forge $FORGE" >&2; exit 2 ;;
esac
sleep 5
docker logs --tail 5 "$RUNNER" 2>&1 | sed 's/^/runner: /' >&2

[ -d "$WORK/fixture" ] || python3 fixture.py "$WORK/fixture" >/dev/null
python3 ci/ci.py "$FORGE" --url "$URL" --token "$TOKEN" --user "$USER" --image "$IMAGE" --fixture "$WORK/fixture" \
  --work "$WORK/repos" --out "results/ci-$FORGE.json" "$@" || { docker logs --tail 30 "$RUNNER" >&2; exit 1; }
