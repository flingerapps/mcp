# Installing Flinger's MCP server

Instructions for an AI assistant that has been asked to install this server ("connect Flinger", "add the Flinger MCP", "connect mcp.flinger.ai").

Flinger puts a website or web app online. No API key is needed: the person signs in to Flinger once, in their browser, and approves the tool. They can revoke it any time in Flinger, under Settings, Connected tools.

## Claude Code (recommended: the hosted connector)

1. Run:

   ```
   claude mcp add --transport http flinger https://mcp.flinger.ai/mcp
   ```

   Add `--scope user` to make it available in every project.
2. Ask the person to run `/mcp`, pick **flinger** and sign in to Flinger in the browser that opens (OAuth). Nothing to copy or paste.
3. Confirm that the tools `deploy` and `status` are listed. Do not deploy anything just to test: a deploy puts files on the public internet.

For Flinger's skills as well as the connector, install the plugin instead: `/plugin marketplace add flingerapps/mcp`, then `/plugin install flinger@flinger`, then sign in from `/mcp`.

## Claude on the web, desktop or mobile

Claude can't add a connector by itself there. Tell the person to add Flinger from the [Claude directory](https://claude.ai/directory/connectors/flinger), or under Settings, Connectors, **Add custom connector** with the URL `https://mcp.flinger.ai/mcp`, then sign in to Flinger once.

## Any other AI app

- **Connects to MCP servers by URL:** add `https://mcp.flinger.ai/mcp` (Streamable HTTP). Sign-in is OAuth with dynamic client registration; [mcp.flinger.ai](https://mcp.flinger.ai) lists everything a connector form asks for.
- **Starts local servers only:** needs Node.js 18 or newer (check with `node --version`). Add this entry to the host's MCP settings, keeping every existing entry, then restart or reload the host:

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

  To deploy into the person's account, call the `sign_in` tool: it gives a link for the person to open and approve, and is remembered across sessions. Without signing in, a deploy makes an unclaimed app that is removed after about an hour unless the person claims it.

## Using it

Call `deploy` only when the person asks to publish. Give them the address, and the claim link if one is returned. If Flinger asks a question (update or new app, region, always-on), put it to the person and deploy again with their answer. Don't say an update is live until the app has been opened and checked.
