#!/usr/bin/env python3
"""Print the deploy rules of the Flinger this skill deploys to — the contract, fetched live.

    python scripts/contract.py              # the deploy rules
    python scripts/contract.py --questions  # what to ask the person first (step 1)
    python scripts/contract.py --regions    # where their data can live (before step 6)

Same Flinger as fling.py (see sync.api_base), so the rules always match what the app will be deployed
against: staging can run newer rules than production. Offline, prints the bundled reference/contract.md
and says so in its first line.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sync import api_base  # noqa: E402

BUNDLED = Path(__file__).resolve().parent.parent / "reference" / "contract.md"


def agent_headers(api: str) -> dict:
    """This tool's standing key, if fling.py has been given one: Flinger then adds which account the tool flings into."""
    try:
        path = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config")) / "flinger" / "credentials.json"
        key = json.loads(path.read_text()).get(api, {}).get("agent_key")
    except (OSError, ValueError, AttributeError):
        key = None
    return {"x-flinger-agent": key} if key else {}


def fetch_json(api: str) -> dict:
    req = urllib.request.Request(f"{api}/v1/capabilities", headers={"user-agent": "flinger-skill"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


def show_questions(doc: dict) -> None:
    intake = doc.get("intake") or {}
    print(intake.get("style", ""))
    for i, q in enumerate(intake.get("questions", []), 1):
        print(f"{i}. {q['ask']}   [{q.get('gives', '')}]")


def show_regions(doc: dict) -> None:
    reg = doc.get("regions") or {}
    options = reg.get("options") or []
    if len(options) < 2:
        print("Only one place to put data here - don't ask. Fling without --region.")
        return
    print(reg.get("ask", "Where should this app's data live?"))
    for o in options:
        print(f"- {o['id']}: {o['label']} - {o['detail']}" + ("  (default)" if o.get("default") else ""))


def main() -> int:
    api = api_base()
    if "--questions" in sys.argv or "--regions" in sys.argv:
        try:
            doc = fetch_json(api)
        except Exception as e:  # noqa: BLE001 - the skill carries a fallback for both
            print(f"(Couldn't reach {api}: {e.__class__.__name__}.) Use the fallback in SKILL.md.")
            return 0
        (show_questions if "--questions" in sys.argv else show_regions)(doc)
        return 0
    try:
        req = urllib.request.Request(f"{api}/v1/capabilities?format=text",
                                     headers={"user-agent": "flinger-skill", **agent_headers(api)})
        with urllib.request.urlopen(req, timeout=15) as r:
            doc = json.load(r)
        print(doc["text"])
        print(f"\nContract: {doc['contract_version']} (live from {api})")
    except Exception as e:  # noqa: BLE001 — any failure means "use the bundled copy"
        print(f"(Couldn't reach {api}: {e.__class__.__name__}. These are the BUNDLED rules and may be out of date.)\n")
        print(BUNDLED.read_text())
    return 0


if __name__ == "__main__":
    sys.exit(main())
