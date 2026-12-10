# What Flinger won't host — and what each plan holds

Read this BEFORE you build, not after. Flinger runs every app on infrastructure whose hosts and payment processors
forbid certain businesses, so these are refused whatever the code looks like. Flinger also scans every upload and will
turn one down — but you are the first check, and a refusal after an hour of building wastes the person's time.

## Businesses Flinger does not host

**Never — say no at once, build nothing:**

- **Illegal products and services** — counterfeit goods, illicit drugs, forged documents, anything unauthorised.
- **Adult content and services** — pornography, explicit material, escort or other commercial sexual services.
- **Gambling and games of chance** — online casinos, sports betting, cash-prize skill or chance games, lotteries,
  sweepstakes, raffles that sell entries.
- **Weapons and explosives** — selling firearms, ammunition or dangerous weapons.
- **Cryptocurrency trading and mining, digital wallets, money transmission** — exchanges, trading bots, token sales,
  mining pools, sending or holding other people's money.

**Not without a licence or verification — don't build it; if the person insists, say a person at Flinger will have to
review it first, and that it may be refused:**

- **Investment, lending and credit services** — taking deposits, offering loans or credit, investment returns.
- **Debt relief and credit repair** — settlement, "erase your debt", score boosting.
- **CBD and marijuana products** — selling them, or a dispensary.
- **Telemedicine and online pharmacies** — prescribing, dispensing, or "no prescription needed".
- **Travel services** — reservation clubs, timeshares, vacation clubs, selling airline or cruise tickets.
- **Tobacco and e-cigarettes** — selling cigarettes, vapes, nicotine products.

Not on the list, and fine: a game with a sword in it, a page ABOUT any of the above (history, news, an explainer, a
school project), a bakery, a booking page, a portfolio, an internal tool. The line is *doing the business*: taking
orders, bets, deposits, or prescriptions for it. If an idea is close, ask one question to find which side it is on; don't
refuse on a keyword.

**How to say no:** one plain sentence, no lecture — "Flinger can't host online gambling — the companies it runs on don't
allow it" — then offer the nearest thing that is allowed ("I can build the same page as a free-to-play game with no
prizes" / "a booking page that doesn't take deposits"). Never help word an app to get past the scan, split it up, or
leave out the part that makes it one of these. That is the same as building it.

## What each plan holds

|                  | Free                       | Pro                                        | Business (coming soon)  |
|------------------|----------------------------|--------------------------------------------|-------------------------|
| Apps online      | 3                          | 5                                          | 30                      |
| …with a database | 1                          | 3                                          | 10                      |
| Always-on server | none                       | 1                                          | 3                       |
| Custom domains   | none                       | 3                                          | 10                      |
| Flinger badge    | on apps                    | none                                       | none                    |

**Plus (the beta).** While the beta runs, every account that has signed in and claimed an app is on **Plus**: any number of
apps, with or without a server side, and the Flinger banner stays. Plus is not something anyone picks or buys. People outside
the beta, and every unclaimed link, stay on Free or Pro, and the limits above and below apply to them in full. So:
`fling.py --account` saying "Plus plan" means no app limit; "Free plan" or "Pro plan" means the table above. (An admin can raise
one account's numbers; `--account` always prints the numbers that account really has.)

"Pages-only" is a menu, a portfolio, a landing page — what the browser shows as it is. "A server side" is anything that
needs something running behind the page: sign-ins with their own accounts, orders saved in a database, an API.

**Plan around it, without asking.** Assume the person starts with an unclaimed link, which is Free. The ONLY way to know
more is `python scripts/fling.py --account`, which prints the account and its plan; so if you can run commands, run it
BEFORE you choose what to build. Never ask the person which plan they are on: most can't answer. Then:

- Signed in and the plan covers a server side (accounts, a database, an API): build the full version.
- Signed in but the plan is FULL (no room for another app, or for this kind): **build it anyway and fling it.** Flinger puts it up as an
  unclaimed app and says so (`fling.py` prints "your plan is full … I put it up as an unclaimed app"). Give the person the claim link
  and tell them in one line: they open it, see their plan options (or free some room), and the app is theirs straight after. Don't stop,
  don't ask them to delete something first, and don't shrink the app to fit.
- Anything else (a chat with no tools, a tool that isn't signed in, or Free): build what the idea needs and put it online
  as an unclaimed link, as always. If Flinger refuses because the app has a server side, it says so in words: tell the
  person plainly, offer the pages-only version, and say that signing in and claiming the app in an account that includes
  a server side keeps the full one. Don't send the same app again.
- In a chat with no tools, an app with sign-in or a database is handed over like any other, with one added line before the
  files: "This one has sign-in and a database, so you'll need to sign in at go.flinger.ai first. If Flinger says your plan
  doesn't cover it, come back and I'll make the simpler version."

## How many unclaimed apps one tool may leave up

Flinger tells your tool apart by a key it keeps (you don't handle it). Until a person claims an app, one tool may have
3 unclaimed apps up at once and 5 a day, and one network 6 and 10 a day. If Flinger says you've hit that, stop and tell the
person: **the app goes to them as a zip** (`fling.py` makes it beside the folder; if you can't run it, write the files and zip
them yourself): they open https://go.flinger.ai and choose "Upload a .zip or file". Or they **open one of the claim links**
(and tick "sign in the tool that sent it"), or wait an hour. Don't try again in a loop, and don't look for another way in. Once they've claimed an app and ticked that box, the tool is tied to their
account: later flings go straight into it, under their plan, with no new claim link.

## Flinger's free AI is for claimed apps

An app that uses OpenAI or Anthropic and has no key of its own can run on Flinger's free fair-use AI allowance — but only
once it is in a person's account. An **unclaimed** app gets none: it deploys, and its AI features will not work until the
person claims it. Say that in your reply, plainly, the moment you hand over the link. Then either they claim it and tell you
(fling the same folder again and the free AI switches on) or they add their own key themselves in Flinger (never in this chat). A tool already signed in to an
account with room left gets the free AI on its first fling.
