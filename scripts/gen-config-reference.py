"""Build content/docs/configuration/options.mdx: every key of Forgust's configuration.

Usage: python3 scripts/gen-config-reference.py <forgust checkout> <image> <output>

  python3 scripts/gen-config-reference.py ../forgust ghcr.io/forgust-dev/forgust:0.11.0 \
      content/docs/configuration/options.mdx

The checkout and the image must be the same release. The keys and their descriptions
come from `crates/forgust-server/src/config.rs` (its doc comments, then the comments of
`forgust.example.toml`); the defaults from the image itself (`forgust config`, with the variables
its Dockerfile sets taken away, then shown apart). The script stops when the two disagree on the
keys, so a key added by a release is never left out. Needs Docker.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

checkout, image, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
config_rs = (checkout / "crates/forgust-server/src/config.rs").read_text()
main_rs = (checkout / "crates/forgust-server/src/main.rs").read_text()
example = (checkout / "forgust.example.toml").read_text()

# --- the site's words: what the sections are for, in the order the page shows them -------------

SECTIONS = {
    "server": "Where Forgust listens, the addresses it gives out, and where it keeps its data.",
    "database": "The PostgreSQL database (17 to 19: Forgust refuses to start on another version). Migrations are applied at each start.",
    "security": "Encryption of stored secrets, cookies, and the certificate authorities the server trusts.",
    "secret_storage": "The [secret storage](/docs/configuration/secret-storage): OpenBao or HashiCorp Vault.",
    "email": "Outgoing email: confirmations, password resets and notifications. Without it, none of them is sent.",
    "blobs": "Where LFS objects, CI artifacts, uploads and registry layers go: a local directory or an S3 bucket. See [File storage](/docs/deployment/docker#file-storage).",
    "storage": "The Git repositories, on this server's disk.",
    "limits": "Sizes, rates and timeouts that keep one request or one person from taking the whole instance.",
    "telemetry": "Logs, traces, error reports and Prometheus metrics.",
    "audit": "The audit log (Admin > Audit log).",
    "features": "Switches for behaviours that are off by default for safety, or on for compatibility.",
    "ci": "Pipelines: where Forgust runners connect from, where `uses:` steps come from, and how much artifacts and job logs may take.",
    "registry": "The container registry, at `/v2/` on the host of `server.external_url`. Docker only talks plain HTTP to `localhost`: serve Forgust over https to use it.",
    "packages": "The packages of each project: a Python registry, which uv and twine publish to, and uv and pip install from. The files go where `[blobs]` says.",
    "pages": "Static sites published by CI `pages` jobs, served on a domain of their own: a wildcard DNS record `*.<domain>` pointing at Forgust, and a site per top-level group or user (`https://acme.<domain>/project/`). Off while `domain` is empty.",
    "code_search": "Search inside files: an index of each project's default branch, on this server's disk, updated after pushes. It can be deleted at any time and is rebuilt in the background (also: Admin > Background jobs > `reindex_code`). It is not part of backups.",
    "renovate": "Built-in Renovate: projects turn on dependency updates, and Forgust runs Renovate as a CI job on the instance's runners, with a bot of the project.",
    "security_scanning": "Built-in security scanners: projects turn them on, and Forgust runs them as CI jobs on the instance's runners.",
    "smart_view": "The Smart View: a project that turns it on has each new commit of its default branch and of its open merge requests mapped by the server, in a process of its own. Nothing leaves the instance, and only the latest map of each is kept.",
    "install_card": "The Install card on a public project's Overview: the commands that install its packages, each shown once its registry (crates.io, npm, PyPI) says the package is the project's. Only the names public projects declare are sent to those registries; an empty address never asks that one. Also off in Admin > Settings.",
    "ai_review": "AI review of merge requests: the Forgust bot's `/review`, `/describe`, `/labels` and `/ask` run a job on the instance's runners that sends the merge request's changes to `base_url`, and posts what the model says as comments of a bot of the project. Off by default: **the code of reviewed merge requests leaves for `base_url`**.",
    "bot": "The Forgust bot: on in every project that does not turn it off, `forgust-bot` carries out the commands written in comments (`/label ~bug`, `/assign @alice`, `/merge`). It runs in the server: no runner needed. A project's rules live in `.forgust/bot.toml`.",
    "backup": "The PostgreSQL tools `forgust backup` and `forgust restore` run: the image's are PostgreSQL 19's, which back up and restore 17 to 19. The database password reaches them as `PGPASSWORD`, never on the command line.",
    "oidc": "Sign-in through OpenID Connect providers: one table per provider, named as you like (`[oidc.dex]`, `[oidc.okta]`).",
}

# what the admin area can change at runtime, over the file and the environment
KEY_BY_KEY = "a key saved there wins over the file and the environment; the others keep their value from those."
SAVED_WHOLE = "it saves all of these at once: after a first save there, the file and the environment no longer apply to them, except `image` while none is set there"
ADMIN = {
    "renovate": f"An administrator can change these in **Admin > Dependency updates**: {KEY_BY_KEY}",
    "security_scanning": f"An administrator can change these in **Admin > Security scanning**: {KEY_BY_KEY}",
    "smart_view": f"An administrator can change these in **Admin > Smart View**, and {SAVED_WHOLE}.",
    "ai_review": f"An administrator can change these in **Admin > AI review**, and {SAVED_WHOLE}. The API key and the secret options set there are stored apart, encrypted.",
}

# descriptions of the site, for keys config.rs and the example file say too little or nothing about
NOTES = {
    "server.listen": "Address and port of the HTTP server.",
    "server.data_dir": "Where Forgust keeps its files: repositories, local blobs, the generated secret key, the SSH host keys, the code index and admin-made backups.",
    "server.static_dir": "The built web app. Empty: no web interface, only the APIs and Git.",
    "server.roles": "What this process runs besides the HTTP server, which every process serves: `api` adds the SSH server, `worker` the background jobs (mirrors, cleanups, mail, pipelines' housekeeping). `storage` is accepted and changes nothing yet. A single process runs them all.",
    "server.external_url": "The address browsers type, used in clone URLs, links in emails and OIDC redirects (a trailing slash is dropped). Its host is the relying party of security keys and passkeys, which need https (or `localhost`) and stop working when the host changes.",
    "server.trusted_proxies": "Reverse proxies whose `X-Forwarded-For` and `X-Real-IP` are believed: the client address of rate limits, sessions and the audit log is the last hop none of them added. In Docker a proxy never connects from loopback: list the gateway of Forgust's network (a proxy on the host) or the proxy container's own address, never a whole range.",
    "server.hooks_exe": "The binary Git hooks call (`forgust hook ...`). Unset: the running executable.",
    "server.commit_email": "Email of the commits Forgust makes.",
    "server.ssh_external": "`host` or `host:port` shown in SSH clone URLs: what Git clients type.",
    "server.ssh_listen": "Address and port of the SSH server. Empty: no SSH.",
    "server.ssh_host_key": "The [SSH host keys](/docs/configuration/server#ssh-host-keys) (OpenSSH private keys, one after the other, each of its own type), meant for a [reference to the secret storage](/docs/configuration/secret-storage#the-configurations-secrets). Empty: `<data_dir>/ssh_host_ed25519_key` and `ssh_host_mldsa44_ed25519_key` (post-quantum), made at the first start.",
    "secret_storage.address": "The address of OpenBao or HashiCorp Vault, e.g. `https://bao.example.com:8200`. Empty: there is no secret storage.",
    "secret_storage.namespace": "The namespace, when it has them.",
    "secret_storage.auth": "How Forgust signs in: `approle`, or `token` (development only).",
    "secret_storage.auth_mount": "Where AppRole is mounted. Empty: `approle`.",
    "secret_storage.role_id": "The AppRole's role_id.",
    "secret_storage.secret_id_file": "A file holding the AppRole's secret_id.",
    "secret_storage.token": "The token, with `auth = \"token\"`.",
    "secret_storage.transit_mount": "Where the transit engine is mounted.",
    "secret_storage.transit_key": "The transit key that wraps the key of the stored secrets. Empty: that key stays in `security.secret_key` or `<data_dir>/secret.key`.",
    "secret_storage.ci_signing_key": "The transit key (`ecdsa-p256`) that signs CI ID tokens. Empty: a key of Forgust's own.",
    "secret_storage.commit_signing_key": "The transit key (`ed25519`) that [signs the commits Forgust makes](/docs/configuration/secret-storage#signed-commits). Empty: they are not signed.",
    "secret_storage.ci_auth_mount": "Where the JWT auth method jobs sign in with is mounted.",
    "secret_storage.ci_role": "The role of the jobs that name none, and of the CI variables that are references.",
    "secret_storage.ci_audience": "The audience of the token jobs sign in with.",
    "secret_storage.admin_path": "The only path the [tokens of the admin area](/docs/configuration/secret-storage#tokens-in-settings) may refer to, e.g. `secret/forgust/admin`. Empty: they can't be references.",
    "secret_storage.project_role": "The role projects sign in with to read the [references in their settings](/docs/configuration/secret-storage#tokens-in-settings). Bind it to `token_use` = `project`. Empty: they can't have any.",
    "secret_storage.timeout_secs": "Seconds a request to it may take.",
    "database.url": "PostgreSQL connection URL: `postgres://user:password@host:5432/database`.",
    "database.max_connections": "Most connections each Forgust process opens to the database.",
    "blobs.local_dir": "The directory of the `local` backend. Unset: `<data_dir>/blobs`.",
    "blobs.s3_bucket": "Bucket of the `s3` backend.",
    "blobs.s3_region": "Region of the bucket.",
    "blobs.s3_endpoint": "Endpoint of an S3-compatible server (MinIO, Garage, Ceph...). Empty: AWS.",
    "blobs.s3_access_key_id": "Access key of the `s3` backend.",
    "blobs.s3_secret_access_key": "Secret key of the `s3` backend.",
    "blobs.s3_allow_http": "Allow an `http://` endpoint.",
    "storage.repos_dir": "Where repositories live. Unset: `<data_dir>/repositories`.",
    "storage.git_bin": "The `git` executable.",
    "storage.catfile_pool_size": "Size of the pool of `git cat-file` processes that read Git objects.",
    "security.secret_key": "Base64 of 32 random bytes that encrypts the secrets Forgust stores (two-factor seeds, CI variables, mirror and import credentials...). Empty: generated into `<data_dir>/secret.key` at the first start. Keep it with your backups: without it, those secrets are lost.",
    "security.session_ttl_hours": "Maximum lifetime of a session. Read once, at the first start: it then lives in Admin > Settings.",
    "telemetry.log_filter": "Which logs are written, as `RUST_LOG` directives.",
    "telemetry.metrics": "Serve Prometheus metrics at `/metrics` (see `metrics_token`).",
    "telemetry.metrics_token": "When set, `/metrics` answers only to `Authorization: Bearer <token>` (Prometheus' `authorization.credentials`). Empty, and only when `external_url` is on `localhost`, scrapers on this host or a private network read it, connecting directly: not through the reverse proxy.",
    "features.webhooks_allow_local": "Let webhooks reach private and loopback addresses. Off, a webhook cannot be aimed at your internal services (SSRF): turn it on for a lab, or when every project is trusted.",
    "features.imports_allow_local": "Let imports and repository mirrors reach forges on private and loopback addresses (an in-house GitLab). Off for the same reason as `webhooks_allow_local`.",
    "features.ci_job_token_git_http": "Accept CI job tokens (`gitlab-ci-token`) for Git over HTTP, as GitLab does.",
    "limits.max_render_bytes": "Most of a file read to show it in the web interface.",
    "limits.max_raw_bytes": "Largest file the raw endpoint serves from a repository, and never more than 256 MiB (LFS objects are streamed whatever their size).",
    "limits.max_diff_files_per_page": "Files of a commit's or a merge request's changes loaded at a time.",
    "limits.max_diff_lines_per_file": "Most lines of one file's changes shown in a commit or a merge request.",
    "limits.max_lfs_object_bytes": "Largest LFS object accepted.",
    "limits.request_timeout_secs": "Read by nothing in this release: requests have no time limit of Forgust's.",
    "limits.ssh_max_connections": "SSH connections at once.",
    "limits.cache_bytes": "Size of the in-process response cache, keyed by Git object IDs.",
    "ci.max_artifact_bytes": "Largest artifacts archive one job may upload.",
    "registry.enabled": "Serve the container registry.",
    "packages.enabled": "Serve the package registry.",
    "packages.max_file_bytes": "Largest file accepted: a wheel or a source distribution.",
    "code_search.enabled": "Index projects and search inside files.",
    "renovate.image": "The Renovate image the job runs: the version Forgust is tested with.",
    "renovate.enabled": "Whether projects may turn on dependency updates.",
    "security_scanning.enabled": "Whether projects may turn on the scanners.",
    "ai_review.enabled": "Whether merge requests may be reviewed.",
    "ai_review.model": "The model name, as the API knows it (`qwen2.5-coder:32b`, `gpt-4.1`...).",
    "ai_review.timeout_secs": "The review job's timeout.",
    "smart_view.enabled": "Whether projects may turn on the Smart View.",
    "smart_view.timeout_secs": "How long one commit's map may take before its process is stopped.",
    "security_scanning.timeout_secs": "A scan job's timeout.",
    "security_scanning.trivy_db_source": "Where the copy of Trivy's vulnerability database comes from (with `mirror_vulnerability_dbs`): `host/repository:tag`, as Trivy's own `--db-repository`; `http://` in front for a registry without TLS.",
    "security_scanning.trivy_java_db_source": "Where the copy of Trivy's Java database comes from, as `trivy_db_source`.",
    "security_scanning.trivy_checks_source": "Where the copy of Trivy's misconfiguration checks comes from, as `trivy_db_source`.",
    "bot.enabled": "Whether projects may turn on the bot.",
    "backup.pg_dump": "Command that dumps the database: `pg_dump`, or through Docker `docker exec -i -e PGPASSWORD db pg_dump`.",
    "backup.pg_restore": "Command that restores it.",
    "email.from": "Sender of the emails: `Forgust <git@example.com>`.",
    "oidc.display_name": "Name of the button on the sign-in page.",
    "oidc.issuer": "The provider's issuer URL; its `/.well-known/openid-configuration` is read.",
    "oidc.client_id": "Client ID registered at the provider.",
    "oidc.client_secret": "Client secret registered at the provider.",
    "oidc.scopes": "Scopes asked for. Add the one that carries `groups_claim` (often `groups`).",
}

# --- config.rs: the sections, their keys, types and doc comments ----------------------------------


def clean(text):
    """A doc comment, without the references to Forgust's own design notes."""
    text = re.sub(r"\s*\((?:see )?ADR-\d+\)", "", text)
    text = re.sub(r"\s*\(ADR-\d+,\s*", " (", text)
    text = re.sub(r"\s*\(on since M\d+\)", "", text)
    text = re.sub(r"\s*\(`memory:`[^)]*\)", "", text)
    return text.strip()


def struct_body(name):
    m = re.search(rf"pub struct {name} \{{\n(.*?)\n\}}", config_rs, re.S)
    if not m:
        sys.exit(f"config.rs: no struct {name}")
    return m.group(1)


def fields(name):
    """[(key, rust type, doc, has serde default)] of a struct, in order."""
    out, doc, default = [], [], False
    for line in struct_body(name).splitlines():
        line = line.strip()
        if line.startswith("///"):
            doc.append(line[3:].strip())
        elif line.startswith("#[serde"):
            default = default or "default" in line
        elif m := re.match(r"pub (\w+): (.+),$", line):
            out.append((m.group(1), m.group(2), clean(" ".join(doc)), default))
            doc, default = [], False
    return out


sections = {}
for key, rust_type, _, _ in fields("Config"):
    m = re.match(r"BTreeMap<String, (\w+)>", rust_type)
    sections[key] = {"struct": m.group(1) if m else rust_type, "map": bool(m)}

if set(sections) != set(SECTIONS):
    sys.exit(f"sections to describe in SECTIONS: {sorted(set(sections) ^ set(SECTIONS))}")

# secrets: what `forgust config` hides, the settings `Config::secrets_mut` lists (`oidc.{k}.client_secret`:
# of each provider) and those main.rs adds
listed = re.search(r"fn secrets_mut\(.*?\n    \}\n", config_rs, re.S)
if not listed:
    sys.exit("config.rs: no fn secrets_mut, the list of the secret settings")
secret = {".".join(m) for m in re.findall(r'"(\w+)\.(?:\{k\}\.)?(\w+)(?:\.\{k\})?"', listed.group(0))}
secret |= set(re.findall(r"hide\(&mut cfg\.(\w+\.\w+)\)", main_rs))
for full in ("database.url", "security.secret_key", "secret_storage.token", "ai_review.secret_options", "oidc.client_secret"):
    if full not in secret:
        sys.exit(f"{full} is not among the secret settings read from config.rs and main.rs")


# --- forgust.example.toml: the comment of each key ------------------------------------------------


def example_notes():
    notes, section, pending = {}, None, []
    for raw in example.splitlines():
        line = raw.strip()
        if m := re.match(r"^#?\s*\[([a-z_]+)(?:\.[a-z_]+)?\]", line):
            section, pending = m.group(1), []
            continue
        if m := re.match(r"^#?\s*([a-z_]+)\s*=\s*(.+?)(?:\s+#\s*(.*))?$", line):
            if section:
                text = " ".join(pending + ([m.group(3)] if m.group(3) else []))
                notes.setdefault(f"{section}.{m.group(1)}", {"note": text, "example": m.group(2)})
            pending = []
        elif line.startswith("#"):
            pending.append(line.lstrip("#").strip())
        else:
            pending = []
    return notes


notes = example_notes()

# --- the image: its defaults, and those its Dockerfile changes -------------------------------------


def docker(*args):
    return subprocess.run(["docker", *args], check=True, capture_output=True, text=True).stdout


image_env = {}
for item in json.loads(docker("image", "inspect", image, "--format", "{{json .Config.Env}}")):
    name, _, value = item.partition("=")
    if m := re.fullmatch(r"FORGUST_([A-Z_]+?)__([A-Z_]+)", name):
        image_env[f"{m.group(1).lower()}.{m.group(2).lower()}"] = value

# a provider, for the defaults of its optional keys
probe = ["FORGUST_OIDC__PROBE__" + k for k in ("DISPLAY_NAME=x", "ISSUER=x", "CLIENT_ID=x", "CLIENT_SECRET=x")]
unset = [arg for key in image_env for arg in ("-u", "FORGUST_" + key.replace(".", "__").upper())]
version = docker("run", "--rm", image, "--version").split()[-1]
defaults = json.loads(
    docker("run", "--rm", "--entrypoint", "/usr/bin/env", image, *unset, *probe, "/usr/local/bin/forgust", "config")
)
defaults["oidc"] = defaults["oidc"]["probe"]

for name, s in sections.items():
    keys = {f[0] for f in fields(s["struct"])}
    if keys != set(defaults[name]):
        sys.exit(f"[{name}]: config.rs and `forgust config` of {image} differ on {sorted(keys ^ set(defaults[name]))}")


def rust_default(section, key):
    """A default `forgust config` hides: its literal in config.rs."""
    struct = re.escape(sections[section]["struct"])
    block = re.search(rf"{struct} \{{(.*?)\n\s*\}}", config_rs[config_rs.find(f"impl Default for {sections[section]['struct']}") :], re.S)
    m = block and re.search(rf"\b{key}: (\"[^\"]*\"\.into\(\)|String::new\(\))", block.group(1))
    if not m:
        sys.exit(f"{section}.{key}: hidden by `forgust config`, and no literal default in config.rs")
    return "" if m.group(1) == "String::new()" else m.group(1).split('"')[1]


# --- the page ----------------------------------------------------------------------------------


def esc(text):
    """Table cell text: MDX-safe outside `code` spans."""
    parts = re.split(r"(`[^`]*`)", text.replace("|", "\\|"))
    return "".join(
        p if p.startswith("`") else p.replace("<", "&lt;").replace("{", "&#123;").replace("}", "&#125;") for p in parts
    )


def size(n):
    for unit, shift in (("GiB", 30), ("MiB", 20), ("KiB", 10)):
        if n >= 1 << shift and n % (1 << (shift - 4)) == 0:
            return f"{n / (1 << shift):g} {unit}"
    return None


def show(value, key):
    if value is None:
        return "unset"
    if value == "" or value == [] or value == {}:
        return f"`{json.dumps(value) if value == '' else ('[]' if value == [] else '{}')}`"
    if isinstance(value, bool):
        return f"`{str(value).lower()}`"
    if isinstance(value, int):
        human = size(value) if "bytes" in key else None
        return f"`{value}`" + (f" ({human})" if human else "")
    if isinstance(value, list):
        return "`[" + ", ".join(json.dumps(v) for v in value) + "]`"
    return f"`{json.dumps(value)}`"


missing = []


def describe(section, key, doc):
    full = f"{section}.{key}"
    text = NOTES.get(full) or doc or notes.get(full, {}).get("note", "")
    if not text:
        missing.append(full)
        return ""
    text = text[0].upper() + text[1:]
    text = text.rstrip(".") + "."
    if full in secret:
        text += " A secret: `forgust config` hides it."
    return text


def env_name(section, key):
    if sections[section]["map"]:
        return f"FORGUST_{section.upper()}__<NAME>__{key.upper()}"
    return f"FORGUST_{section.upper()}__{key.upper()}"


body = []
for name, intro in SECTIONS.items():
    s = sections[name]
    table = f"[{name}.<name>]" if s["map"] else f"[{name}]"
    body.append(f"## `{table}`\n\n{intro}\n")
    if name in ADMIN:
        body.append(ADMIN[name] + "\n")
    body.append("| Key | Default | Description |\n| --- | --- | --- |")
    for key, _, doc, has_default in fields(s["struct"]):
        value = defaults[name][key]
        if s["map"] and not has_default:
            shown = "required"
        else:
            shown = show(rust_default(name, key) if value == "<redacted>" else value, key)
        if image_env.get(f"{name}.{key}", value) != value:
            shown += f"; in the image: `{json.dumps(image_env[f'{name}.{key}'])}`"
        description = describe(name, key, doc)
        body.append(
            f"| `{key}` | {shown} | {esc(description)}<br/>`{env_name(name, key)}` |"
        )
    body.append("")

if missing:
    sys.exit("no description in config.rs, forgust.example.toml or NOTES:\n  " + "\n  ".join(missing))

head = f"""---
title: All options
description: Every key of forgust.toml in Forgust {version}, with its default and its environment variable.
icon: ListTree
published: true
---

{{/* Generated by scripts/gen-config-reference.py from Forgust {version}: edit the script, not this page. */}}

Every key below goes in `forgust.toml`, or in an environment variable named after it, which wins over the file (see [how Forgust reads its configuration](/docs/configuration)). A key left out keeps its default.

The defaults are those of the `forgust` binary. The Docker image sets a few of its own, given next to them: they apply to every container, being environment variables.

"""
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(head + "\n".join(body))
count = sum(len(fields(s["struct"])) for s in sections.values())
print(f"{out}: {len(sections)} sections, {count} keys, Forgust {version}")
