// Flinger as a remote MCP connector: Streamable HTTP at POST /mcp, stateless, JSON answers.
// Each request carries the person's credential in a header and gets its own server and client, so one caller's
// credential can never reach another's call. Credentials are never logged, stored or put in a URL.
//
// Two credentials, both as `Authorization: Bearer`:
//   * an OAuth access token ("fla_…") from signing in with Flinger (the backend's oauth_server.py). It is a tool key
//     linked to the person's account, sent to Flinger as X-Flinger-Agent, and checked before every request so a revoked
//     one gets a 401 and the client signs in again.
//   * the account key from Flinger → Settings → Connected tools (also accepted as X-Flinger-Key), for clients without OAuth.
// No credential: 401 pointing at the protected-resource metadata, which is how MCP clients find the sign-in.
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from "@modelcontextprotocol/sdk/types.js";
import { DEFAULT_API, FlingerClient } from "./client.js";
import { createServer } from "./server.js";

// 8 MB of text plus 25 MB of images and fonts, grown by a third as base64, plus JSON overhead
export const MAX_BODY_BYTES = 45_000_000;
export const OAUTH_PREFIX = "fla_";
const SCOPES = ["apps:deploy", "account:read"];
// what the sign-in also answers (OpenID): who signed in, so ChatGPT workspaces can limit connections to their own domain
const IDENTITY_SCOPES = ["openid", "email"];
const TRUSTED_ORIGINS = new Set([
  "https://claude.ai", "https://claude.com", "https://www.claude.com",
  "https://chatgpt.com", "https://chat.openai.com",
]);

export interface HttpOptions {
  apiBase?: string; // the Flinger API, which is also where sign-in happens (/oauth/*)
  publicUrl?: string; // where this server is reached, e.g. https://mcp.flinger.ai
  fetchImpl?: typeof fetch;
  waitSeconds?: number;
  log?: (line: string) => void;
  // Directories and registries that index servers without signing in (PUBLIC_DISCOVERY_AGENTS, comma-separated
  // user-agent fragments, e.g. "mcptry"). A match may initialize and list tools with no credential; it still can't call
  // one. Empty (the default) = off. AI apps don't match, so they still get the 401 that brings up sign-in.
  publicDiscoveryAgents?: string[];
  // OpenAI's plugin portal proves we own this host by fetching /.well-known/openai-apps-challenge (OPENAI_APPS_CHALLENGE).
  // Empty (the default) = that address is a 404.
  openaiChallenge?: string;
  // Muse's proof of the same: GET /.well-known/muse-challenge/<token> answers "muse-challenge=<token>". Empty = 404.
  museChallenge?: string;
  // Show design_review's looks as picture cards in the chat. The server turns this on unless DESIGN_CARDS=0.
  designCards?: boolean;
}

// what an indexer needs to describe the server; none of it touches an account
const DISCOVERY_METHODS = new Set(["initialize", "notifications/initialized", "ping", "tools/list", "prompts/list", "resources/list"]);
const DISCOVERY_MAX_BYTES = 64_000;

export function isDiscoveryAgent(userAgent: string | undefined, agents: string[] = []): boolean {
  const ua = (userAgent ?? "").toLowerCase();
  return !!ua && agents.some((a) => a.trim() && ua.includes(a.trim().toLowerCase()));
}

function onlyDiscovery(body: unknown): boolean {
  const msgs = Array.isArray(body) ? body : [body];
  return msgs.length > 0 && msgs.every((m) => !!m && typeof m === "object" && DISCOVERY_METHODS.has((m as { method?: string }).method ?? ""));
}

/** The credential from `Authorization: Bearer <token>` or `X-Flinger-Key: <key>`. */
export function keyFrom(req: IncomingMessage): string | undefined {
  const auth = req.headers.authorization;
  const bearer = typeof auth === "string" ? /^Bearer\s+(.+)$/i.exec(auth.trim())?.[1] : undefined;
  const direct = req.headers["x-flinger-key"];
  const key = (bearer ?? (typeof direct === "string" ? direct : undefined))?.trim();
  return key || undefined;
}

function json(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));
}
const rpcError = (code: number, message: string) => ({ jsonrpc: "2.0", error: { code, message }, id: null });

async function readBody(req: IncomingMessage, limit: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw Object.assign(new Error("too large"), { tooLarge: true });
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** What an MCP client reads to find out how to sign in (RFC 9728 and RFC 8414). */
export function metadata(opts: HttpOptions) {
  const origin = (opts.publicUrl || "https://mcp.flinger.ai").replace(/\/+$/, "");
  const api = (opts.apiBase || DEFAULT_API).replace(/\/+$/, "");
  return {
    resource: {
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      scopes_supported: SCOPES,
      bearer_methods_supported: ["header"],
      resource_name: "Flinger",
      resource_documentation: "https://flinger.ai/mcp/",
    },
    server: {
      issuer: origin,
      authorization_endpoint: `${api}/oauth/authorize`,
      token_endpoint: `${api}/oauth/token`,
      registration_endpoint: `${api}/oauth/register`,
      userinfo_endpoint: `${api}/oauth/userinfo`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
      // every answer from authorize names the issuer (RFC 9207), so a client can tell sign-ins from different servers apart
      authorization_response_iss_parameter_supported: true,
      scopes_supported: [...SCOPES, ...IDENTITY_SCOPES],
      service_documentation: "https://flinger.ai/mcp/",
    },
  };
}

/**
 * The whole setup on one page, for a person or an assistant handed only "mcp.flinger.ai": everything a connector form
 * asks for, so nobody has to type it.
 */
export function setupPage(opts: HttpOptions): string {
  const { resource: r, server: a } = metadata(opts);
  return [
    "# Flinger connector",
    "",
    "Puts websites and web apps online, in the person's own Flinger account.",
    "",
    "## Listing (for a connector's name and description)",
    "",
    "- Title: Flinger",
    "- Short description: Your AI builds it. Flinger runs it.",
    "- Description: Flinger takes deployment and hosting off your plate. Ask your AI assistant to publish what it built for your business: a website, booking page, menu, online shop front or internal tool. Flinger puts it online at a real web address in seconds, with no servers, DNS or build pipelines to set up. Update an app by name and it keeps the same address, so the links your customers have keep working. Check whether each app is live, list every app in your account, see your plan and usage, pick up an app's latest code to keep building it, get a design review with other looks to choose from, and delete an app when you ask (it checks with you first, by name), all from the chat. You sign in to Flinger once and can revoke access any time in Settings → Connected tools.",
    "- Website: https://flinger.ai/mcp/",
    "",
    "## Connect",
    "",
    `- MCP endpoint (Streamable HTTP): ${r.resource}`,
    `- Claude Code: \`claude mcp add --transport http flinger ${r.resource}\`, then sign in from \`/mcp\`.`,
    "- Auth: OAuth 2.0 authorization code with PKCE (S256). The person signs in to Flinger once and taps Approve. No key to copy.",
    `- Authorize: ${a.authorization_endpoint}`,
    `- Token: ${a.token_endpoint}`,
    `- Client registration (RFC 7591, public client, no secret): ${a.registration_endpoint}`,
    `- Resource: ${r.resource}`,
    `- Scopes: ${a.scopes_supported.join(" ")}`,
    `- Discovery: ${a.issuer}/.well-known/oauth-protected-resource and ${a.issuer}/.well-known/oauth-authorization-server`,
    "",
    "## Add it to ChatGPT or Cursor",
    "",
    "- ChatGPT: add the [Flinger plugin](https://chatgpt.com/plugins/plugin_asdk_app_6b17f990eaec8191b8b0db4d4ef8fabc), " +
      "then sign in to Flinger once. It connects to the same server.",
    "- Cursor: install [Flinger from the Cursor marketplace](https://cursor.com/marketplace/cursor/flinger).",
    "",
    "## Building a new site",
    "",
    ...FLOW_LINES,
    "",
    "## Tools",
    "",
    ...TOOL_LINES,
    "",
    "To check an uncertain deploy, call status with the app id it returned. delete_app deletes nothing on its first call: it says what would go, and deletes only when called again with the app's exact name, after the person agrees.",
    "",
  ].join("\n");
}

// one list for the setup page and llms.txt, so the two never disagree about what the connector can do
const TOOL_LINES = [
  "- design_guide (read-only): Flinger's design guide, to read before building: what to ask the person first, looks to pick from, and what makes a page look generated. Input: optional runtime (static, react or next).",
  "- deploy (write): put an app online or update it. Input: files { path: content }, optional name, region, new (true when the person chose a separate app over updating one) and always_on (true when Flinger asked whether to run it as an always-on app and the person said yes) and session_url (this chat's own web address, only when the AI can see it). Returns the address and app id.",
  "- status (read-only): is one app live, building or failed. Input: app (name, address or id).",
  "- list_apps (read-only): every app in the account, with ids.",
  "- account (read-only): the account's plan, limits and usage.",
  "- download (read-only): the latest deployed code of an app, to keep building it. Input: app. Secrets are never included.",
  "- design_review (read-only): checks a live app at phone, tablet and desktop width, scores it out of 100, says what to fix and suggests other looks, shown as picture cards where the AI app supports them. Input: app, optional fresh (true to scan again).",
  "- libraries (read-only, Pro): libraries and outside services the app uses that have newer versions, advisories or news. Input: app.",
  "- medic (read-only, Pro): Medic's latest test run of the live app, with a Jira-style CSV of failures. Input: app, optional sheet (bugs or all).",
  "- delete_app (destructive): delete an app for good. Input: app, then confirm (its exact name) once the person agrees.",
];

// the order a new site goes in, so an assistant that reads only this page still asks first and reviews after
const FLOW_LINES = [
  "1. Call design_guide, and ask the person only what their request hasn't already answered: what it should do, who it's for, whether people sign in, and how it should look.",
  "2. Build the files, then call deploy.",
  "3. Give the person the link.",
  "4. Call design_review, show them the score and the other looks, and ask which they'd like. Change the look only if they pick one.",
];

/**
 * llms.txt (llmstxt.org) for this host: what an assistant or a crawler handed "mcp.flinger.ai" needs to describe and
 * connect the server, with its limits stated, and links back to flinger.ai, the source and the registry entry.
 */
export function llmsTxt(opts: HttpOptions): string {
  const { resource: r } = metadata(opts);
  const origin = r.authorization_servers[0];
  return [
    "# Flinger MCP server",
    "",
    `> Your AI builds it. Flinger runs it. Flinger's remote MCP server at ${r.resource} lets an AI assistant put the websites and web apps it builds online, ` +
      "in the person's own Flinger account, and hand back the live address.",
    "",
    "Add it as a connector (Streamable HTTP) in any AI app that connects to an MCP server by URL. No API key is needed: " +
      "the person signs in to Flinger once with OAuth (PKCE and dynamic client registration, so there is nothing to copy " +
      "or paste) and can revoke access any time in Flinger → Settings → Connected tools. For AI apps that start local " +
      "servers instead, the same server is on npm (`npx -y flinger-mcp@latest`); its `sign_in` tool gives the person a " +
      "link to approve, again with no key.",
    "",
    "## Add it to Claude",
    "",
    "When the person asks to connect Flinger (\"connect Flinger\", \"add the Flinger MCP\", \"connect mcp.flinger.ai\"):",
    "",
    `- Claude Code: run \`claude mcp add --transport http flinger ${r.resource}\` (add \`--scope user\` to have it in ` +
      "every project). Then the person runs `/mcp`, picks flinger and signs in to Flinger in the browser.",
    "- Claude on the web, desktop and mobile: add Flinger from the [Claude directory](https://claude.ai/directory/connectors/flinger), " +
      `or Settings → Connectors → Add custom connector with the URL ${r.resource}, then sign in to Flinger once. ` +
      "Claude can't add a connector by itself here; the person clicks Connect.",
    "- Claude Code plugin (connector plus Flinger's skills): `/plugin marketplace add flingerapps/mcp`, then " +
      "`/plugin install flinger@flinger`.",
    "",
    "## Building a new site",
    "",
    ...FLOW_LINES,
    "",
    "## Tools",
    "",
    ...TOOL_LINES,
    "",
    "The app is sent as files in the call, since a remote server can't read the person's folders. It deletes an app only when " +
      "the person asks and confirms it by name. It can't buy domains, make payments or claim an app for anyone: those stay with the person.",
    "",
    "## Connect",
    "",
    "- [Flinger in the Claude directory](https://claude.ai/directory/connectors/flinger): add the connector to Claude with one click.",
    `- [Connector setup](${origin}/): the endpoint, sign-in addresses, scopes and listing text, for filling in a connector form.`,
    "- [Flinger in ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6b17f990eaec8191b8b0db4d4ef8fabc) and [in the Cursor marketplace](https://cursor.com/marketplace/cursor/flinger).",
    "- [MCP server guide](https://flinger.ai/mcp/): setup for each AI app, signing in, and what gets uploaded.",
    "- [Source on GitHub](https://github.com/flingerapps/mcp): MIT licensed.",
    "- [npm package](https://www.npmjs.com/package/flinger-mcp): flinger-mcp, for local (stdio) use.",
    "- [MCP Registry entry](https://registry.modelcontextprotocol.io/v0/servers?search=ai.flinger/mcp): ai.flinger/mcp.",
    "",
    "## Optional",
    "",
    "- [Flinger](https://flinger.ai/llms.txt): what Flinger is, what runs on it and what doesn't, and pricing.",
    "- [Terms of service](https://flinger.ai/terms/)",
    "- [Privacy policy](https://flinger.ai/policy/)",
    "",
  ].join("\n");
}

/** robots.txt: the setup page and llms.txt are for reading and indexing; /mcp is an endpoint, not a page. */
export function robotsTxt(opts: HttpOptions): string {
  const origin = metadata(opts).resource.authorization_servers[0];
  return ["User-agent: *", "Allow: /", "Disallow: /mcp", "", `Sitemap: ${origin}/sitemap.xml`, ""].join("\n");
}

export function sitemapXml(opts: HttpOptions): string {
  const origin = metadata(opts).resource.authorization_servers[0];
  const urls = [`${origin}/`, `${origin}/llms.txt`].map((u) => `  <url><loc>${u}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function createHandler(opts: HttpOptions = {}) {
  const log = opts.log ?? (() => {});
  const meta = metadata(opts);
  const challenge = (extra = "") =>
    `Bearer resource_metadata="${meta.server.issuer}/.well-known/oauth-protected-resource", scope="${SCOPES.join(" ")}"${extra}`;
  const unauthorized = (res: ServerResponse, why: string, extra = "") =>
    json(res, 401, rpcError(-32001, why), { "www-authenticate": challenge(extra) });
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const started = Date.now();
    const path = new URL(req.url ?? "/", "http://x").pathname;
    // for a refused /mcp call, log why (the error message the caller got, never the credential) and who called
    let refusal = "";
    if (path === "/mcp") {
      const write = res.write.bind(res) as (...a: unknown[]) => boolean;
      res.write = ((chunk?: unknown, ...rest: unknown[]) => {
        if (res.statusCode >= 400 && (typeof chunk === "string" || chunk instanceof Uint8Array)) refusal = Buffer.from(chunk as string).toString().slice(0, 200);
        return write(chunk, ...rest);
      }) as typeof res.write;
      const end = res.end.bind(res) as (...a: unknown[]) => ServerResponse;
      res.end = ((chunk?: unknown, ...rest: unknown[]) => {
        if (res.statusCode >= 400 && (typeof chunk === "string" || chunk instanceof Uint8Array)) refusal = String(Buffer.from(chunk as string).toString()).slice(0, 200);
        return end(chunk, ...rest);
      }) as typeof res.end;
    }
    res.on("finish", () => {
      const who = refusal
        ? ` [${keyFrom(req) ? "with credential" : "no credential"}; ua=${String(req.headers["user-agent"] ?? "-").slice(0, 80)}; protocol=${req.headers["mcp-protocol-version"] ?? "-"}] ${refusal}`
        : "";
      log(`${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms${who}`);
    });

    if (path === "/healthz" && req.method === "GET") return json(res, 200, { ok: true });
    if (path === "/.well-known/openai-apps-challenge" && req.method === "GET") {
      const token = (opts.openaiChallenge ?? "").trim();
      if (!token) return json(res, 404, { error: "Not found." });
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
      return void res.end(token);
    }
    const muse = (opts.museChallenge ?? "").trim();
    if (muse && path === `/.well-known/muse-challenge/${muse}` && req.method === "GET") {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
      return void res.end(`muse-challenge=${muse}`);
    }
    if (path === "/" && req.method === "GET") {
      res.writeHead(200, { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300" });
      return void res.end(setupPage(opts));
    }
    // for search engines and AI assistants (GET or HEAD; Node leaves the body off a HEAD answer)
    const text: Record<string, [string, (o: HttpOptions) => string]> = {
      "/llms.txt": ["text/markdown; charset=utf-8", llmsTxt],
      "/robots.txt": ["text/plain; charset=utf-8", robotsTxt],
      "/sitemap.xml": ["application/xml; charset=utf-8", sitemapXml],
    };
    if ((req.method === "GET" || req.method === "HEAD") && text[path]) {
      const [type, make] = text[path];
      res.writeHead(200, { "content-type": type, "cache-control": "public, max-age=3600" });
      return void res.end(make(opts));
    }
    // public, so browser-based clients may read them too
    const pub = { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" };
    if (req.method === "GET" && /^\/\.well-known\/oauth-protected-resource(\/mcp)?$/.test(path)) return json(res, 200, meta.resource, pub);
    if (req.method === "GET" && /^\/\.well-known\/(oauth-authorization-server|openid-configuration)(\/mcp)?$/.test(path)) return json(res, 200, meta.server, pub);
    // some clients (OpenAI's scan) look for OpenID discovery too, since we list the openid scope; same document, also under /mcp/
    if (req.method === "GET" && path === "/mcp/.well-known/openid-configuration") return json(res, 200, meta.server, pub);
    if (path !== "/mcp") return json(res, 404, { error: "Not found. The MCP endpoint is /mcp." });
    // stateless: no server-sent stream to open and no session to end
    if (req.method !== "POST") return json(res, 405, rpcError(-32000, "Method not allowed. Use POST."), { allow: "POST" });
    // a connector calls from its own servers; a browser page would send an Origin (MCP spec: validate it).
    // Claude's and ChatGPT's own origins are let through, so a proxy that forwards one doesn't break the connector.
    const origin = req.headers.origin;
    if (origin && !TRUSTED_ORIGINS.has(origin.replace(/\/+$/, "")))
      return json(res, 403, rpcError(-32000, "Browser requests are not accepted."));

    const credential = keyFrom(req);
    if (!credential) {
      if (!isDiscoveryAgent(req.headers["user-agent"], opts.publicDiscoveryAgents))
        return unauthorized(res, "Sign in to Flinger to use this connector.");
      // a listed indexer: describe the server, nothing more, and no account behind it
      let body: unknown;
      try {
        body = JSON.parse(await readBody(req, DISCOVERY_MAX_BYTES));
      } catch {
        log("listed indexer sent a body that isn't JSON: 401");
        return unauthorized(res, "Sign in to Flinger to use this connector.");
      }
      if (!onlyDiscovery(body)) {
        const methods = (Array.isArray(body) ? body : [body]).map((m) => String((m as { method?: unknown })?.method ?? "?")).join(",");
        log(`listed indexer asked for more than discovery (${methods.slice(0, 100)}): 401`);
        return unauthorized(res, "Sign in to Flinger to use this connector.");
      }
      return answer(req, res, body, new FlingerClient({ apiBase: opts.apiBase, fetchImpl: opts.fetchImpl }));
    }
    const client = new FlingerClient({
      apiBase: opts.apiBase,
      key: credential.startsWith(OAUTH_PREFIX) ? undefined : credential,
      fetchImpl: opts.fetchImpl,
    });
    if (credential.startsWith(OAUTH_PREFIX)) {
      client.agentKey = credential.slice(OAUTH_PREFIX.length); // no store: kept for this request only
      // revoked in Settings, or never valid: a 401 here is what makes the client sign in again
      const me = await client.request<{ linked?: boolean }>("GET", "/v1/agent/me").catch((e) => e);
      if ((me as { status?: number }).status === 401 || (me as { linked?: boolean }).linked === false)
        return unauthorized(res, "This sign-in has been revoked or has expired. Sign in to Flinger again.", ', error="invalid_token"');
    }

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req, MAX_BODY_BYTES));
    } catch (e) {
      if ((e as { tooLarge?: boolean }).tooLarge) return json(res, 413, rpcError(-32000, "Request too large."));
      return json(res, 400, rpcError(-32700, "Parse error: the body must be JSON-RPC 2.0."));
    }

    return answer(req, res, body, client);
  };

  async function answer(req: IncomingMessage, res: ServerResponse, body: unknown, client: FlingerClient): Promise<void> {
    const cards = opts.designCards ? (opts.publicUrl || "https://mcp.flinger.ai").replace(/\/+$/, "") : undefined;
    const server = createServer({ client, hosted: true, waitSeconds: opts.waitSeconds ?? 45, cards });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    // A client newer than the SDK (OpenAI sends 2026-07-28) names a protocol version it doesn't know, and the SDK refuses the
    // call with a 400. We keep no session and use nothing version-specific, so answer it in the newest one we do speak.
    const asked = req.headers["mcp-protocol-version"];
    if (typeof asked === "string" && !SUPPORTED_PROTOCOL_VERSIONS.includes(asked)) {
      req.headers["mcp-protocol-version"] = LATEST_PROTOCOL_VERSION;
      // the SDK's Node adapter reads the raw header list, so change that too
      for (let i = 0; i < req.rawHeaders.length; i += 2)
        if (req.rawHeaders[i].toLowerCase() === "mcp-protocol-version") req.rawHeaders[i + 1] = LATEST_PROTOCOL_VERSION;
    }
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (e) {
      log(`error: ${(e as Error).message}`);
      if (!res.headersSent) json(res, 500, rpcError(-32603, "Internal error."));
    }
  }
}

export function startHttp(port: number, opts: HttpOptions & { host?: string } = {}): Promise<Server> {
  const server = createHttpServer(createHandler(opts));
  server.requestTimeout = 120_000; // a deploy waits up to ~45 s for the app to come up
  return new Promise((resolve) => server.listen(port, opts.host ?? "0.0.0.0", () => resolve(server)));
}
