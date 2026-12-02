# Flinger for Cursor

Ask Cursor to put your project online and get back its web address.

## What it runs and sends

This plugin starts the [flinger-mcp](https://www.npmjs.com/package/flinger-mcp) server on your computer with npx, pinned to one version. When you ask for a deploy, the server uploads the text files, images and fonts in the folder you name to Flinger at go.flinger.ai. It leaves common secret files, dependencies and other binary files on your computer. It is not a full secret scanner, so check your folder first.

## Use

Ask: "Use Flinger to put this folder online."

Without a key, each deploy makes a new app with a claim link, removed after about an hour unless you claim it. To update apps in your account, set FLINGER_KEY in the environment Cursor runs in.

## Tools

- deploy puts a project online.
- status says whether an app is live, building or failed. It needs a key.

It cannot delete apps, buy domains or make payments.
