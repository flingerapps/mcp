#!/usr/bin/env python3
"""Check that an app has what search engines and AI assistants read.

    python scripts/check_findable.py <app-folder>

Looks for the files in the app's served folder (public/, dist/, static/ or the root). An app that
renders these from a route rather than a file (a Next.js sitemap, an Express handler) is reported as
"not found as a file": check those by opening the address once it's live. Exit code 1 if anything is
missing.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

SERVED = ("public", "dist", "static", "")
AI_BOTS = ("GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended")


def find(root: Path, name: str) -> Path | None:
    for d in SERVED:
        p = root / d / name if d else root / name
        if p.is_file():
            return p
    return None


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    root = Path(sys.argv[1]).resolve()
    problems, notes = [], []

    robots = find(root, "robots.txt")
    if not robots:
        problems.append("robots.txt not found as a file — crawlers get no directions")
    else:
        text = robots.read_text(errors="ignore")
        if re.search(r"(?mi)^user-agent:\s*\*\s*\n(?:.*\n)*?^disallow:\s*/\s*$", text):
            problems.append("robots.txt disallows everything — nothing will be listed")
        if "sitemap:" not in text.lower():
            problems.append("robots.txt doesn't name the sitemap (add `Sitemap: /sitemap.xml`)")
        blocked = [b for b in AI_BOTS if re.search(rf"(?mi)^user-agent:\s*{b}\s*\n\s*disallow:\s*/\s*$", text)]
        if blocked:
            notes.append(f"robots.txt blocks {', '.join(blocked)} — fine only if the owner chose that")

    sitemap = find(root, "sitemap.xml")
    if not sitemap:
        problems.append("sitemap.xml not found as a file")
    elif "/admin" in sitemap.read_text(errors="ignore"):
        problems.append("sitemap.xml lists /admin — private pages don't belong in it")

    if not find(root, "llms.txt"):
        problems.append("llms.txt not found — assistants get no plain summary of the app")

    index = find(root, "index.html")
    if index:
        html = index.read_text(errors="ignore")
        if "application/ld+json" not in html:
            problems.append("index.html has no JSON-LD structured data")
        if 'name="description"' not in html:
            problems.append("index.html has no meta description")
        if re.search(r'<link[^>]+rel="canonical"[^>]+href="https?://', html):
            notes.append("canonical link is a hardcoded absolute URL — it breaks when a domain is added; "
                         "build it from the request, or use a relative path")
        if len(re.findall(r"<h1[\s>]", html, re.I)) != 1:
            notes.append("index.html should have exactly one <h1>")
    else:
        notes.append("no index.html found as a file — check the live page's source instead")

    for p in problems:
        print(f"MISSING  {p}")
    for n in notes:
        print(f"NOTE     {n}")
    print(f"\n{len(problems)} missing, {len(notes)} note(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
