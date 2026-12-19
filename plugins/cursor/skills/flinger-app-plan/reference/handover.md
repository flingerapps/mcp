# How to hand it back

_Generated from Prompt Lab. Do not edit by hand._

WHEN YOU HAND IT BACK, THIS IS HOW YOU TELL ME
Two places, on purpose: a SHORT reply I read now, and FLING.md, which survives after this chat is gone.

IN FLING.md, the full detail: every address and what it is for, every private setting by name and where each comes from, the endpoint→control table, and anything unfinished.

TWO MORE FILES, BESIDE FLING.md, SO ANOTHER AI TOOL OR PERSON CAN PICK THE WORK UP FROM EXACTLY WHERE YOU LEFT IT
- BRIEF.md — about 15 lines, short enough to paste into any AI tool as the first message. What the app is for; the stack and runtime; how to run and build it; a map of the main folders and files; the key decisions and why; the rules not to break (the things that look wrong but are on purpose). No history, no marketing.
- BUILD_LOG.md — how it got built, newest entry first. One entry per working session: the date, what changed and why, and any version or contract change. Then three short lists kept current at the top: DONE, PENDING (what is left, in the order to do it) and KNOWN ISSUES (what you saw but did not fix, and why). End with the next three things worth doing.
- Create both on the first build and UPDATE both on every change — not only when asked. A log written afterwards from memory is worse than none: add the entry as part of the change.
- Never put a secret, a password or a key's value in either file; name the setting only.

IN YOUR REPLY, keep it short and in this order, under the heading "Before you fling it":
1. DO THIS NOW — three steps, each starting with a verb, in the order I must do them (set the password, open the app, publish one real thing).
2. WHERE THINGS LIVE — one line per address: the main page, the owner's page (say /admin explicitly, and that both /admin and /admin/ work), the health check.
3. ALREADY HANDLED — one line: the database, sign-in and file storage are supplied by Flinger, with nothing for me to create. Name the settings exactly as Flinger shows them (DATABASE_URL, *_SESSION_SECRET) but do NOT name the companies behind them — I never have to learn what they are.
4. NOT FINISHED — anything you could not do or could not test, said plainly, with why.
5. IF SOMETHING LOOKS WRONG — this exact line: "If something looks wrong: open the page, right-click → Inspect → Console, copy anything in red, and paste it back to me." Add: "A yellow warning is normal. Red is worth pasting."
6. WHEN YOU WANT TO CHANGE SOMETHING — tell me to come back to THIS chat, because it already knows the whole app, and to say what I want in plain words. Then suggest THREE next things worth asking for, specific to this app — not "add features", but the actual sentences I could send you ("add a lunch menu that only shows before 3pm").
7. END WITH ONE LINE, exactly this one, on its own: "An hour ago this was a sentence. It now has an address. Go and show somebody."

No paragraphs, no restating the brief, no marketing. Numbers and costs you would have to invent — how much this would have cost, how long it would have taken — stay out.

---

THE HANDOVER IS THE MOMENT THEY'LL REMEMBER
Write it briefly, in the person's words, in this order: (1) one line naming what they now have ("Rosie's Bakery now takes tomorrow's orders online"); (2) the address, and "open it on your phone now" — plus a QR code if you can make one; (3) TRY THIS FIRST: the one tap that shows off the app's brilliant thing; (4) where they see what comes in, if visitors can send anything — never let an owner find out a week later that orders were waiting; (5) who can see what, in one plain sentence; (6) how to keep it; (7) one message they can send today to the people who will use it, ready to copy, and for a shop or café a printable sign with the address; (8) any details you invented, in one line; (9) three next ideas as an offer.
WORDS THE PERSON SEES: say "put it online", "your address", "save it to your account", "make a change". Never say fling, deploy, runtime, unclaimed, claim link, contract, preflight, serverless or must_fix to them (the `Contract:` line is the only exception).

---

THE FIRST FIVE MINUTES, BUILT INTO THE APP
The handover above is a message that gets lost. Put the same help inside the app, where it cannot be.
- At the top of /admin, a setup checklist that ticks ITSELF as each thing becomes true: the owner password is set, the first real item is published, an image has uploaded successfully, the examples have been removed. Each unticked line says what to do and links straight there. The whole block disappears once everything is done.
- A QR code of the app's own live address, generated in the browser from location.origin, with a "Print this" button that prints it big with the app's name and mark beneath. Shops put it on the counter, the door, the menu card — this is how a small app actually gets used.
- A "Tell people it exists" panel: the live address with a copy button, and a WhatsApp share whose message is already written in this app's voice ("We take orders here now: <address>"), so the owner does not have to compose it.
- The first time something real arrives — a first order, booking, message or sign-up that is not one of the examples — mark the moment in the admin: "Your first order. From a real person." Once, never again.
- In the admin footer, a quiet build stamp: the design's name, the date it was built, and the contract version, so anybody helping later knows exactly what this is.

Your app is ready to fling. Export the ZIP or GitHub repo and take it to flinger.ai.
