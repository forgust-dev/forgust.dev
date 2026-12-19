#!/usr/bin/env python3
"""The same pipelines on each forge, with its own runner: push → pipeline done.

Each scenario is described once and written in the forge's format: `.forgust/workflows` for
Forgust, `.gitlab-ci.yml` for GitLab, a GitHub-style workflow in `.github/workflows` for Gitea
and Forgejo (both read it). A repository per scenario is primed by a first pipeline (its time
kept apart: images pulled, caches empty), then pushed `--runs` times with an empty commit, one
pipeline at a time.

The time is the client's, the same way for every forge: from the start of `git push` to the
first poll (every 100 ms) that sees the pipeline done. Gitea and Forgejo give their times to the
second only, so the servers' own records aren't used.

Usage: ci.py <forge> --url http://HOST:PORT --token TOKEN --user USER --image IMAGE
             --fixture DIR [--runs N] [--only a,b] --out results/ci-<forge>.json
"""

import argparse
import json
import shutil
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

POLL = 0.1
TIMEOUT = 900

# ------------------------------------------------------------------ scenarios


def job(name, script, **kw):
    return {"name": name, "script": script, "needs": None, "cache": None, "artifacts": None,
            "service": False, "shards": None, "junit": None, **kw}


# 200 MiB of incompressible data, made only when the cache didn't bring it
CACHE_SCRIPT = "test -f data/blob || { mkdir -p data && head -c 209715200 /dev/urandom > data/blob; }; ls -l data"

# a test shard: talks to its Valkey service, writes a JUnit report
TEST_SCRIPT = (
    'SHARD=${SHARD:-$CI_NODE_INDEX}; '
    'for i in $(seq 1 200); do redis-cli -h db set "k$SHARD-$i" v >/dev/null; done; '
    'mkdir -p reports; '
    'printf \'<testsuite name="shard-%s" tests="1"><testcase classname="bench" name="set-200"/></testsuite>\\n\' "$SHARD" '
    '> "reports/junit-$SHARD.xml"; '
    'test "$(redis-cli -h db dbsize)" -ge 200'
)

SCENARIOS = {
    "echo": [job("job", "echo hello")],
    "fanout": [job(f"j{n:02}", "sleep 2") for n in range(1, 21)],
    "chain": [
        job(f"l{n}", f"ls -l out || true; mkdir -p out && head -c 10485760 /dev/urandom > out/l{n}.bin",
            needs=f"l{n - 1}" if n > 1 else None, artifacts="out")
        for n in range(1, 5)
    ],
    "cache": [job("job", CACHE_SCRIPT, cache=("data", "data"))],
    "checkout": [job("job", "ls | wc -l")],
    "tests": [job("test", TEST_SCRIPT, service=True, shards=4, junit="reports")],
}

SERVICE = "valkey/valkey:9.2.0-alpine"


def forgust_yaml(image, jobs):
    s = f"name: bench\non:\n  push:\n    branches: [main]\ndefaults:\n  image: {image}\njobs:\n"
    for j in jobs:
        s += f"  {j['name']}:\n"
        if j["needs"]:
            s += f"    needs: [{j['needs']}]\n"
        if j["shards"]:
            s += f"    matrix:\n      shard: [{', '.join(str(n) for n in range(1, j['shards'] + 1))}]\n"
        if j["service"]:
            s += (f"    services:\n      db:\n        image: {SERVICE}\n"
                  "        health: { cmd: valkey-cli ping, interval: 1s, retries: 60 }\n")
        s += "    checkout: { depth: 1 }\n"
        if j["cache"]:
            s += f"    cache:\n      key: {j['cache'][0]}\n      paths: [{j['cache'][1]}]\n"
        s += f"    steps:\n      - run: {json.dumps(j['script'])}\n"
        if j["artifacts"]:
            s += f"    artifacts:\n      paths: [{j['artifacts']}/]\n"
        if j["junit"]:
            s += f"    artifacts:\n      reports: {{ junit: \"{j['junit']}/*.xml\" }}\n"
    return s


def gitlab_yaml(image, jobs):
    staged = any(j["needs"] for j in jobs)
    s = ""
    if staged:
        s += f"stages: [{', '.join(f's{n}' for n in range(1, len(jobs) + 1))}]\n"
    s += f"default:\n  image: {image}\nvariables: {{ GIT_DEPTH: \"1\" }}\n"
    for k, j in enumerate(jobs):
        s += f"{j['name']}:\n"
        if staged:
            s += f"  stage: s{k + 1}\n"
        if j["needs"]:
            s += f"  needs: [{j['needs']}]\n"
        if j["shards"]:
            s += f"  parallel: {j['shards']}\n"
        if j["service"]:
            s += f"  services:\n    - name: {SERVICE}\n      alias: db\n"
        if j["cache"]:
            s += f"  cache:\n    key: {j['cache'][0]}\n    paths: [{j['cache'][1]}/]\n"
        s += f"  script:\n    - {json.dumps(j['script'])}\n"
        if j["artifacts"]:
            s += f"  artifacts:\n    paths: [{j['artifacts']}/]\n"
        if j["junit"]:
            s += f"  artifacts:\n    reports:\n      junit: {j['junit']}/*.xml\n"
    return s


def actions_yaml(label, jobs):
    """GitHub-style, as Gitea and Forgejo run it: the runner's `label` stands for the image.
    Artifacts with `upload-artifact@v3`, as both forges' documentation has it: `@v4` refuses
    any server but github.com."""
    s = "name: bench\non:\n  push:\n    branches: [main]\njobs:\n"
    for j in jobs:
        s += f"  {j['name']}:\n    runs-on: {label}\n"
        if j["needs"]:
            s += f"    needs: [{j['needs']}]\n"
        if j["shards"]:
            s += (f"    strategy:\n      matrix:\n        shard: [{', '.join(str(n) for n in range(1, j['shards'] + 1))}]\n"
                  "    env:\n      SHARD: ${{ matrix.shard }}\n")
        if j["service"]:
            s += (f"    services:\n      db:\n        image: {SERVICE}\n"
                  "        options: --health-cmd \"valkey-cli ping\" --health-interval 1s --health-retries 60\n")
        s += "    steps:\n      - uses: actions/checkout@v4\n        with: { fetch-depth: 1 }\n"
        if j["needs"]:
            s += f"      - uses: actions/download-artifact@v3\n        with: {{ name: {j['needs']}, path: out }}\n"
        if j["cache"]:
            s += (f"      - uses: actions/cache@v4\n        with: {{ key: {j['cache'][0]}, path: {j['cache'][1]} }}\n")
        s += f"      - run: {json.dumps(j['script'])}\n"
        if j["artifacts"]:
            s += (f"      - uses: actions/upload-artifact@v3\n"
                  f"        with: {{ name: {j['name']}, path: {j['artifacts']}/ }}\n")
        if j["junit"]:
            # block style: an expression's braces would end a flow mapping
            s += ("      - uses: actions/upload-artifact@v3\n"
                  f"        with:\n          name: junit-${{{{ matrix.shard }}}}\n          path: {j['junit']}/\n")
    return s


# ------------------------------------------------------------------ forges


class ApiError(RuntimeError):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


def request(method, url, headers, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"content-type": "application/json", **headers})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            text = r.read().decode()
    except urllib.error.HTTPError as e:
        raise ApiError(e.code, f"{method} {url} -> {e.code}: {e.read().decode()[:500]}") from None
    return json.loads(text) if text else None


class Forge:
    """A forge's API: a new repository, and whether the pipeline of a commit is done."""

    def __init__(self, a):
        self.url, self.token, self.user = a.url.rstrip("/"), a.token, a.user
        self.host = self.url.split("://", 1)[1]

    def remote(self, name):
        return f"http://{self.user}:{self.token}@{self.host}/{self.user}/{name}.git"

    def get(self, path):
        return request("GET", self.api + path, self.headers)

    def logs(self, name, sha):
        """The failed jobs' logs, for the error."""
        return ""

    def text(self, path):
        req = urllib.request.Request(self.api + path, headers=self.headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode(errors="replace")

    def post(self, path, body):
        return request("POST", self.api + path, self.headers, body)


class Forgust(Forge):
    def __init__(self, a):
        super().__init__(a)
        self.api, self.headers = self.url + "/api/v1", {"private-token": self.token}

    def files(self, sc, image, label):
        return {".forgust/workflows/bench.yml": forgust_yaml(image, SCENARIOS[sc])}

    def create(self, name):
        self.post("/projects", {"name": name})

    def state(self, name, sha):
        ref = urllib.parse.quote(f"{self.user}/{name}", safe="")
        lst = self.get(f"/projects/{ref}/pipelines?sha={sha}")
        items = lst if isinstance(lst, list) else lst.get("items", [])
        p = next((p for p in items if p.get("sha") == sha), None)
        return p and p["status"]


class GitLab(Forge):
    def __init__(self, a):
        super().__init__(a)
        self.api, self.headers = self.url + "/api/v4", {"PRIVATE-TOKEN": self.token}

    def files(self, sc, image, label):
        return {".gitlab-ci.yml": gitlab_yaml(image, SCENARIOS[sc])}

    def create(self, name):
        self.post("/projects", {"name": name, "visibility": "private"})

    def state(self, name, sha):
        ref = urllib.parse.quote(f"{self.user}/{name}", safe="")
        ps = self.get(f"/projects/{ref}/pipelines?sha={sha}")
        return ps[0]["status"] if ps else None


class Actions(Forge):
    """Gitea and Forgejo: Actions, their runs listed by commit."""

    def __init__(self, a):
        super().__init__(a)
        self.api, self.headers = self.url + "/api/v1", {"Authorization": f"token {self.token}"}

    def files(self, sc, image, label):
        return {".github/workflows/bench.yml": actions_yaml(label, SCENARIOS[sc])}

    def create(self, name):
        self.post("/user/repos", {"name": name, "private": True})
        request("PATCH", f"{self.api}/repos/{self.user}/{name}", self.headers, {"has_actions": True})

    def state(self, name, sha):
        runs = self.get(f"/repos/{self.user}/{name}/actions/runs?limit=50").get("workflow_runs") or []
        run = next((r for r in runs if sha in (r.get("head_sha"), r.get("commit_sha"))), None)
        if not run:
            return None
        # Gitea: GitHub's status and conclusion; Forgejo: one status
        status, conclusion = run.get("status"), run.get("conclusion")
        if status == "completed":
            return "success" if conclusion == "success" else (conclusion or "failed")
        return {"waiting": "pending", "blocked": "pending"}.get(status, status)

    def logs(self, name, sha):
        runs = self.get(f"/repos/{self.user}/{name}/actions/runs?limit=50").get("workflow_runs") or []
        run = next((r for r in runs if sha in (r.get("head_sha"), r.get("commit_sha"))), None)
        if not run:
            return ""
        jobs = self.get(f"/repos/{self.user}/{name}/actions/runs/{run['id']}/jobs")
        out = []
        for j in jobs.get("jobs") or jobs if isinstance(jobs, list) else jobs.get("jobs") or []:
            if j.get("conclusion") in ("failure", None) or j.get("status") == "failure":
                try:
                    log = self.text(f"/repos/{self.user}/{name}/actions/jobs/{j['id']}/logs").splitlines()
                    errs = [l for l in log if any(w in l for w in ("rror", "❌", "failed", "Failure", "Warning"))]
                    out.append(f"--- {j.get('name')}\n" + "\n".join(errs[-25:]))
                except Exception as e:
                    out.append(f"--- {j.get('name')}: no log ({e})")
        return "\n".join(out)


FORGES = {"forgust": Forgust, "gitlab": GitLab, "gitea": Actions, "forgejo": Actions}
DONE_OK = {"success"}
DONE_BAD = {"failed", "failure", "canceled", "cancelled", "skipped", "error", "killed", "timed_out"}

# ------------------------------------------------------------------ running


def git(cwd, *args):
    env = {"GIT_AUTHOR_NAME": "Bench", "GIT_AUTHOR_EMAIL": "bench@example.com", "GIT_COMMITTER_NAME": "Bench",
           "GIT_COMMITTER_EMAIL": "bench@example.com", "GIT_TERMINAL_PROMPT": "0", "PATH": "/usr/bin:/bin"}
    r = subprocess.run(["git", *args], cwd=cwd, env=env, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"git {' '.join(args[:2])}: {r.stderr.strip()}")
    return r.stdout.strip()


def push_and_wait(forge, name, cwd):
    """Push HEAD; the ms until its pipeline is seen done."""
    sha = git(cwd, "rev-parse", "HEAD")
    for attempt in range(3):  # a push the forge drops is pushed again, its time started over
        start = time.monotonic()
        try:
            git(cwd, "push", "-q", "origin", "HEAD:main")
            break
        except RuntimeError:
            if attempt == 2:
                raise
            time.sleep(5)
    status = None
    while True:
        try:
            status = forge.state(name, sha)
        except ApiError as error:  # a forge too busy for a poll: the next one
            if error.code != 429 and error.code < 500:
                raise
        except OSError:  # one that drops it (GitLab after its start): the same
            pass
        if status in DONE_OK:
            return (time.monotonic() - start) * 1000
        if status in DONE_BAD:
            raise RuntimeError(f"{name} {sha[:8]}: pipeline {status}\n{forge.logs(name, sha)}")
        if time.monotonic() - start > TIMEOUT:
            raise RuntimeError(f"{name} {sha[:8]}: still {status} after {TIMEOUT} s")
        time.sleep(POLL)


def repo(forge, a, sc, seq):
    """A new repository for `sc`, its files committed, not pushed."""
    name = f"ci-{sc}-{seq}"
    forge.create(name)
    cwd = Path(a.work) / name
    if cwd.exists():
        shutil.rmtree(cwd)
    if sc == "checkout":
        # the fixture's history: 2,000 files, 200 commits
        subprocess.run(["git", "clone", "-q", "--branch", "main", "--single-branch", a.fixture, str(cwd)], check=True)
        git(cwd, "remote", "remove", "origin")
    else:
        cwd.mkdir(parents=True)
        git(cwd, "init", "-q", "-b", "main")
    for path, text in forge.files(sc, a.image, a.label).items():
        (cwd / path).parent.mkdir(parents=True, exist_ok=True)
        (cwd / path).write_text(text)
    git(cwd, "add", "-A")
    git(cwd, "commit", "-q", "-m", "bench")
    git(cwd, "remote", "add", "origin", forge.remote(name))
    return name, cwd


def main():
    p = argparse.ArgumentParser()
    p.add_argument("forge", choices=FORGES)
    p.add_argument("--url", required=True)
    p.add_argument("--token", required=True)
    p.add_argument("--user", required=True)
    p.add_argument("--image", required=True, help="the jobs' image (Forgust, GitLab)")
    p.add_argument("--label", default="bench", help="the runner label that stands for the image (Gitea, Forgejo)")
    p.add_argument("--fixture", required=True, help="fixture.py's repository")
    p.add_argument("--runs", type=int, default=10)
    p.add_argument("--only", default="")
    p.add_argument("--work", default="/tmp/ci-bench")
    p.add_argument("--out", required=True)
    a = p.parse_args()
    forge = FORGES[a.forge](a)
    only = [s for s in a.only.split(",") if s]
    results = {}
    for seq, sc in enumerate(s for s in SCENARIOS if not only or s in only):
        name, cwd = repo(forge, a, sc, seq)
        first = push_and_wait(forge, name, cwd)
        print(f"{a.forge:>8} {sc:<9} first {first:8.0f} ms", file=sys.stderr, flush=True)
        runs = []
        for n in range(a.runs):
            git(cwd, "commit", "-q", "--allow-empty", "-m", f"run {n}")
            ms = push_and_wait(forge, name, cwd)
            runs.append(ms)
            print(f"{a.forge:>8} {sc:<9} {n:>5} {ms:8.0f} ms", file=sys.stderr, flush=True)
        results[sc] = {"first_ms": round(first), "median_ms": round(statistics.median(runs)),
                       "min_ms": round(min(runs)), "max_ms": round(max(runs)), "runs_ms": [round(r) for r in runs]}
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_text(json.dumps({"forge": a.forge, "date": datetime.now(timezone.utc).isoformat(),
                                           "runs": a.runs, "scenarios": results}, indent=2) + "\n")
    print(json.dumps({k: v["median_ms"] for k, v in results.items()}))


if __name__ == "__main__":
    main()
