---
name: flinger-findable
description: Make a claimed Flinger app findable — by Google and by the AI assistants people now ask (ChatGPT, Claude, Perplexity). Adds robots.txt, sitemap.xml, llms.txt, structured data, an FAQ and local-search details, then re-flings the app. Use after somebody has claimed an app on Flinger, or when they ask to get their site on Google, show up in search or AI answers, do SEO, or "be found near me". Not for apps that are still unclaimed — Flinger hides those from search on purpose.
---

> **Plugin edition.** This copy has no `scripts/` folder, so wherever the text below says to run a script, use Flinger's
> connector tools instead: `deploy` in place of `fling.py` (send every file of the app; to change an app they already have,
> pass its `name`), `status` to check an app, `download` to pick up an existing app's code, `delete_app` to delete one.
> Skip `--probe`, `sync.py` and `contract.py` and read `reference/contract.md` for the rules. Skip `check.py`,
> `check_licences.py` and `check_findable.py` and go through the "Before you finish" list in `reference/contract.md` by hand;
> keep a `THIRD-PARTY.md` naming every UI library the app uses (`reference/ui-libraries.md`), which Flinger's pre-flight also asks for. Ignore `--sign-in`,
> `--key` and `--account`: the person is already signed in to Flinger through the connector.

# Make it findable

An app built with `flinger-app-plan` goes live with share previews (title, description, og:image) but
deliberately **without** search listing: no robots.txt welcome, no sitemap, no structured data. While
an app is unclaimed, Flinger itself tells every crawler to stay away, because nobody owns it yet and it
is taken down within an hour if nobody claims it. Inviting search engines in at that point would publish
somebody's draft under a link that may die.

Once a person has claimed it, it's theirs and permanent, and being found is the next thing worth doing.
That's this skill.

## 0. Get the latest version of this skill — every time

```
python scripts/sync.py
```

If it says **SKILL.md CHANGED**, read this file again from the top before continuing.

## 1. Make sure it's claimed

Don't do this work for an unclaimed app; Flinger would hide it anyway. Check one of:

- `python <flinger-app-plan>/scripts/fling.py --status` doesn't list the app as waiting;
- the person tells you they claimed it;
- on a live Flinger: `curl -sI https://<address>/ | grep -i x-robots-tag` prints **nothing**. If it
  prints `noindex`, it's still unclaimed. Send them the claim link and stop.

## 2. Ask two things, briefly

- **Where is it, and who is it for?** Town or neighbourhood, and the area served, if it's a local
  business. This decides the structured-data type and the words people search with.
- **Should AI assistants be allowed to read it?** Default yes, since that's where a lot of traffic now
  comes from. Respect a no: then robots.txt blocks GPTBot, ClaudeBot, PerplexityBot and Google-Extended.

## 3. Add what `reference/seo.md` describes

Read `reference/seo.md` and apply it to the app's real pages. In practice:

- `robots.txt` allowing ordinary crawlers (and assistant crawlers unless they said no), naming the sitemap.
- `sitemap.xml` listing every public page with `lastmod`. Never `/admin` or anything behind sign-in.
- `llms.txt`: a plain-text summary of what the app is, who it's for and its key pages.
- JSON-LD matching what it actually is: LocalBusiness or a closer type, Menu, Product, Event, Article.
- A short FAQ answering what people actually ask, in plain question-and-answer form.
- A canonical link built from the incoming request. **Never hardcode the address**, because it changes
  when they add a domain.
- Answer-first opening sentences, one `<h1>` per page, and real facts in text rather than only in images.

Write facts the person gave you. **Never invent** an address, opening hours, prices or reviews. Leave a
clearly marked gap and tell them, rather than guess.

## 4. Check, then re-fling

```
python scripts/check_findable.py <app-folder>
python <flinger-app-plan>/scripts/fling.py <app-folder>
```

The second command updates the claimed app at the same address (it's signed in to their account after
the claim). Then tell them, briefly:

- what was added, in plain words ("Google can now read your opening hours");
- that search engines take days to weeks to pick it up, and that listing the site in Google Search
  Console and a Google Business Profile speeds that up (Business Profile is what maps and assistants
  read first for a local business);
- that a custom domain is worth doing **before** they share it widely, because the address search
  engines learn is the one that sticks.
