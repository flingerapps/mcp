#!/usr/bin/env python3
"""Put a built app live on Flinger — no account needed, claim it later.

    python scripts/fling.py <app-folder>              # check, upload, go live, print a claim link
    python scripts/fling.py <app-folder> --wait 300   # …and wait up to 5 minutes for it to be claimed
    python scripts/fling.py --status                  # has anything I flung been claimed yet?
    python scripts/fling.py --check <app-name>        # in an account: is that app live yet? (key or sign-in)
    python scripts/fling.py --probe                   # can this environment reach Flinger at all? (ONLINE / OFFLINE)
    python scripts/fling.py --doctor <app-folder>     # what went wrong with the last deploy? diagnosis + log tail
    python scripts/fling.py <app-folder> --secrets-file ~/keys.env   # the client's own keys (Google sign-in, Resend…), encrypted
    python scripts/fling.py --download <app> [--into DIR]   # signed in: the app's latest code into a folder, to keep building it
    python scripts/fling.py --delete <app>                  # signed in: says what would go; add --confirm "<name>" once they say yes

How it works
  1. Runs check.py first and stops on errors — Flinger accepts some apps that would then be broken.
  2. First time: uploads with NO account (POST /v1/fling). The app goes live at once, and you get back
     its address and a CLAIM LINK for the person. Unclaimed apps are taken down after 1 hour.
  3. When the person opens the link, signs in and ticks "also sign in the tool that sent it", the next
     run of this script (or --status / --wait) collects a session for their account.
  4. From then on, running it on the same folder UPDATES that app, at the same address.

Where it deploys: --api, else FLINGER_API, else the Flinger this skill was installed from (recorded by
the installer), else the default in flinger.json (production), else http://localhost:8000. State lives in
~/.config/flinger/credentials.json, per Flinger address.

--region eu|us|apac says where the app's data lives. If the Flinger offers a choice and you haven't said, the
script stops and lists the options: ASK THE PERSON, then run it again with --region. It is permanent.

--email you@example.com skips the claim step on a LOCAL Flinger only: dev servers hand the sign-in link
straight back, so the app goes into that account directly.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from files import BINARY, HEAVY, MAX_TEXT, collect, report  # noqa: E402
from sync import api_base  # noqa: E402 — one answer to "which Flinger?", shared with the updater

B64_PREFIX = "__FORGE_B64__"   # how Flinger's upload marks a binary file
CREDS = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config")) / "flinger" / "credentials.json"


AGENT_KEY: str | None = None   # this tool's standing identity with Flinger, sent on every call (see agent_line)


class ApiError(Exception):
    def __init__(self, status: int, body: str):
        try:
            detail = json.loads(body).get("detail") or body
        except ValueError:
            detail = body
        super().__init__(f"{detail}" if status < 500 else f"Flinger error {status}: {str(detail)[:300]}")
        self.status = status


def call(api: str, method: str, path: str, body: dict | None = None, token: str | None = None,
         headers: dict | None = None, timeout: int = 30) -> dict:
    h = {"content-type": "application/json", "user-agent": "flinger-skill", **(headers or {})}
    if AGENT_KEY:
        h["x-flinger-agent"] = AGENT_KEY
    if token:
        h["authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{api}{path}", data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise ApiError(e.code, e.read().decode(errors="replace")) from None
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        raise SystemExit(offline_message(api, getattr(e, "reason", e))) from None


def offline_message(api: str, why) -> str:
    """Said when Flinger can't be reached. Exit code stays 1; the first line is what to look for."""
    local = "localhost" in api or "127.0.0.1" in api
    host = api.split("://", 1)[-1].split("/", 1)[0]
    return (f"OFFLINE: can't reach Flinger at {api} ({why}).\n"
            + ("Is it running? In the Flinger repo: ./scripts/flinger-up.sh\n" if local else
               "This environment can't make web requests to Flinger, so the app can't be put online from here yet. "
               "Network access is part of the job, so get it before giving up, in this order:\n"
               f"  1. Ask your own tool: run this command again so that its permission prompt appears (network access, or "
               f"outside the sandbox), saying \"To put your app online I need to reach Flinger at {host}. Please allow it.\"\n"
               f"  2. If only the person can switch it on, ask ONCE in plain words for access to {host} only (never "
               "\"allow everything\", never turn protections off), wait for yes, then run the probe once more.\n"
               "  (If your tool has no permission prompt and you know of no setting for it, as in a browser chat whose sandbox has no "
               "network, do NOT ask: go to 3.)\n"
               "  3. If they say no, can't, or it is still offline: stop asking and do NOT retry in a loop. Build and check the app "
               "as normal, then tell the person plainly that it is built but not online yet, and that putting it online takes "
               "one command from any terminal that can reach the internet (no account needed):\n"
               "    python scripts/fling.py <app-folder>\n"
               "— from this skill's folder, or by running this skill in Claude Code. Do not offer to open links or reach "
               "their computer.\n"))


def reachable(api: str, timeout: int = 6) -> bool:
    """One quick GET of /health. Used to decide, before any other step, whether a live deploy is possible.

    It must be FLINGER that answers. A sandbox that blocks the address (Claude's "allowed domains") answers 403
    from its own proxy, so any HTTP reply is not enough: the body has to be Flinger's health JSON."""
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{api}/health", headers={"user-agent": "flinger-skill"}),
                                    timeout=timeout) as r:
            return json.load(r).get("status") == "ok"
    except Exception:  # noqa: BLE001 — blocked egress, a proxy's 403, DNS failure, timeout, not JSON: all "can't"
        return False


# ── state ──────────────────────────────────────────────────────────────────────────────────────────────

def load_creds() -> dict:
    try:
        return json.loads(CREDS.read_text())
    except (OSError, ValueError):
        return {}


def save_creds(creds: dict) -> None:
    CREDS.parent.mkdir(parents=True, exist_ok=True)
    CREDS.write_text(json.dumps(creds, indent=2))
    CREDS.chmod(0o600)   # holds session tokens — private to this user


def masked(email: str | None) -> str:
    """An address as `an**@**ow`: enough for the person to tell which account, little enough that it is safe in an AI's chat
    (29 Oct: a tool printed the whole address into a transcript). Same shape as Flinger's own account_hint."""
    local, _, domain = (email or "").partition("@")
    return f"{local[:2]}**@**{domain[-2:]}" if local and domain else "your account"


def account_line(acct: dict) -> str:
    """The account in one line, in the person's words: its plan, and how much of each allowance is used."""
    lim, used = acct.get("limits") or {}, acct.get("used") or {}

    def part(label: str, cap, n) -> str:
        return f"{n} of {'any number' if cap is None else cap} {label}"
    return (f"{acct.get('label') or acct.get('plan', 'Free')} plan: "
            f"{part('apps', lim.get('apps'), used.get('total', 0))}, "
            f"{part('with a database', lim.get('interactive_apps'), used.get('interactive', 0))}, "
            f"{part('always-on', lim.get('always_on_apps'), used.get('always_on', 0))}"
            + ("" if acct.get("banner") else ", no Flinger badge"))


def adopt_agent(entry: dict, creds: dict, r: dict) -> None:
    """Keep the agent key Flinger issues on the first fling. Saved even when that fling failed — the key is what counts
    this tool's unclaimed apps, so a fresh one each time would get round the limit by accident."""
    global AGENT_KEY
    if r.get("agent_key"):
        entry["agent_key"] = AGENT_KEY = r["agent_key"]
        save_creds(creds)


def refresh_session(api: str, entry: dict, creds: dict) -> bool:
    """A linked agent never needs a new claim link: its key asks for a fresh session."""
    if not entry.get("agent_key"):
        return False
    try:
        r = call(api, "POST", "/v1/agent/session")
    except ApiError:
        return False                     # not linked (the person didn't tick "sign in the tool"), or Flinger forgot it
    entry["token"], entry["email"] = r["access_token"], r.get("email")
    save_creds(creds)
    return True


def sign_in(api: str, entry: dict, creds: dict, wait: int) -> int:
    """Sign this tool in to the person's Flinger account — or to a DIFFERENT one than it is signed in to now (6 Nov). Flinger gives a
    link; the person opens it signed in as the account they mean and approves; this keeps the tool signed in from then on,
    so its apps go into that account and nothing is left unclaimed."""
    try:
        before = call(api, "GET", "/v1/agent/me") if AGENT_KEY else {}
    except ApiError:
        before = {}                                  # Flinger forgot the key: the link below issues a new one
    r = call(api, "POST", "/v1/agent/link")
    adopt_agent(entry, creds, r)
    now = r.get("signed_in_as")
    print("Give the person this link. They open it signed in as the account they want this tool to use, and approve it "
          "(it works once, for 15 minutes):")
    print(f"\n  {r['url']}\n")
    print(f"Right now this tool is signed in as {now}." if now else "Right now this tool is not signed in to any account.")
    print(f"Waiting up to {wait} s for them…", flush=True)
    end = time.time() + wait
    while time.time() < end:
        time.sleep(3)
        try:
            me = call(api, "GET", "/v1/agent/me")
        except ApiError:
            continue
        if me.get("linked") and me.get("linked_at") != before.get("linked_at"):
            if me.get("email") != entry.get("email"):
                entry["apps"] = {}                   # those belong to the account being left; the next fling makes new ones
                entry.pop("token", None)
            refresh_session(api, entry, creds)
            print(f"\nSigned in as {masked(me.get('email'))}. Every fling from this tool now goes into that account.")
            return 0
    print("\nNot approved yet. The link stays good for 15 minutes: once they have approved it, run "
          "`python scripts/fling.py --account` to confirm.")
    return 1


def entry_for(creds: dict, api: str) -> dict:
    e = creds.setdefault(api, {})
    e.setdefault("apps", {})       # folder -> tenant id (apps this account owns)
    e.setdefault("pending", {})    # folder -> {claim_id, poll_secret, claim_url, fqdn, expires_at}
    return e


# ── files ──────────────────────────────────────────────────────────────────────────────────────────────

# Which AI built the app: the AI says so (--built-with), else a guess from the tool it runs in. Optional; the owner's panel shows it.
_ENV_GUESS = (("CLAUDECODE", "claude"), ("CLAUDE_CODE_ENTRYPOINT", "claude"), ("CODEX_HOME", "codex"), ("CODEX_SANDBOX", "codex"),
              ("CURSOR_TRACE_ID", "cursor"), ("GEMINI_CLI", "gemini"), ("WINDSURF_SESSION", "windsurf"))


def built_with(flag: str | None) -> str | None:
    if flag:
        return flag.strip()[:60] or None
    for var, who in _ENV_GUESS:
        if os.environ.get(var):
            return who
    return None


def zip_for_upload(root: Path) -> Path:
    """The app as a .zip beside its folder, with exactly the files fling.py would send (no secrets, no node_modules): what a
    person uploads by hand at go.flinger.ai when this tool has hit the ceiling on unclaimed apps."""
    included, _, _ = collect(root)
    out = root.parent / f"{root.name}-flinger.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for rel, p in included:
            z.write(p, rel)
    return out


def read_files(root: Path) -> tuple[dict[str, str], int]:
    included, skipped_secret, too_big = collect(root)
    report({rel for rel, _ in included}, skipped_secret, too_big)
    files: dict[str, str] = {}
    for rel, p in included:
        raw = p.read_bytes()
        text = None
        if not (BINARY.search(rel) or HEAVY.search(rel)) and len(raw) <= MAX_TEXT and b"\x00" not in raw[:8000]:
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                text = None
        # Anything that isn't plain text goes as the file itself (18 Nov — an engine, compressed data, a big library),
        # as Flinger's upload now does; collect() already left out only what's over its limit, and said so.
        files[rel] = text if text is not None else B64_PREFIX + base64.b64encode(raw).decode()
    return files, len(too_big)


def preflight(root: Path) -> bool:
    chk = subprocess.run([sys.executable, str(Path(__file__).with_name("check.py")), str(root)],
                         capture_output=True, text=True)
    if chk.returncode != 0:
        print(chk.stdout.rstrip())
        print("\nNot flinging: fix the errors above first (or pass --skip-check).", file=sys.stderr)
        return False
    return True


# ── claims ─────────────────────────────────────────────────────────────────────────────────────────────

def poll_pending(api: str, entry: dict, only: str | None = None, quiet: bool = False) -> None:
    """Ask Flinger about every unclaimed fling; adopt a session when one is handed over."""
    for folder, p in list(entry["pending"].items()):
        if only and folder != only:
            continue
        try:
            r = call(api, "GET", f"/v1/fling/{p['claim_id']}", headers={"x-poll-secret": p["poll_secret"]})
        except ApiError as e:
            if not quiet:
                print(f"  {Path(folder).name}: {e}")
            continue
        if r.get("access_token"):
            entry["token"], entry["email"] = r["access_token"], r.get("email")
        if r["state"] == "claimed":
            if r.get("tenant_id"):
                entry["apps"][folder] = r["tenant_id"]
            del entry["pending"][folder]
            if not quiet:
                who = f" by {masked(r['email'])}" if r.get("email") else ""
                print(f"  {Path(folder).name}: claimed{who}"
                      + ("" if r.get("access_token") or entry.get("token") else
                         " — the tool wasn't signed in, so the next fling makes a NEW unclaimed app"))
            if p.get("ai_waiting") and not quiet:
                print(f"      Flinger's free AI is now available to it — fling {Path(folder).name} again to switch it on "
                      f"(or add your own key).")
            next_steps(r.get("name") or Path(folder).name, r.get("fqdn"))
        elif r["state"] == "expired":
            del entry["pending"][folder]
            if not quiet:
                print(f"  {Path(folder).name}: not claimed in time and taken down")
        elif not quiet:
            state = "live" if r.get("live") else ("build failed" if r.get("failed") else "still building")
            at = f" at https://{r['fqdn']}" if r.get("fqdn") else ""
            print(f"  {Path(folder).name}: {state}{at}")
            print(f"      waiting to be claimed — {p['claim_url']}")


def next_steps(name: str, fqdn: str | None, claimed: bool = True) -> None:
    """What is worth doing now, printed for the agent to relay. UNCLAIMED: claiming comes first (it is a countdown),
    then looking at it and improving it. CLAIMED: it is theirs and permanent — improve it, get it found, a domain."""
    print(f"\n  {'Claimed: ' if claimed else 'Live: '}{name}" + (f" — https://{fqdn}" if fqdn else ""))
    print("  Next steps to offer, in this order:")
    n = 1
    if not claimed:
        print(f"   {n}. Claim it — the link above, before it is taken down. Say that once, plainly."); n += 1
        print(f"   {n}. Keep the session — on the claim page, leave \"also sign in the tool that sent it\" ticked (it is by default). "
              "The app and this tool are then saved to their account, and every later change updates the SAME app with no new link. "
              "Say that in one sentence next to the claim link."); n += 1
    print(f"   {n}. Look at it together — open it on a phone and do the one thing it must do brilliantly. "
          "Fix anything that feels off before adding anything."); n += 1
    print(f"   {n}. Make it better — propose THREE enhancements for this app (a quick win, something that brings people back, "
          "something that helps it grow), each in a sentence, and ask which to build. How: reference/next.md."); n += 1
    if claimed:
        print(f"   {n}. Get it found on Google and AI assistants — use the flinger-findable skill "
              "(robots.txt, sitemap, structured data), then fling again."); n += 1
        print(f"   {n}. Give it its own domain — in Flinger's chat: \"I want a domain\"."); n += 1
        print(f"   {n}. Share it, or make it private — in Flinger's chat: \"make it private\".")


# ── the client's own keys (Google/Facebook sign-in, Resend, …) ───────────────────────────────────────────────

KEY_NAME = re.compile(r"^[A-Z][A-Z0-9_]*$")


def parse_secrets(inline: list[str] | None, from_env: list[str] | None, file: str | None) -> dict[str, str]:
    """KEY=VALUE pairs from --secret, --secret-env (read from this process's environment) and --secrets-file. Flinger
    supplies no third-party credentials; the person's own go here. VALUES ARE NEVER PRINTED — not here, not on success, not
    in an error."""
    pairs: dict[str, str] = {}

    def put(k: str, v: str, where: str) -> None:
        k = k.strip()
        if not KEY_NAME.match(k):
            raise SystemExit(f"{where}: '{k}' isn't a variable name (capital letters, digits and underscores, e.g. GOOGLE_CLIENT_ID).")
        if not v:
            raise SystemExit(f"{where}: {k} has no value.")
        pairs[k] = v
    for item in inline or []:
        if "=" not in item:
            raise SystemExit("--secret needs NAME=VALUE.")
        k, v = item.split("=", 1)
        put(k, v, "--secret")
    for k in from_env or []:
        put(k, os.environ.get(k, ""), "--secret-env")
    if file:
        try:
            lines = Path(file).expanduser().read_text().splitlines()
        except OSError as e:
            raise SystemExit(f"Can't read {file}: {e.strerror or e}") from None
        for n, line in enumerate(lines, 1):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            put(k.removeprefix("export ").strip(), v.strip().strip('"').strip("'"), f"{file} line {n}")
    return pairs


def apply_secrets(api: str, entry: dict, folder: str, pairs: dict[str, str]) -> bool:
    """Store the keys on this folder's app: with the tool's own session once it is claimed, or with the poll secret while it
    isn't. Encrypted by Flinger, injected into the app, never shown back. True when saved."""
    if not pairs:
        return True
    names = ", ".join(sorted(pairs))
    try:
        tid = entry["apps"].get(folder)
        if entry.get("token") and tid:
            r = call(api, "POST", f"/apps/{tid}/secrets", {"secrets": pairs}, entry["token"], timeout=180)
        else:
            p = entry["pending"].get(folder)
            if not p:
                print("  No app has been flung from this folder yet, so there's nothing to give keys to.")
                return False
            r = call(api, "POST", f"/v1/fling/{p['claim_id']}/secrets", {"secrets": pairs},
                     headers={"x-poll-secret": p["poll_secret"]}, timeout=180)
    except ApiError as e:
        print(f"  ✗ Couldn't save {names}: {e}")
        return False
    print(f"  ✓ Saved {names} — encrypted, injected into the app, never shown back.")
    if r.get("redeploying"):
        print("  Rebuilding the app so it picks them up.")
    elif not r.get("live_now"):
        print("  Saved, but the app needs another deploy to use them.")
    if r.get("shape_warning"):
        print(f"  ! {r['shape_warning']}")
    return True


def live_check(api: str, entry: dict, folder: str, tenant_id: str | None = None):
    """A `check()` for wait_live: is this folder's app answering (signed in: by its tenant; unclaimed: by its claim)?"""
    tid = tenant_id or entry["apps"].get(folder)

    def check():
        if entry.get("token") and tid:
            st = call(api, "GET", f"/apps/{tid}/deploy-status", token=entry["token"])
            return {"live": st.get("ready"), "failed": st.get("failed"), "fqdn": st.get("fqdn"),
                    "why": st.get("detail") or st.get("message")}
        p = entry["pending"][folder]
        st = call(api, "GET", f"/v1/fling/{p['claim_id']}", headers={"x-poll-secret": p["poll_secret"]})
        return {"live": st.get("live"), "failed": st.get("failed"), "fqdn": st.get("fqdn"),
                "runs_on": st.get("runs_on"), "why": st.get("why")}
    return check


def give_keys(api: str, entry: dict, folder: str, pairs: dict[str, str], timeout: int) -> bool:
    """Save the keys, then wait for the rebuild they cause and say when the app is back."""
    if not apply_secrets(api, entry, folder, pairs):
        return False
    if timeout > 0:
        time.sleep(3)                       # let the host register the rebuild before asking whether it's done
        known = (entry["pending"].get(folder) or {}).get("fqdn")
        ok = announce(wait_live(live_check(api, entry, folder), timeout), known, None, timeout)
        if not ok:
            show_doctor(doctor_report(api, entry, folder))
        return ok
    return True


# ── the doctor ─────────────────────────────────────────────────────────────────────────────────────────

def doctor_report(api: str, entry: dict, folder: str, tenant_id: str | None = None) -> dict | None:
    """Ask Flinger what went wrong with this folder's latest deploy. None when it can't say (no app yet, no access)."""
    try:
        tid = tenant_id or entry["apps"].get(folder)
        if entry.get("token") and tid:
            return call(api, "GET", f"/apps/{tid}/doctor", token=entry["token"], timeout=60)
        p = entry["pending"].get(folder)
        if p:
            return call(api, "GET", f"/v1/fling/{p['claim_id']}/doctor", headers={"x-poll-secret": p["poll_secret"]},
                        timeout=60)
    except (ApiError, SystemExit):
        return None
    return None


def show_doctor(rep: dict | None) -> None:
    """Print the doctor's findings for the agent to read. The log is Flinger's, secrets already masked."""
    if not rep:
        print("\n(The doctor has nothing for this one — no app was created, or Flinger can't read its logs. "
              "The reason is in the upload reply above.)")
        return
    print("\n── The doctor " + "─" * 50)
    print(f"State: {rep.get('state') or rep.get('status') or 'unknown'}"
          + (f"   (it failed at: {rep['stage']})" if rep.get("stage") else ""))
    dx = rep.get("diagnosis")
    if dx:
        print(f"Flinger recognises this: {dx['title']}\n  {dx['detail']}\n  Fix: {dx['fix']}")
        print("  → " + ("This is on FLINGER's side — the deploy ran older Flinger code. Do NOT change the app to chase "
                        "it: tell the person, plainly, and try again later."
                        if dx.get("forge_handles") else
                        "This is in the APP. Change what the fix says, check it, and fling again."))
    else:
        print("Flinger doesn't recognise this failure — you have to read the log yourself (below).")
    db = rep.get("database")
    if db and db.get("missing"):
        print(f"\nIts DATABASE is missing tables: {', '.join(db['missing'])}"
              + ("  (the database is empty)" if db.get("empty") else f"  (it has: {', '.join(db['has']) or 'none'})"))
        print("  The migrations create them; one failed and the deploy went ahead anyway. Fix the FIRST failing statement.")
    if rep.get("known_fix"):
        print(f"\nThe exact change the log points to:\n  {rep['known_fix']}")
    if rep.get("log"):
        print("\nEnd of the log (secrets masked):")
        for line in rep["log"].splitlines():
            print("  | " + line)
        print("\nRead it yourself: find the FIRST error, not the last line. How: reference/doctor.md.")
    elif rep.get("note"):
        print(f"\n{rep['note']}")
    print("─" * 63)


def dev_sign_in(api: str, email: str) -> str:
    """Local shortcut: a dev Flinger returns the sign-in link instead of emailing it."""
    r = call(api, "POST", "/auth/magic-link", {"email": email})
    if not r.get("dev_link"):
        raise SystemExit(f"{api} emails sign-in links, so --email only works on a local Flinger. "
                         "Drop --email: the app will go live with a claim link instead.")
    return call(api, "POST", "/auth/verify", {"token": r["dev_link"].split("token=", 1)[1]})["access_token"]


# ── live ───────────────────────────────────────────────────────────────────────────────────────────────

def wait_live(check, timeout: int) -> dict:
    """Ask until the host says the app answers (or failed), so what we hand over is a link that works —
    a fling returns while the host is still building. `check()` returns {live, failed, fqdn, runs_on, why}."""
    last: dict = {}
    deadline = time.time() + max(0, timeout)
    first = True
    while True:
        try:
            last = {**last, **{k: v for k, v in check().items() if v is not None}}
        except ApiError as e:
            last.setdefault("why", str(e))
        if last.get("live") or last.get("failed") or time.time() >= deadline:
            return last
        if first:
            print("\nWaiting for the host to finish building…", flush=True)
            first = False
        time.sleep(5)


def follow_deploy(api: str, deploy_id: str, token: str, timeout: int) -> dict:
    """Read a queued deploy's progress (server-sent events) until it finishes, fails, or `timeout` passes.

    Returns {"state": "done" | "failed" | "waiting", fqdn, tenant_id, why}. "waiting" means nothing finished in
    time — the job is still queued or running, not failed."""
    out: dict = {"state": "waiting"}
    req = urllib.request.Request(f"{api}/deploys/{deploy_id}/events", headers={
        "authorization": f"Bearer {token}", "accept": "text/event-stream", "user-agent": "flinger-skill"})
    deadline = time.time() + max(5, timeout)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            while time.time() < deadline:
                try:
                    line = r.readline()
                except TimeoutError:                       # quiet stream: keep-alives only; look at the clock
                    continue
                if not line:
                    break
                if not line.startswith(b"data:"):
                    continue
                try:
                    ev = json.loads(line[5:])
                except ValueError:
                    continue
                if ev.get("message"):
                    print(f"  {ev['message']}", flush=True)
                if ev.get("type") in ("done", "failed"):
                    out = {"state": ev["type"], "fqdn": ev.get("fqdn"), "tenant_id": ev.get("tenant_id"),
                           "why": ev.get("error") or ev.get("message")}
                    break
    except (urllib.error.URLError, TimeoutError, OSError):
        pass
    return out


NOT_YET = re.compile(r"isn.t live yet|going live|still deploying|no home page", re.I)


def address_answers(fqdn: str | None, timeout: int = 90) -> bool | None:
    """After "Live", does the app's own ADDRESS answer yet? A new address can show "This app isn't live yet", or not
    resolve at all, for a minute or so while it publishes — the build being done is not the same as the address working.
    Best effort: None when it can't be checked from here (blocked egress, a local Flinger); never fatal."""
    if not fqdn or "localhost" in fqdn or "127.0.0.1" in fqdn:
        return None
    deadline = time.time() + max(0, timeout)
    saw_anything = False
    while True:
        try:
            req = urllib.request.Request(f"https://{fqdn}/", headers={"user-agent": "flinger-skill"})
            with urllib.request.urlopen(req, timeout=15) as r:
                saw_anything = True
                body = r.read(60_000).decode("utf-8", "replace")
                if r.status < 400 and not NOT_YET.search(body):
                    return True
        except urllib.error.HTTPError as e:
            saw_anything = True
            if e.code not in (404, 502, 503):
                return True                      # it answered with a real status of the app's own
        except Exception:  # noqa: BLE001 — no DNS yet, blocked, timeout
            pass
        if time.time() >= deadline:
            return False if saw_anything else None
        time.sleep(6)


def warn_if_database_incomplete(api: str, entry: dict, folder: str, tenant_id: str | None = None) -> None:
    """"Live" means the build finished, not that the app's tables arrived: a failed migration is only a warning on the
    deploy. Ask the doctor and say so right away, rather than letting the person find an empty app."""
    rep = doctor_report(api, entry, folder, tenant_id)
    db = (rep or {}).get("database")
    if db and db.get("missing"):
        print("\n  ⚠ It is live, but its database is missing tables the app's migrations create: "
              + ", ".join(db["missing"]) + (" (empty)." if db.get("empty") else "."))
        print("    Pages will load; anything that reads or writes data will fail. Run --doctor, fix the first failing "
              "migration, and fling again.")


def say_address(fqdn: str | None) -> None:
    ok = address_answers(fqdn)
    if ok is True:
        print("  The address is answering.")
    elif ok is False:
        print("  … The address hasn't started answering yet. A new address can take a minute or two to publish — give it "
              "a moment and open it again before treating it as broken. (If it stays down, run --doctor.)")
    # None: couldn't check from here; say nothing rather than guess.


def announce(state: dict, fallback_fqdn: str | None, fallback_host: str | None, timeout: int) -> bool:
    """The line the person actually needs: where it lives, and on which host. Returns False on failure."""
    fqdn = state.get("fqdn") or fallback_fqdn
    host = HOSTS.get((state.get("runs_on") or fallback_host or "").lower(), state.get("runs_on") or fallback_host)
    where = ""        # the host is Flinger's business — the contract says never to name one to the person
    if state.get("failed"):
        print(f"\n✗ The build didn't succeed{where}." + (f" {state['why']}" if state.get("why") else ""))
        return False
    if state.get("live") and fqdn:
        print(f"\n✓ Live{where}: https://{fqdn}")
    elif fqdn:
        print(f"\n… Still building{where} after {timeout}s. It will answer at https://{fqdn} — "
              "check again with --status (or --check NAME when the app is in an account).")
    else:
        print(f"\n… Deployed{where}; the host hasn't given it an address yet. Check again with --status "
              "(or --check NAME when the app is in an account).")
    return True


def account_check(api: str, entry: dict, name: str, tenant_id: str | None = None, key: str | None = None):
    """A `check()` for an app in the person's ACCOUNT, by name — what a deploy with the account key (or a signed-in tool) is
    followed with, and what --check asks later: the chat's wait can run out before the host finishes, and the address only
    exists once it has. The server answers for a queued build too, before there is an app record."""
    key = key or entry.get("key")

    def check():
        if tenant_id and entry.get("token"):
            st = call(api, "GET", f"/apps/{tenant_id}/deploy-status", token=entry["token"])
            return {"live": st.get("ready"), "failed": st.get("failed"), "fqdn": st.get("fqdn"),
                    "why": st.get("detail") or st.get("message")}
        hdrs = {"x-flinger-key": key} if key else {}
        r = call(api, "GET", "/v1/account/apps?name=" + urllib.parse.quote(name), headers=hdrs)
        hit = (r.get("apps") or [None])[0] or r.get("build") or {}
        return {"live": hit.get("live"), "failed": hit.get("failed"), "fqdn": hit.get("fqdn"),
                "runs_on": hit.get("runs_on"), "why": hit.get("why")}
    return check


# ── an app in the account: download its code, or delete it (5 Dec) ──────────────────────────────────────

NEEDS_SIGN_IN = ("This needs the tool signed in to the person's Flinger account — the Flinger key can't do it. Run "
                 "python scripts/fling.py --sign-in, give the person the link, and try again once they approve.")


def _slug(s: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (s or "").strip().lower()).strip("-")


def find_app(api: str, wanted: str) -> dict:
    """The ONE app in the account that `wanted` names — its id, address, name or another spelling of the name. Never a guess:
    no match or two matches stop here, with the list, so the person picks."""
    apps = call(api, "GET", "/v1/account/apps").get("apps") or []
    want = wanted.strip().lower()
    host = lambda s: (s or "").lower().removeprefix("https://").removeprefix("http://").split("/")[0]   # noqa: E731
    for same in (lambda x: x["tenant_id"].lower() == want, lambda x: host(x.get("fqdn")) == host(want),
                 lambda x: (x.get("name") or "").lower() == want or host(x.get("fqdn")).split(".")[0] == want,
                 lambda x: _slug(want) and _slug(x.get("name")) == _slug(want)):
        hits = [x for x in apps if same(x)]
        if len(hits) == 1:
            return hits[0]
        if hits:
            lines = "\n".join(f"  - {x['name']} — {x.get('fqdn') or 'no address yet'} (id {x['tenant_id']})" for x in hits)
            raise SystemExit(f"More than one app matches {wanted!r}:\n{lines}\nNothing was done. Ask the person which one, then pass its id.")
    names = ", ".join(x["name"] for x in apps) or "none"
    raise SystemExit(f"No app called {wanted!r} in this account (its apps: {names}). Nothing was done.")


def download(api: str, entry: dict, wanted: str, into: str | None, overwrite: bool) -> int:
    """Put the app's LATEST kept version in a folder, to keep building it here — after --sign-in has switched this tool to the
    account the app is in. Secrets (.env, keys) are never sent; they're named, for the person to add back. The folder is then
    remembered as this app, so flinging it again UPDATES the app at its address."""
    app = find_app(api, wanted)
    r = call(api, "GET", f"/v1/account/apps/{app['tenant_id']}/code", timeout=120)
    dest = Path(into or _slug(r.get("name")) or "app").expanduser().resolve()
    files: dict[str, str] = r.get("files") or {}
    if dest.exists() and any(dest.iterdir()) and not overwrite:
        clash = [p for p in files if (dest / p).exists()]
        if clash:
            print(f"{dest} already has {len(clash)} of these files (e.g. {', '.join(clash[:3])}). Nothing was written.\n"
                  "Ask the person: download into a new folder (--into), or replace those files with Flinger's latest (--overwrite)? "
                  "Files that aren't in the download are never touched.", file=sys.stderr)
            return 3
    written = 0
    for rel, text in files.items():
        target = (dest / rel).resolve()
        if dest not in target.parents:                    # never outside the folder, whatever a path says
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(base64.b64decode(text[len(B64_PREFIX):]) if text.startswith(B64_PREFIX) else text.encode("utf-8"))
        written += 1
    entry["apps"][str(dest)] = r["tenant_id"]
    v = r.get("version") or {}
    print(f"✓ Downloaded {r['name']} ({written} files) into {dest}")
    print(f"  Version: {v.get('label') or 'the latest'}{' from ' + v['at'] if v.get('at') else ''} — what Flinger last deployed.")
    if r.get("fqdn"):
        print(f"  Live at: https://{r['fqdn']}")
    if r.get("left_out"):
        print(f"  Not included (secrets never leave Flinger): {', '.join(r['left_out'])}. The app's keys are still set in Flinger; "
              "to run it on this computer, the person adds their own values to these files.")
    print(f"  Flinging this folder again updates {r['name']} at the same address.")
    return 0


def delete(api: str, entry: dict, wanted: str, confirm: str | None) -> int:
    """Delete an app for good. Asked twice: first it only says what would go (no --confirm); it goes only with --confirm and the
    app's own name, AFTER the person has said yes to that app by name."""
    app = find_app(api, wanted)
    where = f" at {app['fqdn']}" if app.get("fqdn") else ""
    if not confirm:
        print(f"⚠ This would DELETE {app['name']}{where} — it goes offline, and its database, files, saved versions and chat are "
              "removed. Nothing can bring it back. Its address is freed.\n"
              "Nothing was done. Ask the person, naming the app, and suggest --download first if they may want the code. If they say "
              f"yes, run: python scripts/fling.py --delete {app['tenant_id']} --confirm \"{app['name']}\"")
        return 3
    r = call(api, "POST", f"/v1/account/apps/{app['tenant_id']}/delete", body={"confirm": confirm}, timeout=180)
    for f in [f for f, t in entry["apps"].items() if t == app["tenant_id"]]:
        entry["apps"].pop(f)                              # flinging that folder again makes a new app, not an update of a gone one
    print(f"✓ Deleted {r.get('name') or app['name']}.")
    for s in r.get("steps") or []:
        print(f"  · {s}")
    if r.get("left"):
        print(f"  Still being removed (Flinger keeps trying): {', '.join(r['left'])}.")
    return 0


# ── output ─────────────────────────────────────────────────────────────────────────────────────────────

HOSTS = {"vercel": "Vercel", "railway": "Railway"}


def show_problems(problems: list | None) -> None:
    """What Flinger refused the app for: the file, the line and the change. The reply above is written for a person and
    leaves these out, which is how an AI once called a real refusal "a false positive" and handed over a zip."""
    items = [p for p in (problems or []) if isinstance(p, dict)]
    if not items:
        return
    print(f"\nFlinger found {len(items)} problem{'s' if len(items) != 1 else ''} in the app itself:")
    for i, p in enumerate(items, 1):
        where = f"{p.get('file', '?')}" + (f":{p['line']}" if p.get("line") else "")
        print(f"  {i}. {where} — {p.get('what') or p.get('kind') or 'a problem'}")
        if p.get("fix"):
            print(f"     Fix: {p['fix']}")
    print("This is in the APP, not a false alarm: make the change each Fix says, check it, and fling again (at most three "
          "times). Don't call it a false positive and don't hand over a zip instead until you have done that.")


def show(reply: str, fqdn: str | None, target: str | None, missing: list) -> None:
    print("\nFlinger says:\n  " + (reply or "").replace("\n", "\n  "))
    if missing:
        names = [m.get("name", m) if isinstance(m, dict) else m for m in missing]
        print(f"Still needs: {', '.join(map(str, names))} — added in the Flinger chat, never in code")


def ask_region(options: list, reply: str = "") -> int:
    """Flinger needs to know where the data lives. Show the options and stop - the person decides."""
    print("\n? Where should this app's data live? (Nothing has been deployed yet.)")
    for o in options:
        rid = o.get("id") or o.get("region")
        mark = "  (default)" if o.get("default") else ""
        print(f"   --region {rid:<5} {o.get('label', '')} - {o.get('detail', '')}{mark}")
    print("Ask the person - it can't be changed later without downtime - then run this again with --region.")
    return 3


def ask_always_on(reply: str) -> int:
    """The app would be always-on. Say why, and stop - the person decides (nothing was put online)."""
    print("\n? This would be an ALWAYS-ON app. (Nothing has been deployed yet.)\n")
    print("  " + (reply or "").replace("\n", "\n  "))
    print("\nTell the person why, in plain words, and ask - don't decide for them. If they say yes, run the same command "
          "again with --always-on added.\nIf they say no, change the app so it doesn't need to keep running (static pages plus functions "
          "under api/),\ncheck it, and fling again.")
    return 3


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("project", nargs="?")
    ap.add_argument("--api", default=api_base(),
                    help="the Flinger to deploy to (default: where this skill was installed from)")
    ap.add_argument("--name", help="app name (default: the folder name)")
    ap.add_argument("--new", action="store_true", help="a new app, even if this folder was flung before or Flinger offers an update")
    ap.add_argument("--update", action="store_true",
                    help="answer Flinger's \"update it, or a new app?\" question with: update the app it named")
    ap.add_argument("--wait", type=int, default=0, metavar="SECONDS", help="wait this long for the claim")
    ap.add_argument("--status", action="store_true", help="check on unclaimed flings and exit")
    ap.add_argument("--check", metavar="NAME", help="is the app of this name in the account live yet? (works with the key or a sign-in)")
    ap.add_argument("--account", action="store_true",
                    help="which account is this tool tied to, what does its plan allow, and how much is used?")
    ap.add_argument("--unlink", action="store_true",
                    help="stop using the account this tool is signed in to: the next fling is an unclaimed app with a claim link")
    ap.add_argument("--sign-in", dest="sign_in", action="store_true",
                    help="get a link for the person to sign this tool in to their account (or switch to another one)")
    ap.add_argument("--key", dest="flinger_key", metavar="KEY",
                    help="the person's FLINGER KEY (Flinger → Settings → Connected tools): this fling goes into their account and updates the app of that name")
    ap.add_argument("--download", metavar="APP",
                    help="put the latest version of this app (name, address or id) from the signed-in account into a folder, to keep building it")
    ap.add_argument("--into", metavar="FOLDER", help="with --download: the folder (default: ./<app-name>)")
    ap.add_argument("--overwrite", action="store_true",
                    help="with --download: replace files the folder already has (others are left alone). Only when the person says so")
    ap.add_argument("--delete", metavar="APP",
                    help="DELETE this app for good. Without --confirm it only says what would go; ask the person first")
    ap.add_argument("--confirm", metavar="NAME", help="with --delete: the app's exact name, once the person has said yes")
    ap.add_argument("--probe", action="store_true",
                    help="can this environment reach Flinger at all? Prints ONLINE or OFFLINE; exit 0 / 3")
    ap.add_argument("--doctor", action="store_true",
                    help="what went wrong with this folder's last deploy? Prints Flinger's diagnosis and the end of the log")
    ap.add_argument("--secret", action="append", metavar="NAME=VALUE",
                    help="a key the app needs, the CLIENT's own (e.g. GOOGLE_CLIENT_ID). Repeatable. Prefer --secrets-file or "
                         "--secret-env: a value typed here sits in shell history")
    ap.add_argument("--secret-env", action="append", metavar="NAME",
                    help="take this key's value from the environment variable of the same name (never printed)")
    ap.add_argument("--secrets-file", metavar="FILE", help="NAME=VALUE lines, one per key, kept OUTSIDE the app folder")
    ap.add_argument("--email", help="LOCAL Flinger only: deploy straight into this account, no claim")
    ap.add_argument("--built-with", dest="built_with", metavar="AI",
                    help="which AI you are (claude, chatgpt, gemini, deepseek, mistral…): shown to the app's owner only")
    ap.add_argument("--region", help="where the app's data lives (asked for if the Flinger offers a choice)")
    ap.add_argument("--always-on", action="store_true",
                    help="the person said yes, after hearing why: put it online as an always-on app")
    ap.add_argument("--skip-check", action="store_true", help="upload even if check.py reports errors")
    ap.add_argument("--live-timeout", type=int, default=300, metavar="SECONDS",
                    help="how long to wait for the host to finish building (0: don't wait)")
    a = ap.parse_args()
    api = a.api.rstrip("/")
    creds = load_creds()
    entry = entry_for(creds, api)
    global AGENT_KEY
    AGENT_KEY = entry.get("agent_key")

    if a.sign_in:
        return sign_in(api, entry, creds, a.wait or 110)
    if a.unlink:
        was = entry.get("email")
        if AGENT_KEY:
            try:
                call(api, "POST", "/v1/agent/unlink")
            except ApiError as e:
                if e.status != 401:         # 401: Flinger has forgotten the key, so there is nothing left to unlink
                    raise
        for k in ("token", "email"):
            entry.pop(k, None)
        entry["apps"] = {}                  # those belong to the account being left; the next fling makes a new app
        save_creds(creds)
        print((f"This tool no longer uses {masked(was)}." if was else "This tool is not using any account.")
              + " The next fling makes an unclaimed app with a claim link. Whoever opens it can tick \"sign in the tool that "
                "sent it\" to link a different account.")
        return 0
    if a.account:
        try:
            me = call(api, "GET", "/v1/agent/me") if AGENT_KEY else None
        except ApiError as e:
            print(f"Flinger doesn't know this tool's key any more ({e}). The next fling issues a new one.")
            return 1
        if me is None and entry.get("token"):
            # SIGNED IN WITHOUT A KEY: a session this computer kept from a claim (or --email), no agent key beside it. Flings
            # still go into that account, so say so rather than "not tied to an account" (28 Oct: Codex reported exactly that).
            try:
                who = call(api, "GET", "/me", token=entry["token"]).get("email") or entry.get("email")
            except ApiError:
                entry.pop("token", None)
                save_creds(creds)
                print("The sign-in this computer kept has expired. The next fling makes an unclaimed app with a claim link.")
                return 0
            print(f"Signed in as {masked(who)} (the sign-in kept on this computer). Every fling goes into that account.")
            print("To use a different one, run: python scripts/fling.py --sign-in. To use none, run: python scripts/fling.py --unlink")
        elif me is None:
            print("Not tied to an account yet — fling something and have the person claim it.")
        elif me["linked"]:
            print(f"Signed in as {masked(me['email'])} — {account_line(me)}.")
            print("Every fling goes into that account. To use a different one, run: python scripts/fling.py --sign-in "
                  "(it gives the person a link to approve). To use none, run: python scripts/fling.py --unlink")
        else:
            lim = me["limits"]
            print(f"Not tied to an account yet. Until an app is claimed (and \"sign in the tool that sent it\" is ticked) "
                  f"this tool may leave {lim['unclaimed_apps']} unclaimed apps up at once, {lim['unclaimed_per_day']} a day.")
        return 0
    if a.probe:
        if reachable(api):
            print(f"ONLINE: Flinger answers at {api}.")
            return 0
        print(offline_message(api, "no answer"), file=sys.stderr)
        return 3
    if a.download or a.delete:
        if not AGENT_KEY:
            print(NEEDS_SIGN_IN, file=sys.stderr)
            return 2
        try:
            code = download(api, entry, a.download, a.into, a.overwrite) if a.download else delete(api, entry, a.delete, a.confirm)
        except ApiError as e:
            print(f"✗ {e}" + (f"\n{NEEDS_SIGN_IN}" if e.status in (401, 403) else ""), file=sys.stderr)
            return 1
        save_creds(creds)
        return code
    if a.check:
        tid = next((t for f, t in entry["apps"].items() if Path(f).name == a.check), None)
        if not (entry.get("token") or entry.get("key") or a.flinger_key or os.environ.get("FLINGER_KEY")):
            print("Checking an app in an account needs the person's Flinger key (Settings → Connected tools) or a sign-in "
                  "(--sign-in). Ask for one.", file=sys.stderr)
            return 2
        key = a.flinger_key or os.environ.get("FLINGER_KEY")
        try:
            st = account_check(api, entry, a.check, tid, key)()
        except ApiError as e:
            print(f"✗ {e}", file=sys.stderr)
            return 1
        if not st.get("fqdn") and not st.get("failed") and st.get("live") is None:
            print(f"Flinger has no app or build called {a.check!r} in that account.")
            return 1
        announce(st, None, None, 0)
        return 1 if st.get("failed") else 0
    if a.status:
        if not entry["pending"]:
            print("Nothing waiting to be claimed.")
        poll_pending(api, entry)
        save_creds(creds)
        return 0
    secrets = parse_secrets(a.secret, a.secret_env, a.secrets_file)      # checked BEFORE anything is deployed
    if secrets and not a.project:
        folders = list(entry["pending"]) + [f for f in entry["apps"] if f not in entry["pending"]]
        if not folders:
            print("Nothing has been flung from here yet. Fling the app first, or give its folder.")
            return 2
        poll_pending(api, entry, only=folders[-1], quiet=True)
        ok = give_keys(api, entry, folders[-1], secrets, a.live_timeout)
        save_creds(creds)
        return 0 if ok else 1
    if a.doctor:
        folders = list(entry["pending"]) + [f for f in entry["apps"] if f not in entry["pending"]]
        folder = str(Path(a.project).resolve()) if a.project else (folders[-1] if folders else "")
        if not folder:
            print("Nothing has been flung from here yet, so there is nothing to diagnose.")
            return 2
        poll_pending(api, entry, only=folder, quiet=True)
        show_doctor(doctor_report(api, entry, folder))
        save_creds(creds)
        return 0
    if not a.project:
        ap.error("give the app's folder, or --status, or --doctor")

    root = Path(a.project).resolve()
    folder = str(root)
    if not root.is_dir():
        print(f"Not a folder: {root}", file=sys.stderr)
        return 2
    if not a.skip_check and not preflight(root):
        return 1

    # A claim may have happened since last time — pick up its session before deciding how to deploy.
    poll_pending(api, entry, only=folder, quiet=True)
    if a.email and entry.get("email") != a.email.strip().lower():
        entry["token"], entry["email"] = dev_sign_in(api, a.email.strip().lower()), a.email.strip().lower()

    files, n_too_big = read_files(root)
    if not files:
        print("Nothing to upload.", file=sys.stderr)
        return 2
    name = a.name or root.name

    if not entry.get("token"):
        refresh_session(api, entry, creds)      # a linked agent is signed in by its key; nothing to claim again
    given = a.flinger_key or os.environ.get("FLINGER_KEY")
    # THE KEY IS KEPT (7 Nov): once the person has pasted it, later flings on this computer use it without asking again —
    # unless the tool is signed in, which is the better way and goes first.
    key = given or (None if entry.get("token") else entry.get("key"))
    if key:
        # THE ACCOUNT KEY (6 Nov): made by the owner. This fling goes into their account and updates the app of that name.
        try:
            r = call(api, "POST", "/v1/fling", {"files": files, "name": name, "flinger_key": key,
                                                **({"always_on": True} if a.always_on else {}),
                                                **({"new": True} if a.new else {}),
                                                **({"built_with": who} if (who := built_with(a.built_with)) else {})}, timeout=600)
        except ApiError as e:
            if e.status != 401:
                raise
            if entry.pop("key", None):
                save_creds(creds)
            print(f"✗ {e}", file=sys.stderr)
            return 1
        if given and entry.get("key") != given:
            entry["key"] = given
            save_creds(creds)
        if r.get("action") == "need_always_on_choice":
            return ask_always_on(r.get("reply", ""))
        show(r.get("reply", ""), r.get("fqdn"), r.get("deploy_target"), r.get("missing_secrets") or [])
        if r.get("ok") and a.live_timeout > 0:
            # DON'T STOP AT "ACCEPTED" (8 Nov): the account answers "is it live?" by name, so wait for the host and give the
            # address — and if the wait runs out, say how to ask again later rather than that nothing can be looked up.
            done = wait_live(account_check(api, entry, name, key=key), a.live_timeout)
            announce(done, r.get("fqdn"), r.get("deploy_target"), a.live_timeout)
            if not done.get("live") and not done.get("failed"):
                print(f"Ask again any time: python scripts/fling.py --check {name}")
            return 1 if done.get("failed") else 0
        return 0 if r.get("ok") else 1

    plan_full = False
    if entry.get("token"):
        # SIGNED IN: deploy into the account; the same folder updates the same app.
        body = {"message": "put this live", "files": files, "name": name}
        if a.region:
            body["region"] = a.region
        if a.always_on:
            body["always_on_ok"] = True
        if a.new:
            body["force_new"] = True                      # without this the server asks again, however often it is run
        elif a.update and entry.get("asked", {}).get(folder):
            body["update_tenant_id"] = entry["asked"][folder]
        elif folder in entry["apps"]:
            body["update_tenant_id"] = entry["apps"][folder]
        print(f"Flinging {len(files)} files to {api} as {masked(entry.get('email'))}…")
        try:
            r = call(api, "POST", "/chat", body, entry["token"], timeout=600)
        except ApiError as e:
            if e.status != 401:
                raise
            entry.pop("token", None)
            if not refresh_session(api, entry, creds):
                save_creds(creds)
                print("This tool isn't signed in to Flinger any more (its sign-in ran out, or it was signed out in Settings → Connected tools). "
                      "To sign it back in, run `python scripts/fling.py --sign-in` and give the person the link to approve. "
                      "Or run this again to fling an unclaimed app with a claim link.")
                return 1
            r = call(api, "POST", "/chat", body, entry["token"], timeout=600)
        # THE ACCOUNT'S PLAN IS FULL (17 Nov, YK): don't stop. The account has no room, so this goes up as an UNCLAIMED app (below), and the
        # claim link is where the person sees their plan options and claims it. Nothing was created by the refused turn.
        # …except for an always-on app with no room: an unclaimed copy is on Free, which includes none, so show Flinger's words.
        plan_full = r.get("action") == "quota" and not (r.get("data") or {}).get("always_on")
        if plan_full:
            print("\nℹ This account's plan is full, so Flinger didn't add it there. Putting it up as an unclaimed app instead — the claim "
                  "link below lets the person pick a plan (or free some room) and claim it.")
        if not plan_full:
            data = r.get("data") or {}
            if r.get("action") == "need_region_choice":
                return ask_region(data.get("regions") or [])
            if r.get("action") == "need_always_on_choice":
                return ask_always_on(r.get("reply", ""))
            if r.get("action") == "need_update_choice":
                # THE OWNER'S QUESTION (7 Nov, staging: Codex got "Update it in place, or create a new app?" and stopped). Never decided
                # for them: remember which app was offered, and say how each answer is given.
                entry.setdefault("asked", {})[folder] = data.get("tenant_id") or ""
                save_creds(creds)
                print(r.get("reply", ""))
                print("\nNothing was changed. Ask the person which they mean — don't pick for them — then run this again with:\n"
                      f"  --update   to update {data.get('name') or 'that app'} at the same address\n"
                      "  --new      to put it up as a separate new app")
                return 1
            res = data.get("result") if isinstance(data.get("result"), dict) else {}
            parts = data.get("parts") if isinstance(data.get("parts"), list) else []
            first = parts[0] if parts else {}
            tenant_id = data.get("tenant_id") or first.get("tenant_id")
            if tenant_id:
                entry["apps"][folder] = tenant_id
            save_creds(creds)
            fqdn = data.get("fqdn") or res.get("primary_fqdn") or first.get("fqdn")
            show(r.get("reply", ""), fqdn, data.get("deploy_target"), data.get("missing_secrets") or [])
            show_problems(data.get("problems"))
            if entry.get("email"):
                print(f"\nIt is in the account of {masked(entry['email'])}.")
            if data.get("queued") and data.get("deploy_id"):
                # QUEUED IS NOT FAILED. Flinger hands the build to a worker and answers at once with a job; there is no
                # "ok" yet. Follow the job to its end, then carry on to the same "is it live?" check as any deploy.
                outcome = follow_deploy(api, data["deploy_id"], entry["token"], a.live_timeout or 300)
                if outcome.get("tenant_id"):
                    tenant_id = outcome["tenant_id"]
                    entry["apps"][folder] = tenant_id
                    save_creds(creds)
                fqdn = outcome.get("fqdn") or fqdn
                ok = outcome["state"] == "done"
                if outcome["state"] == "waiting":
                    # NOT "the worker hasn't started it" (6 Nov, staging: two builds had finished while this said they were
                    # stuck and the app unchanged). The progress stream going quiet proves nothing about the build. For an
                    # app we know, ask the host itself below; for a new one, say only what is known.
                    if tenant_id:
                        print(f"\n… No word from the build after {a.live_timeout or 300}s — asking whether the app is up.")
                        ok = True
                    else:
                        print(f"\n… No word from the build after {a.live_timeout or 300}s. It may still be building, or "
                              f"it may be done: run --account in a minute, or open the app's address, before flinging again "
                              f"(deploy {data['deploy_id']}). Don't say it failed or that the app is unchanged — that isn't known.")
                        return 1
                if outcome["state"] == "failed":
                    print(f"\n✗ The build didn't succeed: {outcome.get('why') or 'see the reason above'}")
                    show_doctor(doctor_report(api, entry, folder, tenant_id))
                    return 1
            else:
                ok = data.get("ok", res.get("ok"))
            if not ok:
                print("\n✗ It didn't go live — the reason is above. Fix it (or the host account), then fling again.")
                return 1
            if tenant_id and a.live_timeout > 0:
                def check():
                    st = call(api, "GET", f"/apps/{tenant_id}/deploy-status", token=entry["token"])
                    return {"live": st.get("ready"), "failed": st.get("failed"), "fqdn": st.get("fqdn"),
                            "why": st.get("detail") or st.get("message")}
                ok = announce(wait_live(check, a.live_timeout), fqdn, data.get("deploy_target"),
                              a.live_timeout) and ok
                if ok:
                    say_address(fqdn)
                    warn_if_database_incomplete(api, entry, folder, tenant_id)
                else:
                    show_doctor(doctor_report(api, entry, folder, tenant_id))
            if ok and secrets:
                ok = give_keys(api, entry, folder, secrets, a.live_timeout)
            if ok:
                next_steps(name, fqdn, claimed=True)
            return 0 if ok and not n_too_big else 1

    # A CHANGE TO AN APP THIS FOLDER ALREADY MADE (7 Nov): the same folder was flung before, and this tool is not signed in to the
    # account that holds it. A second unclaimed copy would be a different app at a different address with a fresh one-hour
    # countdown — never what a person editing their app wants. So nothing is uploaded: the person signs in OR pastes their key
    # (either), and it is kept. `--new` is the way to say "no, a separate app".
    if not a.new and not plan_full and (folder in entry["pending"] or folder in entry["apps"]):
        before = (entry["pending"].get(folder) or {}).get("fqdn")
        print(f"This folder was flung before{f' ({before})' if before else ''}, so this looks like a CHANGE to that app, and this tool "
              "isn't signed in to the account that owns it. Nothing was uploaded.\n\n"
              "Ask the person which they prefer — they need only ONE of these:\n"
              "  A. Sign in: run `python scripts/fling.py --sign-in`. It prints a link; they open it and approve. The app then updates "
              "at the same address, and this computer stays signed in.\n"
              "  B. Use a Flinger key: they open Flinger → Settings → Connected tools → \"Make a key\", copy it and paste it here. "
              f"Then run `python scripts/fling.py {folder} --key <the key>` (never print it back). It is saved on this computer, "
              "so they won't be asked again.\n\n"
              "If this is NOT a change but a separate app, say so and run it again with `--new` (it gets a new unclaimed link).")
        return 1

    # NOT SIGNED IN: fling anonymously and hand back a claim link.
    print(f"Flinging {len(files)} files to {api} (no account needed)…")
    try:
        r = call(api, "POST", "/v1/fling", {"files": files, "name": name, **({"region": a.region} if a.region else {}),
                                       **({"always_on": True} if a.always_on else {}),
                                       **({"new": True} if a.new else {}),
                                       **({"built_with": who} if (who := built_with(a.built_with)) else {})},
                 timeout=600)
    except ApiError as e:
        if e.status != 429:
            raise
        # A ceiling on unclaimed apps (per tool and per network): say what it asks, don't retry in a loop.
        print(f"✗ {e}", file=sys.stderr)
        z = zip_for_upload(root)
        print(f"\nThis tool has reached its limit of unclaimed apps, so the app is NOT online yet. Instead it is packed as a zip:\n"
              f"  {z}\n"
              f"Tell the person: open https://go.flinger.ai, choose \"Upload a .zip or file\", pick that zip. No account is "
              f"needed to start. Signing in to claim it keeps it, and an account has no unclaimed limit. Don't fling again "
              f"in a loop.\n\n"
              f"NEXT STEP — so the next change doesn't need a zip: they can run `python scripts/fling.py --sign-in` (a link to open "
              f"and approve), or open Flinger → Settings → Connected tools → \"Make a key\" and paste the key here; then "
              f"`python scripts/fling.py {folder} --key <the key>` puts it online in their account with no limit. Offer both; they "
              f"need only one.")
        return 1
    adopt_agent(entry, creds, r)
    if r.get("needs_region"):
        return ask_region(r["needs_region"])
    if r.get("action") == "need_always_on_choice":
        return ask_always_on(r.get("reply", ""))
    if r.get("claimed"):
        # THE TOOL IS TIED TO AN ACCOUNT: this went straight into it, under its plan. Nothing to claim.
        show(r.get("reply", ""), r.get("fqdn"), r.get("deploy_target"), r.get("missing_secrets") or [])
        show_problems(r.get("problems"))
        if r.get("account"):
            print(f"\n{account_line(r['account'])}.")
        if not r.get("ok"):
            print("\n✗ It didn't go live — the reason is above.")
            return 1
        if r.get("tenant_id"):
            entry["apps"][folder] = r["tenant_id"]
            save_creds(creds)
        say_address(r.get("fqdn"))
        next_steps(name, r.get("fqdn"), claimed=True)
        return 0
    if not r.get("ok"):
        # It didn't go live. No address, no claim link: there is nothing to open or to keep.
        show(r.get("reply", ""), None, None, [])
        show_problems(r.get("problems"))
        print("\n✗ It didn't go live — the reason is above. Fix it (or the host account), then fling again.")
        return 1
    entry["pending"][folder] = {k: r[k] for k in ("claim_id", "poll_secret", "claim_url", "expires_at")}
    entry["pending"][folder]["fqdn"] = r.get("fqdn")
    entry["pending"][folder]["ai_waiting"] = r.get("ai_waiting_for_claim") or []
    save_creds(creds)
    show(r.get("reply", ""), r.get("fqdn"), r.get("deploy_target"), r.get("missing_secrets") or [])
    if r.get("plan_note"):
        # THE ACCOUNT'S PLAN IS FULL (17 Nov): it didn't stop — this is an unclaimed app, and the claim link is where the person moves up
        # their plan (or frees room) and claims it. Say that plainly; don't report a refusal, and don't build a smaller app to fit.
        print(f"\nℹ {r['plan_note']}")
    if r.get("ai_note"):
        # Flinger's free AI is for apps in an account. Say so NOW, so nobody opens the app and finds its AI broken unannounced.
        print(f"\n⚠ {r['ai_note']}")
    ok = bool(r.get("ok"))
    if ok and a.live_timeout > 0:
        p = entry["pending"][folder]

        def check():
            st = call(api, "GET", f"/v1/fling/{p['claim_id']}", headers={"x-poll-secret": p["poll_secret"]})
            if st.get("access_token"):            # claimed while we waited — keep the session it hands over
                entry["token"], entry["email"] = st["access_token"], st.get("email")
                save_creds(creds)
            return {"live": st.get("live"), "failed": st.get("failed"), "fqdn": st.get("fqdn"),
                    "runs_on": st.get("runs_on"), "why": st.get("why")}
        ok = announce(wait_live(check, a.live_timeout), r.get("fqdn"), r.get("deploy_target"), a.live_timeout)
        if ok:
            say_address(r.get("fqdn"))
            warn_if_database_incomplete(api, entry, folder)
        else:
            show_doctor(doctor_report(api, entry, folder))
    print(f"\nClaim it:    {r['claim_url']}")
    print("             Open this, sign in, and the app moves into your account with its chat.\n"
          "             Unclaimed, it's taken down in 1 hour.")
    if ok and secrets:
        ok = give_keys(api, entry, folder, secrets, a.live_timeout)
    if ok:
        next_steps(name, r.get("fqdn"), claimed=False)

    if a.wait > 0:
        print(f"\nWaiting up to {a.wait}s for the claim…", flush=True)
        deadline = time.time() + a.wait
        while time.time() < deadline and folder in entry["pending"]:
            time.sleep(5)
            poll_pending(api, entry, only=folder, quiet=True)
        save_creds(creds)
        if folder in entry["pending"]:
            print("Not claimed yet — that's fine. Run with --status later to check.")
        else:
            print("Claimed." + (" Next fling of this folder updates it." if entry.get("token") else ""))
    return 0 if ok and not n_too_big else 1


if __name__ == "__main__":
    sys.exit(main())
