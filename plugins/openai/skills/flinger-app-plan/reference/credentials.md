# Credentials the client brings — Facebook and other sign-in, payments, AI. (Google sign-in and sending email need none.)

**Sign in with Google needs no Google account at all** — Flinger has its own Google client and fills it in (section 0). **Sending email works with no
account too** — Flinger sends it through its own Resend (section 4). **Everything else below is the person's own:** Facebook, GitHub,
Apple, Stripe, OpenAI — Flinger supplies none of these, and no example ones. You build the code and the person (or you, on their say-so) supplies the values. What Flinger *does* supply: the
app's database, email sign-in for its users (with the confirmation and password-reset emails), Google sign-in, web notifications
(`reference/notifications.md`), and any secret the app only needs to invent for itself.

## 0. Sign in with Google — works without any setup

Flinger puts `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI` into the app's environment, so "Sign in with Google"
works the moment the app is live. Google's consent screen says "Flinger" until the owner adds a Google client of their own in
Flinger → Manage → Keys (their app's name then shows; Flinger shows them the steps and the exact addresses to register). Build it so
either works:

- Read all three from the environment, **empty in `.env.example`**. The app must still load when they are empty.
- Send Google the redirect URI **exactly as given** in `GOOGLE_REDIRECT_URI`. Only when it is empty (the owner's own client) build
  `https://<request host>/auth/google/callback` from the request.
- Flinger's one return address finds your app through the `state` you send Google. Make it
  `fl1:<request host>:<base64url of your callback path>:<your own random value>` — your callback path is where your server finishes the
  sign-in (e.g. `/auth/google/callback`). Keep checking the **whole** `state` against the one you stored (a cookie), as you always do.
- Ask only for `openid email profile`. Anything more needs Google's review.

```js
// Node (Express)
const host = req.get("host");
const redirect = process.env.GOOGLE_REDIRECT_URI || `https://${host}/auth/google/callback`;
const nonce = crypto.randomBytes(16).toString("hex");
const state = `fl1:${host}:${Buffer.from("/auth/google/callback").toString("base64url")}:${nonce}`;
res.cookie("g_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600000 });
res.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
  client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: "code",
  scope: "openid email profile", state, prompt: "select_account" }));
// …and on /auth/google/callback: compare req.query.state to the g_state cookie, then POST the code to
// https://oauth2.googleapis.com/token with the SAME redirect_uri, and read the email from the id_token.
```

```python
# Python (FastAPI / Flask)
import base64, os, secrets
host = request.headers["host"]
redirect = os.environ.get("GOOGLE_REDIRECT_URI") or f"https://{host}/auth/google/callback"
path = base64.urlsafe_b64encode(b"/auth/google/callback").rstrip(b"=").decode()
state = f"fl1:{host}:{path}:{secrets.token_hex(16)}"
```

An app that uses Flinger's built-in sign-in (`supabase.auth`) can call `supabase.auth.signInWithOAuth({ provider: "google" })` too —
Flinger switches the Google provider on for it. Other providers still go through your own server code (below).

## 1. Build it so the keys can arrive later

- Read every credential from the **environment**, on the **server** — never in the browser, and never `VITE_*` /
  `NEXT_PUBLIC_*`, which are public.
- List each one in `.env.example` with an **empty value**. That is how Flinger knows to ask for it. Never put a placeholder,
  an invented value or somebody else's key anywhere.
- Until the key exists the app must **still load**. Show "Sign in with Google isn't set up yet", not a crash or a provider
  error page.
- **Social sign-in (other than Google) is implemented by you, in the app's own server code** (the OAuth authorization-code flow).
  Flinger's built-in sign-in is email and Google, so `supabase.auth.signInWithOAuth` works for Google only.
- Build the callback address from the request's host — never hard-code one — and use the same path everywhere, e.g.
  `/auth/google/callback`.

| Sign-in | Variables to read | Where the person gets them |
|---|---|---|
| Google (optional — Flinger's stands in) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | console.cloud.google.com → APIs & Services → Credentials |
| Facebook / Meta | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | developers.facebook.com → My Apps |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | github.com/settings/developers |
| Apple, Microsoft, LinkedIn, Discord, X | `<PROVIDER>_CLIENT_ID`, `<PROVIDER>_CLIENT_SECRET` | the provider's developer console |

## 2. Tell the person exactly what to do

1. **Fling the app first**, so it has its address. The provider only accepts a sign-in that returns to an address registered
   with it, so the person needs the real one: `https://<the app's address>/<your callback path>`.
2. Say, in plain words, which accounts they need ("a Google Cloud project with an OAuth client"), where to click, and the
   **exact return address to register**. Flinger shows the same steps in its dashboard when it asks for the keys.
3. Facebook apps start in *Development* mode: only the owner and added testers can sign in until the app is switched to
   *Live*. Say so, or "it doesn't work for my friends" is the first thing you will hear.

## 3. Get the values in — two ways, the person's choice

- **They add them in Flinger** (the dashboard's keys page, or its chat). Nothing passes through you. Offer this first.
- **They give them to you, and you enter them:**
  ```
  python scripts/fling.py --secrets-file ~/flinger-keys.env      # NAME=VALUE per line, kept OUTSIDE the app folder
  python scripts/fling.py --secret-env GOOGLE_CLIENT_SECRET      # value taken from your environment
  python scripts/fling.py <app-folder> --secrets-file ~/flinger-keys.env   # …together with the deploy
  ```
  Flinger encrypts them, injects them into the app and rebuilds it so they take effect (about a minute). It works before the
  app is claimed (your poll secret authorises it) and after (your signed-in session does).

Rules for the values: **never print or repeat them back, never write them into code, a README or the app folder** (`.env`
files are left out of the upload anyway), never put them in a commit or a chat message you keep. If you must type one on the
command line, tell the person it lands in shell history; `--secrets-file` or `--secret-env` avoid that.

## 4. Email the app sends

- **Built in:** the sign-in, confirmation and password-reset emails of the app's own users. Don't add a provider for those.
- **Everything else** — a contact form, an order confirmation, a booking reminder — has **no built-in sender**: you send it from **server code with Resend**. The
  person needs **no Resend account**: with `RESEND_API_KEY` left empty, Flinger puts a key of the app's own, and a
  `RESEND_BASE_URL`, into its environment, and the email goes out through Flinger's sending.
  - Use the official `resend` package (it reads `RESEND_BASE_URL`), or call `${process.env.RESEND_BASE_URL || "https://api.resend.com"}/emails`.
    Never hard-code `api.resend.com`: that skips Flinger's sending and fails with a key that isn't a real Resend key.
  - Write `from` as you like — Flinger **replaces it** with the app's own address on Flinger's domain (the app's name as the sender). Replies go to
    the app's owner unless you set `reply_to`.
  - Keep each email to **no attachments** (link to the file), **at most 20 recipients**, and a modest rate (about ten a minute, a
    hundred a day for the app). A refusal comes back as an ordinary error response — show "we couldn't send that email yet".
  - **From their own domain:** the owner adds their own `RESEND_API_KEY` in Manage → Keys (and verifies a domain with Resend); Flinger then
    steps aside. Tell them this only if they ask for mail from their own address.
  - Read the key from the environment, list it **empty** in `.env.example`, never call the provider from the browser, and make a
    missing or refused send a friendly "we couldn't send that email yet" that keeps what the person typed.
  - **SendGrid** isn't covered: don't use it unless the owner asks, and then it's their own `SENDGRID_API_KEY`.

## 5. If it doesn't work

`fling.py --doctor` and `reference/doctor.md` list the usual sign-in errors: a return address that doesn't match what was
registered (Google `redirect_uri_mismatch`, Facebook "URL blocked"), a Development-mode app, a wrong client ID or secret.
Compare the **exact** address the app sends with the one registered — scheme, host and path.
