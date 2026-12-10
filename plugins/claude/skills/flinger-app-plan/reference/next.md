# After it's live — what to do next

Once the app is live, don't stop at the link. Offer these in order, one at a time, and let the person choose.

## 1. Claim it (only if it isn't claimed yet)

The claim link is a countdown: an unclaimed app is taken down after **1 hour**. Say that once, plainly, and give the
link first. Opening it and signing in moves the app, with its chat, into their account — and it stays.

## 2. Look at it together

Before adding anything, open it on a phone and do the one thing the app must do brilliantly (the answer to question 1
at the start). If something feels slow, unclear or broken, fix that first. A polished small app beats a big rough one.

## 3. Pick your look — three versions of the main screen

Once it works and they have seen it on a phone, offer to show **three different looks** for the screen that matters most,
and put the one they like online at the same address. It is one page with the three looks side by side, built from the
app's real content, and it works in any tool. How, and the rules: `pick-a-look.md`. Offer it once; after a no, move on to the next step.

## 4. Make it better — propose THREE enhancements

Don't hand over a list of twelve. Look at the app's **core object** (the booking, the menu item, the post, the
tracker row) and propose exactly three, each in one sentence with its effort, and ask which to build:

- **A quick win** — small, visible, makes it feel finished (an empty state that explains itself, a clearer button, a
  confirmation message, a better phone layout, real photos).
- **Something that brings people back** — a reason to return (saved items, reminders or email notifications, an
  account for history, "what's new", a streak, a shareable result).
- **Something that helps it grow or earn** — more people finding it or paying (a share button with a good preview
  image, a simple payment or deposit, a waitlist, analytics, a testimonial section, a referral).

Choose from what this app actually is:

| If it is… | Ideas that fit |
|---|---|
| a booking or appointment page | reminders by email, a deposit, cancel/reschedule link, a calendar file (.ics), opening hours that update |
| a menu, shop or catalogue | search and filter, a basket that survives a refresh, stock/"sold out", order notes, a simple checkout |
| a portfolio or personal site | case-study pages, a contact form that really sends, a downloadable CV, a short "about" in their own voice |
| an internal tool or tracker | export to CSV, roles (who can edit), an activity log, a weekly summary email, filters people save |
| a blog or content site | categories, RSS, an email signup, a reading-time estimate, related posts |
| a community or sign-up page | a public count, approvals, a thank-you email, a share link per person |
| a calculator or checker | a shareable result URL, "save my answers", a printable summary, examples to try |

For a UI quick win, `ui-toolkit.md` has ready ones: a text reveal on the hero, a designed confirmation moment, an
empty state that explains itself.

Always worth considering: **trust** (about, contact, privacy), **speed on a phone**, **accessibility** (contrast,
labels, keyboard), and **a way to tell the owner when something breaks** (Flinger already watches claimed apps).

When they pick one: change the files, run `scripts/check.py`, and fling again. Signed in, that **updates the same app
at the same address**.

## 5. Once it is claimed

- **Get it found** — the `flinger-findable` skill adds what Google and AI assistants read, then re-flings. (Unclaimed
  apps are hidden from search on purpose, so this only makes sense after the claim.)
- **Their own domain** — in Flinger's chat: "I want a domain".
- **Share it, or make it private** — in Flinger's chat.

Keep the tone of a helpful friend who built it with them: short, concrete, and never more than three suggestions at a time.
