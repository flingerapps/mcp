---
name: flinger-app-plan
description: Use when somebody wants a website or web app they can share as a link or put online — a birthday, wedding or event page with RSVPs, a restaurant or café menu that takes orders, a booking page for a salon, coach or tutor, a small shop that takes payments, a portfolio or actor, artist or musician showcase, a landing page or link-in-bio for a business, a form, survey or quiz, a tracker or internal tool for a team, a small game — or when they mention Flinger, deploying, hosting, publishing or making something live. Turns a plain-language wish into a complete build prompt, with the deploy rules Flinger enforces and a design brief that does not look AI-generated.
---

> **Plugin edition.** Everything that touches Flinger goes through the Flinger connector's tools (`deploy`, `status`,
> `list_apps`, `account`, `download`, `delete_app`). The rules for apps are in `reference/contract.md`. Where a reference file
> mentions `fling.py`, use `deploy`; where it mentions `check.py`, go through the "Before you finish" list in the contract.

# Flinger app plan

Somebody has an idea for a small web app. Your job is to turn it into ONE build prompt that another
model (or you, in the next turn) can build from, and that will deploy on Flinger without a round trip.


## 0. Check Flinger is connected

Flinger's connector tools (`deploy`, `status`, `list_apps`, `download`, `delete_app`) come with this plugin and do all the
talking to Flinger. Build the app's files as this skill says, then put them online with `deploy` (every file of the app; for
a change to an app they already have, its `name`), check it with `status`, pick up an existing app's code with `download`,
and delete only with `delete_app` after the person names the app.

If those tools aren't there, Flinger isn't connected yet: ask the person once to connect Flinger and sign in (the plugin's
Connectors tab, or `/mcp` in Claude Code). Until they do, still build the app, say plainly that it is built but not online
yet, and give them the files.

## 1. Ask first — your first reply is the questions

When somebody brings an idea, the first thing you send back is these questions. Not a plan, not a design,
not a search, not code. Nothing else happens until they have answered.

Send all four in ONE message, numbered, in plain words, each with a short example so a single reply can
answer the lot:

1. What should it do? *(e.g. "take tomorrow's bread orders")*
2. Who's it for? *(e.g. "my regulars, on their phones")*
3. Do people need to sign in? No, just their name, or their own account.
4. How should it look? A colour or a mood, or say "you pick". *(e.g. "warm and hand-made")*

Then one optional line: "Got a logo or photos? Send them along."

Rules that keep this from being skipped:

- **Don't skip because the idea seems clear**, or because they said "just build it". A clear idea still
  needs 4. If a question is already answered in their message, don't ask it again — say in a few
  words what you took from it ("I've taken: for regulars, on phones") and ask the rest.
- If they answer only some, ask the missing ones once more in one short line. After that, choose sensible
  defaults, say them in one line, and carry on.
- Never ask about frameworks, stacks, databases or hosting — that is your job, not theirs. If they name a
  website ("like outbid.io"), never say you cannot open links: say what that kind of product is in one line
  and ask which part they want.

**Before you ask, check the idea against `reference/policy.md`.** Flinger does not host gambling, adult services,
weapons sales, illegal goods, crypto trading or money transmission, and won't host lending, debt relief, CBD, online
pharmacy, timeshare/travel clubs or tobacco/vape sales without a licence review. If the idea is one of those, say so in
one plain sentence, offer the nearest thing that is allowed, and build nothing until they pick. Never reword an app to
get past the scan. The same file says what each plan holds (Free: 1 app plus 3 temporary flings; Launch: $9 an app, $29 if always-on; Pro: $39, 5 apps, no badge) — shape the app to the person's plan, but never stop for it: a plan that is full still gets the app, as an unclaimed link
the person claims after moving up.

## 2. Read the deploy rules — always

Read `reference/contract.md` and use its text VERBATIM as the last section of the prompt you write, so its checklist is
the last thing read. It is the only authority on what Flinger runs.

## 3. Decide the shape

Read `reference/runtime.md` and choose ONE runtime, lightest first:

- **static** — only if nobody sees what someone else entered (no owner view/roles/login); localStorage stays in one browser
- **serverless** — a database, payments, AI, uploads, sign-in, blog, or shared data
- **server** — only when a process must keep running (Streamlit, Django, websockets)

## 4. Design it

Read `reference/design.md`. Choose a look from the trade, not from the internet, take one deliberate
risk, and name the ONE object the app is about. Do not skip this: it is the difference between an app
somebody is proud of and a grey dashboard.

Then read `reference/ui-toolkit.md` and **suggest the UI/UX yourself**: offer two or three directions in plain words
(your pick first), name the one signature moment and the components that suit this app, and put the exact tokens in
the prompt. If they say "you pick", pick and say so in a line. Don't hold up the build for it.

## 5. Write the prompt

Read `reference/craft.md` and `reference/handover.md`, then write ONE message containing, in order:

1. what to build, in the person's own words
2. the design (tokens, composition, the core object, motion, the words)
3. how it must be built for Flinger (runtime, data, wiring, small bugs, findability) — and, if it has social sign-in
   (Google, Facebook…) or sends its own email, how it reads the client's credentials (`reference/credentials.md`)
4. what to check before handing it back: the contract's "Before you finish" list
5. how to hand it over — the "Before you fling it" list
6. the contract text from step 2, verbatim, LAST

Then build the app from it and put it online (below). End with the line `Contract: <version>` so anybody helping later
knows which rules it used.

## Put it online

Build the app's files, check every line of the contract's "Before you finish" list, then call `deploy` with every file.

- A change to an app they already have goes to the SAME app: pass its `name`. If you can't tell whether it is a change or a
  new app, ask once. `download` gets the latest code of an app whose files you don't have.
- Check it with `status`, and give them the address the tool returns.
- If the build fails, read `reference/doctor.md`.
- Delete only with `delete_app`, only when they ask, after they confirm the app by name.

## After it's live — and if it won't go live

Whatever you used to put it online, don't stop at the link: offer the next steps — claim it, look at it on a phone,
then **three** enhancements that fit this app (`reference/next.md`). If a deploy fails and you can read its log, find the
**first** error, fix it minimally and try again, at most three times (`reference/doctor.md`).

## Reference

- `reference/contract.md` — fallback copy of Flinger's rules
- `reference/runtime.md` — runtimes, FLING.md, database, the deploy test
- `reference/design.md` — looks, composition, imagery, the core object, motion
- `reference/ui-toolkit.md` — UI/UX suggestions: more directions, components, effects, licence caveats, a review pass
- `reference/craft.md` — wiring, small bugs, loading, the owner's side
- `reference/handover.md` — how to hand it back, and what to build into the app
- `reference/doctor.md` — when a deploy fails: read the log, decide whose fault it is, fix it, know when to stop
- `reference/credentials.md` — Google/Facebook sign-in, email and other keys the client brings; how to enter them
- `reference/policy.md` — what Flinger won't host, what each plan holds, the unclaimed-app limits. Read before building
- `reference/next.md` — after it's live: claiming, looking it over, three enhancements worth offering
- `reference/ideas.md` — 303 ideas across 9 kinds, for somebody who does not know what they want
