#!/bin/sh
# Regenerates public/app-demo, the live pipeline, Smart View and commit tree of the landing page: Forgust's
# own web app, built from the repository as checked out, showing a recording of a seeded instance: one
# pipeline (its page, its timeline, its jobs and their logs, the pipelines it started), the Smart View
# of one project (its parts, its blocks, its history) and the commit tree of another (what is open in it,
# reviewed in its place). Nothing is written to the Forgust repository: the app is built from a copy of its web/.
#
#   scripts/gen-app-demo.sh <instance URL> [path to the forgust repository, default ../forgust]
#
# The instance is one filled by `deploy/seed.py`, then by scripts/app-demo/seed-tree.py, of the version checked out, reachable from this
# machine: http://127.0.0.1:8080. DEMO_LOGIN, DEMO_PASSWORD, DEMO_PROJECT, DEMO_PIPELINE, DEMO_SMART
# and DEMO_TREE choose who looks at what (alice, the seed's password, acme/shop, 21,
# acme/platform/marketplace, acme/checkout). Needs Docker (the browser that
# records, then checks the result, is Playwright's image), node and npm.
set -eu

instance=${1:?the URL of a seeded instance, such as http://127.0.0.1:8080}
site=$(cd "$(dirname "$0")/.." && pwd)
forgust=$(cd "${2:-$site/../forgust}" && pwd)
out="$site/public/app-demo"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/recorded" "$work/demo" "$work/shots"

# the app as checked out, with the dependencies of its lock file
tar -C "$forgust" --exclude=web/node_modules --exclude=web/dist -cf - web | tar -C "$work" -xf -
web="$work/web"
(cd "$web" && npm ci --no-audit --no-fund --silent)
image="mcr.microsoft.com/playwright:v$(node -p "require('$web/node_modules/@playwright/test/package.json').version")-noble"
browser() {
  docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp \
    -v "$web:/web:ro" -v "$site/scripts/app-demo:/scripts:ro" "$@"
}

# 1. what the app asks the instance for
browser -v "$work/recorded:/out" "$image" node /scripts/record.mjs "$instance" \
  "${DEMO_LOGIN:-alice}" "${DEMO_PASSWORD:-forgust-demo-pass}" "${DEMO_PROJECT:-acme/shop}" "${DEMO_PIPELINE:-21}" \
  "${DEMO_SMART:-acme/platform/marketplace}" "${DEMO_TREE:-acme/checkout}"

# 2. the address of the instance is not for the page: a name in its place, and no address left
python3 - "$work/recorded/recording.json" "$instance" <<'PY'
import json, re, sys
from urllib.parse import urlsplit

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
# the addresses the instance gives itself (its `server.external_url`, which may not be the one it was
# reached at): the hosts of its projects' own links
hosts = {urlsplit(sys.argv[2]).hostname}
for answer in json.loads(text)["answers"].values():
    for url in re.findall(r'"(?:web_url|http_url_to_repo|http_url)":"(https?://[^"/]+)', answer["body"]):
        hosts.add(urlsplit(url).hostname)
for host in sorted(filter(None, hosts), key=len, reverse=True):
    text = re.sub(r"https?://" + re.escape(host) + r"(:\d+)?", "https://git.example.com", text)
    text = re.sub(r"(?<![\w.-])" + re.escape(host) + r"(:\d+)?(?![\w-])", "git.example.com", text)
# the address Forgust signs its own merges with
text = text.replace("@forgust.local", "@git.example.com")
text = re.sub(r"http://\d+\.\d+\.\d+\.\d+(:\d+)?", "https://git.example.com", text)
text = re.sub(r"\b\d+\.\d+\.\d+\.\d+(:\d+)?", "git.example.com", text)
left = [host for host in hosts if host and host != "git.example.com" and re.search(r"(?<![\w.-])" + re.escape(host) + r"(?![\w-])", text)]
if left:
    sys.exit(f"the address of the instance is left in the recording: {', '.join(left)}")
address = re.search(r"[\w.+-]+@(?!example\.com|git\.example\.com)[\w-]+(\.[\w-]+)+", text)
if address:
    sys.exit(f"an email address that is not the seed's is left in the recording: {address.group(0)}")
open(path, "w", encoding="utf-8").write(text)
PY

# 3. the app, with scripts/app-demo/shim.js in its page. The configuration is read from the copy,
# where its imports are found
cp "$site/scripts/app-demo/vite.config.mjs" "$web/vite.recording.config.mjs"
(cd "$web" && WEB="$web" SHIM="$site/scripts/app-demo/shim.js" \
  RECORDING="$work/recorded/recording.json" OUT="$work/demo" \
  node_modules/.bin/vite build --logLevel warn --config vite.recording.config.mjs)
cp "$work/recorded/recording.json" "$work/demo/recording.json"
cp -r "$work/recorded/files" "$work/demo/files"

# 4. every recorded page opened from the build: it fails here, not on the site
replayed=0
browser -v "$work/demo:/demo:ro" -v "$work/shots:/shots" "$image" node /scripts/replay.mjs || replayed=$?
# what the browser saw, also when the check failed: DEMO_SHOTS is where to keep it
if [ -n "${DEMO_SHOTS:-}" ]; then
  mkdir -p "$DEMO_SHOTS"
  cp "$work"/recorded/*.png "$work"/recorded/recording.json "$work"/shots/*.png "$work"/shots/*.html "$DEMO_SHOTS"/ 2>/dev/null || true
fi
[ "$replayed" -eq 0 ] || exit "$replayed"

# 5. published: the files those pages loaded, out of the whole app
rm -rf "$out"
mkdir -p "$out"
while IFS= read -r file; do
  mkdir -p "$out/$(dirname "$file")"
  cp "$work/demo/$file" "$out/$file"
done < "$work/shots/used.txt"
[ -f "$out/index.html" ] && [ -f "$out/recording.json" ] || { echo "$out is incomplete" >&2; exit 1; }
echo "$out: $(git -C "$forgust" describe --tags --always), $(find "$out" -type f | wc -l) files, $(du -sh "$out" | cut -f1)"
