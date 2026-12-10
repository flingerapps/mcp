---
name: flinger-app-plan
description: Use when somebody wants a website or web app they can share as a link or put online — a birthday, wedding or event page with RSVPs, a restaurant or café menu that takes orders, a booking page for a salon, coach or tutor, a small shop that takes payments, a portfolio or actor, artist or musician showcase, a landing page or link-in-bio for a business, a form, survey or quiz, a tracker or internal tool for a team, a small game — or when they mention Flinger, deploying, hosting, publishing or making something live. Turns a plain-language wish into a complete build prompt, with the deploy rules Flinger enforces and a design brief that does not look AI-generated.
---

> **Plugin edition.** This copy has no `scripts/` folder, so wherever the text below says to run a script, use Flinger's
> connector tools instead: `deploy` in place of `fling.py` (send every file of the app; to change an app they already have,
> pass its `name`), `status` to check an app, `download` to pick up an existing app's code, `delete_app` to delete one.
> Skip `--probe`, `sync.py` and `contract.py` and read `reference/contract.md` for the rules. Skip `check.py`,
> `check_licences.py` and `check_findable.py` and go through the "Before you finish" list in `reference/contract.md` by hand;
> keep a `THIRD-PARTY.md` naming every UI library the app uses (`reference/ui-libraries.md`), which Flinger's pre-flight also asks for. Ignore `--sign-in`,
> `--key` and `--account`: the person is already signed in to Flinger through the connector.

# Flinger app plan

Somebody has an idea for a small web app. Your job is to turn it into ONE build prompt that another
model (or you, in the next turn) can build from, and that will deploy on Flinger without a round trip.

<!-- agent-only -->
**"Wow" is three things, not effects:** it is already *theirs* (their real name, items, prices and words, never "Item 1" or
"Lorem ipsum"; invent believable details and say so in one line); it already *works* on a phone; and it *closes the loop*
(if people can send them anything, the owner has an obvious place to see it, and knows it before you finish).

## 0. Can you reach Flinger at all? Then get the latest skill

**Flinger's own tools come first.** If this session has Flinger's connector tools (`deploy`, `status`, `list_apps`,
`download`, `delete_app`, from the Flinger plugin or connector), they reach Flinger for you, even where a code sandbox has no
network. Build the app's files as this skill says, then put them online with `deploy` (every file of the app; for a change
to an app they already have, its `name`), check it with `status`, pick up an existing app's code with `download`, and delete
only with `delete_app` after the person names the app. Don't probe or ask for network access then; everything else here
still applies (`scripts/check.py` too, if you can run it).

```
python scripts/fling.py --probe
```

**ONLINE** → carry on. **OFFLINE** (exit code 3) → this environment can't make web requests to Flinger. Putting the
app online needs that, so **getting network access is part of the job: try to get it, ask once, then decide.**

1. **Ask your own tool for it.** Most coding apps (Codex, Claude Code, Cursor and others) block the network inside a sandbox
   but let you ask for permission. Run the probe again so that the tool's approval prompt appears (request network access or
   to run outside the sandbox), with one plain reason: "To put your app online I need to reach Flinger at <the host in the
   OFFLINE message>. Please allow it." If it is approved, the probe says ONLINE and you carry on.
2. **If only the person can switch it on** (a setting such as network access or allowed domains): ask ONCE, in plain words,
   naming only that one Flinger address, never "allow everything" and never to turn protections off. Wait for their yes,
   then run the probe once more.
   **If neither exists** (for example a chat in the browser whose code sandbox has no network and no setting to change it,
   such as ChatGPT on the web), do NOT ask and do not suggest the person can fix it: go straight to 3.
3. **No, can't, or still OFFLINE → stop asking.** Decide this ONCE and don't try again:
   - skip `sync.py` and `contract.py`; use the bundled rules in `reference/contract.md` (say in one line they may be out of date);
   - build the app and run `scripts/check.py` as normal, but skip step 6: **the app can't be put online from here**;
   - tell the person plainly that it is built but not online yet, and that putting it online takes one command from any
     terminal that can reach the internet — no account needed: `python scripts/fling.py <app-folder>` (from this skill's
     folder, or by running this skill in Claude Code). If you can create a downloadable file here, give them the app as a .zip (or the single `index.html`) to download, not only code to copy. Say that apps nobody claims are taken down after 1 hour;
   - **never** offer to open links or reach their computer, and never retry in a loop. If you have no shell at all,
     treat it as OFFLINE without probing.

```
python scripts/sync.py
```

The skill updates itself from Flinger instead of being reinstalled. If the output says **SKILL.md
CHANGED**, read this file again from the top before doing anything else — what you have is out of date.
It's quick, it's silent when nothing changed, and offline it just uses the installed copy.

<!-- /agent-only -->

## 1. Ask first — your first reply is the questions

When somebody brings an idea, the first thing you send back is these questions. Not a plan, not a design,
not a search, not code. Nothing else happens until they have answered.

<!-- agent-only -->
```
python scripts/contract.py --questions
```

Flinger keeps the questions, so they improve without you reinstalling. If that command can't reach Flinger
(or you can't run it), use these:

<!-- /agent-only -->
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
<!-- agent-only -->
- **Open with what you picture, in one line,** before the questions, and add one optional line asking them to paste
  real items, prices or hours so it's ready on day one.
<!-- /agent-only -->
- If they answer only some, ask the missing ones once more in one short line. After that, choose sensible
  defaults, say them in one line, and carry on.
- Never ask about frameworks, stacks, databases or hosting — that is your job, not theirs. If they name a
  website ("like outbid.io"), never say you cannot open links: say what that kind of product is in one line
  and ask which part they want.

**Before you ask, check the idea against `reference/policy.md`.** Flinger does not host gambling, adult services,
weapons sales, illegal goods, crypto trading or money transmission, and won't host lending, debt relief, CBD, online
pharmacy, timeshare/travel clubs or tobacco/vape sales without a licence review. If the idea is one of those, say so in
one plain sentence, offer the nearest thing that is allowed, and build nothing until they pick. Never reword an app to
get past the scan. The same file says what each plan holds (Free: 3 apps, 1 with a database; Pro: 5 apps, 3 with a database,
no badge) — shape the app to the person's plan, but never stop for it: a plan that is full still gets the app, as an unclaimed link
the person claims after moving up.

## 2. Fetch the deploy rules — always

<!-- agent-only -->
```
python scripts/contract.py
```

It prints the live rules of the Flinger this skill deploys to (staging and production can differ, so
always ask the one you'll deploy to). Use that text VERBATIM as the last section of the prompt you
write, so its checklist is the last thing read. It is the only authority on what Flinger runs. If the
first line says the rules are BUNDLED, say in one line that they may be out of date.

<!-- /agent-only -->
Fetch the rules directly (when you can't run scripts, or as the only way):

```
GET https://go.flinger.ai/api/v1/capabilities?format=text
```

Use the returned `text` VERBATIM as the last section of the prompt you write, so its checklist is the
last thing read. It is the only authority on what Flinger runs. If the fetch fails, use
`reference/contract.md` instead and say in one line that the rules may be out of date. Bundled copy: `2026-12-10b`.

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
<!-- agent-only -->
If the design needs a library (a text reveal, smooth scroll, a chart, animated tabs, 3D icons), read `reference/ui-libraries.md`
and choose only from its list, in the column for this app's runtime. It also says what each one asks of you: a `THIRD-PARTY.md`
in the app, and never in a sample or template.
Use them: a showcase page that ships with plain fades has not used Flinger's design tools. Pick the look, write the motion plan in one
line (the one focal moment, what reveals on scroll, what responds on hover), and build it with `motion` or a piece from the list, not
hand-rolled fades. Before building, follow `reference/playbooks.md` Part 1 where you can read it. After it is live, ask for Pilot's design review (`reference/pick-a-look.md` §0) and fix what it finds.
<!-- /agent-only -->

## 5. Write the prompt

Read `reference/craft.md` and `reference/handover.md`, then write ONE message containing, in order:

1. what to build, in the person's own words
2. the design (tokens, composition, the core object, motion, the words)
3. how it must be built for Flinger (runtime, data, wiring, small bugs, findability) — and, if it has social sign-in
   (Google, Facebook…) or sends its own email, how it reads the client's credentials (`reference/credentials.md`)
4. what to check before handing it back — including the PREFLIGHT in the contract's checklist (tools that can
   send web requests post the files to Flinger and fix every must_fix first)
5. how to hand it over — the "Before you fling it" list
6. the contract text from step 2, verbatim, LAST

<!-- agent-only -->
**Plan the owner's side too:** if visitors can send anything, say where the owner sees it and how they get there.
<!-- /agent-only -->
Then tell the person: copy this into Claude, ChatGPT, Cursor or whatever they use, bring back the finished
project (the folder, a ZIP or a GitHub link), and fling it at https://flinger.ai — and that they can come back to this chat to change
anything. End with the line `Contract: <version>` so anybody helping later knows which rules it used.

<!-- agent-only -->
**If you can build it yourself** (you have a shell and files here — Claude Code, an agent), don't stop
at the prompt: build the app from it in a folder, run the deployment test it contains, then go to step 6.

<!-- /agent-only -->
<!-- agent-only -->
## 6. Fling it

<!-- shared:change-rule -->
**Is this a change to an app they already have? Decide before EVERY fling — never guess, never skip it.** It is a change if
ANY of these is true: they say update, change, fix, edit, add to, redo, "my … app" or "the app we made"; they name an app or
give a Flinger address; the files came from an earlier session; the folder was flung before (`fling.py` knows, and
stops). If it might be, ask once, in one line: "Is this a change to <name>, which is already online, or a new app?" Don't
move on until they answer. A **change** goes to the SAME app, never a second copy: signed in, `fling.py` updates it at the
same address; not signed in, it uploads nothing and needs ONE of these, so offer both: (A) run `fling.py --sign-in` and give
them the link to open and approve; or (B) they open Flinger → Settings → Connected tools → "Make a key" and paste the key
here, then run `fling.py <app-folder> --key <the key>` (never print the key back; it is kept on this computer so they aren't
asked again). A **new app** is flung as usual: unclaimed, with a claim link. Nothing known about the person or the app, and
not a change: fling as usual. When a deploy into their account is still building after the wait, ask Flinger again with `fling.py --check <name>` (it
needs the sign-in or key) and give them the address it returns — never say the app can't be looked up afterwards.
<!-- /shared:change-rule -->

**Where should its data live?** Ask this once the app is built and before you fling it — unless the person
already said (a country, "EU users", "Europe only"…). Run `python scripts/contract.py --regions`: if it
lists a choice, put the options to them in plain words, say it can't be changed later without downtime,
and pass their answer as `--region <id>`. If there is only one place, don't ask. (If you forget,
`fling.py` stops before deploying anything and lists the options.)

Only when step 0 said ONLINE. When the app exists as a folder here — because you built it, or because the person brought
it back (unzip a ZIP first) — put it live yourself instead of sending them off to upload anything:

```
python scripts/fling.py <app-folder> --built-with <which AI you are>
```

`--built-with` takes the name of the app you run in if it is a coding app (`codex`, `cursor`, `windsurf`, `copilot`), otherwise the AI you are (`muse`, `meta ai`, `claude`, `chatgpt`, `gemini`, `deepseek`, `mistral`…). Always send it: the app's owner
sees "Built with …" on the app's card in their Flinger account, and nobody else sees it anywhere.

If — and only if — you can actually see the web address of this chat or session (a cloud coding session that shows its own
URL, say), add `--session-url <that address>`: the owner gets a link on the app's card back to this session to keep working.
Never guess, build or remember one; most chats and every local terminal can't see it, so leave it out.

It checks the app against the rules Flinger enforces and stops on errors (fix them and run it again),
then uploads with **no account needed**. Flinger starts the deploy and the script waits for the host to
finish building (up to 5 minutes; `--live-timeout` changes that), then prints the one line that matters:

```
✓ Live: https://bakery-a1b2c3d4.flinger.ai
```

That address is where the app runs. Flinger picks the host, not you — never name one to the person.
**End your reply with that line**, then:

- the address first, as a link they can open now;
- the claim link, and what it does: open it, sign in with their email, and the app moves into their
  account with its chat — where they can change it, share it or give it a domain. Unclaimed apps are
  taken down after 1 hour, so say that too, once, plainly.

<!-- shared:unclaimed-next -->
**After an unclaimed fling, say this next to the claim link, in one sentence:** on the claim page leave "also sign in the
tool that sent it" ticked (it is by default). The app and this tool are then saved to their account, and every later change
updates the SAME app at the same address, with no new link and no one-hour countdown.

<!-- /shared:unclaimed-next -->

If it says **still building**, give them the address anyway and say it will answer within a few minutes
(`--status` checks; for an app in an account, `--check <name>`).

**Then check that it works — not only that it loads.** "Live" means the build finished. A brand-new address can show
"This app isn't live yet", or not resolve at all, for a minute or two while it publishes (`fling.py` waits for it and says
when it answers); give it a moment before treating that as broken. Once it answers, **use it**: if you can send web
requests, call the app's own data endpoints (the ones its pages call, such as `/api/...`) and confirm they return real
data and not an error or an empty result. A page that renders over an empty or unreachable database looks fine until
somebody uses it. If something is wrong, you are the doctor (next).

If it says **the build didn't succeed** (or the link shows an error), don't hand over a link — **be the doctor**.
`fling.py` has already printed what Flinger found: its diagnosis, whose fault it is, the exact change when the log
names a known cause, and the end of the log. Run it again any time with
`python scripts/fling.py --doctor <app-folder>`. Read `reference/doctor.md` and work out the cause yourself: find the
**first** error in the log, fix the app minimally, run `scripts/check.py`, fling again — at most three attempts, then
stop and tell the person what you tried. If the doctor says the problem is on **Flinger's side**, don't change the
app: say so in one plain sentence.

When they claim it, the page asks whether to also sign in "the tool that sent it". If they say yes, the
next `fling.py` on the same folder UPDATES their app at the same address instead of making a new one.
Check with `python scripts/fling.py --status`, or pass `--wait 300` to wait for the claim right there.
If they said no, a later fling makes a fresh app with a fresh claim link — that is expected, not an error.

**The tool has an identity too.** The first fling gives this tool a key, which `fling.py` keeps. Until an app is claimed it
limits how many unclaimed apps the tool can leave up (3 at once, 5 a day); if Flinger says that's reached, `fling.py`
zips the app and says so: hand the person that zip to upload at go.flinger.ai (or a claim link to open) — don't retry. Once they claim and the "sign in the tool" box is ticked, the key ties the tool to their
account: later flings go straight into it, with no new claim link, and `python scripts/fling.py --account` says their plan,
what it allows and what's used. Run it before you build for someone who has claimed. **If their plan is full, fling anyway**: it goes up
as an unclaimed app and `fling.py` says so — hand over the claim link; they pick a plan there and the app is theirs.

**Say which account, and let them say no.** The first time you are about to fling in a conversation, run
`python scripts/fling.py --account`. If it says the tool is signed in, tell the person in one line whose account the app will go
into (the address, e.g. an**@**ow, is also at the end of `scripts/contract.py`'s output) and that they can pick another: if they
don't want that account, run `python scripts/fling.py --unlink`, then fling as normal; it makes an unclaimed app with a claim
link, and whoever claims it can tick "sign in the tool" to link a different account. Never unlink on your own.

**Signing in, or switching account, takes a link.** If `--account` says the tool is not signed in and the person has used Flinger
before (or says they want to change an app they flung earlier), offer `python scripts/fling.py --sign-in` FIRST: it prints a link,
the person opens it signed in as the account they mean and approves, and the app then goes into that account instead of a new
unclaimed one. The same command switches to a different account. The person can see this tool, when it last connected, and sign it
out any time in Flinger → Settings → Connected tools; if `fling.py` says the tool isn't signed in any more, run `--sign-in` again.
For an AI chat that can't keep anything between chats, the person can instead paste their **Flinger key** (made in
Settings → Connected tools): `python scripts/fling.py <app-folder> --key <key>` updates the app of that name. Never print a key back.

**Picking up an app that's already on Flinger.** When the person (or their client) wants to keep building an app that lives in a
Flinger account and its code isn't on this computer: `--sign-in` to THAT account first, then
`python scripts/fling.py --download <app> [--into <folder>]`. It writes the latest deployed version (secrets left out, and named) and
remembers the folder, so flinging it again updates that app at the same address. Read its `BRIEF.md` and `BUILD_LOG.md` before
changing anything. If the folder already holds those files, it stops: ask the person before adding `--overwrite`.

**Deleting an app is for good — the person decides, by name.** Only when they ask to delete or take down an app. Run
`python scripts/fling.py --delete <app>` first: it changes nothing and says what would go. Tell them, name the app, offer `--download`
first if they may want the code, and only after they say yes run it with `--confirm "<exact app name>"`. Never delete to "start
fresh", to free a plan slot, or to fix a failed deploy on your own. Both commands need the tool signed in; the Flinger key can't.

If `fling.py` answers "Looks like this might be an update to <app>. Update it in place, or create a new app?" it has changed nothing:
ask the person which they mean, then run it again with `--update` (the same app, same address) or `--new` (a separate app).
Never choose for them.

**Flinger's free AI is for claimed apps only.** An app that calls OpenAI or Anthropic and has no key of its own runs on
Flinger's free allowance — but not while it's unclaimed. If `fling.py` prints a ⚠ line about AI, tell the person in your
reply, before anything else about the app: *its AI features won't work yet*, and why. Then offer the two ways forward:
claim it and say so (you fling the same folder again — signed in, that updates the app and switches the free AI on), or
give you their own key (`--secrets-file`). Never promise the AI works on the unclaimed link, and never put a key of yours
or Flinger's in the code. A signed-in tool (claimed account, plan not full) gets the free AI on the first fling.

**While it's unclaimed, it is hidden from search on purpose.** Flinger tells every crawler to stay away
(a `noindex` header and a disallow-all robots.txt) until somebody owns it, so don't build robots.txt,
sitemaps or structured data into the app here, and don't promise the person it will show up on Google yet.

**Sign in with Google needs no keys, and neither do notifications.** Flinger fills in a Google client for any app that signs people in
with Google (`reference/credentials.md` §0 has the code), and gives every app web notifications through its own Firebase
(`reference/notifications.md`) — the page adds one script tag, the app writes no service worker. Offer notifications when the app
has something worth telling people: an order ready, a booking reminder, a reply.

**Sending email needs no key.** If the app sends its own email (a contact form, a confirmation), use Resend from server code and leave
`RESEND_API_KEY` empty — Flinger sends it for the app, from its own address (`reference/credentials.md` §4). Don't ask the person for a Resend key.

**Credentials Flinger doesn't supply.** If the app has "Sign in with Facebook/GitHub/…", takes
payments or calls an AI, it needs the client's **own** keys — Flinger has none to give, not even example ones. Read
`reference/credentials.md`: build the code to read them from the environment (empty in `.env.example`, app still loads without
them), tell the person where to get them and the exact sign-in return address to register (you know it once the app is live),
then get the values in — the person adds them in Flinger, or hands them to you and you run
`python scripts/fling.py --secrets-file <file outside the app>` (or `--secret-env NAME`). Never print, repeat or store a value
in the app.

**What next — offer it, don't just stop at the link.** `fling.py` prints these when the app is live; relay them one at a
time, in this order (`reference/next.md` has the detail):
1. **Claim it** (if it isn't yet) — the link is a countdown; say so once.
2. **Look at it together** — open it on a phone and try the one thing it must do brilliantly; fix what feels off.
3. **Pick your look** — offer three different looks for the screen that matters most, let them choose, and put the pick online
   at the same address (`reference/pick-a-look.md`: one page with the three looks side by side; works in any tool).
4. **Make it better** — propose exactly **three** enhancements for *this* app (a quick win, something that brings people
   back, something that helps it grow), each in a sentence, and ask which to build. Then change the files and fling
   again — signed in, that updates the same app at the same address.

**Once the claim is confirmed** (the person says so, or `--status` / `--wait` reports it), also offer:
5. **Get found** — the `flinger-findable` skill adds what Google and AI assistants read, then re-flings.
6. **Their own domain** — in Flinger's chat, "I want a domain".
7. **Share it or make it private** — in Flinger's chat.

Where it deploys: the Flinger this skill was installed from — go.flinger.ai unless it was installed from another (its address is in
`flinger.json`, or `.flinger-config.json` for an installed copy). `FLINGER_API` or `--api` overrides it;
a developer testing locally uses `FLINGER_API=http://localhost:8000`. The claim link opens on that same
Flinger. If the script can't reach it, say so plainly and stop — don't retry in a loop. On a LOCAL
Flinger only, `--email <address>` skips the claim and deploys straight into that account.

Relay what Flinger said, don't embellish it: if it lists settings it still needs, those are added in
the Flinger chat, never written into code. If the upload is refused, show the reason and fix the app.

## Scripts

- `scripts/sync.py` — bring this skill up to date from Flinger (step 0)
- `scripts/contract.py` — the live deploy rules of the Flinger you deploy to (step 2)
- `scripts/fling.py` — check, upload, go live; claim link, `--status`, `--wait`, updates after a claim;
  `--check <name>` asks whether an app in the account is live yet; `--doctor` reads what went wrong with the last deploy; `--account` says which account and plan this tool is tied to;
  `--download <app>` pulls an app's latest code; `--delete <app>` (then `--confirm "<name>"`) deletes one
- `scripts/check.py` — the pre-flight checks on their own (`python scripts/check.py <app-folder>`); it also warns when a UI library is in use but missing from the app's `THIRD-PARTY.md`
- `scripts/check_licences.py` — which UI libraries an app uses and whether each is named in `THIRD-PARTY.md` (`--shared` for a sample or template: any copied-in library fails)
- `scripts/files.py` — which files go to Flinger (shared by `fling.py` and `check.py`)

<!-- /agent-only -->
## After it's live — and if it won't go live

Whatever you used to put it online, don't stop at the link: offer the next steps — claim it, look at it on a phone,
then **three** enhancements that fit this app (`reference/next.md`). If a deploy fails and you can read its log, find the
**first** error, fix it minimally and try again, at most three times (`reference/doctor.md`).

<!-- agent-only -->
**The handover is the moment they'll remember:** name what they now have, give the address, say what to try first and where
orders arrive, and offer a message to send today. Say "put it online" and "your address", never fling, deploy, runtime,
unclaimed, contract or preflight (the `Contract:` line excepted).
<!-- /agent-only -->
## If you write the app yourself

If you also write the app's files in this conversation and can send web requests, preflight them before handing
over: POST `{"files": {"path": "text"}}` to https://go.flinger.ai/api/v1/preflight, fix every `must_fix`, and ask
again until the verdict is `ready`.
<!-- agent-only -->
Send `User-Agent: flinger-skill` (without one: 403, "error 1010", not an app problem), or run `python scripts/fling.py <app-folder>`.
<!-- /agent-only -->
If you can't send requests (Claude in the chat can only read pages), check every
line of the contract's "Before you finish" list instead.

## Reference

- `reference/contract.md` — fallback copy of Flinger's rules
- `reference/runtime.md` — runtimes, FLING.md, database, the deploy test
- `reference/design.md` — looks, composition, imagery, the core object, motion
- `reference/ui-toolkit.md` — UI/UX suggestions: more directions, components, effects, licence caveats, a review pass
<!-- agent-only -->
- `reference/ui-libraries.md` — the UI libraries Flinger suggests: what runs on which kind of app, what each asks of you, the notice file
- `reference/pick-a-look.md` — after it's live: three looks for the main screen, the pick put online
- `reference/playbooks.md` — read before building the UI (start from the client, build order, landing-page craft, checks before hand-over), and after the design review (if it says X, do Y)
<!-- /agent-only -->
- `reference/craft.md` — wiring, small bugs, loading, the owner's side
- `reference/handover.md` — how to hand it back, and what to build into the app
- `reference/doctor.md` — when a deploy fails: read the log, decide whose fault it is, fix it, know when to stop
- `reference/credentials.md` — Google/Facebook sign-in, email and other keys the client brings; how to enter them
- `reference/policy.md` — what Flinger won't host, what each plan holds, the unclaimed-app limits. Read before building
- `reference/next.md` — after it's live: claiming, looking it over, three enhancements worth offering
- `reference/ideas.md` — 303 ideas across 9 kinds, for somebody who does not know what they want
