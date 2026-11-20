"""Build content/docs/reference/configuration.mdx from forgust.example.toml.

Usage: python3 scripts/gen-config-reference.py ../forgust/forgust.example.toml content/docs/reference/configuration.mdx
"""
import re, sys
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])

def esc(s):
    s = s.replace("|", "\\|")
    # keep `code` spans as is, escape MDX-special chars elsewhere
    parts = re.split(r"(`[^`]*`)", s)
    return "".join(p if p.startswith("`") else p.replace("<", "&lt;").replace("{", "&#123;").replace("}", "&#125;") for p in parts)

sections, cur, pending = [], None, []
for raw in src.read_text().splitlines():
    line = raw.strip()
    m = re.match(r"^#?\s*\[([a-z_.<>]+)\]\s*(#.*)?$", line)
    if m and not line.startswith("# [") or (m and line.startswith("# [oidc")):
        name = m.group(1)
        if name.startswith("oidc"):
            name = "oidc.<name>"
        cur = {"name": name, "keys": [], "intro": []}
        sections.append(cur); pending = []
        continue
    if cur is None:
        continue
    km = re.match(r"^(#\s*)?([a-z_]+)\s*=\s*(.+?)(?:\s+#\s*(.*))?$", line)
    if km:
        optional = bool(km.group(1))
        if not cur["keys"] and len(pending) >= 2:
            cur["intro"], pending = pending, []
        inline = km.group(4)
        note = " ".join(pending)
        if inline:
            note = (note + "; " if note else "") + inline
        cur["keys"].append((km.group(2), km.group(3).strip(), optional, note))
        pending = []
    elif line.startswith("#"):
        text = line.lstrip("#").strip()
        if text.startswith("[") or re.match(r"^[A-Z_]+ = ", text):
            continue
        pending.append(text)
    elif not line:
        if not cur["keys"] and pending:
            cur["intro"], pending = pending, []
        pending = []

head = """---
title: Configuration reference
description: Every key of forgust.toml, with its default.
icon: FileCog
---

{/* Generated from forgust.example.toml in the Forgust repository. */}

Every key can also be set as an environment variable, `FORGUST_<SECTION>__<KEY>`
(for example `FORGUST_DATABASE__URL`). Keys marked *optional* are unset by default.
See the [configuration overview](/docs/configuration) for how the file and the
environment combine.

"""
body = ""
for s in sections:
    body += f"## `[{s['name']}]`\n\n"
    intro = " ".join(t for t in s["intro"] if t).strip()
    if intro:
        body += esc(intro) + "\n\n"
    if s["name"].startswith("oidc"):
        body += "One table per OpenID Connect provider, e.g. `[oidc.dex]`. A local account is linked to a provider by its owner, signed in: Your settings > Password & 2FA.\n\n"
    body += "| Key | Default | Description |\n| --- | --- | --- |\n"
    for k, v, opt, note in s["keys"]:
        d = "*optional*" if opt else f"`{v}`"
        n = esc(note)
        if opt:
            n = (n.rstrip(".") + ". " if n else "") + f"Example: `{v}`."
            if s["name"].startswith("oidc"):
                d = "—"
        body += f"| `{k}` | {d} | {n} |\n"
    body += "\n"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(head.replace("{/*", "{/*") + body)
print(len(sections), "sections")
