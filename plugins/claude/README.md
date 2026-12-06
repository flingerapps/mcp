# Flinger for Claude

Ask Claude to build a site or web app for your business and put it online at a real address.

## Install

Claude Code:

```
/plugin marketplace add flingerapps/mcp
/plugin install flinger@flinger
```

Then run `/mcp`, pick **flinger** and sign in to Flinger. You approve the connection once, and you can revoke it any time
in Flinger → Settings → Connected tools.

Claude (web, desktop) and Cowork: Customize → Plugins → Add → Add marketplace → `flingerapps/mcp`, install **Flinger**, then
connect it under the plugin's Connectors tab.

## What's inside

- **The Flinger connector** (`https://mcp.flinger.ai/mcp`), signed in to your Flinger account:
  - `deploy` puts an app online, or updates it at the same address.
  - `status` says whether an app is live, building or failed.
  - `list_apps` lists the apps in your account.
  - `account` shows your plan and usage.
  - `download` gives an app's latest code, to keep building it. Secrets stay in Flinger.
  - `delete_app` deletes an app, only after you confirm it by name.
- **Skills:**
  - `flinger-app-plan` asks what you want, plans and designs the app, and builds it to Flinger's deploy rules.
  - `flinger-findable` gets a claimed app found on Google and in AI answers: robots.txt, sitemap, llms.txt, structured data and an FAQ.

## What it sends

When you ask for a deploy, Claude sends the app's files (text, images and fonts) to Flinger at go.flinger.ai. Keep secrets
out of the files: Flinger stores an app's keys separately, encrypted, and never sends them back.

The skills also talk to Flinger at go.flinger.ai, which is the same service as the connector under another address:
they read Flinger's current deploy rules there, and, when Claude writes an app, they can post the app's files to its
checker (`/api/v1/preflight`) before a deploy. Nothing is sent to any other service.

The connector can't buy domains, make payments or claim an app for anyone. Those stay with you.

## Running the server on your computer instead

The same tools, plus `logs`, `rollback`, `set_keys` and `ask`, are on npm as
[flinger-mcp](https://www.npmjs.com/package/flinger-mcp): `npx -y flinger-mcp@latest`. See the
[main README](https://github.com/flingerapps/mcp#readme).

Support: support@flinger.ai · [Privacy](https://flinger.ai/policy/) · [Terms](https://flinger.ai/terms/)
