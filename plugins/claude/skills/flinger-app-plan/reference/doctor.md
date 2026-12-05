# The doctor — when it didn't go live, work out why yourself

Use this when a fling says **the build didn't succeed**, when it is **still building** long after it should be live,
or when the link opens but shows an error or a blank page. You are the doctor: gather the evidence, decide whose
fault it is, make the smallest change, check it, try again. Most failures are one line in a log.

## 1. Get the evidence

```
python scripts/fling.py --doctor <app-folder>
```

(`fling.py` prints the same automatically when a deploy fails.) You get:

- **State and stage** — did it fail **building** (`build`) or build fine and crash **on start** (`start`)?
- **What Flinger recognises** — a title, the cause and the fix, for failures Flinger has met before. Believe it.
- **Whose fault** — if it says the problem is on **Flinger's side**, the deploy ran older Flinger code. Do not change
  the app to chase it. Tell the person in one plain sentence and try again later.
- **The exact change** — when the log names a known cause (a missing module, a trailing comma in JSON…), the edit.
- **The end of the log** — the last 80 lines, with tokens, keys, passwords, emails and addresses already masked.

No log? A deploy that never reached the host has none — the reason is in the upload reply. A deploy that is still
queued has nothing to read yet; wait, or tell the person Flinger's worker hasn't started it.

## 2. Read the log like a doctor

- **Find the FIRST error, not the last line.** The last lines are usually the build giving up ("exit code 1",
  "Build failed"). The cause is above them. Scroll up to the first `Error`, `ERR!`, `Cannot find`, `failed`, `Traceback`.
- **Note the file and line.** `at src/App.jsx:14`, `File "app.py", line 9`. That is where to look.
- **Build or start?** Build failures are about files, dependencies and the build command. Start failures are about
  configuration, the port and the database.
- If you have a shell, **reproduce it**: `npm ci && npm run build`, or `python -c "import app"`. A failure you can
  see locally is a failure you can fix and check before flinging again.

## 3. What the usual messages mean

| You see | It usually means | Look at / change |
|---|---|---|
| `Cannot find module 'x'` / `ModuleNotFoundError: x` | a dependency isn't listed | add it to `package.json` `dependencies` (not dev) or `requirements.txt` |
| `Could not load ./img/logo.png` / `ENOENT` while bundling | the code imports a file that isn't in the folder | add the file, or remove the import (check upper/lower case) |
| `Unexpected token` / `Expected double-quoted property name` | a syntax error, often a trailing comma in JSON | the line *before* the one reported |
| `EADDRINUSE` / app exits straight away / "container stopped" | the server doesn't stay up or ignores the port | listen on `process.env.PORT` and keep the process running |
| `Missing parameter name at index … '*'` | Express 5 no longer takes `'*'` as a route | use `'/{*splat}'`, or pin `express` to `^4` |
| `Could not locate the Query Engine` (Prisma) | Prisma's engine for the wrong platform | Flinger normally fixes this — it's on Flinger's side |
| `SUPABASE_URL is undefined`, "the database is not connected" | the app reads a database setting the code never gets | don't hard-code it; Flinger injects it — keep `supabase/migrations/` in the folder and read it from the environment |
| `JavaScript heap out of memory` / `Killed` | the build ran out of memory | remove huge dependencies and committed build output |
| `engine "node" is incompatible` | wrong Node version | set `engines.node` in `package.json` |
| `lockfile` / `npm ci` can't install | `package-lock.json` is out of step | delete the lockfile or regenerate it |
| the page is blank, the build is fine | a script error in the browser, or paths that assume `/` | open the browser console; use relative paths |
| `permission denied for schema auth` (42501) on SQL that touches `auth.users` | that SQL ran as the app's **own server login**, which is not allowed into the sign-in schema. Flinger's own run of `supabase/migrations/` works with a foreign key to `auth.users` — checked on a real database | keep every `CREATE TABLE`/foreign key in `supabase/migrations/` and don't run migrations when the app starts (no ORM `migrate`/`sync` at boot); if a column only needs the user's id, a plain `uuid` column is fine |
| Google `redirect_uri_mismatch` / `invalid_client`; Facebook "URL blocked: the redirect URI is not whitelisted" | the sign-in return address the app sends isn't the one registered with the provider, or the client ID/secret is wrong | compare the **exact** address (scheme, host, path) the app sends with the one registered; register `https://<the app's address>/<callback path>`; re-check the key names and values with the person |
| Facebook: "App not set up" / only the owner can sign in | the Facebook app is still in Development mode | the person switches it to Live in the Meta dashboard (it asks for a privacy-policy link) |
| "Sign in with … isn't set up yet" shown by the app | the client's keys aren't in Flinger yet | the person adds them in Flinger, or hands them over for `fling.py --secrets-file` — see `reference/credentials.md` |
| the address says "This app isn't live yet" or doesn't resolve right after "Live" | a new address takes a minute or two to publish | wait, then try again — don't change anything |

If it isn't in the table, the log still says it. Quote the first error line when you explain.

## Live, but wrong

**"Live" means the build finished, not that the database arrived.** A migration that fails is reported but does *not* stop
the deploy, so an app can be live with pages that load and a database that is empty or short of tables. `fling.py` now warns
about this right after "Live", and `--doctor` lists the tables the migrations create against the tables the database has. If
tables are missing: find the **first** migration that fails (run the files in order against a fresh Postgres, locally if you
can), fix that statement, fling again. Usual causes: a reference to something that doesn't exist yet, a syntax error, or an
earlier statement in the same file that failed.

A page that loads proves little. If the app is live and something is off — data missing, buttons that do nothing, an error
after a click — **call the app's own endpoints** (what its pages request, such as `/api/...`) and read the answer. An empty
list, a 500 or "the database is not connected" says more than the page does. Then run `--doctor`: it reads the app's
runtime log as well as the build log.

## 4. Fix it, check it, try again

1. Make the **smallest** change that addresses the first error. Don't rewrite the app.
2. `python scripts/check.py <app-folder>` — the same checks Flinger enforces.
3. `python scripts/fling.py <app-folder>` again. Signed in, it **updates** the same app; unsigned, it makes a **new**
   unclaimed app with a new claim link — say so.
4. If it still fails, run `--doctor` again and read the new first error. A *different* error means you made progress.

## 5. Know when to stop

- **Three attempts at most.** Each time, say in one line what you changed and why.
- **The same error twice** after you changed what it points to: stop and tell the person what you tried.
- **Flinger's side, or no log at all:** stop. You cannot fix a platform problem by editing the app.
- **Never** paste a secret into the app or the chat to get it through. Settings an app needs are added in Flinger's
  chat, never written into code.
- Say it plainly: what failed, in a sentence a non-developer follows, then what you are doing about it.

## 6. After it's live

Once an app is claimed, Flinger keeps watching it: when it keeps failing, it reads the host's logs and posts a fix
in the app's chat. Tell the person that — they don't have to babysit it.
