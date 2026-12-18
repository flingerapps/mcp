// The MCP surface: what an assistant is told about Flinger and which tools it can call.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { VERSION } from "./client.js";
import * as tools from "./tools.js";
import { CARDS_TOOL_META, registerCards } from "./cards.js";

const INSTRUCTIONS =
  "Flinger puts websites and web apps online. Use `deploy` when the person asks to publish, host, deploy, share " +
  "or make live a site or app. Deploying makes it reachable by anyone with the address, so only do it when they " +
  "ask. Always give them the address, and the claim link when one is returned. After an update, don't say the " +
  "change is live until the app has been opened and checked. If Flinger refuses a deploy or asks a question, " +
  "fix the cause or ask the person; don't just retry. No sign-in is needed to deploy. To deploy into the person's " +
  "account (and update apps by name), use sign_in, or have them tick \"sign in the tool\" when claiming; it is remembered." +
  " Before building a site or app, call `design_guide` and follow it. For a landing, campaign, launch, product or portfolio page, build it bold, live and animation-rich (scroll scenes, a moving background, a 3D hero: the thing itself when it is physical, otherwise an object from the business's own world) even if the person doesn't ask; a working tool stays calm, with one small 3D object of its subject that never covers the work. Once an app is live, `design_review` has Pilot score it; the first time it also suggests other looks the person can choose (offer that, and show them), later reviews give only small refinements. Pass `asked: true` only when the person asked for the review, and `revamp: true` only when they asked for a complete revamp.";

const LIMITS =
  " With `path`, text files, images and fonts are uploaded; video, audio, PDF and other binary files are not. " +
  "Limits: one deploy at a time per app.";
const run = (r: tools.ToolResult) => ({
  content: [
    { type: "text" as const, text: r.text },
    ...(r.images ?? []).flatMap((i) => [
      { type: "text" as const, text: `${i.name}:` },
      { type: "image" as const, mimeType: i.mimeType, data: i.data },
    ]),
  ],
  isError: r.isError,
  ...(r.structured ? { structuredContent: r.structured } : {}),
});

// Hints hosts use to decide what to ask the person about. Every tool talks to Flinger over the network.
const READS = { readOnlyHint: true, destructiveHint: false, openWorldHint: true };
const CHANGES = { readOnlyHint: false, destructiveHint: true, openWorldHint: true }; // can replace what is live

const DELETE_DESC =
  "DESTRUCTIVE. Deletes an app from the account for good, when the person asks to delete or take down an app: it goes " +
  "offline and its database, files, saved versions and chat are removed; nothing can bring it back. A call without " +
  "`confirm` changes nothing and returns what would be removed, to put to the person. A call with `confirm` set to the " +
  "app's exact name, after the person agrees, deletes it. Needs a signed-in tool (the account key can't delete).";
const DELETE_INPUT = {
  app: z.string().describe("App name, address or id"),
  confirm: z.string().optional().describe("The app's exact name, only after the person has said yes to deleting it"),
};
function registerDelete(server: McpServer, deps: tools.Deps): void {
  server.registerTool(
    "delete_app",
    {
      title: "Delete app",
      description: DELETE_DESC,
      inputSchema: DELETE_INPUT,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    async (a) => run(await tools.deleteApp(deps, a)),
  );
}

const DESIGN_GUIDE_DESC =
  "READ-ONLY. Flinger's short design guide, to read BEFORE building a site or app: ask whichever of its short intake questions the person hasn't already answered, pick one of its looks " +
  "(exact colours, type, layout, motion, pictures), write a one-line motion plan, use the listed libraries, and avoid the tells of generated " +
  "design. Movement is suggested, never required, and a working tool stays calm with only a small 3D touch. Needs no sign-in.";

const LIBRARIES_DESC =
  "READ-ONLY, Pro. Which libraries and outside services (payments, email, sign-in, databases) an app depends on that have a newer version, " +
  "a security advisory, a deprecation or release news, taken from the app's own code. Use it when the person asks whether the app is up to date " +
  "or secure, or after a deploy on a Pro account. Information only: change nothing unless the person asks.";

const MEDIC_DESC =
  "READ-ONLY, Pro. Medic's latest automatic test run of a live app: which pages, API routes and flows pass or fail, and what changed since the last run. " +
  "Pass sheet to get a Jira-style CSV of the failures (bugs) or of every check (all). Use it after a deploy or when the person asks if the app still works. " +
  "Nothing is changed; fix what fails only if the person asks.";

const DESIGN_DESC =
  "READ-ONLY. Checks the design of a live app: opens it at phone, tablet and desktop width, scores it out of 100, lists what to fix and " +
  "suggests other visual styles. Use it once an app is live, or when the person asks how it looks. Nothing is changed; if the person " +
  "picks a fix or a style, make the change and deploy again.";

const HOSTED_INSTRUCTIONS =
  "Flinger puts websites and web apps online. Every tool acts on the Flinger account this connector is signed in to. " +
  "Use `deploy` only when the person asks to publish, host or update a site: it makes the app reachable by anyone " +
  "with the address. Always give them the address. After an update, don't say the change is live until the app has " +
  "been opened and checked. If Flinger refuses a deploy or asks a question, fix the cause or ask the person; don't just retry." +
  " Before building a site or app, call `design_guide` and follow it. For a landing, campaign, launch, product or portfolio page, build it bold, live and animation-rich (scroll scenes, a moving background, a 3D hero: the thing itself when it is physical, otherwise an object from the business's own world) even if the person doesn't ask; a working tool stays calm, with one small 3D object of its subject that never covers the work. Once an app is live, `design_review` has Pilot score it; the first time it also suggests other looks the person can choose (offer that, and show them), later reviews give only small refinements. Pass `asked: true` only when the person asked for the review, and `revamp: true` only when they asked for a complete revamp.";

/** The tools offered when served over HTTP (a remote connector): small, explicit, and all keyed to one account. */
function registerHosted(server: McpServer, deps: tools.Deps): McpServer {
  server.registerTool(
    "deploy",
    {
      title: "Deploy to Flinger",
      description:
        "WRITE. Put a website or web app online in the account, or update it, and return its address and app id. " +
        "The same `name` as an existing app updates that app at the same address (what is live can be replaced). " +
        "Pass the app as `files`: { relativePath: textContent }. For an existing app too big to type out, pass `name` and " +
        "`upload_link: true` instead: you get a one-time link to fetch its code and send back a .zip. Images and fonts go as \"__FORGE_B64__\" + base64 of the bytes. " +
        "Secrets files (.env, keys) are refused. Limits: 1 MB a text file, 8 MB of text in all.",
      inputSchema: {
        files: z
          .record(z.string(), z.string())
          .optional()
          .describe("The app: { relativePath: content }, e.g. { \"index.html\": \"<!doctype html>…\" }"),
        upload_link: z
          .boolean()
          .optional()
          .describe("true (with `name`, no `files`) for a one-time link that takes a .zip: for big apps, when you can run code and reach Flinger"),
        keep_rest: z
          .boolean()
          .optional()
          .describe("true to update an existing app by sending only the files you changed or added, each whole; its other files stay. Needs `name`"),
        remove: z.array(z.string()).optional().describe("With keep_rest: paths of files to delete from the app"),
        name: z.string().optional().describe("App name. The same name as an existing app updates it"),
        region: z.string().optional().describe("Data region; only when Flinger asks the person to choose"),
        new: z.boolean().optional().describe("true only when Flinger asked \"update it, or a new app?\" and the person chose a new app"),
        always_on: z
          .boolean()
          .optional()
          .describe("true only when Flinger asked whether to put it online as an always-on app and the person said yes"),
        session_url: z
          .string()
          .optional()
          .describe(
            "The web address of THIS chat or session, ONLY if you can actually read it. The owner gets a link back here on " +
              "their Flinger dashboard. Never guess, build or remember one; most chats can't see it, so leave it out",
          ),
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

  server.registerTool(
    "download",
    {
      title: "Get an app's code",
      description:
        "READ-ONLY. The latest deployed version of an app's code, to keep building it in this chat: every text file in the " +
        "reply (secrets such as .env are never included; images and fonts are named only). A big app comes in parts: the first " +
        "call lists its files, then ask for the ones you need with `files`. Deploy the changes with the same `name`, and " +
        "`keep_rest: true` if you send only the changed files.",
      inputSchema: {
        app: z.string().describe("App name, address or id (from list_apps)"),
        files: z.array(z.string()).optional().describe("Big apps: the paths to read, from the list an earlier call returned"),
        part: z.number().int().min(1).optional().describe("Which part of a file too big for one reply"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.download(deps, a)),
  );

  server.registerTool(
    "design_guide",
    {
      title: "Design guide",
      description: DESIGN_GUIDE_DESC,
      inputSchema: { runtime: z.enum(["static", "react", "next"]).optional().describe("What the app is built with; default static") },
      annotations: READS,
    },
    async (a) => run(await tools.designGuide(deps, a)),
  );

  server.registerTool(
    "design_review",
    {
      title: "Design review",
      description: DESIGN_DESC,
      inputSchema: {
        app: z.string().optional().describe("App name, address or id. Leave out for the app just deployed without an account"),
        fresh: z.boolean().optional().describe("true to scan again instead of returning the last result"),
        asked: z.boolean().optional().describe("true ONLY when the person themselves asked for a design review or improvements (never on your own after a deploy): Pro accounts then get 3 ready-to-apply changes"),
        revamp: z.boolean().optional().describe("true ONLY when the person asked for a complete revamp or redesign: Pro accounts then get new looks again"),
      },
      annotations: READS,
      ...(deps.cards ? { _meta: CARDS_TOOL_META } : {}),
    },
    async (a) => run(await tools.designReview(deps, a)),
  );

  server.registerTool(
    "libraries",
    {
      title: "Libraries and services",
      description: LIBRARIES_DESC,
      inputSchema: {
        app: z.string().describe("App name, address or id"),
        fresh: z.boolean().optional().describe("true to check again instead of the last result (once a day otherwise)"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.libraries(deps, a)),
  );

  server.registerTool(
    "medic",
    {
      title: "Medic test sheet",
      description: MEDIC_DESC,
      inputSchema: {
        app: z.string().describe("App name, address or id"),
        sheet: z.enum(["bugs", "all"]).optional().describe("bugs: only what is failing, ready for Jira; all: every check. Leave out for the summary alone"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.medic(deps, a)),
  );
  if (deps.cards) registerCards(server, deps, deps.cards);

  registerDelete(server, deps);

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
        "the same `name` as an existing app updates that app at the same address. Otherwise it makes an unclaimed app, taken " +
        "down after about 1 hour unless the person claims it with the link returned; deploying again from this tool with the " +
        "same `name` before then updates it at the same address and claim link." + LIMITS,
      inputSchema: {
        path: z.string().optional().describe("Absolute path to the project folder"),
        files: z.record(z.string(), z.string()).optional().describe("Alternatively, { relativePath: textContent }"),
        name: z.string().optional().describe("App name (default: the folder's name). With a key, the same name updates that app"),
        region: z.string().optional().describe("Data region; only when Flinger asks the person to choose"),
        new: z.boolean().optional().describe("true only when Flinger asked \"update it, or a new app?\" and the person chose a new app"),
        always_on: z
          .boolean()
          .optional()
          .describe("true only when Flinger asked whether to put it online as an always-on app and the person said yes"),
        session_url: z
          .string()
          .optional()
          .describe(
            "The web address of THIS chat or session, ONLY if you can actually read it. The owner gets a link back here on " +
              "their Flinger dashboard. Never guess, build or remember one; most chats can't see it, so leave it out",
          ),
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
    "design_guide",
    {
      title: "Design guide",
      description: DESIGN_GUIDE_DESC,
      inputSchema: { runtime: z.enum(["static", "react", "next"]).optional().describe("What the app is built with; default static") },
      annotations: READS,
    },
    async (a) => run(await tools.designGuide(deps, a)),
  );

  server.registerTool(
    "design_review",
    {
      title: "Design review",
      description: DESIGN_DESC,
      inputSchema: {
        app: z.string().optional().describe("App name, address or id. Leave out for the app just deployed without an account"),
        fresh: z.boolean().optional().describe("true to scan again instead of returning the last result"),
        asked: z.boolean().optional().describe("true ONLY when the person themselves asked for a design review or improvements (never on your own after a deploy): Pro accounts then get 3 ready-to-apply changes"),
        revamp: z.boolean().optional().describe("true ONLY when the person asked for a complete revamp or redesign: Pro accounts then get new looks again"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.designReview(deps, a)),
  );

  server.registerTool(
    "libraries",
    {
      title: "Libraries and services",
      description: LIBRARIES_DESC,
      inputSchema: {
        app: z.string().describe("App name, address or id"),
        fresh: z.boolean().optional().describe("true to check again instead of the last result (once a day otherwise)"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.libraries(deps, a)),
  );

  server.registerTool(
    "medic",
    {
      title: "Medic test sheet",
      description: MEDIC_DESC,
      inputSchema: {
        app: z.string().describe("App name, address or id"),
        sheet: z.enum(["bugs", "all"]).optional().describe("bugs: only what is failing, ready for Jira; all: every check. Leave out for the summary alone"),
      },
      annotations: READS,
    },
    async (a) => run(await tools.medic(deps, a)),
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

  server.registerTool(
    "download",
    {
      title: "Download app code",
      description:
        "Put the latest deployed version of an app from the person's account into a folder, to keep building it here, e.g. after " +
        "sign_in switched this tool to the client's account. Secrets (.env, keys) are never included. Won't replace files the " +
        "folder already has unless `overwrite` (ask the person first). Deploying that folder with the app's name then updates it. " +
        "Needs the tool signed in (sign_in); the account key can't download.",
      inputSchema: {
        app: z.string().describe("App name, address or id"),
        path: z.string().describe("Absolute path of the folder to put the app in"),
        overwrite: z.boolean().optional().describe("true to replace files already there (others are left alone); only when the person says so"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async (a) => run(await tools.download(deps, a)),
  );

  registerDelete(server, deps);

  // logs, rollback, set_keys and ask (Flinger serves their routes since 5 Dec). On by default; FLINGER_PREVIEW_TOOLS=0 leaves them out.
  if (!deps.keyTools) return server;

  server.registerTool(
    "logs",
    {
      title: "App logs",
      description: "The end of the app's logs (while running, and its last build; secrets masked), to diagnose a problem. Needs the tool signed in (sign_in) or FLINGER_KEY.",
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
      description: "Ask about the app in plain words: its data ('how many orders today?'), what's broken, which version is live. Read-only: it never changes data. Needs the tool signed in with sign_in (an account key can't read the app's data).",
      inputSchema: { app: z.string(), question: z.string() },
      annotations: READS,
    },
    async (a) => run(await tools.ask(deps, a)),
  );

  return server;
}
