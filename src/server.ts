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
  "fix the cause or ask the person; don't just retry. No sign-in is needed to deploy. To deploy into the person's " +
  "account (and update apps by name), use sign_in, or have them tick \"sign in the tool\" when claiming; it is remembered.";

const LIMITS =
  " With `path`, text files, images and fonts are uploaded; video, audio, PDF and other binary files are not. " +
  "Limits: no delete (the person does that in Flinger); one deploy at a time per app.";
const run = (r: tools.ToolResult) => ({ content: [{ type: "text" as const, text: r.text }], isError: r.isError });

// Hints hosts use to decide what to ask the person about. Every tool talks to Flinger over the network.
const READS = { readOnlyHint: true, openWorldHint: true };
const CHANGES = { readOnlyHint: false, destructiveHint: true, openWorldHint: true }; // can replace what is live

const HOSTED_INSTRUCTIONS =
  "Flinger puts websites and web apps online. Every tool acts on the Flinger account this connector is signed in to. " +
  "Use `deploy` only when the person asks to publish, host or update a site: it makes the app reachable by anyone " +
  "with the address. Always give them the address. After an update, don't say the change is live until the app has " +
  "been opened and checked. If Flinger refuses a deploy or asks a question, fix the cause or ask the person; don't just retry.";

/** The tools offered when served over HTTP (a remote connector): small, explicit, and all keyed to one account. */
function registerHosted(server: McpServer, deps: tools.Deps): McpServer {
  server.registerTool(
    "deploy",
    {
      title: "Deploy to Flinger",
      description:
        "WRITE. Put a website or web app online in the account, or update it, and return its address and app id. " +
        "The same `name` as an existing app updates that app at the same address (what is live can be replaced). " +
        "Pass the app as `files`: { relativePath: textContent }. Images and fonts go as \"__FORGE_B64__\" + base64 of the bytes. " +
        "Secrets files (.env, keys) are refused. Limits: 1 MB a text file, 8 MB of text in all; no delete.",
      inputSchema: {
        files: z
          .record(z.string(), z.string())
          .describe("The app: { relativePath: content }, e.g. { \"index.html\": \"<!doctype html>…\" }"),
        name: z.string().optional().describe("App name. The same name as an existing app updates it"),
        region: z.string().optional().describe("Data region; only when Flinger asks the person to choose"),
      },
      annotations: { ...CHANGES, idempotentHint: false },
    },
    async (a) => run(await tools.deploy({ ...deps, host: server.server.getClientVersion()?.name }, a)),
  );

  server.registerTool(
    "status",
    {
      title: "App status",
      description:
        "READ-ONLY. Is one app up? Returns live / building / failed (and why) and its address, e.g. to confirm an update has come up.",
      inputSchema: { app: z.string().describe("App name, address or id (from deploy or list_apps)") },
      annotations: READS,
    },
    async (a) => run(await tools.status(deps, a)),
  );

  server.registerTool(
    "list_apps",
    {
      title: "List apps",
      description: "READ-ONLY. Every app in the account, one per line: name, state, address and app id.",
      inputSchema: {},
      annotations: READS,
    },
    async () => run(await tools.listApps(deps)),
  );

  server.registerTool(
    "account",
    {
      title: "Flinger account",
      description: "READ-ONLY. Which Flinger account this is, its plan, what the plan allows and how much is used, including whether there is room for another app.",
      inputSchema: {},
      annotations: READS,
    },
    async () => run(await tools.account(deps)),
  );

  return server;
}

export function createServer(deps: tools.Deps): McpServer {
  if (deps.hosted)
    return registerHosted(new McpServer({ name: "flinger", version: VERSION }, { instructions: HOSTED_INSTRUCTIONS }), deps);
  const server = new McpServer({ name: "flinger", version: VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "deploy",
    {
      title: "Deploy to Flinger",
      description:
        "Put a website or web app online (publish, host, make it live) with Flinger and return its address. " +
        "Pass `path` (the project folder) or `files`. " +
        "When this tool is signed in (sign_in, or the person claimed an earlier app and signed the tool in) or FLINGER_KEY is set, " +
        "the same `name` as an existing app updates that app at the same address. Otherwise every deploy makes a new unclaimed " +
        "app, taken down after about 1 hour unless the person claims it with the link returned." + LIMITS,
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
        "Is the app up? Returns a plain sentence (live / building / failed and why) and its address. With no `app`, lists the account's apps. Needs the tool signed in (sign_in) or FLINGER_KEY.",
      inputSchema: { app: z.string().optional().describe("App name, address or id") },
      annotations: READS,
    },
    async (a) => run(await tools.status(deps, a)),
  );

  server.registerTool(
    "sign_in",
    {
      title: "Sign in to Flinger",
      description:
        "Connect this tool to the person's Flinger account: returns a link they open and approve (no key to copy). " +
        "Remembered across sessions. Call again after they approve to confirm, or to see which account it is signed in to. " +
        "Only when the person wants their apps in their account, or an account tool said this tool isn't signed in.",
      inputSchema: {
        switch_account: z.boolean().optional().describe("true to sign in to a different account than the current one"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async (a) => run(await tools.signIn(deps, a)),
  );

  // logs, rollback, set_keys and ask call routes the Flinger API doesn't serve yet. Offering a tool that
  // always fails wastes the person's time, so they stay off until asked for.
  if (!deps.keyTools) return server;

  server.registerTool(
    "logs",
    {
      title: "App logs",
      description: "Recent log lines from the app, to diagnose a problem. Needs the tool signed in (sign_in) or FLINGER_KEY.",
      inputSchema: { app: z.string(), lines: z.number().int().min(1).max(500).optional() },
      annotations: READS,
    },
    async (a) => run(await tools.logs(deps, a)),
  );

  server.registerTool(
    "rollback",
    {
      title: "Roll back app",
      description: "Put the app back on its previous version. Recoverable: deploy again to return to the newer one. Needs the tool signed in (sign_in) or FLINGER_KEY.",
      inputSchema: { app: z.string() },
      annotations: CHANGES,
    },
    async (a) => run(await tools.rollback(deps, a)),
  );

  server.registerTool(
    "set_keys",
    {
      title: "Set app keys",
      description: "Store keys the app asked for (e.g. RESEND_API_KEY). Values are write-only: they are never shown again. Cannot delete keys. Needs the tool signed in (sign_in) or FLINGER_KEY.",
      inputSchema: { app: z.string(), keys: z.record(z.string(), z.string()).describe("{ NAME: value }") },
      annotations: CHANGES,
    },
    async (a) => run(await tools.setKeys(deps, a)),
  );

  server.registerTool(
    "ask",
    {
      title: "Ask app data",
      description: "Ask the app's own data a question in plain words, e.g. 'how many products do I have'. Read-only. Needs the tool signed in (sign_in) or FLINGER_KEY.",
      inputSchema: { app: z.string(), question: z.string() },
      annotations: READS,
    },
    async (a) => run(await tools.ask(deps, a)),
  );

  return server;
}
