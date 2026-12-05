#!/usr/bin/env python3
"""Which files of a project go to Flinger — shared by fling.py (the upload) and check.py.

Leaves out what Flinger ignores or rebuilds itself (node_modules, build output, caches), what must
never leave the machine (.env files with real values), and reports any file over Flinger's upload
limits — those are silently dropped at upload, which shows up later as a missing image or a broken
build, so it is better to hear about it now.
"""
from __future__ import annotations

import os
import re
from pathlib import Path

# Directories never worth uploading: dependencies, build output, caches, VCS, virtualenvs.
SKIP_DIRS = {"node_modules", ".git", "dist", "build", ".next", ".nuxt", ".svelte-kit", ".output",
             ".vercel", ".turbo", ".cache", ".parcel-cache", "coverage", "__pycache__", ".pytest_cache",
             ".mypy_cache", ".venv", "venv", "env", ".idea", ".vscode", "__MACOSX"}
# Files Flinger discards at upload anyway, plus secrets.
# NOT .wasm (18 Nov): an app's own engine (a text reader, a PDF viewer, SQLite) is carried, as Flinger's upload now does.
SKIP_FILE = re.compile(r"(\.(zip|lockb|map|node|pyc)$|^\.DS_Store$|^\._)", re.I)
SECRET_ENV = re.compile(r"^\.env(\..+)?$")          # .env, .env.local, .env.production …
ENV_TEMPLATE = {".env.example", ".env.sample", ".env.template"}

# Mirrors the upload limits in Flinger's frontend (Chat.tsx `bundle`).
BINARY = re.compile(r"\.(png|jpe?g|gif|webp|avif|bmp|ico|woff2?|ttf|eot|otf)$", re.I)
HEAVY = re.compile(r"\.(mp4|m4v|mov|avi|mkv|webm|mp3|wav|flac|ogg|aac|m4a|pdf)$", re.I)
MAX_TEXT, MAX_BIN, MAX_HEAVY = 1_500_000, 8_000_000, 25_000_000


def limit_for(name: str) -> int:
    """How big a file Flinger takes. Images and fonts: MAX_BIN. Anything else — text too big to read as text, an
    engine, compressed data, media — goes as the file itself, up to MAX_HEAVY (18 Nov, Flinger's upload.ts)."""
    if BINARY.search(name):
        return MAX_BIN
    return MAX_HEAVY


def collect(root: Path, exclude: Path | None = None):
    """Walk a project the way Flinger's upload does. Returns (included, skipped_secret, too_big), where
    `included` is a list of (relative path, absolute path). Shared by fling.py and check.py, so what is
    checked is exactly what is uploaded."""
    included, skipped_secret, too_big = [], [], []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for fn in sorted(filenames):
            p = Path(dirpath) / fn
            if p == exclude:
                continue
            rel = p.relative_to(root).as_posix()
            if SECRET_ENV.match(fn) and fn not in ENV_TEMPLATE:
                skipped_secret.append(rel)
                continue
            if SKIP_FILE.search(fn):
                continue
            size = p.stat().st_size
            if size > limit_for(fn):
                too_big.append((rel, size))
                continue
            included.append((rel, p))
    return included, skipped_secret, too_big


def report(included_names, skipped_secret, too_big) -> None:
    if "FLING.md" not in included_names:
        print("  ! No FLING.md at the project root — Flinger will have to guess the runtime.")
    for rel in skipped_secret:
        print(f"  - left out {rel} (real secrets never go in the upload; Flinger asks for them securely)")
    for rel, size in too_big:
        print(f"  ! left out {rel}: {size / 1e6:.1f} MB is over Flinger's limit of "
              f"{limit_for(rel) / 1e6:.1f} MB for this kind of file — compress it or host it elsewhere")
