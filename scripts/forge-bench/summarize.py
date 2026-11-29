#!/usr/bin/env python3
"""Writes lib/forge-bench.ts, the figures of the landing page, from results/: summarize.py <date of the run>"""
import json
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
FORGES = [("forgust", "Forgust", "0.8.0"), ("gitea", "Gitea", "28.4.0"), ("forgejo", "Forgejo", "17.0.2"),
          ("gitlab", "GitLab CE", "19.6.2")]
VIEWS = [("repository", "Repository home, with its README"), ("file", "A 2,000-line file, highlighted"),
         ("blame", "Blame of that file"), ("commits", "Commit history"), ("commit", "A commit and its diff"),
         ("merge_request", "Diff of a 1,000-file merge request"), ("issues", "Issue list of 2,000 issues"),
         ("issue", "An issue"), ("search", "Code search in the project")]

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

data = {"date": sys.argv[1], "runs": results["forgust"]["runs"], "forges": forges, "views": views}
with open(f"{here}/../../lib/forge-bench.ts", "w") as out:
    out.write("// Written by scripts/forge-bench/summarize.py from its results: not edited by hand.\n")
    out.write("// Times in milliseconds (the median), memory in MiB.\n")
    out.write(f"export const forgeBench = {json.dumps(data, indent=2)} as const;\n")
print(json.dumps(data, indent=1))
