#!/usr/bin/env python3
"""Check a project against Flinger's deploy contract before it is zipped.

Each check here is a failure Flinger has actually seen: an app that deployed "successfully" and then
didn't work, or didn't deploy at all. ERROR means the deploy will fail or the app will be broken.
WARN means it will probably work but somebody will have a worse time — read the reason and decide.

This is a quick static pass, not a guarantee; the full contract (reference/contract.md, or live at
go.flinger.ai/api/v1/capabilities) has
the rules that can't be checked by reading files.

    python scripts/check.py <project-dir>
Exit code 1 when there are errors.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

SKIP_DIRS = {"node_modules", ".git", "dist", "build", ".next", ".nuxt", ".svelte-kit", ".output",
             ".vercel", ".turbo", ".cache", "coverage", "__pycache__", ".venv", "venv", "env", "__MACOSX"}
SOURCE = re.compile(r"\.(m?[jt]sx?|cjs|py|vue|svelte|astro)$")
TESTY = re.compile(r"(^|/)(tests?|__tests__|e2e|cypress|playwright)(/|$)|\.(test|spec)\.")

# Kept in step with Flinger's target.py `_UNSUPPORTED_RUNTIMES`: a manifest only that ecosystem ships.
DECLINED = [
    ("a Java app", {"pom.xml", "build.gradle", "build.gradle.kts", "settings.gradle"}, ("src/main/java/",)),
    ("a .NET app", {"global.json"}, (".csproj", ".fsproj", ".sln")),
    ("a Ruby on Rails app", {"Gemfile", "config.ru"}, ("config/routes.rb",)),
    ("an Elixir app", {"mix.exs"}, ()),
    ("a Rust app", {"Cargo.toml"}, ("src/main.rs",)),
    ("a Laravel app", {"artisan"}, ("routes/web.php",)),
    ("a PHP app", {"composer.json"}, ()),
]
# Things the contract says cannot run, and what to do instead.
CANNOT_RUN_NODE = {
    "redis": "Redis isn't available — cache in Postgres or a signed cookie",
    "ioredis": "Redis isn't available — cache in Postgres or a signed cookie",
    "bullmq": "background queues can't run — use a status column and a 'process next' action",
    "bull": "background queues can't run — use a status column and a 'process next' action",
    "node-cron": "cron can't run — do the work when the page is next opened and show when it last ran",
    "cron": "cron can't run — do the work when the page is next opened and show when it last ran",
    "agenda": "scheduled jobs can't run — do the work when the page is next opened",
}
CANNOT_RUN_PY = {
    "redis": CANNOT_RUN_NODE["redis"],
    "celery": "background queues can't run — use a status column and a 'process next' action",
    "rq": "background queues can't run — use a status column and a 'process next' action",
    "dramatiq": "background queues can't run — use a status column and a 'process next' action",
    "apscheduler": "scheduled jobs can't run — do the work when the page is next opened",
}
TEST_TOOLING = {"playwright", "@playwright/test", "puppeteer", "cypress"}
KNOWN_BUILDERS = ("vite", "next", "nuxt", "astro", "svelte-kit", "react-scripts", "remix", "gatsby",
                  "vue-cli-service", "docusaurus", "eleventy", "vitepress", "tsc")
SUPPLIED = {"DATABASE_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_KEY", "SUPABASE_SERVICE_ROLE_KEY",
            "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "VITE_SUPABASE_URL",
            "VITE_SUPABASE_ANON_KEY", "PORT"}
PUBLIC_SECRET = re.compile(r"\b(VITE_|NEXT_PUBLIC_|PUBLIC_|REACT_APP_)[A-Z0-9_]*"
                           r"(SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|STRIPE_SK|SK_LIVE|SK_TEST)[A-Z0-9_]*\b")
GENERIC_TITLES = {"", "vite app", "react app", "vite + react", "vite + react + ts", "vite + vue",
                  "document", "index", "untitled", "my app", "app"}


class Report:
    def __init__(self) -> None:
        self.items: list[tuple[str, str, str]] = []

    def error(self, where: str, msg: str) -> None:
        self.items.append(("ERROR", where, msg))

    def warn(self, where: str, msg: str) -> None:
        self.items.append(("WARN", where, msg))


def load(root: Path) -> dict[str, str]:
    files: dict[str, str] = {}
    for p in root.rglob("*"):
        rel = p.relative_to(root).as_posix()
        if any(part in SKIP_DIRS for part in p.relative_to(root).parts) or not p.is_file():
            continue
        try:
            files[rel] = p.read_text(errors="ignore") if p.stat().st_size < 1_500_000 else ""
        except OSError:
            files[rel] = ""
    return files


def package_json(files: dict[str, str], r: Report) -> dict:
    if "package.json" not in files:
        return {}
    try:
        return json.loads(files["package.json"])
    except json.JSONDecodeError as e:
        r.error("package.json", f"isn't valid JSON ({e}) — nothing can be installed or built")
        return {}


def py_requirements(files: dict[str, str]) -> set[str]:
    text = files.get("requirements.txt", "") + "\n" + files.get("pyproject.toml", "")
    return {m.lower() for m in re.findall(r"^\s*\"?([A-Za-z0-9_.\-]+)", text, re.M)}


def check_fling_md(files, pkg, r) -> str | None:
    if "FLING.md" not in files:
        r.error("FLING.md", "missing. Its first line tells Flinger how to run the app "
                "(see reference/runtime.md, TELL FLINGER HOW TO RUN IT) — without it Flinger has to guess")
        return None
    first = next((ln.strip() for ln in files["FLING.md"].splitlines() if ln.strip()), "")
    m = re.match(r"Runtime:\s*(static|serverless|server)\b(.*)", first, re.I)
    if not m:
        r.error("FLING.md", f"first line must be `Runtime: static | serverless | server — <why>`, got: {first[:80]!r}")
        return None
    runtime, rest = m.group(1).lower(), m.group(2)
    if runtime == "server":
        sm = re.search(r"start:\s*`?([^`—]+?)`?\s*(?:—|-{2}|$)", rest)
        if not sm:
            r.error("FLING.md", "Runtime: server needs its start command on the same line, "
                    "e.g. `Runtime: server — start: npm start — why`. Without one it cannot deploy")
        else:
            cmd = sm.group(1).strip()
            nm = re.match(r"(?:npm|pnpm|yarn)(?:\s+run)?\s+([\w:-]+)", cmd)
            if nm and pkg is not None:
                script = nm.group(1)
                if script not in (pkg.get("scripts") or {}):
                    r.error("package.json", f"FLING.md says start with `{cmd}` but there is no "
                            f"\"{script}\" script — add it, or the server can't start")
    check_shared_data(files, runtime, r)
    return runtime


SHARED_LINE = re.compile(r"^\s*Shared data:\s*(yes|no)\b(.*)$", re.I | re.M)
MULTI_PERSON = re.compile(r"\b(admin|guard|patrol|staff|owner|manager|roles?|login|sign[- ]?in|register|"
                          r"password|attendance|incidents?|dashboard|orders?|bookings?)\b", re.I)
PENDING_BACKEND = re.compile(r"(no shared (database|backend)|backend (is )?pending|pending:?[^.\n]*(backend|database)|"
                             r"known limit[^.\n]*(database|backend)|share a device)", re.I)


def check_shared_data(files, runtime, r) -> None:
    head = "\n".join(files.get("FLING.md", "").splitlines()[:12])
    m = SHARED_LINE.search(head)
    shared = m.group(1).lower() if m else None
    if not m:
        r.error("FLING.md", "missing `Shared data: yes|no — <why>` near the top. Answer: will anyone see data another "
                "person or device entered (an owner/admin view, several roles, a login)? If yes it needs serverless + "
                "a database — localStorage never leaves one browser")
    if shared == "yes" and runtime == "static":
        r.error("FLING.md", "`Shared data: yes` but `Runtime: static` — static has no database, so what one person "
                "enters is never seen by anyone else. Build it serverless with a database (api/ functions + migration)")
    if runtime != "static":
        return
    docs = "\n".join(t for p, t in files.items() if p.endswith((".html", ".md")) and t)
    uses_local = any(("localStorage" in t or "indexedDB" in t) for p, t in files.items()
                     if p.endswith((".html", ".js", ".jsx", ".ts", ".tsx")) and t)
    roles = {w.lower() for w in MULTI_PERSON.findall(docs)}
    if PENDING_BACKEND.search(docs):
        r.error("BRIEF/BUILD notes", "a shared backend is pending or missing, yet the app is static — its data stays "
                "on each device. Build the backend now; don't ship it as a known limit")
    elif uses_local and len(roles) >= 3 and shared != "no":
        r.error("index.html", "static app with logins/roles and records kept only in localStorage — different people "
                "or phones never see each other's data. Make it serverless with a database, or write "
                "`Shared data: no — <why>` if it truly is one person on one device")
    elif uses_local and len(roles) >= 3:
        r.warn("FLING.md", "`Shared data: no` on an app with logins/roles — double-check nobody else ever needs "
               "to see what is entered")


def check_declined(files, r) -> None:
    if "Dockerfile" in {p.rsplit("/", 1)[-1] for p in files}:
        return
    names = {p.rsplit("/", 1)[-1] for p in files}
    for label, markers, fragments in DECLINED:
        hit = (markers & names) or [p for p in files if any(f in p for f in fragments)]
        if hit:
            r.error(sorted(hit)[0], f"this looks like {label}, which Flinger refuses at upload. "
                    "Use a supported stack (Node, Python or static), or ship a Dockerfile")
            return


def check_node(pkg, files, runtime, r) -> None:
    if not pkg:
        return
    deps = {k.lower() for k in (pkg.get("dependencies") or {})}
    dev = {k.lower() for k in (pkg.get("devDependencies") or {})}
    for name, why in CANNOT_RUN_NODE.items():
        if name in deps:
            r.error("package.json", f"depends on `{name}`: {why}")
    for name in sorted(TEST_TOOLING & deps):
        r.warn("package.json", f"`{name}` is in dependencies — move it to devDependencies; "
               "a browser download during the production install fails the deploy")
    node = str((pkg.get("engines") or {}).get("node", ""))
    if "22" not in node:
        r.warn("package.json", 'add "engines": {"node": "22.x"} — Node 20 is end-of-life and current '
               "libraries (supabase-js included) refuse to start on it")
    scripts = pkg.get("scripts") or {}
    build = scripts.get("build", "")
    vj = {}
    if "vercel.json" in files:
        try:
            vj = json.loads(files["vercel.json"])
        except json.JSONDecodeError:
            r.error("vercel.json", "isn't valid JSON")
    for key in ("buildCommand", "outputDirectory"):
        val = str(vj.get(key, ""))
        if any(bad in val for bad in ("cd ", "&&", "../")):
            r.error("vercel.json", f"{key} `{val}` changes directory, chains commands or walks upward — "
                    "Flinger ignores it. Use a plain command and a plain folder inside the app")
    if build and not vj.get("outputDirectory") and not any(b in build for b in KNOWN_BUILDERS):
        r.warn("vercel.json", f"the build script (`{build}`) is hand-written, so Flinger can't know where "
               'its output lands — add vercel.json {"buildCommand": "npm run build", "outputDirectory": "<folder>"}')
    if runtime == "static" and deps & {"express", "fastify", "koa", "hono"} and "api/" not in "".join(files):
        r.warn("FLING.md", "Runtime is static but package.json has a server framework — "
               "if the app needs it, use serverless (api/ routes) or server")


def check_python(files, r) -> None:
    reqs = py_requirements(files)
    for name, why in CANNOT_RUN_PY.items():
        if name in reqs:
            r.error("requirements.txt", f"depends on `{name}`: {why}")


def check_procfile(files, pkg, runtime, r) -> None:
    if "Procfile" in files and pkg and runtime != "server":
        r.warn("Procfile", "a Procfile tells Flinger this needs an always-on server (slower, costs more). "
               "Remove it unless the app really is a long-running process")


def check_env(files, r) -> None:
    for name in (".env.example", ".env.sample", ".env.template"):
        if name not in files:
            continue
        keys = re.findall(r"^\s*([A-Z][A-Z0-9_]*)\s*=", files[name], re.M)
        supplied = sorted(set(keys) & SUPPLIED)
        if supplied:
            r.warn(name, f"lists {', '.join(supplied)} — Flinger supplies these; listing them makes it "
                   "ask the owner for values they don't have")
        filled = re.findall(r"^\s*([A-Z][A-Z0-9_]*)\s*=\s*(\S+)", files[name], re.M)
        real = [k for k, v in filled if v not in ('""', "''") and not v.startswith("#")]
        if real:
            r.warn(name, f"has values for {', '.join(real[:4])} — keep .env.example values empty")


def check_source(files, r) -> None:
    for path, text in files.items():
        if not text:
            continue
        if path.startswith(".env") or (SOURCE.search(path) and not TESTY.search(path)):
            m = PUBLIC_SECRET.search(text)
            if m:
                r.error(path, f"`{m.group(0)}` — anything prefixed VITE_/NEXT_PUBLIC_/PUBLIC_ ships to every "
                        "visitor's browser. Read secrets server-side only")
        if not SOURCE.search(path) or TESTY.search(path):
            continue
        if "createBucket(" in text:
            r.error(path, "calls createBucket — it needs a service role a browser app mustn't have and fails "
                    "with a bare 400. Just use storage.from(\"name\"); Flinger creates the bucket")
        if re.search(r"\.listen\(\s*\d{2,5}\s*[,)]", text) or \
           re.search(r"\.run\([^)]*\bport\s*=\s*\d{2,5}", text):
            r.warn(path, "hardcodes a port — bind to the PORT environment variable instead")
        if not re.search(r"(vite|next|astro|nuxt|svelte)\.config", path) and \
           re.search(r"https?://(localhost|127\.0\.0\.1)\b", text):
            r.warn(path, "mentions localhost — it won't exist once deployed. Use relative URLs or the "
                   "request's own host")


def check_html(files, r) -> None:
    for path in ("index.html", "public/index.html", "src/index.html", "src/app.html"):
        html = files.get(path)
        if html is None:
            continue
        t = re.search(r"<title>(.*?)</title>", html, re.S | re.I)
        title = (t.group(1).strip() if t else "")
        missing = []
        if title.lower() in GENERIC_TITLES or "%" in title:
            missing.append("a real <title>")
        if 'name="description"' not in html:
            missing.append("meta description")
        if 'og:image' not in html:
            missing.append("og:image (1200x630)")
        if 'rel="icon"' not in html and "rel='icon'" not in html:
            missing.append("favicon")
        if missing:
            r.warn(path, "missing " + ", ".join(missing) + " — without them a shared link unfurls as a grey box")
        return


def check_migrations(files, r) -> None:
    for path, sql in files.items():
        if not path.endswith(".sql") or not re.search(r"(^|/)(supabase/migrations|migrations|drizzle)/", path):
            continue
        if re.search(r"create\s+table\s+(?!if\s+not\s+exists)", sql, re.I):
            r.warn(path, "CREATE TABLE without IF NOT EXISTS — migrations re-run on every deploy")
        if re.search(r"create\s+type\s+(?!if\s+not\s+exists)", sql, re.I) and "duplicate_object" not in sql:
            r.warn(path, "bare CREATE TYPE fails on the second deploy — wrap it in a DO block that "
                   "ignores duplicate_object")
        if re.search(r"create\s+policy", sql, re.I) and \
           not re.search(r"drop\s+policy\s+if\s+exists|pg_policies|duplicate_object", sql, re.I):
            r.warn(path, "CREATE POLICY without a matching DROP POLICY IF EXISTS fails when re-run")


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    root = Path(sys.argv[1]).resolve()
    if not root.is_dir():
        print(f"Not a folder: {root}", file=sys.stderr)
        return 2
    files = load(root)
    r = Report()
    pkg = package_json(files, r)
    runtime = check_fling_md(files, pkg, r)
    check_declined(files, r)
    check_node(pkg, files, runtime, r)
    check_python(files, r)
    check_procfile(files, pkg, runtime, r)
    check_env(files, r)
    check_source(files, r)
    check_html(files, r)
    check_migrations(files, r)

    errors = [i for i in r.items if i[0] == "ERROR"]
    for level, where, msg in sorted(r.items, key=lambda i: (i[0] != "ERROR", i[1])):
        print(f"{level:5}  {where}: {msg}")
    n_warn = len(r.items) - len(errors)
    print(f"\n{len(errors)} error(s), {n_warn} warning(s)"
          + (f" — runtime: {runtime}" if runtime else ""))
    if not r.items:
        print("Ready to fling: python scripts/fling.py " + sys.argv[1])
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
