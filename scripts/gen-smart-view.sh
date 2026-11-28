#!/bin/sh
# Regenerates public/smart-view/forgust.html, the live Smart View on the landing page:
# the page `assay view` writes for the Forgust repository itself, at the commit checked out there.
#
#   scripts/gen-smart-view.sh [path to the forgust repository, default ../forgust]
#
# Email addresses are taken out of the map: the page is published, the names are enough.
set -eu

site=$(cd "$(dirname "$0")/.." && pwd)
forgust=$(cd "${1:-$site/../forgust}" && pwd)
out="$site/public/smart-view/forgust.html"

mkdir -p "$(dirname "$out")"
(cd "$forgust" && cargo run --quiet --release -p forgust-assay -- view . -o "$out")
# the map is the JSON of the page's <script id="map">: drop every "email" key, and check what is left
python3 - "$out" <<'PY'
import json, re, sys

path = sys.argv[1]
page = open(path, encoding="utf-8").read()
found = re.search(r'(<script id="map" type="application/json">)(.*?)(</script>)', page, re.S)
if not found:
    sys.exit(f"no map found in {path}")


def strip(value):
    if isinstance(value, dict):
        return {key: strip(item) for key, item in value.items() if key != "email"}
    if isinstance(value, list):
        return [strip(item) for item in value]
    return value


text = json.dumps(strip(json.loads(found.group(2))), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
address = re.search(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", text)
if address:
    sys.exit(f"an email address is left in {path}: {address.group(0)}")
open(path, "w", encoding="utf-8").write(page[: found.start(2)] + text + page[found.end(2) :])
PY

echo "$out: $(git -C "$forgust" describe --tags --always)"
