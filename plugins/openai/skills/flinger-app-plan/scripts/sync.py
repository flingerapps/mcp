#!/usr/bin/env python3
"""Bring this skill up to date from the Flinger it was installed from. Run at the start of every use.

    python scripts/sync.py

Flinger publishes its skills at /v1/skills (versioned by a hash of their contents). This compares the
installed copy's version with the published one and downloads only what changed, checking each file's
SHA-256. It then says whether SKILL.md itself changed, because the instructions you already read are then
out of date and must be read again.

It never touches a SOURCE checkout: only a copy installed by Flinger's installer (it carries a
`.flinger-managed` marker) is updated in place. Offline, it says so and the installed copy is used as is.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

SKILL_DIR = Path(__file__).resolve().parent.parent
NAME = SKILL_DIR.name


def api_base() -> str:
    """Where this skill talks to: FLINGER_API, else what the installer recorded, else the default the skill
    ships with (flinger.json), else a Flinger on this machine."""
    if os.environ.get("FLINGER_API"):
        return os.environ["FLINGER_API"].rstrip("/")
    for name in (".flinger-config.json", "flinger.json"):
        try:
            api = json.loads((SKILL_DIR / name).read_text()).get("api")
            if api:
                return api.rstrip("/")
        except (OSError, ValueError):
            continue
    return "http://localhost:8000"


def _get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"user-agent": "flinger-skill-sync"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def main() -> int:
    if not (SKILL_DIR / ".flinger-managed").exists():
        print(f"{NAME}: this is a source copy (not installed by Flinger's installer) — nothing to sync.")
        return 0
    api = api_base()
    host = urlparse(api).hostname or ""
    if urlparse(api).scheme != "https" and host not in ("localhost", "127.0.0.1"):
        print(f"{NAME}: refusing to update over plain http from {api}. Using the installed copy.")
        return 0
    try:
        m = json.loads(_get(f"{api}/v1/skills/{NAME}"))
    except (urllib.error.URLError, OSError, ValueError) as e:
        print(f"{NAME}: couldn't reach {api} ({e.__class__.__name__}) — using the installed copy.")
        return 0

    version_file = SKILL_DIR / ".flinger-version"
    have = version_file.read_text().strip() if version_file.exists() else ""
    if have == m["version"]:
        print(f"{NAME}: up to date ({have}).")
        return 0

    changed = []
    for f in m["files"]:
        local = SKILL_DIR / f["path"]
        if local.is_file() and hashlib.sha256(local.read_bytes()).hexdigest() == f["sha256"]:
            continue
        data = _get(f"{api}/v1/skills/{NAME}/files/{f['path']}")
        if hashlib.sha256(data).hexdigest() != f["sha256"]:
            print(f"{NAME}: {f['path']} didn't match its checksum — keeping the installed copy. Try again.")
            return 1
        local.parent.mkdir(parents=True, exist_ok=True)
        tmp = local.with_name(local.name + ".part")
        tmp.write_bytes(data)
        os.replace(tmp, local)          # never leave a half-written file behind
        changed.append(f["path"])

    # Files the new version no longer has — only ones a previous sync put there, never the person's own.
    listed = {f["path"] for f in m["files"]}
    tracked_file = SKILL_DIR / ".flinger-files"
    previous = set(tracked_file.read_text().split()) if tracked_file.exists() else set()
    for gone in sorted(previous - listed):
        p = SKILL_DIR / gone
        if p.is_file():
            p.unlink()
            changed.append(f"{gone} (removed)")
    tracked_file.write_text("\n".join(sorted(listed)) + "\n")
    version_file.write_text(m["version"])

    print(f"{NAME}: updated {have or 'unknown'} → {m['version']} ({len(changed)} file(s)).")
    if "SKILL.md" in changed:
        print("SKILL.md CHANGED — read it again now, before continuing; the instructions you have are old.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
