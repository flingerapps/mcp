# Flinger for Cursor

Ask Cursor to put your project online and get back its web address.

## What it runs and sends

This plugin starts the [flinger-mcp](https://www.npmjs.com/package/flinger-mcp) server on your computer with npx, pinned to one version. When you ask for a deploy, the server uploads the text files, images and fonts in the folder you name to Flinger at go.flinger.ai. It leaves common secret files, dependencies and other binary files on your computer. It is not a full secret scanner, so check your folder first.

## Use

Ask: "Use Flinger to put this folder online."

Without a key, each deploy makes a new app with a claim link, removed after about an hour unless you claim it. To update apps in your account, set FLINGER_KEY in the environment Cursor runs in.

## Skills

- flinger-app-plan turns a plain-language wish into a build plan with the deploy rules Flinger enforces, then builds it.
- flinger-findable gets a claimed app found on Google and in AI answers (robots.txt, sitemap, llms.txt, structured data).

A rule also tells Cursor to reach for Flinger when you ask to put something online.

## Tools

- deploy puts a project online, or updates it at the same address.
- status says whether an app is live, building or failed.
- sign_in connects the tool to your Flinger account with a link you approve.
- download puts an app's latest code in a folder, so you can keep building it.
- logs, rollback, set_keys and ask: read an app's logs, put back its previous version, store keys it needs, and ask about its data.
- delete_app deletes an app, only after you confirm it by name.

Everything except deploy needs the tool signed in. It cannot buy domains or make payments.
