# Installing Flinger's MCP server

Instructions for an AI assistant that has been asked to install this server.

Flinger puts a website or web app online. The server runs locally over stdio and needs Node.js 18 or newer. It needs no account or key for a first deploy.

## Steps

1. Check Node.js with `node --version`. If it is missing or older than 18, ask the person to install it from https://nodejs.org.
2. Add this entry to the host's MCP settings. Keep every existing entry.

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

3. Restart or reload the host so it starts the server.
4. Confirm that the tools `deploy` and `status` are listed. Do not deploy anything just to test: a deploy puts files on the public internet.

## The key (optional)

A Flinger key lets deploys update apps in the person's account, and makes `status` work. Do not ask for it unless the person wants that. They make it in Flinger under Settings, Connected tools, and should add it to the settings themselves as the `FLINGER_KEY` environment variable. Never print it or write it into project files.

## Using it

Call `deploy` with the full path of the project folder, only when the person asks to publish. Give them the address, and the claim link if one is returned. Without a key, the app is removed after about an hour unless claimed.
