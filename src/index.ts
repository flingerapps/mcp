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
    openaiChallenge: process.env.OPENAI_APPS_CHALLENGE,
    // public by design (anyone can fetch it), so it lives here; MUSE_CHALLENGE replaces it if Muse issues a new one
    museChallenge: process.env.MUSE_CHALLENGE ?? "a146d9a38c237615c2f7e57f582c93e6abec4544980256993aa08e3e231a0815",
    designCards: !/^(0|false|no|off)$/i.test((process.env.DESIGN_CARDS ?? "").trim()), // on unless switched off
    log: (l) => console.error(l) });
  console.error(`flinger-mcp listening on :${port}/mcp`);
} else {
  const client = new FlingerClient({
    apiBase: process.env.FLINGER_API,
    key: process.env.FLINGER_KEY,
    store: fileStore(defaultStorePath()),
  });
  const keyTools = !/^(0|false|no|off)$/i.test((process.env.FLINGER_PREVIEW_TOOLS ?? "").trim()); // on unless switched off

  await createServer({ client, keyTools }).connect(new StdioServerTransport());
}
