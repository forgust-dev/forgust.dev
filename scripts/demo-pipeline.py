#!/usr/bin/env python3
"""Prints the iid of a pipeline of main (not a child) once it and its children have finished: the pipeline
for scripts/gen-app-demo.sh on a freshly seeded instance. Of the newest commit's pipelines, one per
workflow from Forgust 0.13, the one with the widest graph: `ci`'s, not the one job of `security`.

    DEMO_PIPELINE=$(scripts/demo-pipeline.py http://127.0.0.1:8080) scripts/gen-app-demo.sh http://127.0.0.1:8080

DEMO_LOGIN, DEMO_PASSWORD and DEMO_PROJECT as for gen-app-demo.sh; DEMO_WAIT in seconds (default 1800).
"""
import http.cookiejar
import json
import os
import sys
import time
import urllib.parse
import urllib.request

base = sys.argv[1].rstrip("/") + "/api/v1"
login = os.environ.get("DEMO_LOGIN", "alice")
password = os.environ.get("DEMO_PASSWORD", "forgust-demo-pass")
project = os.environ.get("DEMO_PROJECT", "acme/shop")
deadline = time.monotonic() + int(os.environ.get("DEMO_WAIT", "1800"))
UNFINISHED = {"created", "waiting_for_resource", "preparing", "pending", "running", "scheduled"}

opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(path, data=None):
    body = json.dumps(data).encode() if data is not None else None
    request = urllib.request.Request(base + path, data=body, headers={"content-type": "application/json"})
    with opener.open(request, timeout=30) as response:
        text = response.read()
    return json.loads(text) if text else None


call("/auth/login", {"login": login, "password": password})
pid = call("/resolve?path=" + urllib.parse.quote(project, safe=""))["id"]

while True:
    pipelines = call(f"/projects/{pid}/pipelines")
    own = [p for p in pipelines if p["ref"] == "main" and p.get("parent_iid") is None and p["status"] != "canceled"]
    if not own:
        sys.exit(f"no pipeline of main in {project}: is the instance seeded?")
    # the newest commit's pipelines (one per workflow), the widest graph first, the newest of equals
    newest = [p for p in own if p["sha"] == own[0]["sha"]]
    chosen = max(newest, key=lambda p: (len(p.get("columns") or []), p["iid"]))
    children = [p for p in pipelines if p.get("parent_iid") == chosen["iid"]]
    waiting = [p for p in [chosen, *children] if p["status"] in UNFINISHED]
    if not waiting:
        print(chosen["iid"])
        break
    if time.monotonic() > deadline:
        sys.exit(f"pipeline #{chosen['iid']} of {project} has not finished: {', '.join(p['status'] for p in waiting)}")
    print(f"waiting for pipeline #{chosen['iid']} of {project} ({chosen['status']})", file=sys.stderr)
    time.sleep(15)
