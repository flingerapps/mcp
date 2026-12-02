// The MCP surface: what an assistant is told about Flinger and which tools it can call.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { VERSION } from "./client.js";
import * as tools from "./tools.js";

const INSTRUCTIONS =
  "Flinger puts websites and web apps online. Use `deploy` when the person asks to publish, host, deploy, share " +
  "or make live a site or app. Deploying makes it reachable by anyone with the address, so only do it when they " +
  "ask. Always give them the address, and the claim link when one is returned. After an update, don't say the " +
  "change is live until the app has been opened and checked. If Flinger refuses a deploy or asks a question, " +
  "fix the cause or ask the person; don't just retry.";

const LIMITS =
  " With `path`, text files, images and fonts are uploaded; video, audio, PDF and other binary files are not. " +
  "Limits: no delete (the person does that in Flinger); one deploy at a time per app.";
const run = (r: tools.ToolResult) => ({ content: [{ type: "text" as const, text: r.text }], isError: r.isError });

// Hints hosts use to decide what to ask the person about. Every tool talks to Flinger over the network.
const READS = { readOnlyHint: true, openWorldHint: true };
const CHANGES = { readOnlyHint: false, destructiveHint: true, openWorldHint: true }; // can replace what is live

export function createServer(deps: tools.Deps): McpServer {
  const server = new McpServer({ name: "flinger", version: VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "deploy",
    {
      title: "Deploy to Flinger",
      description:
        "Put a website or web app online (publish, host, make it live) with Flinger and return its address. " +
        "Pass `path` (the project folder) or `files`. " +
        "With a Flinger key, the same `name` as an existing app updates that app at the same address. Without a key every " +
        "deploy makes a new unclaimed app, taken down after about 1 hour unless the person claims it with the link returned." + LIMITS,
      inputSchema: {
        path: z.string().optional().describe("Absolute path to the project folder"),
        files: z.record(z.string(), z.string()).optional().describe("Alternatively, { relativePath: textContent }"),
        name: z.string().optional().describe("App name (default: the folder's name). With a key, the same name updates that app"),
        region: z.string().optional().describe("Data region; only when Flinger asks the person to choose"),
      },
      annotations: { ...CHANGES, idempotentHint: false },
    },
    // the host introduces itself when it connects, so its name is read at call time
    async (a) => run(await tools.deploy({ ...deps, host: server.server.getClientVersion()?.name }, a)),
  );

  server.registerTool(
    "status",
    {
      title: "App status",
      description:
        "Is the app up? Returns a plain sentence (live / building / failed and why) and its address. With no `app`, lists the account's apps. Needs FLINGER_KEY.",
      inputSchema: { app: z.string().optional().describe("App name, address or id") },
      annotations: READS,
    },
    async (a) => run(await tools.status(deps, a)),
  );

  // logs, rollback, set_keys and ask call routes the Flinger API doesn't serve yet. Offering a tool that
  // always fails wastes the person's time, so they stay off until asked for.
  if (!deps.keyTools) return server;

  server.registerTool(
    "logs",
    {
      title: "App logs",
      description: "Recent log lines from the app, to diagnose a problem. Needs FLINGER_KEY.",
      inputSchema: { app: z.string(), lines: z.number().int().min(1).max(500).optional() },
      annotations: READS,
    },
    async (a) => run(await tools.logs(deps, a)),
  );

  server.registerTool(
    "rollback",
    {
      title: "Roll back app",
      description: "Put the app back on its previous version. Recoverable: deploy again to return to the newer one. Needs FLINGER_KEY.",
      inputSchema: { app: z.string() },
      annotations: CHANGES,
    },
    async (a) => run(await tools.rollback(deps, a)),
  );

  server.registerTool(
    "set_keys",
    {
      title: "Set app keys",
      description: "Store keys the app asked for (e.g. RESEND_API_KEY). Values are write-only: they are never shown again. Cannot delete keys. Needs FLINGER_KEY.",
      inputSchema: { app: z.string(), keys: z.record(z.string(), z.string()).describe("{ NAME: value }") },
      annotations: CHANGES,
    },
    async (a) => run(await tools.setKeys(deps, a)),
  );

  server.registerTool(
    "ask",
    {
      title: "Ask app data",
      description: "Ask the app's own data a question in plain words, e.g. 'how many products do I have'. Read-only. Needs FLINGER_KEY.",
      inputSchema: { app: z.string(), question: z.string() },
      annotations: READS,
    },
    async (a) => run(await tools.ask(deps, a)),
  );

  return server;
}
