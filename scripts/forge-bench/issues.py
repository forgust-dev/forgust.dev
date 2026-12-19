#!/usr/bin/env python3
"""Opens the 2,000 issues of `forgust-bench issues`, 16 at a time.

Usage: issues.py <url of the issues collection> <auth header> <name of the body field> [numbers to skip]

The last argument is a file of issue numbers (the `00042` of the title) that are already open, when a
first run was cut short.
"""
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

url, header, field = sys.argv[1:4]
skip = set(open(sys.argv[4]).read().split()) if len(sys.argv) > 4 else set()
name, value = header.split(": ", 1)


def post(i):
    what = ["tree", "diff", "blame", "search", "pipeline"][i % 5]
    body = {"title": f"Bench issue {i:05}: the {what} is slow",
            field: f"Seen in `src/file_{i:05}.rs`.\n\n- [ ] reproduce\n- [ ] fix"}
    req = urllib.request.Request(url, json.dumps(body).encode(), {"content-type": "application/json", name: value})
    for attempt in range(10):
        try:
            urllib.request.urlopen(req, timeout=120).read()
            return
        except Exception as error:  # a forge that is busy: once more, later if it said so
            last = error
            if getattr(error, "code", None) == 429:
                time.sleep(float(error.headers.get("Retry-After") or 10))
    raise last


with ThreadPoolExecutor(16) as pool:
    todo = [i for i in range(2000) if f"{i:05}" not in skip]
    list(pool.map(post, todo))
print(f"opened {len(todo)} issues")
