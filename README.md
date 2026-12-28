# Flinger MCP server

**Your AI builds it. Flinger runs it.**

**Put the website or app your AI assistant just built online, without leaving the conversation.**

This [MCP](https://modelcontextprotocol.io) server connects Claude, Cursor and other AI tools to [Flinger](https://go.flinger.ai). Ask your assistant to publish your project and it gives you back a web address.

```
You:        Put this online.
Assistant:  Flinger deployed it: https://your-app.flinger.app
            Open this link within the hour to claim it and keep it: …
```

## Overview

### What is Flinger?

Flinger is an MCP server that puts the website or web app your AI assistant just built online, without you leaving the conversation. Ask Claude, Cursor, VS Code, Codex or any MCP client to "put this online", and it uploads the project and hands back a live web address.

You don't need an account, hosting setup, DNS or a deploy pipeline to try it. Your first app goes live straight away, with a link to claim it and keep it.

### Key features

- **One step from chat to live URL.** The `deploy` tool uploads a folder or a set of files and returns the address.
- **No signup to start.** Deploys without a key create an unclaimed app you can claim later.
- **Clear failures.** If a deploy is refused, you get the reason and, where known, the file, line and fix.
- **Skips secrets.** `.env` files, keys, certificates, credential folders and Terraform state are left out of uploads, and the reply lists what was skipped.
- **Safe by design.** It deletes an app only when you ask and confirm it by name, and only once you've signed it in (an account key can't). It can't buy domains, make payments or claim apps on your behalf.
- **Pick up where someone left off.** `download` puts an app's latest deployed code in a folder (secrets left out), so a tool signed in to a client's account can keep building it and redeploy to the same address.
- **Works in most AI clients.** Claude Code, Claude Desktop, Cursor, VS Code, Codex, GitHub Copilot, Gemini CLI, Cline, Devin, Qwen Code, Mistral Vibe and any stdio MCP client.
- **Open source** under the MIT license.

### Use cases

- **Prototypes:** share a working demo link minutes after your assistant writes it.
- **Small businesses:** get a menu, booking page or simple shop online without touching hosting.
- **Portfolios and landing pages:** publish a personal site straight from the chat.
- **Internal tools:** put a quick dashboard or form where your team can open it.
- **Iteration:** once signed in, ask for a change and redeploy to the same address.

### Look before you install

[![Flinger MCP server](https://glama.ai/mcp/servers/flingerapps/mcp/badges/score.svg)](https://glama.ai/mcp/servers/flingerapps/mcp)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-flingerapps-mcp-e111d4d2/badge.svg)](https://www.tensorblock.co/mcp/servers/github-flingerapps-mcp-e111d4d2)


Browse the tools and check the quality score on [Glama](https://glama.ai/mcp/servers/flingerapps/mcp), or test the server online with the [MCP Inspector](https://glama.ai/mcp/inspector).

## Quick start

No account or key is needed for a first try. Set up your app below, then ask your assistant: **"Put this project online with Flinger."**

All setups except the Claude Desktop extension need [Node.js](https://nodejs.org) 18 or newer.

### Claude Desktop

**Extension (no setup):** download [flinger.mcpb](https://flinger.ai/downloads/flinger.mcpb), double-click it and approve the install. It asks for your Flinger key, which you can leave empty. To update, install the newer file.

**Or edit the config:** Settings → Developer → Edit Config, add the [standard entry](#the-standard-entry), then quit and reopen Claude.

### Claude plugin (connector + skills)

The Flinger plugin adds the hosted connector and Flinger's skills (planning and building an app to Flinger's rules, then
getting it found on Google) to Claude Code, Cowork and the Claude app:

```
/plugin marketplace add flingerapps/mcp
/plugin install flinger@flinger
```

Then sign in to Flinger from `/mcp`. In the Claude app: Customize → Plugins → Add marketplace → `flingerapps/mcp`.

### Command line tools

| Tool | Run |
|---|---|
| Claude Code | `claude mcp add flinger -- npx -y flinger-mcp@latest` |
| Codex (CLI, IDE extension, ChatGPT desktop app) | `codex mcp add flinger -- npx -y flinger-mcp@latest` |
| GitHub Copilot CLI | `copilot mcp add flinger -- npx -y flinger-mcp@latest` |
| VS Code | `code --add-mcp '{"name":"flinger","type":"stdio","command":"npx","args":["-y","flinger-mcp@latest"]}'` |
| Grok Build | `grok mcp add flinger -- npx -y flinger-mcp@latest` |
| Devin Desktop (formerly Windsurf) and Devin CLI | `devin mcp add flinger -s user -- npx -y flinger-mcp@latest` |
| Cline CLI | `cline mcp add flinger --yes -- npx -y flinger-mcp@latest` |

### Apps with a config file

Add the [standard entry](#the-standard-entry) to the file for your app.

| App | File |
|---|---|
| Cursor | `~/.cursor/mcp.json` |
| GitHub Copilot (shared with the CLI) | `~/.copilot/mcp-config.json` |
| Antigravity CLI | `~/.gemini/config/mcp_config.json` |
| Gemini CLI | `~/.gemini/settings.json` |
| Devin Desktop | `~/.config/devin/mcp_config.json` |
| Qwen Code | `~/.qwen/settings.json` |
| Cline (editor extension) | MCP Servers → Configure → Configure MCP Servers |

### The standard entry

```json
{
  "mcpServers": {
    "flinger": {
      "command": "npx",
      "args": ["-y", "flinger-mcp@latest"]
    }
  }
}
```

If the file already has an `mcpServers` section, add only the `flinger` part inside it.

### Mistral Vibe CLI

Add to `~/.vibe/config.toml`:

```toml
[[mcp_servers]]
name = "flinger"
transport = "stdio"
command = "npx"
args = ["-y", "flinger-mcp@latest"]
```

### Any other MCP app

Use it if it can start a local (stdio) server: the command is `npx` and the arguments are `-y flinger-mcp@latest`.

### Chats in a browser

**Claude in the browser:** add Flinger from the [Claude connector directory](https://claude.ai/directory/connectors/flinger) and sign in to Flinger once. Or, in Settings → Connectors, choose **Add custom connector**, paste `https://mcp.flinger.ai/mcp` and sign in to Flinger once. Any other app that adds an MCP server by its address works the same way; [mcp.flinger.ai](https://mcp.flinger.ai) lists everything a connector form asks for.

In a browser chat that can't add a connector, copy **flinger.md** from [fling.md/install](https://fling.md/install) and paste it into the chat.

### As a remote connector (HTTP)

`flinger-mcp --http` serves MCP over Streamable HTTP at `POST /mcp` (port `$PORT`, default 8080), for platforms that connect to a URL instead of starting a local server. It is stateless and answers in JSON. Run it behind HTTPS on port 443 (the `Dockerfile` builds it).

- **Sign in with Flinger (OAuth 2.1):** clients find it on their own from the `401` and `/.well-known/oauth-protected-resource`. Authorization code with PKCE (S256), dynamic client registration, public clients. The person approves on Flinger's usual "sign this tool in" page; the connection then appears under Settings → Connected tools, where Revoke ends it at once.
- **Or an account key**, for clients without OAuth: `Authorization: Bearer <key>` or `X-Flinger-Key: <key>`, from Settings → Connected tools.
- Every request needs one or the other. Credentials are never logged or stored.
- **Tools:** `deploy` (write: `files`, optional `name`, `region` and `new`; returns the address and app id), `status` (read-only: one app), `list_apps` (read-only: every app with its id), `account` (read-only: plan, limits and usage), `download` (read-only: an app's latest code, in the reply; a big app a few files at a time, with only the changes sent back using `keep_rest`, or as a .zip through a one-time link from `deploy` with `upload_link`), `delete_app` (destructive: asks first, then needs the app's exact name). The app is sent as `files`, since a remote server can't read your folders.
- **Settings:** `PORT`, `PUBLIC_URL` (default `https://mcp.flinger.ai`), `FLINGER_API` (default production).
- **Pages for people and crawlers:** `GET /` is the setup in Markdown (everything a connector form asks for), plus `/llms.txt`, `/robots.txt` and `/sitemap.xml`.

## Signing in (optional)

| | Not signed in | Signed in |
|---|---|---|
| Where the app goes | A new **unclaimed** app, with a claim link | Straight into your Flinger account |
| How long it stays | About 1 hour unless you claim it | Under your account's plan |
| Deploying again | Updates the waiting app with the same name (same address and claim link) | Updates the app with the same name |
| Checking status, logs | Not available | Available |
| Rollback, keys, downloading code, deleting | Not available | Available |

There are three ways to sign in. You only need one, and the first two need no key:

1. **Claim an app.** When you open the claim link, leave **Also sign in the tool that sent it** ticked. The server is then signed in to your account.
2. **Ask for a sign-in link.** Tell your assistant "sign in to Flinger". It calls `sign_in` and gives you a link; open it, sign in and press **Approve**.
3. **Use an account key** (below). This is for setups that can't keep a file between runs.

Sign-in is remembered in `~/.flinger/mcp.json` (readable only by you; set `FLINGER_HOME` to move it). To sign out, remove the tool under Flinger → **Settings** → **Connected tools**, or delete that file.

### With an account key

To use a key, make one in [Flinger](https://go.flinger.ai) → **Settings** → **Connected tools**, then give it to the server as `FLINGER_KEY`.

- **Claude Desktop extension:** paste it into the extension's settings.
- **Command line:** Claude Code, Codex and Copilot CLI take `--env FLINGER_KEY=your-key` before the `--`. Run the tool's remove command first if you already added Flinger.
- **JSON config files:** add `env` to the entry:

```json
"flinger": {
  "command": "npx",
  "args": ["-y", "flinger-mcp@latest"],
  "env": { "FLINGER_KEY": "your-key" }
}
```

- **Mistral Vibe:** add `env = { FLINGER_KEY = "your-key" }` to the block.

An account key can deploy, check status and logs, roll back and set keys. It can't download code, read your app's data or delete apps: those need a link sign-in. Anyone who has your key can deploy to your account, so keep it out of your code and repositories. You can revoke it on the same screen.

## Tools

| Tool | What it does |
|---|---|
| `deploy` | Uploads a project folder (or a set of files) and returns its address. The app is named after the folder unless you give a name. If Flinger asks "update it, or a new app?", you choose: the same name updates it, and `new` makes a separate app. If Flinger refuses the app, you get the reason and, where known, the file, line and fix. |
| `status` | Says whether an app is live, building or failed. With no app named, lists your apps. Needs sign-in. |
| `sign_in` | Gives you a link to connect this server to your Flinger account, or says which account it is signed in to. Ask it to switch account to work on an app in someone else's account, such as a client's, once they approve. |
| `download` | Puts the latest deployed version of an app into a folder, so you can keep building it here. Secrets such as `.env` stay in Flinger. It won't replace files already in the folder unless you say so. Deploying that folder again with the app's name updates it at the same address. Needs a link sign-in (not an account key). |
| `logs` | The end of the app's logs: what it printed while running, and its last build. Passwords and keys are masked. Needs sign-in. |
| `rollback` | Puts the app back on the version before the current one (every part of a multi-part app together). Code only: its data stays as it is. Deploy again to go forward. Needs sign-in. |
| `set_keys` | Stores keys the app needs, such as `RESEND_API_KEY`, encrypted, and rebuilds it once. Values are never shown again. Needs sign-in. |
| `ask` | Answers a question about the app in plain words: its data ("how many orders today?"), what's broken, which version is live. Read-only. Needs a link sign-in (not an account key), since it reads your customers' data. |
| `delete_app` | Deletes an app for good: it goes offline and its database, files, saved versions and chat are removed. The first call changes nothing and says what would go. It deletes only when called again with the app's exact name, after you agree. Needs a link sign-in (not an account key). |

After an **update**, open your app and check that the change is there. Flinger reports whether an app is answering, not which version, and the previous version can stay up while the new one builds or if it fails.

## What gets uploaded

When you deploy a folder:

| Files | Limit |
|---|---|
| Text (code, HTML, CSS, JSON, SVG and so on) | 1 MB each, 8 MB in total |
| Images (PNG, JPEG, GIF, WebP, AVIF, BMP, ICO) and fonts (WOFF, WOFF2, TTF, OTF, EOT) | 8 MB each, 25 MB in total |

Files passed directly by the assistant, without a folder, are text only.

**Left out:**

- `node_modules`, `.git`, build caches and symlinks
- Video, audio, PDF and other binary files, so link to them by URL
- Files over the limits above
- Secrets: env files (`.env`, `prod.env`, `.dev.vars`), keys and certificates, SSH keys, credential folders (`.aws`, `.ssh`), `secrets.json`, `credentials.json`, service account files, Terraform state, and files containing a private key or registry token

The reply lists what was left out (apart from dependencies and tooling). Templates such as `.env.example` are uploaded. If your app needs a secret value, add it in Flinger under the app's keys.

> **Check your folder first.** This is not a full secret scanner: an API key typed directly into a source file will be uploaded with it. So will every image in the folder, including screenshots your app doesn't use.

## What it won't do

It deletes an app only when you ask and confirm it by name, and never with an account key. It doesn't change your app's data (`ask` only reads), and it can't buy domains, make payments or claim an app for you. Those stay with you.

## Settings

| Variable | Purpose |
|---|---|
| `FLINGER_KEY` | Your account key. Optional: signing in with a link does the same. |
| `FLINGER_HOME` | Where sign-in is remembered. Defaults to `~/.flinger`. |
| `FLINGER_API` | A different API address. Defaults to `https://go.flinger.ai/api`. |
| `FLINGER_PREVIEW_TOOLS` | Set to `0` to leave out `logs`, `rollback`, `set_keys` and `ask`. They are on by default. |

## For maintainers

| What | Where |
|---|---|
| Claude Desktop extension | `npm run mcpb` builds `build/flinger.mcpb` from [mcpb/manifest.json](mcpb/manifest.json) |
| Claude plugin (hosted connector + skills) | [plugins/claude](plugins/claude), listed by [.claude-plugin/marketplace.json](.claude-plugin/marketplace.json) |
| OpenAI plugin (ChatGPT and Codex directory) | [plugins/openai](plugins/openai), [live in ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6b17f990eaec8191b8b0db4d4ef8fabc) |
| Cursor plugin | [plugins/cursor](plugins/cursor), [live in the Cursor marketplace](https://cursor.com/marketplace/cursor/flinger) |
| Install notes for AI agents | [llms-install.md](llms-install.md) |
| Registry entry | [server.json](server.json) |

A release changes the version in the extension, the Cursor plugin and the registry entry; `npm test` fails if they disagree. Publish the npm package before the Cursor plugin, which starts that exact version.

The Claude and OpenAI plugins connect to the hosted server and carry their own version (the same for both). Their `skills/`
folders are generated: run `python3 scripts/build_plugins.py` in the Flinger repo, then bump that version. Check with
`claude plugin validate ./plugins/claude --strict` and `claude plugin validate .`.

The hosted server reads `OPENAI_APPS_CHALLENGE` (OpenAI's domain-verification token, served at
`/.well-known/openai-apps-challenge`), `PUBLIC_DISCOVERY_AGENTS` and `DESIGN_CARDS` (`design_review`'s looks show as picture
cards in the chat; `0` turns that off).

## Privacy and security

Deploying uploads the files you choose to Flinger. See Flinger's [privacy policy](https://flinger.ai/policy/) and [terms](https://flinger.ai/terms/). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

MIT, see [LICENSE](LICENSE).
