#!/usr/bin/env python3
"""Adds acme/checkout to a seeded instance: the project the live commit tree and its screenshots show.

    FORGUST_HOST=192.0.2.10 scripts/app-demo/seed-tree.py [path to the forgust repository, default ../forgust]

The tree draws today and yesterday in full, and one row a day before that. The projects of deploy/seed.py
have their activity spread over weeks: their tree is one straight line. This one has two busy days: open
branches that left main at different commits, a stack, a merge train, two that can't both land, a draft, a
branch without a merge request, a commit that broke main and the one that fixed it, one whose commits were
squashed, a breaking change, a release, and what production doesn't have yet.

Run it once, after deploy/seed.py, whose helpers it uses. What the API makes now is dated back in the
database, as the seed does. It stops the runner at the end: the train and the last pipeline of main stay
as they are, waiting, for as long as the instance is looked at.
"""
import importlib.util, os, sys, time
from pathlib import Path

forgust = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / "forgust").resolve()
spec = importlib.util.spec_from_file_location("seed", forgust / "deploy" / "seed.py")
seed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seed)
log, psql, wait_until = seed.log, seed.psql, seed.wait_until

PATH = "acme/checkout"
NOW = time.time()
HOUR = 3600

CI = """\
name: ci
on:
  push:
    branches: [main]
  merge_request:
jobs:
  test:
    image: buildpack-deps:trixie-scm
    steps:
      - run: sh ci/test.sh
  staging:
    image: alpine:3.22
    checkout: false
    needs: [test]
    if: github.event_name == 'push'
    environment: { name: staging, url: "https://staging.checkout.example.com" }
    steps:
      - run: echo "deployed to staging"
  production:
    image: alpine:3.22
    checkout: false
    needs: [staging]
    if: github.event_name == 'push'
    when: manual
    environment: { name: production, url: "https://checkout.example.com" }
    steps:
      - run: echo "deployed to production"
"""

# what a client of the API relies on: the commit that breaks main takes it away
TEST = """\
#!/bin/sh
# The contract of the API: older clients read `total`.
set -eu
grep -q '"total"' api/src/order.rs || { echo "contract: an order has no total"; exit 1; }
echo "12 passed"
"""

ORDER = """\
//! What a customer pays for.
use serde_json::{json, Value};

pub struct Line {
    pub sku: String,
    pub cents: i64,
    pub quantity: i64,
}

pub fn total(lines: &[Line]) -> i64 {
    lines.iter().map(|l| l.cents * l.quantity).sum()
}

pub fn answer(lines: &[Line]) -> Value {
    json!({ "total": total(lines) })
}
"""

PAYMENT = """\
//! How a customer pays.
pub enum Method {
    Card,
}

pub fn accepted() -> &'static [&'static str] {
    &["card"]
}
"""

FILES = {
    "README.md": "# Checkout\n\nWhere Acme's customers pay: an API, the page in front of it, and the worker that sends receipts.\n",
    ".forgust/workflows/ci.yml": CI,
    "ci/test.sh": TEST,
    "Cargo.toml": '[workspace]\nmembers = ["api"]\nresolver = "3"\n',
    "api/Cargo.toml": '[package]\nname = "checkout-api"\nversion = "1.4.0"\nedition = "2024"\ndescription = "Orders, taxes and payments"\n\n[dependencies]\nserde_json = "1"\n',
    "api/src/lib.rs": "pub mod order;\npub mod payment;\n",
    "api/src/order.rs": ORDER,
    "api/src/payment.rs": PAYMENT,
    "web/package.json": '{\n  "name": "@acme/checkout",\n  "version": "1.4.0",\n  "description": "The page customers pay on",\n  "private": true,\n  "dependencies": { "react": "^19.0.0" }\n}\n',
    "web/src/Checkout.tsx": "export function Checkout() {\n  return <form>{/* the address, then the card */}</form>;\n}\n",
    "web/src/address.ts": "export const fields = ['name', 'street', 'postcode', 'city'];\n",
    "worker/pyproject.toml": '[project]\nname = "receipts"\nversion = "1.4.0"\ndescription = "Sends the receipt of each order"\nrequires-python = ">=3.13"\n',
    "worker/receipts/__init__.py": "",
    "worker/receipts/send.py": '"""Sends receipts."""\n\n\ndef subject(order: str) -> str:\n    return f"Your order {order}"\n',
}

if not os.environ.get("FORGUST_HOST"):
    sys.exit("set FORGUST_HOST, as for deploy/seed.py")

log(f"{PATH}: the project")
apis, ids = {}, {}
for who in ("alice", "bob", "carol"):
    session = seed.Api.login(who, seed.PASSWORD)
    apis[who] = seed.Api(session.post("/user/tokens", {"name": "tree", "scopes": ["api", "write_repository"]})["token"])
    ids[who] = apis[who].get(f"/users/{who}")["id"]
alice, bob, carol = apis["alice"], apis["bob"], apis["carol"]
acme = next(g["id"] for g in alice.get("/groups?per_page=100") if g.get("full_path", g.get("path")) == "acme")
pid = alice.post("/projects", {"namespace_id": acme, "name": "Checkout", "path": "checkout", "visibility": "internal",
                               "description": "Where Acme's customers pay: its API, its page and its receipts."})["id"]
project = f"/projects/{pid}"

settings = {**alice.get(f"{project}/ci/settings"), "auto_cancel_redundant": False, "merge_trains_enabled": False,
            "only_merge_if_pipeline_succeeds": False}
alice.put(f"{project}/ci/settings", settings)

r = seed.Repo("checkout", "alice", alice.token, PATH)
merged = []  # (iid, hours ago)
opened = {}  # branch: (iid, hours ago)


def url(who):
    return f"http://{who}:{apis[who].token}@{seed.HOST}:8080/{PATH}.git"


def commit(who, message, files, hours):
    """A commit `hours` ago, on what is checked out."""
    r.write(files)
    name, at = seed.USERS[who][0], f"@{int(NOW - hours * HOUR)} +0000"
    r.git("add", "-A")
    r.git("commit", "-q", "-m", message, env={f"GIT_{role}_{key}": value for role in ("AUTHOR", "COMMITTER")
                                              for key, value in (("NAME", name), ("EMAIL", seed.email(who)), ("DATE", at))})
    return r.git("rev-parse", "HEAD")


def main_again():
    r.git("fetch", "-q", r.url, "main")
    r.git("checkout", "-q", "-B", "main", "FETCH_HEAD")
    return r.git("rev-parse", "HEAD")


def pushed_to_main(who, message, files, hours):
    main_again()
    sha = commit(who, message, files, hours)
    r.push("main", url=url("alice"))
    return sha


def request(who, branch, title, about, **more):
    r.push(branch, url=url(who))
    time.sleep(3)  # the push first: else it has two pipelines
    return apis[who].post(f"{project}/merge_requests", {"source_branch": branch, "target_branch": more.pop("target", "main"), "title": title,
                                                       "description": about, **more})["iid"]


def came(who, branch, title, about, commits, hours, method="merge"):
    """A merge request that is in, `hours` ago. `commits`: (message, files, hours ago)."""
    main_again()
    r.git("checkout", "-q", "-B", branch)
    for message, files, at in commits:
        commit(who, message, files, at)
    iid = request(who, branch, title, about, remove_source_branch=True)
    approver = "alice" if who != "alice" else "bob"
    apis[approver].post(f"{project}/merge_requests/{iid}/approve")
    wait_until(f"!{iid} to be merged", lambda: apis["alice"].post(f"{project}/merge_requests/{iid}/merge", {"method": method}) or True, timeout=120)
    merged.append((iid, hours))
    return main_again()


def pipelines():
    return alice.get(f"{project}/pipelines?per_page=100")


def ended():
    return wait_until("the pipelines of the checkout", lambda: (ps := pipelines()) and all(
        p["status"] in ("success", "failed", "canceled", "skipped", "manual") for p in ps) and ps, timeout=900, every=4)


# -------------------------------------------------------------------- what came, the oldest first

log(f"{PATH}: two weeks of main")
r.day = 14
commit("alice", "The checkout, on its own", FILES, 24 * 13)
r.push("main", url=url("alice"))
came("bob", "tax/by-country", "The tax of each country", "Rates by country, read once.",
     [("api: tax rates by country", {"api/src/tax.rs": "pub fn rate(country: &str) -> f64 {\n    match country {\n        \"FR\" => 0.20,\n        \"DE\" => 0.19,\n        _ => 0.0,\n    }\n}\n",
                                     "api/src/lib.rs": "pub mod order;\npub mod payment;\npub mod tax;\n"}, 24 * 5 + 2)], 24 * 5)
came("carol", "web/labels", "Labels above the fields", "They stay in view while one types.",
     [("web: labels above the fields", {"web/src/labels.ts": "export const above = true;\n"}, 24 * 5 + 4)], 24 * 5 - 1)
came("carol", "web/keyboard", "Pay without a mouse", "The whole form by the keyboard.",
     [("web: the order of the fields by the keyboard", {"web/src/keyboard.ts": "export const order = ['address', 'card', 'pay'];\n"}, 24 * 4)], 24 * 5 - 3)
postcode = came("carol", "web/postcode-first", "Ask for the postcode first", "The city comes from it: one field less to type.",
                [("web: the postcode before the street", {"web/src/address.ts": "export const fields = ['name', 'postcode', 'street', 'city'];\n"}, 48),
                 ("web: the city, from the postcode", {"web/src/city.ts": "export const cityOf = (postcode: string) => postcode.slice(0, 2);\n"}, 47),
                 ("web: test the city", {"web/src/city.test.ts": "import { cityOf } from './city';\n\ncityOf('75011');\n"}, 46)], 32.2)
receipts = came("bob", "worker/receipts", "Send the receipt by email", "One email for each order, once it is paid.",
                [("worker: the text of a receipt", {"worker/receipts/text.py": '"""What a receipt says."""\n\n\ndef body(total: int) -> str:\n    return f"You paid {total / 100:.2f}"\n'}, 31.8),
                 ("worker: send it once", {"worker/receipts/send.py": '"""Sends receipts."""\n\nSENT: set[str] = set()\n\n\ndef once(order: str) -> bool:\n    new = order not in SENT\n    SENT.add(order)\n    return new\n'}, 31.4)], 31)
# a commit of its own: the tag is as old as what it is on, and Forgust makes its merges now
pushed_to_main("bob", "Checkout 1.4", {"CHANGELOG.md": "# 1.4.0\n\n- Receipts by email\n- The city, from the postcode\n"}, 30.8)
bob.post(f"{project}/releases", {"tag_name": "v1.4.0", "ref": "main", "name": "Checkout 1.4", "description": "Receipts by email, and one field less to type."})
broke = pushed_to_main("alice", "api: call the total an amount", {"api/src/order.rs": ORDER.replace('"total": total', '"amount": total')}, 26.4)
fixed = came("bob", "api/keep-total", "Keep the total for older clients", "The app of last year still reads it.",
             [("api: both names, until the app is updated", {"api/src/order.rs": ORDER.replace('json!({ "total": total(lines) })', 'let cents = total(lines);\n    json!({ "total": cents, "amount": cents })')}, 25.9)], 25.6, "squash")
address = came("carol", "api/one-address", "One address for the order and the invoice", "Two were asked for, and nine times out of ten they were the same.",
               [("feat(api)!: one address for each order", {"api/src/address.rs": "pub struct Address {\n    pub postcode: String,\n    pub city: String,\n}\n"}, 23),
                ("web: ask for the address once", {"web/src/Checkout.tsx": "export function Checkout() {\n  return <form>{/* one address, then the card */}</form>;\n}\n"}, 22.5),
                ("worker: the address on the receipt", {"worker/receipts/address.py": '"""The address, as an envelope has it."""\n'}, 7.8)], 7.4)
refused = came("bob", "api/card-refused", "Say why a card was refused", "The bank tells us: so do we.",
               [("api: the reason a card is refused", {"api/src/refusal.rs": "pub enum Refusal {\n    Expired,\n    Limit,\n    Unknown,\n}\n"}, 6),
                ("web: say it under the card", {"web/src/Refused.tsx": "export const Refused = ({ why }: { why: string }) => <p role=\"alert\">{why}</p>;\n"}, 5.5),
                ("web: in words, not the bank's code", {"web/src/refusals.ts": "export const refusals = { expired: 'This card has expired.', limit: 'This card is over its limit.' };\n"}, 5)], 4.6, "squash")
rounding = came("alice", "api/tax-by-line", "Round the tax once", "On the total, not on each line.",
                [("api: the tax of the total", {"api/src/tax.rs": "pub fn of(cents: i64, rate: f64) -> i64 {\n    (cents as f64 * rate).round() as i64\n}\n"}, 2.6),
                 ("api: test it on three lines", {"api/tests/tax.rs": "#[test]\nfn three_lines() {}\n"}, 2.2)], 1.5, "rebase")

# -------------------------------------------------------------------- what is coming

log(f"{PATH}: the open branches, each from its own commit of main")


def coming(who, branch, title, about, base, commits, **more):
    r.git("checkout", "-q", "-B", branch, base)
    for message, files, at in commits:
        commit(who, message, files, at)
    iid = request(who, branch, title, about, **more)
    opened[branch] = (iid, commits[0][2])
    return iid


METHOD = "pub enum Method {\n    Card,\n}"
gift = coming("carol", "feature/gift-cards", "Pay with a gift card", "For the holidays: a code, and what is left on it.", postcode,
              [("api: gift cards", {"api/src/payment.rs": PAYMENT.replace(METHOD, "pub enum Method {\n    Card,\n    GiftCard { code: String },\n}").replace('&["card"]', '&["card", "gift_card"]')}, 28.5),
               ("web: a field for the code", {"web/src/GiftCard.tsx": "export const GiftCard = () => <input name=\"code\" />;\n"}, 3.7)])
parts = coming("bob", "feature/three-parts", "Pay in three parts", "From 100 euros, without a fee.", fixed,
               [("api: pay in three parts", {"api/src/payment.rs": PAYMENT.replace(METHOD, "pub enum Method {\n    Card,\n    ThreeParts,\n}").replace('&["card"]', '&["card", "three_parts"]')}, 21)])
basket = coming("carol", "feature/keep-basket", "Keep the basket between visits", "On this device, for a week.", receipts,
                [("web: keep the basket", {"web/src/basket.ts": "export const keep = (items: string[]) => localStorage.setItem('basket', JSON.stringify(items));\n"}, 23.5),
                 ("web: forget it after a week", {"web/src/week.ts": "export const WEEK = 7 * 24 * 3600 * 1000;\n"}, 7)])
reminder = coming("carol", "feature/basket-reminder", "Remind about a basket left behind", "One email, a day later, and never two.", "feature/keep-basket",
                  [("worker: a reminder, a day later", {"worker/receipts/reminder.py": '"""Reminds about a basket."""\n\nAFTER_HOURS = 24\n'}, 5.4)],
                  target="feature/keep-basket", stack_on_iid=basket)
one_page = coming("alice", "try/one-page", "Everything on one page", "To see how it feels. Not to be merged as it is.", address,
                  [("web: the steps on one page", {"web/src/OnePage.tsx": "export const OnePage = () => null;\n"}, 6.6)], draft=True)
lookup = coming("bob", "feature/address-lookup", "Find the address as one types", "Three letters are enough.", address,
                [("web: suggest addresses", {"web/src/suggest.ts": "export const suggest = (typed: string) => typed.length > 2;\n"}, 5.9),
                 ("web: by the keyboard too", {"web/src/suggestKeys.ts": "export const keys = ['ArrowDown', 'Enter'];\n"}, 3.4)])
wallet = coming("carol", "feature/apple-pay", "Apple Pay", "One touch, and no form at all.", refused,
                [("web: the Apple Pay button", {"web/src/ApplePay.tsx": "export const ApplePay = () => <button type=\"button\">Pay</button>;\n"}, 4.1),
                 ("api: check its token", {"api/src/wallet.rs": "pub fn check(token: &str) -> bool {\n    !token.is_empty()\n}\n"}, 2.9)])
# work in progress, without a merge request
r.git("checkout", "-q", "-B", "spike/passkeys", rounding)
commit("bob", "web: sign in with a passkey", {"web/src/passkey.ts": "export const passkey = navigator.credentials;\n"}, 0.7)
r.push("spike/passkeys", url=url("bob"))

for who, iid in ((alice, wallet), (alice, lookup), (alice, basket), (bob, gift)):
    who.post(f"{project}/merge_requests/{iid}/approve")
alice.post(f"{project}/approval_rules", {"name": "Maintainers", "approvals_required": 1, "min_access_level": "maintainer"})
alice.put(f"{project}/smart_view", {"enabled": True})
ended()

log(f"{PATH}: production has what was there yesterday")
by_sha = {p["sha"]: p for p in pipelines() if p["ref"] == "main"}
wrong = [f"{sha[:8]} is {p['status']}" for sha, p in by_sha.items() if (p["status"] == "failed") != (sha == broke)]
if wrong:
    sys.exit(f"only {broke[:8]} breaks main, but {', '.join(wrong)}")
play = next(j for j in alice.get(f"{project}/pipelines/{by_sha[fixed]['iid']}")["jobs"] if j["name"] == "production")
alice.post(f"{project}/jobs/{play['id']}/play")
wait_until("production", lambda: psql(f"SELECT status FROM ci_builds WHERE id = {int(play['id'])}") == "success", timeout=300)

log(f"{PATH}: the runner stops, then the train and the last pipeline wait")
active = "SELECT count(*) FROM ci_pipelines WHERE status IN ('created', 'waiting_for_resource', 'preparing', 'pending', 'running')"
wait_until("every pipeline of the instance", lambda: psql(active) == "0", timeout=1800, every=5)
seed.compose("stop", "-t", "20", "runner")
last = pushed_to_main("alice", "docs: how a refund works", {"docs/refunds.md": "# Refunds\n\nOn the card it was paid with, within five days.\n"}, 0.3)
alice.put(f"{project}/ci/settings", {**settings, "only_merge_if_pipeline_succeeds": True, "merge_trains_enabled": True})
for iid in (wallet, lookup):
    alice.post(f"{project}/merge_requests/{iid}/merge_train")

# -------------------------------------------------------------------- dates

log(f"{PATH}: dating it back")
ago = lambda hours: f"to_timestamp({NOW - hours * HOUR:.0f})"
statements = []
for iid, hours in merged:
    of = f"project_id = {int(pid)} AND iid = {int(iid)}"
    statements.append(f"UPDATE merge_requests SET created_at = {ago(hours + 1)}, updated_at = {ago(hours)}, merged_at = {ago(hours)} WHERE {of};")
for iid, hours in opened.values():
    statements.append(f"UPDATE merge_requests SET created_at = {ago(hours - 0.05)} WHERE project_id = {int(pid)} AND iid = {int(iid)};")
# production, a while after the fix
statements.append(f"UPDATE deployments d SET created_at = {ago(25.2)}, finished_at = {ago(25.2)} FROM ci_builds b WHERE b.id = d.build_id AND b.id = {int(play['id'])};")
statements.append(f"UPDATE releases SET created_at = {ago(30.8)}, released_at = {ago(30.8)} WHERE project_id = {int(pid)};")
statements.append(f"UPDATE projects SET created_at = {ago(24 * 13)} WHERE id = {int(pid)};")
psql("\n".join(statements))

wait_until("the Smart View", lambda: (m := alice.get(f"{project}/repository/map")).get("map") and (m.get("run") or {}).get("state") != "pending", timeout=300)
log(f"{PATH} is ready: {seed.BASE}/{PATH}/-/commits/main?view=tree")
