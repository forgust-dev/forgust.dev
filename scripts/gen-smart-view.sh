#!/bin/sh
# Regenerates public/smart-view/forgust.html, the live Smart View on the landing page:
# the page `assay view` writes for the Forgust repository itself, at the commit checked out there.
#
#   scripts/gen-smart-view.sh [path to the forgust repository, default ../forgust]
#
# It builds assay from that checkout (cargo), or runs the image ASSAY_IMAGE names when it is set:
#   ASSAY_IMAGE=ghcr.io/forgust-dev/forgust-assay:0.8.0 scripts/gen-smart-view.sh
#
# Email addresses are taken out of the map: the page is published, the names are enough.
# The page is then made ready for its frame (components/smart-view-frame.tsx): the script fails if
# `assay view` no longer has what the frame measures.
set -eu

site=$(cd "$(dirname "$0")/.." && pwd)
forgust=$(cd "${1:-$site/../forgust}" && pwd)
out="$site/public/smart-view/forgust.html"

# written aside, and moved to the published path only once it is checked: a failure leaves no page
# with addresses behind
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tmp="$work/forgust.html"
if [ -n "${ASSAY_IMAGE:-}" ]; then
  # a released image of assay (ghcr.io/forgust-dev/forgust-assay:X.Y.Z) in place of a build of the checkout
  docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$forgust:/repo:ro" -v "$work:/out" \
    "$ASSAY_IMAGE" assay view /repo -o /out/forgust.html
else
  (cd "$forgust" && cargo run --quiet --release -p forgust-assay -- view . -o "$tmp")
fi
# the map is the JSON of the page's <script id="map">: drop every "email" key, and check what is left
python3 - "$tmp" <<'PY'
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
page = page[: found.start(2)] + text + page[found.end(2) :]

# what the frame reads: the sizes of these elements (and of the page's <header>)
for name in ("canvas", "stage", "loose", "notes", "board"):
    if f'id="{name}"' not in page:
        sys.exit(f'{path} has no id="{name}": update components/smart-view-frame.tsx')
if "<header" not in page or "</head>" not in page:
    sys.exit(f"{path} is not laid out as components/smart-view-frame.tsx expects")
# in the frame the map scrolls sideways beside the panel of a chosen block: without a scrollbar
# and the notes under the map (files in no block, files not read) are for who maps a repository, not for a visitor
style = "#board, aside { scrollbar-width: none; } #board::-webkit-scrollbar, aside::-webkit-scrollbar { display: none; } #notes { display: none; }"
page = page.replace("</head>", f"<style>{style}</style>\n</head>", 1)
open(path, "w", encoding="utf-8").write(page)
PY

mkdir -p "$(dirname "$out")"
mv "$tmp" "$out"
chmod 644 "$out"
echo "$out: $(git -C "$forgust" describe --tags --always)"
