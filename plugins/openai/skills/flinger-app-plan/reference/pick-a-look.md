# Pick your look — three versions of the main screen, after it's live

Once the app is live and the person has looked at it on a phone (`next.md` §2), offer to show them **three different looks** for
the one screen that matters, let them pick, and put the pick online at the same address. It needs no install, no browser tool
and no shell, so it works the same in Claude Code, a plugin, the connector or a plain chat.

Offer it once, in plain words: "Want to see three different looks for your <main screen> and pick the one you like?" Skip it for
an app with nothing to look at, and never offer it before the app is live and working. An unclaimed app comes down after an
hour: say so and let them claim it first, so the pick isn't lost.

## 0. Ask Flinger to look first (when you can reach it)

Pilot, Flinger's own checker, opens the live app at a phone, a tablet and a desktop width and measures it. Once the app is live, the
status reply you already poll (`GET /v1/agent/apps/<id>`, or `GET /v1/fling/<claim id>` with the poll secret) carries a `design` block:
`looking` (ask again in 20 seconds) then `ready`. Or ask directly: `POST /v1/agent/apps/<id>/design-review` (`X-Flinger-Agent`) or
`POST /v1/fling/<claim id>/design-review` (`X-Poll-Secret`); `?fresh=true` re-scans. It gives a score out of 100, what to fix first
(each with the fix) and, the first time only, other looks, each with a prompt for the look, layout and motion (what the app does stays): 2 on Free or unclaimed,
5 on Pro. After you apply one, ask once more. Every later review lists only small improvements to the look they chose: make those, and don't redesign or offer other looks unless the person asks. When the PERSON asks for a review, add `?asked=true`: on Pro it also returns `polish`, 3 ready-to-apply changes (Gentle, Clearer, Bolder) to only what lost points, each with a picture of their live page and the exact block to paste. Show all three, and apply only the one they pick. Never add `asked` on your own after a deploy. If they ask for a complete revamp or redesign, add `?revamp=true` instead: on Pro it returns new looks again, to show like the first ones. On Free, a later review is the score and what is broken. When it carries an `upsell`, tell the person that line as it is. It measures, it doesn't judge taste: say so.

- Fix the things marked `fix` before showing options, then use its looks as A, B and C in the page below.
- No way to reach it (a plain chat, a private app, Pilot away): skip this step and build the three looks yourself.

## 1. Build one page with the three looks

One self-contained `looks/index.html`, **beside the app's folder, never inside it** (it is not part of the app and is never
put online). In a chat with no files, write it as one block of HTML.

- The main screen: the first thing people see or the core object (the timetable, the menu, the booking calendar, the hero),
  with the app's **real names, items and times**, not placeholders.
- **A, B and C switch at the top** (three tabs, no framework). Each look has a name and one line on why it suits their customers.
- The three differ in more than colour: type, layout, density and the signature moment. Draw them from the directions in
  `ui-toolkit.md` §1 and the LOOKs in `design.md`, your pick first, each with exact tokens (type, ground, surface, text, accent, radius, motion).
- Plain CSS only: no libraries, no network, no images that aren't theirs. Check it at 360px and 1024px wide.

## 2. Show it

- Claude.ai or Claude Code with a preview: open it, or show it as an artifact. ChatGPT: in the canvas.
- A tool that can only write files: give them the file and say how to open it.
- Nothing can show it: describe the three in a line each, and say plainly that you could not display them. Never say you looked at a page you could not see.

## 3. Apply the pick

They choose, or mix ("A's type, C's colours"). Change the real app's tokens and CSS only: its routing, data, forms and FLING.md
stay as they are. If the look needs a library, choose it from `ui-libraries.md` for this app's runtime and name it in `THIRD-PARTY.md`.

## 4. Put it online and carry on

1. Check it as before: where you can run scripts, `python scripts/check.py <app-folder>` (it also checks `THIRD-PARTY.md`); anywhere
   else Flinger's pre-flight does the same.
2. Put it online the same way as the first time: the **change rule** applies, so it updates the SAME app at the same address.
3. Open the live address on a phone, then offer the three enhancements (`next.md` §4).
