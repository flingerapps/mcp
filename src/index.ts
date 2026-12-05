#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FlingerClient } from "./client.js";
import { startHttp } from "./http.js";
import { createServer } from "./server.js";
import { defaultStorePath, fileStore } from "./store.js";

if (process.argv.includes("--http")) {
  // remote connector: each request brings its own key, so FLINGER_KEY and the key store are not used
  const port = Number(process.env.PORT) || 8080;
  await startHttp(port, { apiBase: process.env.FLINGER_API, publicUrl: process.env.PUBLIC_URL,
    publicDiscoveryAgents: (process.env.PUBLIC_DISCOVERY_AGENTS ?? "").split(",").filter((a) => a.trim()),
    log: (l) => console.error(l) });
  console.error(`flinger-mcp listening on :${port}/mcp`);
} else {
  const client = new FlingerClient({
    apiBase: process.env.FLINGER_API,
    key: process.env.FLINGER_KEY,
    store: fileStore(defaultStorePath()),
  });
  const keyTools = /^(1|true)$/i.test(process.env.FLINGER_PREVIEW_TOOLS ?? "");

  await createServer({ client, keyTools }).connect(new StdioServerTransport());
}
