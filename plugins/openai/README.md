# Flinger plugin for ChatGPT and Codex

Describe the website or web app your business needs and get it online at a real address with Flinger.

## What's inside

- **The Flinger connector** (`https://mcp.flinger.ai/mcp`). You sign in to Flinger once (OAuth) and can revoke it any time in
  Flinger → Settings → Connected tools.
  - `deploy` puts an app online, or updates it at the same address.
  - `status` says whether an app is live, building or failed.
  - `list_apps` lists the apps in your account.
  - `account` shows your plan and usage.
  - `download` returns an app's latest code, to keep building it. Secrets stay in Flinger.
  - `delete_app` deletes an app. Its first call deletes nothing and says what would go; it deletes only when called again
    with the app's exact name, after you agree.
- **Skills:**
  - `flinger-app-plan` asks what you want, plans and designs the app, and builds it to the rules Flinger checks before every deploy.
  - `flinger-findable` gets an app you own found on Google and in AI answers.

## What it sends

A deploy sends the app's files to Flinger. Keep secrets out of them: Flinger keeps an app's keys separately, encrypted, and
never returns them. The connector can't buy domains, take payments or claim an app for anyone.

Support: support@flinger.ai · [Privacy](https://flinger.ai/policy/) · [Terms](https://flinger.ai/terms/) · Source: https://github.com/flingerapps/mcp
