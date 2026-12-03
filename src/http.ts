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
import { DEFAULT_API, FlingerClient } from "./client.js";
import { createServer } from "./server.js";

// 8 MB of text plus 25 MB of images and fonts, grown by a third as base64, plus JSON overhead
export const MAX_BODY_BYTES = 45_000_000;
export const OAUTH_PREFIX = "fla_";
const SCOPES = ["apps:deploy", "account:read"];

export interface HttpOptions {
  apiBase?: string; // the Flinger API, which is also where sign-in happens (/oauth/*)
  publicUrl?: string; // where this server is reached, e.g. https://mcp.flinger.ai
  fetchImpl?: typeof fetch;
  waitSeconds?: number;
  log?: (line: string) => void;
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
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: SCOPES,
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
    "- Short description: Put the websites and web apps you build online, at a real address, in your own Flinger account.",
    "- Description: Ask your assistant to publish what it built and get a live link back in seconds. Updating an app by name " +
      "keeps the same address. Check whether an app is live, list your apps, and see your plan. You sign in to Flinger once " +
      "and can revoke access any time in Flinger → Settings → Connected tools. Apps can't be deleted through the connector.",
    "- Website: https://flinger.ai/mcp/",
    "",
    "## Connect",
    "",
    `- MCP endpoint (Streamable HTTP): ${r.resource}`,
    "- Auth: OAuth 2.0 authorization code with PKCE (S256). The person signs in to Flinger once and taps Approve.",
    `- Authorize: ${a.authorization_endpoint}`,
    `- Token: ${a.token_endpoint}`,
    `- Client registration (RFC 7591, public client, no secret): ${a.registration_endpoint}`,
    `- Resource: ${r.resource}`,
    `- Scopes: ${a.scopes_supported.join(" ")}`,
    `- Discovery: ${a.issuer}/.well-known/oauth-protected-resource and ${a.issuer}/.well-known/oauth-authorization-server`,
    "",
    "## Tools",
    "",
    "- deploy (write): put an app online or update it. Input: files { path: content }, optional name, region. Returns the address and app id.",
    "- status (read-only): is one app live, building or failed. Input: app (name, address or id).",
    "- list_apps (read-only): every app in the account, with ids.",
    "- account (read-only): the account's plan, limits and usage.",
    "",
    "To check an uncertain deploy, call status with the app id it returned. Deleting apps is not possible through this connector.",
    "",
  ].join("\n");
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
    res.on("finish", () => log(`${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`));

    if (path === "/healthz" && req.method === "GET") return json(res, 200, { ok: true });
    if (path === "/" && req.method === "GET") {
      res.writeHead(200, { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300" });
      return void res.end(setupPage(opts));
    }
    // public, so browser-based clients may read them too
    const pub = { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" };
    if (req.method === "GET" && /^\/\.well-known\/oauth-protected-resource(\/mcp)?$/.test(path)) return json(res, 200, meta.resource, pub);
    if (req.method === "GET" && /^\/\.well-known\/oauth-authorization-server(\/mcp)?$/.test(path)) return json(res, 200, meta.server, pub);
    if (path !== "/mcp") return json(res, 404, { error: "Not found. The MCP endpoint is /mcp." });
    // stateless: no server-sent stream to open and no session to end
    if (req.method !== "POST") return json(res, 405, rpcError(-32000, "Method not allowed. Use POST."), { allow: "POST" });
    // a connector calls from its own servers; a browser page would send an Origin (MCP spec: validate it)
    if (req.headers.origin) return json(res, 403, rpcError(-32000, "Browser requests are not accepted."));

    const credential = keyFrom(req);
    if (!credential) return unauthorized(res, "Sign in to Flinger to use this connector.");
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

    const server = createServer({ client, hosted: true, waitSeconds: opts.waitSeconds ?? 45 });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (e) {
      log(`error: ${(e as Error).message}`);
      if (!res.headersSent) json(res, 500, rpcError(-32603, "Internal error."));
    }
  };
}

export function startHttp(port: number, opts: HttpOptions & { host?: string } = {}): Promise<Server> {
  const server = createHttpServer(createHandler(opts));
  server.requestTimeout = 120_000; // a deploy waits up to ~45 s for the app to come up
  return new Promise((resolve) => server.listen(port, opts.host ?? "0.0.0.0", () => resolve(server)));
}
