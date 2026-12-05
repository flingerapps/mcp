# How it must work

_Generated from Prompt Lab. Do not edit by hand._

BUILD THIS FOR ME.
I want a beautiful, complete, working web app — not a mockup, wireframe, explanation, or collection of snippets.
Build every file needed to run it. I am not a developer; do not leave steps for me to finish.

---

DELIVERY — NON-NEGOTIABLE
- Deliver the COMPLETE, working project: every file, written in full. A README on its own, a list of files, or "the rest follows the same pattern" is a failed delivery.
- The deploy platform looks for the project at the TOP LEVEL of the ZIP or repository. package.json (or requirements.txt / pyproject.toml for Python) must sit at the root — not inside a folder such as my-app/ or project/.
- Before handing over a ZIP, list what is inside it (for example with `unzip -l`) and check that the root contains package.json, the lockfile, the server entry file, the frontend source, .env.example and FLING.md. Show me that list.
- If you cannot create a downloadable file, print every file in full, each under its exact path, so nothing is missing.

---

WHAT I WANT
A one-product store that takes payment and sends the order on WhatsApp

---

WHO IT'S FOR
Everyday people who are not technical

---

WHO SHOULD LOVE USING IT
Everyday people who are not technical — people who are busy, on their phone, and have no patience for software that makes them think. If they can use it without instructions, it works.

---

THE PROBLEM
Doing this today is slow, scattered and relies on memory and messages.

---

WHAT IT MUST MAKE EASY
Complete the main task in as few steps as possible
This is the single most important action. It should be reachable from the first screen in one or two taps.

---

HOW IT SHOULD FEEL
Calm, clear and friendly — obvious at first glance

---

BOLD & PLAYFUL

---

KEY FEATURES
- A clear home screen centred on: Complete the main task in as few steps as possible
- Simple way to add, view, edit and remove the core records
- Search or filter once there is more than a handful of items

---

IMPORTANT BEHAVIOUR
- Everything a person enters is saved to a real database and is still there after a refresh or restart.
- Validate input on the server. Show clear, specific messages when something is missing or wrong.
- Empty states tell people what to do next; they are never blank.
- Errors never show stack traces or raw codes to users.
- If a part of the app needs sign-in, keep it simple (email magic link or a single shared passcode) and never store plain-text passwords.
- Do not invent features I did not ask for that add screens or settings.

---

WHAT PEOPLE SEE BEFORE THE DATA ARRIVES
- Every field is EITHER hardcoded OR fetched. Never both. If the API will fill it, nothing in the app may claim to know it already.
- A fetched field starts as a skeleton or hidden. No default text anywhere it could be rendered: not in the HTML, not in JSX, not as a useState initial value, not behind ?? or ||, and not in <title>. A sentence that is replaced a second later reads as a broken deploy.
- If the fetch fails, show a neutral empty or error state — "We could not load the menu just now", with a retry — never plausible fake copy.
- Keep the last content in localStorage, render it first so returning visitors see the real thing instantly, then refresh from the API and reconcile.
- Wake the data plane before you fetch: the first call after a quiet spell is slow.
- Skeletons match the real layout box for box, so nothing jumps when the data lands.

---

FOUND BY PEOPLE, AND BY THE ASSISTANTS PEOPLE NOW ASK (SEO + AEO/GEO)
Half the traffic to a small app now arrives through somebody asking ChatGPT, Claude, Perplexity or Google's AI for a recommendation. Those systems read HTML, not JavaScript, and they quote what they can parse.
- Answer first. Each page opens with a sentence that answers the question it exists for — "Crumb & Co. is a sourdough bakery on Market Lane, open 7:30am to 6pm, taking collection orders for tomorrow." Say the plain fact before anything clever.
- Every public page renders its content in the HTML that arrives from the server. A page that is empty until JavaScript runs is invisible to most assistants, however good it looks in a browser.
- One <h1> per page saying what that page is, real <h2>/<h3> beneath it, semantic <main>, <nav>, <article>, <address> and <time datetime>, and alt text that describes the picture rather than naming the file.
- JSON-LD structured data matching what the app actually is: LocalBusiness with openingHoursSpecification, geo and telephone for a shop; Menu and MenuItem for a menu; Product with Offer, price and availability for anything sold; Event with startDate and location; Person and ProfilePage for a résumé or portfolio; Article for posts; FAQPage for questions. Real values, never placeholders.
- A short FAQ in plain question-and-answer form for the things people actually ask — where are you, how much, how long, do you deliver, can I cancel. This is the part assistants quote most.
- /sitemap.xml listing every public page with lastmod; /robots.txt allowing the ordinary crawlers AND the assistant ones (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) unless I say otherwise; and /llms.txt — a plain-text summary of what this app is, who it serves, its main pages and how to get in touch.
- Clean, readable addresses (/menu, /book, /posts/sourdough-method — never /page?id=7), a canonical link built from the incoming request, and internal links between related pages written into real sentences.
- Put the real-world facts in text, not only in an image: address, opening hours, prices, phone number, the area you serve.

---

FOUND BY PEOPLE NEARBY
Most of the searching that matters here happens with "near me" attached, or by asking an assistant "where can I get X in <town>". Make this app the answer.
- Name, address and phone written identically everywhere they appear — the page, the footer, the schema, the share card. A different format in each place is what stops a business being matched to itself.
- LocalBusiness JSON-LD (or the closer type: Bakery, HairSalon, Restaurant, MedicalClinic, ProfessionalService) with the real address, geo coordinates, telephone, priceRange, openingHoursSpecification including exceptions, areaServed, and sameAs links to their social profiles and Google Business Profile.
- Say the place in words people use: the town or neighbourhood in the <title>, the <h1> and the first sentence — "Sourdough bakery in Tiong Bahru", not "Welcome to our bakery".
- An embedded map (lazy-loaded) plus a plain "Get directions" link that opens the phone's map app, the nearest landmark or station, and parking or access notes in text.
- Opening hours as text AND in the schema, with today's status computed in the business's own time zone: "Open until 6pm" beats a table nobody reads.
- One page per location if there is more than one, each with its own address, hours and map.
- A link out to their Google Business Profile and an invitation to leave a review there, because that profile is what assistants and maps read first.
- If they serve more than one language, set lang correctly and add hreflang for each version.

---

WRITE THE WORDS IN A VOICE
- Every label, empty state, error and button is written as this app's own voice, in the tone above. Read them aloud: if it sounds like a form, rewrite it.
- Empty state: say what goes here and offer the first action. Error: say what happened and what to do. Loading: a skeleton of the real layout, never a bare spinner.
- Use the real names and real examples from my brief, never lorem ipsum or "Item 1".

---

DESIGN EXPECTATIONS
- Clear hierarchy: one obvious primary action per screen.
- Readable type (at least 16px body), real contrast, generous spacing.
- Keyboard accessible, visible focus states, labelled form fields and buttons.
- Respect prefers-reduced-motion.

---

MOBILE EXPECTATIONS
- Designed for phones first; test at 390px and 430px wide, then tablet and desktop.
- Tap targets at least 44px. Primary actions reachable with a thumb.
- No sideways scrolling. Forms use the right keyboard types (email, tel, number).

---

HOW IT MUST RUN
- The app may run as an always-on server or as serverless functions, and it can be restarted or scaled at any moment. Never keep anything in memory between requests: no in-memory sessions, carts, counters, caches, queues, uploaded files or timers.
- Anything shared lives in the database; anything for one person only can live in their browser. A restart must lose nothing.
- Never assume a request is still running after the response, and never rely on a process that keeps ticking in the background.

---

PROVE IT WORKS BEFORE YOU HAND IT BACK
Run these yourself against the production build the way it will deploy (clean install and exact build; then serve the output folder for a static app, run the functions through scripts/serve.js for a serverless app, or start the server with PORT set for a server app) and tell me the result of each one. If your environment cannot run them, say which you could not run — do not claim they pass.
1. Type the address of EVERY page into a new tab and press refresh. Each one shows its own page — /admin must never show the home page.
2. Press every button and submit every form once. Each one does something visible and real.
3. Submit every form again with every optional field filled — including a photo if the form takes one — then once more by double-clicking the button: it saves exactly once, and nothing crashes on the slow path.
4. Open /admin directly. A wrong password is refused with a friendly message. The right password opens the editor.
5. Change something the public sees (the opening hours, a price, a menu item), save, then reload the public page in another tab: the change is there. Refresh /admin: you are still signed in. Sign out: /admin asks for the password again.
6. Try saving from a signed-out browser (or with curl, without the cookie): the server refuses it with 401.
7. If people order or book anything: add THREE different items with different quantities, change one quantity, remove one, and send. The single order that arrives lists every remaining line, each quantity and the correct total.
8. Write a post with an image, publish it, then restart the app completely (and redeploy if you can): the post, its image, the settings and the subscribers are all still there.
9. Schedule a post two minutes ahead. Without anything else running, it appears on the site after that time and not before.
10. Open /posts/<slug>, /sitemap.xml, /rss.xml and /robots.txt directly: each returns real content, and the post page has its title, description and canonical URL in the HTML source.

---

HOW TO BUILD IT
- Node.js 20+. Static pages plus functions in api/ (see WHERE IT RUNS) — not an Express server.
- The frontend can be plain HTML/CSS/JavaScript or React built with Vite — whichever makes the app best. Keep the dependency list short and well known.
- Store data in PostgreSQL via DATABASE_URL (pg, Prisma or Drizzle). Define tables in SQL migration files (supabase/migrations/, drizzle/ or migrations/), or with Prisma via prisma db push / prisma migrate.
- package.json scripts: "build" produces the static files; "dev" and "start" both run scripts/serve.js — a zero-dependency Node server (node:http only) that serves the built folder, routes /api/* to the handlers in api/, applies the routes FLING.md declares (/health, and the single-page fallback if declared) and listens on 0.0.0.0 and PORT.
- Only if Python genuinely suits the app better: use FastAPI, Flask, Django or Streamlit, with requirements.txt or pyproject.toml at the root, SQLAlchemy, tables defined either in SQL files under migrations/ or with Alembic (then "alembic upgrade head" runs first in the start command), and a Procfile such as "web: uvicorn main:app --host 0.0.0.0 --port $PORT".
- File uploads go through storage.from("bucket-name") (supabase-js), never the server's disk.
- If you choose Python: Put the entry file at the top level and use a Procfile with $PORT.

---

ACCOUNTS AND SIGN-IN
- People sign up and sign in with an email address, and see only their own data.
- Use the email sign-in Flinger provisions (Supabase Auth) rather than building your own password system: supabase.auth.signUp and signInWithPassword in the browser, auth.uid() and the authenticated role in the database, and tables that reference auth.users(id). Flinger supplies the Supabase settings, so never put them in .env.example.
- Only if you deliberately build your own password sign-in instead:
- Store passwords only as a hash (bcrypt or argon2 with library defaults). Never store or log a password, and never email one.
- Keep the session in a signed HttpOnly, SameSite, Secure cookie, using a value named *_SESSION_SECRET or *_COOKIE_SECRET so Flinger generates it. Check the session on the server for every request; never trust a user id from the browser.
- Every database query filters by the signed-in person's id. Two accounts must never see each other's rows.
- Sign-in forms carry proper autocomplete (username, current-password, and new-password when signing up) so password managers work.
- A wrong email or password returns 401 with one friendly message that does not reveal which was wrong. Rate-limit repeated attempts.
- Password reset is resetPasswordForEmail. Flinger sends that email itself, from the app's own name and address, so never add an email provider, an API key or your own templates.
- Include a way to sign out, and a way to delete an account and its data.
- Enforce access with row-level security policies keyed on auth.uid(), so the database itself decides who sees what. Never ship the service-role key to the browser.

---

TAKING MONEY
- Use Stripe Checkout (a hosted payment page) or Payment Links. Never build a card form, never touch card numbers, and never store them.
- The price comes from the server, never from the browser: the browser sends what was chosen, the server looks up the price and creates the Checkout session. Anyone can edit what the browser sends.
- An order is only paid when Stripe's webhook says so. Verify the webhook signature, make handling it idempotent (the same event can arrive twice), and record orders in the database — never mark an order paid from the success page alone.
- The success page shows what was bought and what happens next. The person must see their order again later.
- Put STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in .env.example with empty values; the publishable key is fine in the frontend. Nothing else.
- Build against Stripe's test mode and say plainly which keys to swap for real money. Charge in the currency I asked for, and show tax or delivery honestly before payment.
- Every button in this flow must reach a real endpoint: add to basket, checkout, pay, refund request. A store with a dead checkout button looks finished and sells nothing.

---

PHOTOS AND FILES
- Never write uploads to the server's disk: it is wiped on every deploy and there may be more than one machine. Use storage.from("bucket-name") — Flinger reads the bucket names from the code and creates them at deploy. Never call createBucket.
- Keep a row in the database for each file: who uploaded it, when, what it belongs to, and its storage path. The database is the index; storage is just the bytes.
- Resize and compress images in the browser before uploading (a long edge of about 1600px is plenty), accept only the types you need, and set a clear size limit with a friendly message when it is exceeded.
- Upload from the browser straight to storage (for example a signed upload URL handed out by a small function). Never send the file itself through an api/ function or the server: serverless functions reject request bodies over a few megabytes, so a phone photo fails while small test images work.
- Show upload progress, allow removing a file, and never lose the rest of a form because one upload failed.
- Private files are served through a short-lived signed URL, never a public bucket path that anyone can guess.

---

WHATSAPP
- If all the app needs is to start a chat, use a click-to-chat link (https://wa.me/<number>?text=..., where the number is international format as digits only — 6581234567, never +65 8123 4567 — so strip spaces, dashes, brackets and the plus before building the link) with the message pre-filled — built from the whole basket, URL-encoded, with every line and the total. No API, no keys, no approval — and it works from a static page. Prefer this whenever it is enough.
- For sending or receiving messages properly, use the official WhatsApp Business Cloud API over HTTPS. Never use a library that drives a personal WhatsApp account: it breaks WhatsApp's terms and gets numbers banned.
- Put WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.example with empty values. Name the webhook verification value *_VERIFY_TOKEN so Flinger generates it. The Graph API version lives in code with a default, not in the environment.
- Incoming messages arrive as a webhook: verify it, answer 200 quickly, do the work inside that request (under 30 seconds), and treat repeats as the same event — Meta retries.
- Respect the rules that get accounts blocked: reply freely only inside the 24-hour window after someone messages you, use an approved template outside it, only message people who opted in, and honour STOP immediately.
- There are no timers here, so nothing can be "sent at 9am". Send when something happens (an order, a booking, a reply) or show it when the person next opens the app.
- Keep every message and its status in the database so the owner can see what was sent, to whom, and whether it arrived.
- Setting up templates and a test number is fiddly: if your tool supports MCP, Meta's WhatsApp Business MCP server can do that setup for you. It is a build-time convenience only — the deployed app just calls the Cloud API.

---

ORDERING MORE THAN ONE THING
- People order baskets, not single items. Every product has a quantity control AND an "add to order" action that adds it to one basket shared across the whole menu or shop.
- The basket is always visible (a bar or a floating button with the item count and total), can be opened to change quantities or remove lines, and survives a page refresh (keep it in the browser until the order is sent).
- Sending the order sends ONE message or ONE checkout containing every line: item, quantity, line price, the total, and any note or pickup time the customer added. Never one order per item, and never an order button that ignores the rest of the basket.
- A per-item "order now" shortcut is fine as well, but only in addition to the basket.

---

THE OWNER'S SIDE — A SMALL ADMIN AREA
I am not a developer, so nothing important may live in the code or need somebody to edit the database by hand. If I have to ask someone to change a price, the app is not finished.
- For every kind of thing the app stores, I can see a list, add one, edit one, and remove it (or hide it, keeping what has already happened). Lists I will grow past twenty rows get search and simple filters.
- Appearance, in the admin: I can change how it looks without touching code. Offer the four accent pairs from THE LOOK above as named swatches, plus a hex field for my own brand colour, a light/dark choice where the look supports both, and my own logo or wordmark. Everything flows from CSS custom properties on :root, so one change updates every screen.
- Whatever colour I pick, recompute the text on it automatically (dark text on a light accent, light on a dark one) and keep every pairing at 4.5:1 — I must not be able to make my own app unreadable. Show a live preview before saving, and a "back to the original" button.
- A settings screen for the things that change: the name, contact details, opening hours, the text on public pages, and anything I would otherwise ask you to hardcode.
- Empty screens explain what goes there and offer the first action. A brand-new app must never look broken — and if you seed example rows, give me one obvious way to clear them.
- Owner-only, checked on the server for every admin route and API. A secret link is not protection. If people using the app sign in, the owner is simply an account marked as owner. If they do not (a shop with guest checkout, a public booking page), the owner signs in at /admin with a password supplied as a private setting (ADMIN_PASSWORD, empty in .env.example), compared in constant time, with the session in a signed HttpOnly, SameSite, Secure cookie named with *_SESSION_SECRET.
- Destructive actions confirm once and say what will be lost. Prefer archiving over deleting anything with history.
- It has to work on a phone: I will be doing this standing in a shop, not at a desk.
- Every admin button reaches a real endpoint. An admin screen that looks complete and saves nothing is the worst outcome of all.
- For a shop specifically: products (photos, description, price, stock, variants and whether it is visible), orders (what was bought, status, mark as shipped, refund), discount codes, and delivery or collection options — all editable by me.
- A first screen that answers "what needs me today?": new orders, anything unpaid or unshipped, and low stock.
- Pages I can write and edit myself, because selling physical things requires them: shipping and delivery, returns and refunds, terms of sale, privacy, contact, and an about page. Create them with sensible starting text I can rewrite — never leave them empty or hardcoded in the code.
- Those pages are linked in the footer and again at checkout, and the checkout says the total, the delivery cost and the returns window before anyone pays. Card processors and consumer law both expect this, and a missing refund policy is a common reason for a payment account being held.

---

WIRE EVERY BUTTON
No endpoint without a caller. No placeholder handlers. No button that does nothing.
This is the most common defect in AI-built apps: every file looks plausible on its own and nothing is connected. An app that builds, deploys and does nothing when pressed is worse than one that fails, because nobody can tell.
- Every API endpoint is called by something in the frontend; delete any endpoint nothing calls.
- Every button, link and form reaches a real endpoint or visibly changes the screen — no empty handlers, no console.log-only handlers, no "coming soon".
- Every form shows a loading state, a success state and a friendly error.
- Include FLING.md (what it is, frontend, backend, database, build command, start command, required private settings, health endpoint) and put this endpoint → caller table in it. A row with no caller means the job is not done:
  | endpoint           | called from                  |
  | POST /api/checkout | Buy button, src/App.jsx      |
  | GET /api/orders    | Orders page, src/Orders.jsx  |

---

SMALL BUGS THAT BREAK REAL USE — AVOID ALL OF THESE
- In an async event handler, save what you need from the event BEFORE the first await: const form = e.currentTarget; (and const data = new FormData(form) if you need it). After an await, e.currentTarget is null, so the handler crashes — typically only when a photo upload makes it slow. Search your code for currentTarget after an await and fix every one.
- Read form fields defensively: const value = (form.elements.title?.value ?? '').trim(). A missing or renamed field must never throw "Cannot read properties of undefined" — show a friendly message instead.
- Every form calls preventDefault, disables its submit button while sending (no double posts), always re-enables it (use finally), and keeps what the person typed if saving fails.
- Buttons inside a form that do not submit it need type="button".
- Check res.ok before reading a response, show the server's message when it fails, and never leave a promise rejection unhandled or a spinner running forever.
- Input values are strings: convert them before doing maths ("2" + "1" is "21").
- Money is stored as whole cents (or exact decimals), never floating point; format only for display.
- Dates are stored in UTC (timestamptz) and shown in the visitor's time zone; "today" and opening hours use the business's time zone.
- Never put user-typed text into innerHTML: use textContent, or escape it.
- Send uploads with FormData and let the browser set the Content-Type; check the type and size before uploading.
- On the server, parse JSON bodies (and multipart bodies for uploads) — without it req.body is undefined.

---

WHAT IS PUBLIC AND WHAT IS NOT
- Anything named VITE_*, NEXT_PUBLIC_* or PUBLIC_* is compiled into the browser bundle and can be read by anyone. Only put values there that are safe in public.
- Real secrets — API keys, service-role keys, tokens, passwords — are read server-side only: inside api/ functions or the server process, never imported into a component or a script the browser downloads.
- If a feature seems to need a secret in the browser, it needs a small function instead: the browser calls your endpoint, the endpoint holds the key.

---

THE FIRST VISIT AFTER A QUIET SPELL
Flinger sleeps an app's database, sign-in and storage when nobody is using them, so the very first action can take several seconds or come back 502, 503 or 504. Handle it, or the first person to open the app decides it is broken.
- On page load, fire a request at {SUPABASE_URL}/auth/v1/settings and at {SUPABASE_URL}/rest/v1/ and ignore both results, so sign-in and the database wake while the person is still reading.
- Give supabase-js your own retrying fetch, or its own calls will not retry: createClient(url, key, { global: { fetch: myFetch } }).
- Retry only where repeating is safe: 502 and 503 mean the request never arrived, so retry anything; 504 means it timed out and the work may already have happened, so retry reads only — never a sign-up, a payment or a reset email.
- Wait a little longer each time (400ms, 1s, 2s) and never show "something went wrong" on the first failure — show a calm "waking up…" state instead.
- A sign-up that times out may still have worked: if it says "already registered" seconds later, sign the person in rather than showing an error.

---

IF PEOPLE HAVE PASSWORDS, GIVE THEM A WAY BACK IN
- Read the URL hash FIRST, before anything else runs on the page: a reset link returns with a recovery token there, and a superseded link returns as #error=access_denied&error_code=otp_expired. Handle both before you render.
- A superseded link (asking for a second email invalidates the first) shows one plain line — that link is no longer valid, here is a button to send a fresh one — never the raw error code, never a blank screen.
- Add "forgot password": call resetPasswordForEmail(email, { redirectTo: location.origin }). Flinger sends the email.
- Build the second half too, or the link strands them: when someone returns from that email the address contains type=recovery and they are ALREADY signed in, so show a "choose a new password" form and call updateUser({ password }).
- Never build your own sign-in wall in front of the whole app, or an invite list of who may open it — Flinger does that, and two gates means being asked to sign in twice.

---

BEFORE YOU CALL IT DONE
- Run the app and complete the main journey yourself: Complete the main task in as few steps as possible. Click every button and submit every form.
- Add automated tests for the main journey and for input validation. They must run without network access.
- Type every page address into the browser yourself, WITH and WITHOUT a trailing slash (/admin and /admin/), and refresh each one. Neither form may 404.
- Check there are no console errors and no failing network requests.
- Check the layout at 390px, 768px and desktop widths.
- Tell me plainly anything you could not test.

---

FLINGER HANDOFF
This app will be deployed on Flinger (flinger.ai). Make it deployable as-is, following every rule in this message. Only add a Dockerfile if the app genuinely needs something Flinger cannot otherwise run — it is then run exactly as given.

---

CLEAN-INSTALL BUILD (the mistakes that most often break deploys)
The deploy platform clones the repository, runs one install, one build command and one start command. Nothing else. So:
- Keep ONE package.json at the repository root that owns install, build and start. If the frontend and backend live in separate folders, the root build script must install and build both (for example with npm workspaces), and the root start script must start the server.
- Anything the build needs (Vite, TypeScript, bundlers, CSS tooling) goes in "dependencies", not "devDependencies" — the platform may install production dependencies only. Test-only tools (Playwright, test runners) stay in devDependencies.
- Set "engines": { "node": "22.x" } in package.json. Node 20 is past end of life and current libraries, supabase-js included, refuse to start on it.
- If you can run npm install, include the resulting package-lock.json. If you cannot (for example your environment has no network access), pin every dependency to an exact version ("express": "4.21.2", not "^4.21.2") and say so.
- If the server is written in TypeScript, the build compiles it and the start command runs the compiled JavaScript. Never start production with ts-node, tsx watch, nodemon or a dev server.
- EVERY PAGE HAS A REAL ADDRESS. Each page — the home page, /admin, /admin/login, /orders, /policies/returns and so on — must load when someone types its address or presses refresh. List every page and its address in FLING.md.
- Serve each page by an explicit route BEFORE any catch-all (for example app.get(['/admin', '/admin/'], ...) sending admin.html), or make it a route in the client-side router you actually built. A page that only exists as admin.html, with a catch-all sending index.html for everything else, shows the HOME PAGE at /admin — the most common way an owner gets locked out of their own app.
- BOTH /admin AND /admin/ must work, and so must both forms of every other page. People type the address from memory and leave the slash off — or add one — and a 404 there reads as "the app is broken". Serve one and redirect the other with a 301, or serve both: give each page its own folder with an index.html (public/admin/index.html); in an Express app register both, app.get(['/admin', '/admin/'], ...). Test both by typing them.
- Only then, as the LAST middleware, a fallback for a client-side router: app.use((req, res, next) => (req.method === 'GET' && !req.path.startsWith('/api') ? res.sendFile(indexPath) : next())), followed by a JSON 404 for anything left. Never app.get('*'): it crashes Express 5 at startup, and npm installs Express 5 by default. On static hosting, add the same rewrites to the host's config so /admin reaches the admin page, not index.html.
- Keep module style consistent ("type": "module" with import, or CommonJS with require — never a mix that only works in dev).
- No postinstall scripts that download things, no steps that need a browser, and no files the start command expects that the build does not create.
- Every file the app imports must exist in the repository with exactly that name and letter case (the deploy server is case-sensitive).

---

BEFORE YOU HAND IT BACK, ASSUME THE DEPLOY FAILED
Pretend I have just come back and said: "The app (full-stack) part failed to deploy. Please fix it so it deploys cleanly. The deploy target is a hosting platform that expects a server that builds and starts, serving its own UI. Make sure the build succeeds and the start command boots a server listening on the port from the PORT environment variable. Check the build and start scripts and dependencies, and make sure it builds and starts with a clean install."
Fix everything that message would lead you to fix now, before I have to send it. First confirm the ZIP or repository really contains the whole project with package.json at its root — a deploy that sees only a README fails before anything else runs. Then delete node_modules and build output, run a clean install, run the exact build command, run npm run dev, which serves the files and routes /api to the functions, and open the app. Tell me the exact commands you ran and what happened.
If your environment cannot install packages or run a server, say so plainly — then at least syntax-check every file (node --check for JavaScript), re-read package.json against every import, and keep dependencies few and well known.

---

AUTHENTICATION SAFETY
Applies only if the app needs sign-in — do not add sign-in I did not ask for.
- Authentication must work behind a reverse proxy with HTTPS termination: configure proxy trust, and set cookies HttpOnly, SameSite, and Secure in production.
- For simple organiser/admin access, prefer cryptographically signed stateless session cookies or tokens over a database row per login.
- Never store plain-text passwords or passcodes. Use a modern password hash, and compare secrets in constant time.
- Name any signing value *_SESSION_SECRET or *_JWT_SECRET.
- A wrong password returns 401, never 500. A successful login must not depend on an unnecessary extra database write.
- Password forms include a username or email field (or a hidden, password-manager-compatible identifier).

---

I plan to build this with Claude.
Deliver the complete project as one downloadable ZIP file containing every file, ready to install and run — not snippets, not partial files, and nothing left for me to write.

---

EDIT IT YOURSELF — A SMALL CONTENT EDITOR AT /admin
- One owner signs in at /admin with a password, supplied as a private setting (ADMIN_PASSWORD, empty in .env.example) and compared in constant time. The session is a signed HttpOnly, SameSite, Secure cookie named with *_SESSION_SECRET. Every save is checked on the server; a secret link is not protection.
- Appearance: the accent is changeable from the four named swatches of THE LOOK above, plus a hex field, a light/dark choice, and my own logo — all through CSS custom properties on :root, with text on the accent recomputed so it always passes 4.5:1, a live preview, and a "back to the original" button.
- The editor shows a plain form for each thing that changes — never raw JSON, never code. Typical fields: business name, address, phone, WhatsApp number, email, opening hours with holiday exceptions, the items and prices on a menu or price list, a notice banner that can be switched off, photos, social links, and the page title and description search engines show.
- Photos upload through storage.from("site"), resized in the browser first. Never the server's disk.
- Saving takes effect on the live page straight away, and the editor links to the page so I can check it. Destructive changes (removing a menu section) confirm once.
- Validate as I type: a phone number that looks like a phone number, hours that make sense, a price that is a number. Friendly messages, never a crash.
- It must work on a phone — I will update the hours standing at the counter.

---

FAST & NO-FUSS

---

A BLOG THAT KEEPS EVERYTHING
Nothing a writer creates may ever be lost. The server's disk is wiped on every deploy and restart, so posts, settings, subscribers and images must NEVER live in files on the server — not a JSON file, not SQLite, not an uploads folder. That is the most common way a blog "works" and then silently empties itself.
- Posts live in PostgreSQL (a posts table: id, slug, title, excerpt, body, status, published_at, updated_at, plus tags, author and cover image), created by migrations like every other table. Settings and subscribers get their own tables.
- Images go through storage.from("blog"), resized in the browser first; the post stores the storage path.
- Drafts, published and scheduled posts. Scheduling needs no timer: a post is public once status is 'scheduled' or 'published' AND published_at is in the past, checked whenever a page is read. Nothing has to be running at the publish time.
- Keep the last ten versions of each post so a bad edit can be undone. This is the writer's content history, not app version history — Flinger keeps app versions separately.
- Search engines and AI assistants must be able to read every post: each post is real HTML at its own address (/posts/<slug>), rendered on the server or at build time — never an empty page filled in by JavaScript. Include a title and description per post, a canonical URL built from the incoming request, Open Graph tags, Article structured data (JSON-LD), /sitemap.xml, /rss.xml and /robots.txt.
- A slug that changes keeps working: the old address redirects to the new one.
- Subscribers sign up with an email address (double opt-in if you send email, with the provider's key as the only new line in .env.example) and the owner can export them as CSV. Never send newsletters on a timer: the owner presses send.
- The admin has: a dashboard (drafts, scheduled, recent), a post list with search, a writing screen with preview and autosave, settings (site name, description, author, social links, accent colour) and subscribers.
