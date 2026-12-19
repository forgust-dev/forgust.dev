#!/usr/bin/env python3
"""Writes lib/forge-bench.ts, the figures of the landing page, from results/: summarize.py <date of the run>"""
import json
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
FORGES = [("forgust", "Forgust", "0.13.1"), ("gitea", "Gitea", "28.4.0"), ("forgejo", "Forgejo", "17.0.2"),
          ("gitlab", "GitLab CE", "19.6.2")]
VIEWS = [("repository", "Repository home, with its README"), ("file", "A 2,000-line file, highlighted"),
         ("blame", "Blame of that file"), ("commits", "Commit history"), ("commit", "A commit and its diff"),
         ("merge_request", "Diff of a 1,000-file merge request"), ("issues", "Issue list of 2,000 issues"),
         ("issue", "An issue"), ("search", "Code search in the project")]

# CI: each forge's runner, and the pipelines in the order shown (ci/ci.py has them)
RUNNERS = {"forgust": "forgust-runner 0.13.1", "gitea": "gitea-runner 6.2.1", "forgejo": "forgejo-runner 12.13.3",
           "gitlab": "gitlab-runner 19.6.2"}
SCENARIOS = [("echo", "A one-line job", "the time a runner adds around it"),
             ("checkout", "A job in a repository of 2,000 files", "its checkout"),
             ("cache", "A job with a 200 MB cache", "restored, then saved"),
             ("chain", "Four jobs in a row", "each passing 10 MB on to the next"),
             ("tests", "A test suite in 4 shards", "each with its database, and a JUnit report"),
             ("fanout", "20 jobs of 2 s", "more than the runner takes at once")]

results = {f: json.load(open(f"{here}/results/{f}.json")) for f, _, _ in FORGES}


def ram(forge):
    lines = open(f"{here}/results/{forge}.ram-after-run.txt").read().split("\n")
    return int(next(line for line in lines if line.startswith("total")).split()[1])


def ms(forge, view, mode, key):
    return round(results[forge]["views"][view][mode][key])


forges = [{"id": f, "name": name, "version": version, "ram": ram(f)} for f, name, version in FORGES]
views = []
for view, label in VIEWS:
    # a forge that changes page without loading one is read at a click, the others at the load a click is
    shown = {f: ms(f, view, "click" if "click" in results[f]["views"][view] else "load", "shown_p50") for f, _, _ in FORGES}
    server = {f: ms(f, view, "click" if "click" in results[f]["views"][view] else "load", "server_p50") for f, _, _ in FORGES}
    views.append({"id": view, "label": label, "shown": shown, "server": server,
                  "forgustLoad": ms("forgust", view, "load", "shown_p50")})

ci_results = {f: json.load(open(f"{here}/results/ci-{f}.json")) for f, _, _ in FORGES}
ci = {"runs": ci_results["forgust"]["runs"], "slots": 8, "runners": RUNNERS,
      "scenarios": [{"id": sc, "label": label, "note": note,
                     "done": {f: ci_results[f]["scenarios"][sc]["median_ms"] for f, _, _ in FORGES}}
                    for sc, label, note in SCENARIOS]}

data = {"date": sys.argv[1], "runs": results["forgust"]["runs"], "forges": forges, "views": views, "ci": ci}
with open(f"{here}/../../lib/forge-bench.ts", "w") as out:
    out.write("// Written by scripts/forge-bench/summarize.py from its results: not edited by hand.\n")
    out.write("// Times in milliseconds (the median), memory in MiB.\n")
    out.write(f"export const forgeBench = {json.dumps(data, indent=2)} as const;\n")
print(json.dumps(data, indent=1))
