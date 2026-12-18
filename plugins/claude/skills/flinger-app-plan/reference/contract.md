# Flinger deploy rules — fallback copy

_Bundled from 2026-12-18b. The live contract at https://go.flinger.ai/api/v1/capabilities?format=text always wins._

## What Flinger runs — choose only from this

**Node** — Express, Fastify, Next.js, Nuxt, SvelteKit, Astro, Remix
**Python** — FastAPI, Flask, Django, Streamlit
**Static** — plain HTML/CSS/JS, any framework that builds to files
**Frontend builds** — React, Vue, Svelte, Solid

A Dockerfile overrides all of this and runs exactly as given.

**Declined by name** — an app in one of these is refused at upload, with an explanation:

a Deno app, a .NET app, an Elixir app, a Java app, a Laravel app, a PHP app, a Ruby on Rails app, a Rust app

## What is provided

**Database** — PostgreSQL, one database per app, provisioned automatically.
  DATABASE_URL and SUPABASE_URL / SUPABASE_ANON_KEY point at the SAME database. Do not list either in .env.example — Flinger supplies them.

**Schema** — Flinger runs the app's own migrations on EVERY deploy, in filename order, before the new code goes live.
  Write every migration so re-running it is harmless — CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, ON CONFLICT DO NOTHING, never a bare CREATE TYPE. Name them with a timestamp prefix. Do not run them yourself and do not shell out to any database command-line tool; none exists where the app is built. Framework-native sync in the start command (prisma db push, alembic upgrade head) is fine — Alembic in particular MUST do this, because it writes Python rather than SQL.

**Auth** — Email sign-in for the app's own users, provisioned automatically (supabase-js's auth calls work against it).
  auth.users exists before your migrations run, so foreign keys to it are fine. Use auth.uid() and the authenticated role in your policies.
  Sign-ups are confirmed at once (signUp returns a session): never say "check your email". Link and reset emails are sent for you from the app's own name and address; add no email provider, key or template.
  Flinger grants your app's own server connection access to everything your migrations create, in every schema, after every deploy. Do not add GRANT statements for it. Don't build your own database roles or a setup step the server needs before it starts — Flinger provisions the app's database login.
  FLINGER_OWNER_EMAIL, on the server, is the email of the Flinger account that claimed the app: the owner, admin only as the /admin rule says. Until it is claimed it is empty: nobody is admin.
  Create the supabase-js client with auth: { flowType: 'pkce' }. Sign-in links and Google sign-in then come back with a short ?code= that your page exchanges for a session, instead of the session tokens themselves sitting in the address bar, where browser history, logs and referrers can leak them.
  *Watch out:* A password reset has a RETURN TRIP: the link comes back to your app with a recovery token in the URL hash, and your page must read it before anything else runs and show a 'choose a new password' screen. A reset flow that emails a link and has nowhere for it to land is the most common way this is got wrong.
  *Watch out:* On every page load, check the URL hash for `error=` before anything else. A link that was superseded (asking for a second email invalidates the first) arrives as #error=access_denied&error_code=otp_expired — with no page to explain it, somebody gets a blank screen and a frightening URL. Show a plain line instead: that link is no longer valid, here is a button to send a fresh one. Never show the raw code.

**Build** — Flinger builds your app and serves what the build produces.
  If your build puts files anywhere other than the default, say so in FLING.md: `Output: dist` — a plain folder inside your app. Anything that changes directory (cd ...), chains commands (&&), or walks upwards (../) is ignored: it points outside the upload.
  Put a content hash in your asset filenames — every modern build tool does this by default, so just do not switch it off. Flinger always revalidates your HTML so an update is visible on a normal reload; hashed assets are what make that safe and still fast.
  Undeclared, Flinger guesses from your build script; where it can't, the host looks in public/ — a build writing to dist/ then fails with 'No Output Directory named public found'.
  *Watch out:* A hand-written build script is fine, and it is the only thing that knows where its output lands — so say where.

**Fling Md** — The one file that tells Flinger how to treat your app.
  Start FLING.md with `Runtime: static | serverless | server` and one line of why. Static is files only; serverless is pages plus functions under api/; server is a process that must keep running — the scarcest of the three, so claim it only if you need it. Also declare `Shared data: yes|no — <why>`: will anyone see data another person or device entered (owner/admin view, roles, a login, orders, attendance)? If yes the runtime MUST be serverless or server with a database — `Shared data: yes` with `Runtime: static` is refused; localStorage never leaves one browser. Choosing server REQUIRES a start command: name it on the same line (`Runtime: server — start: npm start`) and make that script exist in package.json (or pyproject.toml). Optional: `Output: <folder>`, `Routes: single-page` (unknown addresses open index.html) `Health: GET /api/health` (/health reaches it) and `Embed: yes` (other sites may frame it; otherwise they can't). Never write the host's config files — Flinger writes them from these.
  Then list every address and what it is for — especially the owner's page — and any first-run step, like claiming the site or setting a password. Also: frontend, backend, database, build and start commands, required private settings, health endpoint. Never secret VALUES.

**Loading State** — What somebody sees before your data arrives.
  NEVER SHIP DEFAULT COPY THAT THE API WILL REPLACE. Anything driven by data starts as a skeleton or hidden, never as a plausible sentence — otherwise the first visitor reads a headline that silently turns into a different headline, which looks like a broken deploy.
  *Watch out:* The data plane sleeps when idle, so the first fetch after a quiet spell takes seconds. Wake it before you fetch, and if you keep the last content in localStorage, returning visitors see the real thing instantly.

**How It Looks When Shared** — The title, icon and preview card people see before they open the app.
  Always put these in <head>: a <title> that is the app's real name (not 'Vite App' or 'index'), a <meta name="description">, og:title, og:description, og:image, og:url, og:type=website, twitter:card=summary_large_image, and a favicon. Relative paths are right: Flinger turns og:image and og:url into full https:// addresses.
  Ship favicon.svg (an emoji or a letter in a coloured square is plenty) and apple-touch-icon.png at 180x180, and make og:image a 1200x630 PNG or JPEG (previews ignore SVG).
  *Watch out:* Without these, a shared link unfurls as a grey box.

**Pages And Uploads** — Two things that work on your machine and fail once deployed.
  EVERY PAGE NEEDS A REAL ADDRESS: it must resolve on a direct visit and on a refresh. Register real pages BEFORE any catch-all — a page existing only as admin.html shows the home page at /admin, which has locked owners out of their own apps.
  UPLOAD FROM THE BROWSER STRAIGHT TO STORAGE, with a signed URL if needed. Never send a file through a function in api/: bodies there are capped at a few megabytes, so your test images pass and somebody's phone photo fails.

**Who Can Open It** — Flinger can put a sign-in gate in front of the whole app.
  Do NOT build a password page or invite list to control who can REACH the app — the owner turns that on in Flinger, and two gates means signing in twice.
  *Watch out:* Different from the app's OWN accounts: if your app has users with their own data, build that with auth as usual.

**Storage** — File storage, kept in the app's own region.
  Use storage.from("bucket-name"). Flinger reads the bucket names out of your code and creates them at deploy. Never write to the server's disk. Never call createBucket in code — it needs a service role a browser app should not have, and fails with a bare 400.
  Don't rely on Flinger's default read rule: write your own on storage.objects in a migration — owner = auth.uid() for private files, bucket_id = '<bucket>' for files all may list (a gallery). Show pictures by their public link (getPublicUrl).

**Social Signin** — Sign in with Google works with no Google setup: Flinger supplies a Google client. Facebook, Apple, GitHub and the rest are NOT provided.
  Implement Google OAuth in your own server code (Flinger's built-in sign-in is email only; supabase.auth.signInWithOAuth will not work). Read GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI from the environment, EMPTY in .env.example — Flinger fills them in, and the owner may replace them with their own. Send GOOGLE_REDIRECT_URI to Google exactly as given (empty: https://<request host>/auth/google/callback), and send state = fl1:<request host>:<base64url of your callback path>:<your own random value> — Flinger's one return address reads it to send the person back to that path; check the whole value as usual. Ask Google only for openid, email, profile. The app must load without them.
  Other providers (Facebook: FACEBOOK_APP_ID / FACEBOOK_APP_SECRET) are the person's own: read their keys from the environment, EMPTY in .env.example, build the callback from the request host.

**Notifications** — Web notifications to people who said yes, even with the tab closed — through Flinger's Firebase, nothing to set up.
  In the page add <script src="/__flinger/push.js" defer></script>, then from a click (never on load) call Flinger.push.enable({userRef: <your signed-in user's id, optional>}) — it asks the visitor and resolves {ok, reason}; also Flinger.push.status(), .disable() and .identify(userRef) after sign-in. Do NOT write a service worker or add Firebase. From the server: POST the push address Flinger puts in the app's environment, with Authorization: Bearer and the push key from the environment (their exact variable names are in Flinger's live rules (GET https://go.flinger.ai/api/v1/capabilities?format=text, the notifications section)) and JSON {title, body, url, icon, tag, user_ref} (user_ref left out = everyone). Flinger supplies both variables — never list them in .env.example. A site with no server sends from Flinger → Manage → Notifications.
  Explain why before asking, and treat denied or unsupported quietly (an iPhone only supports it once the app is on the Home Screen). A strict Content-Security-Policy must allow https://www.gstatic.com for scripts.

**Email** — Sign-in-link and reset emails are sent for you (sign-ups need none); any other email is the app's own.
  Other email: send from server code with Resend (RESEND_API_KEY), EMPTY in .env.example, never from the browser. No key: Flinger sends it (`from` replaced); use `resend` package or `${process.env.RESEND_BASE_URL || 'https://api.resend.com'}/emails`.

**Secrets** — Credentials are encrypted, injected as env vars, and never reach the browser.
  Put ONLY credentials fetched from somewhere else in .env.example, with empty values. Name any self-comparing random value with one of the generated suffixes and nobody is ever asked for it.
  Supplied automatically, never put in `.env.example`: `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, `PORT`
  Generated automatically — name a value with one of these and nobody is ever asked for it: `*_cookie_secret`, `*_csrf_secret`, `*_encryption_key`, `*_jwt_secret`, `*_nextauth_secret`, `*_session_secret`, `*_verify_token`
  Given a default, so they do not belong in the environment: `anthropic_model`, `host`, `log_level`, `node_env`, `openai_base_url`, `openai_model`, `timezone`, `whatsapp_api_version`

**Domains** — Every app gets a subdomain immediately. A custom domain can be bought or connected.
  Never hardcode a hostname. Derive absolute URLs from the incoming request.

**Realtime** — Realtime over WebSockets (socket.io or ws): chat rooms, multiplayer, live updates. It runs on an always-on server.
  Serve it from the app's own server, on PORT, at a path on the app's address. Reconnect on the client when it drops (an update or a wake closes it). Keep what must outlast a connection in the database.

**Scheduled** — Scheduled jobs (UTC).
  In FLING.md: `Cron: <min hour day month weekday> <path>`, e.g. `Cron: 0 5 * * * /api/digest`; the path does the job within a request. A long-running server may use node-cron instead.

**Rollback** — The last 10 versions are kept; the owner can restore any, by time or by name.
  Don't build your own version history.

## What cannot run, and what to build instead

**Redis** — Cache in Postgres, or a signed cookie. (An app requiring it cannot deploy at all.)
**Background queues (BullMQ, Celery, Sidekiq)** — Timed work (a reminder each morning): a `Cron:` line in FLING.md. Anything else: a status column and a 'process next' action.
**A persistent filesystem** — Object storage — see the storage capability.
**Work longer than about 60 seconds in one request** — Split it into steps; stream long AI answers.

## Content the owner can change: /admin

- Decide this unasked: if the owner will want to change what the app shows (items, prices, people, photos, hours, contact details, page text), or you invented any of it, build an editor at /admin and /admin/. Not for a game or calculator. This overrides advice to ship a single index.html.
- Plain forms (never raw JSON) to add, change and remove every item, plus name, logo, colours and search title and description. Save to the database by migration (pictures: storage.from("site")); public pages read it, with the starting content as fallback. Mark invented entries "Example", with "Clear examples".
- Owner only, checked on the server. With app accounts: FLINGER_OWNER_EMAIL signed in by link or Google (access token amr otp, magiclink or oauth), never by password; anyone can sign up with any address. Without: ADMIN_PASSWORD (empty in .env.example) and a *_SESSION_SECRET-signed session; until set, /admin says to add it in Flinger.
- It counts as an app with a database. If the plan has no room, let the person choose: the editor, or none.

## Always-on server: check before you choose it

- The plan counts always-on servers: Free and unclaimed links include none, Pro 1, Business 3.
- Choose one only if a process must keep running (a connected bot, WebSockets shared between visitors, a worker or queue, Streamlit). A Procfile, a Dockerfile or a Node server serving its own pages also make an app always-on. Otherwise use pages plus functions under api/.
- Flinger asks before putting one online: tell the person why and let them choose.

## The rules that most often break deploys

1. Bind to the PORT environment variable. Never hardcode 3000 or 8000, never a fallback port, never localhost anywhere in the app.
2. Target Node 22: set "engines": {"node": "22.x"} in package.json. Node 20 is past end-of-life; supabase-js and others refuse to start on it.
3. Exact build and start commands in package.json scripts (Node) or pyproject.toml. Use a Procfile only for a Python app that genuinely needs a long-running process — a Procfile is read as needing an always-on server, which starts slower and costs more.
4. Expect the first call after a quiet spell to be slow. An app's database, sign-in and storage sleep when idle, so a first action can take seconds or come back 502/503/504. (1) On page load, fire a request at {SUPABASE_URL}/auth/v1/settings and {SUPABASE_URL}/rest/v1/ and ignore the result, to wake them. (2) Retry with a growing wait only where repeating is SAFE: 502/503 never arrived, so retry anything; after a 504 the work may be done (a second reset email, "already registered"), so retry 504 only for reads. With supabase-js, pass your own fetch: createClient(url, key, {global: {fetch: myFetch}}). (3) Never show "something went wrong" on the first failure.
5. If your app has passwords, give it a way back in. Flinger sends the reset email for you. Add a "forgot password" action that calls auth.resetPasswordForEmail(email, {redirectTo: location.origin}), and when somebody returns from that email the address will contain type=recovery and they will already be signed in — show a "choose a new password" form and call auth.updateUser({password}). Without the second half the link signs them in and then strands them.
6. A sign-up that times out may still have worked. If signing up returns "already registered" moments after a timeout, sign the person in instead of showing an error.
7. Every endpoint must be called by something in the front end. No placeholder handlers, no button that does nothing — include an endpoint→control table in FLING.md.
8. Keep test tooling out of the production install. A browser download during build fails the deploy.
9. Model choices belong in code with a default, not in the environment.
10. A /health route answers 200 at once WITHOUT touching the database — one that waits on a sleeping database makes a working app look down.
11. Visitors see only ok/down from /health; put no secrets in it.
12. Payment webhooks: verify the signature on the RAW body; Flinger makes RAZORPAY_WEBHOOK_SECRET. Subscriptions: by the pay button, the price, that it renews until cancelled and how to cancel.
13. Pin every dependency to a version range in package.json — never "latest" or "*".
14. On Express 5, a catch-all route is '/{*splat}' — '*' crashes the server at startup.
15. Flinger opens each new version in a real browser before it goes live: the first screen must render before its data arrives — never .map or read a field on data that may not exist yet.
16. An app that runs its own headless browser (Playwright, Puppeteer) needs `Runtime: server` — Flinger installs the browser and its libraries.
17. Don't set temperature, top_p or top_k when calling claude-haiku-5-5 — it refuses them.
18. Store and send times in UTC (timestamptz; ISO 8601 with Z); convert to local time only for display.

## Before you finish — check every line

- [ ] Runtime: server → the start command it names exists as that exact script.
- [ ] The build writes anywhere but the default → FLING.md says `Output: <folder>`.
- [ ] The first screen renders with no data yet — nothing reads a field of data that hasn't arrived.
- [ ] If you can send web requests: POST {"files": {"path": "text"}} to https://go.flinger.ai/api/v1/preflight and fix every must_fix until the verdict is ready. Send User-Agent: flinger-skill (without one: 403, error 1010).
- [ ] No secret in client code. Anything named VITE_*, NEXT_PUBLIC_* or PUBLIC_* is public — it ships in the bundle. Read secrets server-side only.
- [ ] Every page opens on a direct visit and on a refresh.
- [ ] FLING.md is present and its first line is the Runtime line.
- [ ] BRIEF.md (what it is, how to run it, key decisions, rules not to break — about 15 lines) and BUILD_LOG.md (newest first: what changed, done, pending) sit beside FLING.md; update both on every change.
- [ ] /health doesn't touch the database.
- [ ] Anything the owner would change, and every invented example, is editable at /admin and saved in the database.
- [ ] Times are UTC; only the display is local.

## Then tell the person

In your own words — warm, short, no jargon — tell them: it's ready; if you could run commands, give them the live link and the claim link; if not, a .zip to upload at go.flinger.ai; for any change, come back to this chat and put the new version up the same way (same link, data kept); and Flinger keeps the previous version, so they can go back.

*Flinger contract 2026-12-18b — fetched from `/v1/capabilities`, generated from the platform's own code.*
