# How it must be built so it deploys

_Generated from Prompt Lab. Do not edit by hand._

DATA NEEDS
- This is a website whose words change after launch — opening hours, prices, the menu, a notice, the phone number. I must be able to change them myself without asking anyone to edit code.
- Keep the editable content in ONE small table (for example page_content: a key, a JSON value, updated_at), created by a migration like any other table. Nothing else needs a database.
- This does not need an always-on server. Serve the pages as normal and put the two small endpoints — read the content, save the content — in serverless functions under api/ (or in the one server, if the stack has one). Either deploys the same way.
- The public pages must look complete even before anything has been edited: ship sensible starting content, and fall back to it if the database cannot be reached.

---

WHERE IT RUNS — SERVERLESS (static pages + small functions, no always-on server)
- Put the pages in a folder called public/ (public/index.html, public/admin/index.html), and do NOT add a build step that only copies files around. public/ is what Flinger serves when nothing says otherwise, so the site works with no settings at all. Only when a bundler genuinely builds the site (Vite, for example) should output go to dist/ — and then say so in FLING.md with `Output: dist` AND keep the build command in package.json.
- Never invent an output folder. A deploy that reports "No Output Directory named public found" means the site was built somewhere the host does not serve.
- If you do declare an output folder (`Output: dist` in FLING.md), keep it SELF-CONTAINED: a plain folder inside the app, built by a plain `build` script in package.json. Anything that changes directory (cd ...), chains commands (&&) or walks upwards (../) is IGNORED as well, because it points outside what was uploaded — and then the deploy looks in the wrong place.
- Do not add a Procfile. Flinger reads one as "this app needs an always-on server", which starts slower and costs more; only a Python app that genuinely needs a long-running process should have one.
- Pages are static files. Everything that must run on a server is a small function in the api/ folder: each file (for example api/content.js) exports one default handler (req, res), answers one request in under a minute, and becomes /api/content. No Express app, no app.listen, no long-running server.js.
- Give each page its own file at its own path — public/admin/index.html for /admin — so every address, including /admin, works on a direct visit and a refresh with no rewrites. Only a client-side router needs a rewrite to /index.html.
- BOTH /admin AND /admin/ must work, and so must both forms of every other page. People type the address from memory and leave the slash off — or add one — and a 404 there reads as "the app is broken". Serve one and redirect the other with a 301, or serve both: give each page its own folder with an index.html (public/admin/index.html); in an Express app register both, app.get(['/admin', '/admin/'], ...). Test both by typing them, including after a refresh.
- Create the database pool once at the top of a shared module (for example lib/db.js) with max 1–3 connections, so warm invocations reuse it. Never assume a function stays alive between requests.
- Health: api/health.js answers /api/health with 200 and no authentication. Because a file under api/ only answers under /api/, also declare it in FLING.md — `Health: GET /api/health` — and Flinger makes /health reach it.
- Flinger's rules about binding to PORT and a start command apply to server apps only; here they apply to nothing, because nothing listens on a port.
- Include scripts/serve.js: a small zero-dependency Node server (node:http only, no Express, no packages) that serves the built files, routes /api/* to the matching handler in api/, applies the same routes FLING.md declares (/health, and the single-page fallback if declared), and listens on 0.0.0.0 and PORT. Wire BOTH scripts to it: "dev": "node scripts/serve.js" and "start": "node scripts/serve.js".
- Flinger serves this app without ever running that script, so it costs nothing. It exists because some builders refuse an app with no start command ("No start command detected"), and because it runs the whole thing locally with one command. It does not make this an always-on app: the Runtime line above still says what this is.

---

TELL FLINGER HOW TO RUN IT
FLING.md begins with these lines, exactly in this form, so Flinger deploys the app on the right runtime:
Runtime: server — start: npm start
Why: the app needs a process that keeps running
Shared data: yes — admin and guards on different phones read each other's records
Contract: 2026-12-18b
The `Shared data:` line is mandatory, whatever the runtime. Answer it honestly: `yes — <who reads what someone else wrote>` or `no — <why each person's data is only theirs>`. If ANY person or device sees data another one entered (staff and owner, customers and a dashboard, roles, logins, orders, bookings, attendance, reports), it is `yes`, the runtime is serverless or server, and the data is saved in the database through the app's own API. `Shared data: yes` with `Runtime: static` is refused. localStorage and IndexedDB never leave one browser — they are not storage for shared data. Writing "backend pending" or "known limit: no shared database" and shipping anyway is not allowed: stop and build it.
Because this is a server app, the Runtime line NAMES its start command, and that exact script must exist in package.json (or pyproject.toml). Without it the app cannot deploy.

If you deliberately build it differently (for example you choose Python, which runs as a server), change both lines to match what you built and say why.

---

WHAT FLINGER RUNS (choose only from this)
- Node: Express, Fastify, Next.js, Nuxt, SvelteKit, Astro, Remix.
- Python: FastAPI, Flask, Django, Streamlit.
- Static: plain HTML/CSS/JS, or anything that builds to files.
- Frontend builds: React, Vue, Svelte, Solid, via Vite, CRA, Next, Astro.
- Serverless functions: files under api/ become endpoints.
- A Dockerfile overrides all of this and runs exactly as given. If the app genuinely needs something Flinger cannot otherwise run, ship a Dockerfile.
Data and services:
- PostgreSQL — one database per app, provisioned automatically. Prisma, Drizzle, SQLAlchemy and Alembic are all fine for queries.
- Domains — every app gets a subdomain immediately, and a custom domain can be connected. Never hardcode a hostname; derive absolute URLs from the incoming request.
- Rollback — every version is kept, so never build your own version history.
- Storage — Cloudflare R2 via storage.from("bucket-name"); Flinger creates the buckets it finds in the code. Never write to the server's disk. Never call createBucket in code — it needs a service role a browser app should not have, and fails with a bare 400.
- Who can open it — Flinger can put a sign-in gate in front of the WHOLE app. Never build your own password page or invite list to control who may reach the app; two gates means being asked to sign in twice.
- How it looks when shared — the <head> decides the title, icon and preview card people see before they open the app: a real <title>, a description, og:title/description/image/url, og:type=website, twitter:card=summary_large_image and a favicon, with relative paths so they survive any address.
- FLING.md — starts with `Runtime: static | serverless | server` and one line of why. Server is the scarcest of the three, so claim it only if the app needs a process that keeps running.
- Pages — every page must resolve on a direct visit and on a refresh. Register real pages BEFORE any catch-all; a page existing only as admin.html shows the home page at /admin.
- Auth — email sign-in provisioned automatically. Flinger sends the sign-in, confirmation and reset emails from the app's own name in a styled template: no email provider, no API key, no templates of your own.
- Password reset has a RETURN TRIP: the link comes back with a recovery token in the URL hash, so the page must read it before anything else and show a 'choose a new password' screen.
- Superseded links arrive as #error=access_denied&error_code=otp_expired: check the hash for error= on every page load and explain it plainly, never showing the raw code.
- Build — undeclared, the host looks in public/; a build writing to dist/ must say so in FLING.md (`Output: dist`). Keep content hashes in asset filenames.
- Loading state — never ship default copy the API will replace: anything data-driven starts as a skeleton or hidden, and the last content can be kept in localStorage so returning visitors see it instantly.
- Uploads — upload from the browser straight to storage, with a signed URL if needed. Never send a file through an api/ function: bodies there are capped at a few megabytes.
- Flinger grants the app's own server connection access to everything its migrations create, in every schema, after every deploy — apps must not add GRANT statements.
- Don't build your own database roles or a setup step the server needs before it starts — Flinger provisions the app's database login. A server that refuses to start until a script has run (`npm run db:secure`) never starts on Flinger.
- Scheduled jobs — declare each in FLING.md as `Cron: <min hour day month weekday> <path>` (UTC), e.g. `Cron: 0 5 * * * /api/digest`; the path does the job and finishes within a request. A server that stays running may schedule inside itself instead (node-cron, APScheduler).
- Realtime — WebSockets (socket.io or ws) from the app's own server, on PORT, at a path on its own address; the client reconnects when the connection drops (an update or a wake closes it); keep what must outlast a connection in the database.
Declined by name — never use these: Java · .NET · Ruby on Rails · Laravel / PHP · Elixir · Rust. An app in one of these is refused at upload with an explanation.
Never depend on: Redis (an app that requires it cannot deploy at all); background queues (BullMQ, Celery, Sidekiq); a persistent filesystem; any single request that takes longer than about 60 seconds.

---

IF THE IDEA NEEDS SOMETHING FLINGER CANNOT RUN, BUILD THIS INSTEAD
Do not drop the feature and do not ignore the constraint. Substitute:
- Reminders or notifications → a `Cron:` job that sends them on time, a "Due today" list, and add-to-calendar links.
- File uploads → storage.from("uploads") — never the server's disk.
- Background processing → inside the request and under a minute. Split longer work into steps the person triggers; stream long AI answers.
- Caching → PostgreSQL or a signed cookie.
- Sessions → a signed cookie or a PostgreSQL table.
- A job queue → a status column and a "process next" action.

---

THE DATABASE
- DATABASE_URL and the Supabase credentials point to the SAME database — one Postgres database per app, so migrations written public.-qualified, referencing auth.uid() and the authenticated role, run unchanged.
- Flinger runs SQL migrations from supabase/migrations/*.sql, prisma/migrations/*/migration.sql, drizzle/*.sql, migrations/*.sql. They run on EVERY deploy — the first and every update — in filename order, before the new code goes live. auth.users already exists, so foreign keys to it are fine. Nothing else is run: not drizzle/meta/ (metadata, not schema), and not migrations folders anywhere other than the project root (docs/migrations/ is ignored).
- Write every migration so re-running it is harmless, because it runs again on each update: CREATE TABLE IF NOT EXISTS; ALTER TABLE ... ADD COLUMN IF NOT EXISTS; CREATE INDEX IF NOT EXISTS; INSERT ... ON CONFLICT DO NOTHING; never DROP anything holding data; never a bare CREATE TYPE — wrap it (for example in a DO block that checks pg_type), or the second run fails.
- Name each file with a timestamp prefix, e.g. 20260917_001_init.sql, so filename order is chronological.
- Don't re-run the SQL migrations Flinger already applied — no startup step that executes them again, no supabase db push, no Supabase CLI (it does not exist in the deployed container). Framework-native sync in the start command — prisma db push, alembic upgrade head — is fine and is how Prisma and Alembic apps should work.
- Alembic writes Python, not SQL, so Flinger has nothing to execute: an Alembic app must run alembic upgrade head in its own start command, e.g. web: alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port $PORT.
- To test locally, apply the SQL migration files in order with psql against a local database, then run the app as a DIFFERENT database user from the one that applied them — that is what catches a missing grant.
- The build never connects to the database. Use one connection pool suitable for a hosted database.
- If the database is unreachable at startup, retry with backoff for about 60 seconds, then exit with a clear error rather than hanging.
- Log database errors server-side and return safe application errors. Do not use the database for ephemeral state.

---

THE RULES THAT MOST OFTEN BREAK DEPLOYS
1. Bind to the PORT environment variable on 0.0.0.0. Never hardcode 3000 or 8000, never a fallback port, and never write localhost anywhere in the app.
2. .env.example has empty values and lists ONLY credentials fetched from somewhere else. Never list DATABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_SUPABASE_URL, PORT — Flinger supplies all of those, and listing them makes it ask for something the app already has.
3. Name any random value the app only compares against itself *_COOKIE_SECRET, *_CSRF_SECRET, *_ENCRYPTION_KEY, *_JWT_SECRET, *_NEXTAUTH_SECRET, *_SESSION_SECRET or *_VERIFY_TOKEN. Flinger generates these and never asks — a value with no correct answer to go and find should never be a question.
4. Model choices belong in code with a default, not in the environment. An OPENAI_MODEL line in .env.example makes somebody choose a model before they have used the app once.
5. Put the exact build and start commands in package.json scripts, a Procfile, or pyproject.toml. A Procfile must use $PORT.
6. Keep test tooling out of the production install — a Playwright browser download during the build fails the deploy. Tests run without network access and without a browser.
7. Include FLING.md: what it is, frontend, backend, database, build command, start command, required private settings, health endpoint, and the endpoint → caller table. Never put secret values in it.

---

PRODUCTION RUNTIME CONTRACT
Build this as a production-deployable application, not a development environment that happens to run locally.
- The production start command must launch one server that serves the application UI and API itself.
- The build command (for Node, `npm run build`) must succeed from a clean install without a running database, external API, browser, or development server.
- The start command (for Node, `npm start`) must start only the production server. Never use a Vite dev server, `npm run dev`, nodemon, or other development tooling in production.
- The frontend must call its backend with same-origin relative paths such as /api/... Never hardcode localhost, a development port, or a deployment hostname.
- Static frontend assets must be built and then served by the production server.
- API routes must return deliberate JSON errors. Never expose stack traces, SQL errors, environment variables, or raw internal exceptions to users.
- Unknown /api/... paths return a JSON 404 — never the HTML page. The index.html fallback is only for GET requests outside /api.
- Validate ids and parameters before using them: a malformed or unknown id returns 400 or 404, never 500.
- GET /health must work without authentication, return 200 whenever the process is serving, and report non-secret status (and, if the server itself uses a database, whether it is reachable).

---

FLINGER DEPLOYMENT TEST
Before declaring the app complete, simulate the production deployment rather than only testing development mode:
1. Load every file in api/ once and syntax-check every script you wrote, before anything else — for Node, node --check on each .js/.mjs and a plain import of each api/ handler; for Python, python -m compileall. A typo in a function that the main journey never calls still fails at deploy, and it fails for the person rather than for you.
2. Remove existing dependencies and build artifacts.
3. Perform a clean dependency install.
4. Run the exact production build command.
5. Start with the exact production start command and a supplied PORT.
6. Verify /health returns 200.
7. Verify the built UI loads from the production server.
8. Exercise every critical API used by the main user journey.
9. If there is sign-in, test both a successful and a failed login.
10. View the source of the deployed page (or curl it): no data-driven headline or copy appears in the HTML — only skeletons or empty slots.
11. Throttle the network to Slow 3G and reload: a skeleton first, then the real content. Never one sentence replaced by a different one.
12. Verify expected user errors return 4xx, not 500, and that a real INSERT, SELECT, UPDATE and DELETE all succeed through the app's own database connection — connecting is not proof of access.
13. Restart the application and verify persisted data remains.
14. Confirm there are no browser console errors or failed network requests during the main journey.
Do not claim these checks passed unless you actually ran them. State explicitly which checks you could not perform.

---

WHERE IT RUNS — STATIC (no server at all)
- Put the pages in a folder called public/ (public/index.html, public/about/index.html), and do NOT add a build step that only copies files around. public/ is what Flinger serves when nothing says otherwise, so the site works with no settings at all. Only when a bundler genuinely builds the site (Vite, for example) should output go to dist/ — and then say so in FLING.md with `Output: dist` AND keep the build command in package.json.
- Never invent an output folder. A deploy that reports "No Output Directory named public found" means the site was built somewhere the host does not serve.
- If you do declare an output folder (`Output: dist` in FLING.md), keep it SELF-CONTAINED: a plain folder inside the app, built by a plain `build` script in package.json. Anything that changes directory (cd ...), chains commands (&&) or walks upwards (../) is IGNORED, because it points outside what was uploaded — and then the deploy looks in the wrong place.
- Do not add a Procfile. Flinger reads one as "this app needs an always-on server", which starts slower and costs more; only a Python app that genuinely needs a long-running process should have one.
- This app is a static site: plain files served by a CDN. No server.js, no Express, and nothing in the app may assume a process is running.
- Give each page its own file at its own path (public/about/index.html for /about) so every address works with no rewrites. Only if you build a client-side router, declare `Routes: single-page` in FLING.md: every unknown address then opens /index.html (never /api/ or a file).
- BOTH /admin AND /admin/ must work, and so must both forms of every other page. People type the address from memory and leave the slash off — or add one — and a 404 there reads as "the app is broken". Serve one and redirect the other with a 301, or serve both: give each page its own folder with an index.html (public/admin/index.html); in an Express app register both, app.get(['/admin', '/admin/'], ...). Test both by typing them, including after a refresh.
- STOP before choosing static: does anyone see data that somebody else entered (another device, an owner or admin view, several roles, a login)? Then this is NOT a static app — use serverless with a database. Never ship a static app for a multi-person job and list the backend as "pending".
- Anything kept for one person lives in their browser (localStorage or IndexedDB). Only that: never users, records, orders, attendance or reports that someone else must see.
- Flinger's rules about binding to PORT apply to whatever actually runs: scripts/serve.js binds PORT properly, and nothing else in the app touches it.
- If you find the app genuinely needs a server, stop and say why rather than adding one.

---

WHERE IT RUNS — SERVER (a continuously running process)
- This app runs as one long-running server. Use this only when the app genuinely needs a process that stays up — a Python web framework (FastAPI, Flask, Django, Streamlit) or something that cannot answer within a single request.
- The server binds to 0.0.0.0 and the PORT environment variable, serves the pages and the API from the same origin, and is started by the exact start command in package.json, a Procfile or pyproject.toml.
