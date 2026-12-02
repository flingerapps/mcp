#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FlingerClient } from "./client.js";
import { createServer } from "./server.js";

const client = new FlingerClient({ apiBase: process.env.FLINGER_API, key: process.env.FLINGER_KEY });
const keyTools = /^(1|true)$/i.test(process.env.FLINGER_PREVIEW_TOOLS ?? "");

await createServer({ client, keyTools }).connect(new StdioServerTransport());
