// Flinger as a remote MCP connector: Streamable HTTP at POST /mcp, stateless, JSON answers.
// Each request carries the person's Flinger key in a header and gets its own server and client, so one caller's
// key can never reach another's call. Keys are never logged, stored or put in a URL.
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { FlingerClient } from "./client.js";
import { createServer } from "./server.js";

// 8 MB of text plus 25 MB of images and fonts, grown by a third as base64, plus JSON overhead
export const MAX_BODY_BYTES = 45_000_000;

export interface HttpOptions {
  apiBase?: string;
  fetchImpl?: typeof fetch;
  waitSeconds?: number;
  log?: (line: string) => void;
}

/** The key from `Authorization: Bearer <key>` or `X-Flinger-Key: <key>`. */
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

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("too large"), { tooLarge: true });
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function createHandler(opts: HttpOptions = {}) {
  const log = opts.log ?? (() => {});
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const started = Date.now();
    const path = new URL(req.url ?? "/", "http://x").pathname;
    res.on("finish", () => log(`${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`));

    if (path === "/healthz" && req.method === "GET") return json(res, 200, { ok: true });
    if (path !== "/mcp") return json(res, 404, { error: "Not found. The MCP endpoint is /mcp." });
    // stateless: no server-sent stream to open and no session to end
    if (req.method !== "POST") return json(res, 405, rpcError(-32000, "Method not allowed. Use POST."), { allow: "POST" });

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      if ((e as { tooLarge?: boolean }).tooLarge) return json(res, 413, rpcError(-32000, "Request too large."));
      return json(res, 400, rpcError(-32700, "Parse error: the body must be JSON-RPC 2.0."));
    }

    const client = new FlingerClient({ apiBase: opts.apiBase, key: keyFrom(req), fetchImpl: opts.fetchImpl });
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
