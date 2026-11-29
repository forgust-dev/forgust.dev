#!/usr/bin/env bash
# The memory a forge's containers hold, in MiB, each and added up: ram.sh <compose project>
set -euo pipefail
docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' $(docker ps -q --filter "label=com.docker.compose.project=$1") | python3 -c '
import sys, re
total = 0
for line in sys.stdin:
    name, used = line.split()[:2]
    n, unit = re.match(r"([\d.]+)(\w+)", used).groups()
    mib = float(n) * {"KiB": 1 / 1024, "MiB": 1, "GiB": 1024}[unit]
    total += mib
    print(f"{name} {mib:.0f}")
print(f"total {total:.0f}")'
