import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { startHttp } from "../src/http.js";

async function serve(extra: { publicDiscoveryAgents?: string[]; openaiChallenge?: string } = {}) {
  const seen: { url: string; key?: string; agent?: string; body?: any }[] = [];
  const logs: string[] = [];
  const fetchImpl = (async (u: URL, init: RequestInit) => {
    const h = init.headers as Record<string, string>;
    seen.push({ url: String(u), key: h["x-flinger-key"], agent: h["x-flinger-agent"], body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (String(u).endsWith("/v1/agent/me")) {
      const agent = h["x-flinger-agent"];
      if (agent === "revoked.x") return new Response(JSON.stringify({ linked: false, plan: "anonymous" }));
      if (agent !== "a1.ok") return new Response(JSON.stringify({ detail: "Unknown agent key." }), { status: 401 });
      return new Response(JSON.stringify({ linked: true, account_hint: "an**@**ow", plan: "free", label: "Free",
        limits: { apps: 3, static_apps: null }, used: { total: 1 } }));
    }
    if (String(u).includes("/v1/account/apps"))
      return new Response(JSON.stringify({ apps: [{ tenant_id: "t1", name: "cafe", fqdn: "cafe.flinger.app", live: true }] }));
    return new Response(JSON.stringify({ ok: true, tenant_id: "t1", fqdn: "cafe.flinger.app" }));
  }) as unknown as typeof fetch;
  const server = await startHttp(0, { host: "127.0.0.1", apiBase: "https://x.test/api", publicUrl: "https://mcp.test", fetchImpl, waitSeconds: 0, log: (l) => logs.push(l), ...extra });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  const connect = async (headers: Record<string, string> = {}) => {
    const c = new Client({ name: "muse", version: "1.0.0" });
    await c.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }));
    return c;
  };
  return { server, url, seen, logs, connect };
}

test("tools are listed when signed in, each one marked read-only or write", async () => {
  const s = await serve();
  try {
    const c = await s.connect({ authorization: "Bearer fla_a1.ok" });
    const { tools, nextCursor } = await c.listTools();
    assert.equal(nextCursor, undefined);
    assert.deepEqual(tools.map((t) => t.name), ["deploy", "status", "list_apps", "account", "download", "design_guide", "design_review", "libraries", "medic", "delete_app"]);
    for (const t of tools) assert.equal(t.inputSchema.type, "object", t.name);
    assert.deepEqual(tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name), ["status", "list_apps", "account", "download", "design_guide", "design_review", "libraries", "medic"]);
    assert.equal(tools.find((t) => t.name === "delete_app")?.annotations?.destructiveHint, true);
    await c.close();
  } finally {
    s.server.close();
  }
});

const rpc = (headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
});

test("without a credential the answer is a 401 that leads to the sign-in", async () => {
  const s = await serve();
  try {
    const r = await fetch(s.url, rpc());
    assert.equal(r.status, 401);
    const challenge = r.headers.get("www-authenticate") ?? "";
    assert.match(challenge, /^Bearer resource_metadata="https:\/\/mcp\.test\/\.well-known\/oauth-protected-resource"/);
    const prm = await (await fetch(s.url.replace("/mcp", "/.well-known/oauth-protected-resource"))).json();
    assert.equal(prm.resource, "https://mcp.test/mcp");
    assert.deepEqual(prm.authorization_servers, ["https://mcp.test"]);
    const as = await (await fetch(s.url.replace("/mcp", "/.well-known/oauth-authorization-server"))).json();
    assert.equal(as.issuer, "https://mcp.test");
    assert.equal(as.authorization_endpoint, "https://x.test/api/oauth/authorize");
    assert.equal(as.token_endpoint, "https://x.test/api/oauth/token");
    assert.equal(as.registration_endpoint, "https://x.test/api/oauth/register");
    assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
    assert.equal(s.seen.length, 0);
  } finally {
    s.server.close();
  }
});

test("a revoked or unknown sign-in is a 401 with invalid_token, so the client signs in again", async () => {
  const s = await serve();
  try {
    for (const tok of ["fla_revoked.x", "fla_nope.y"]) {
      const r = await fetch(s.url, rpc({ authorization: `Bearer ${tok}` }));
      assert.equal(r.status, 401, tok);
      assert.match(r.headers.get("www-authenticate") ?? "", /error="invalid_token"/);
    }
  } finally {
    s.server.close();
  }
});

test("a signed-in connector reads the account as a tool, never as the account key", async () => {
  const s = await serve();
  try {
    const c = await s.connect({ authorization: "Bearer fla_a1.ok" });
    const r: any = await c.callTool({ name: "account", arguments: {} });
    assert.equal(r.isError, undefined);
    assert.match(r.content[0].text, /an\*\*@\*\*ow[\s\S]*Plan: Free[\s\S]*apps: 3, static apps: no limit/);
    const apps: any = await c.callTool({ name: "list_apps", arguments: {} });
    assert.match(apps.content[0].text, /id t1/);
    const call = s.seen.find((x) => x.url.includes("/v1/account/apps"))!;
    assert.deepEqual([call.agent, call.key], ["a1.ok", undefined]);
    assert.ok(!s.logs.join("\n").includes("a1.ok"));
  } finally {
    s.server.close();
  }
});

test("the bearer key is passed to Flinger, and never logged", async () => {
  const s = await serve();
  try {
    const c = await s.connect({ authorization: "Bearer fk_secret123" });
    const r: any = await c.callTool({ name: "list_apps", arguments: {} });
    assert.equal(r.isError, undefined);
    assert.match(r.content[0].text, /cafe.*id t1/);
    assert.equal(s.seen[0].key, "fk_secret123");
    assert.ok(!s.logs.join("\n").includes("fk_secret123"));
  } finally {
    s.server.close();
  }
});

test("hosted deploy takes files, not a folder, and returns the app id", async () => {
  const s = await serve();
  try {
    const c = await s.connect({ "x-flinger-key": "fk_1" });
    const r: any = await c.callTool({ name: "deploy", arguments: { files: { "index.html": "<h1>hi</h1>" }, name: "cafe" } });
    assert.match(r.content[0].text, /App id: t1/);
    const fling = s.seen.find((x) => x.url.endsWith("/v1/fling"))!;
    assert.deepEqual(fling.body.files, { "index.html": "<h1>hi</h1>" });
    // stateless: the call can't see the name given at initialize, so the deploy is tagged plain MCP
    assert.equal(fling.body.built_with, "MCP");
    const bad: any = await c.callTool({ name: "deploy", arguments: { files: {}, path: "/etc" } });
    assert.equal(bad.isError, true);
  } finally {
    s.server.close();
  }
});

for (const version of ["2025-11-25", "2025-06-18", "2025-03-26"])
  test(`a raw initialize with ${version} is answered as plain JSON`, async () => {
    const s = await serve();
    try {
      const res = await fetch(s.url, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: "Bearer fk_1" },
        body: JSON.stringify({
          jsonrpc: "2.0", id: 1, method: "initialize",
          params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "muse", version: "1" } },
        }),
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      const body = await res.json();
      assert.equal(body.result.protocolVersion, version);
    } finally {
      s.server.close();
    }
  });

test("bad bodies, other methods and other paths are refused plainly", async () => {
  const s = await serve();
  try {
    const auth = { authorization: "Bearer fk_1" };
    assert.equal((await fetch(s.url, { method: "POST", headers: auth, body: "{nope" })).status, 400);
    assert.equal((await fetch(s.url, { method: "GET" })).status, 405);
    assert.equal((await fetch(s.url.replace("/mcp", "/other"))).status, 404);
    assert.equal((await fetch(s.url.replace("/mcp", "/healthz"))).status, 200);
    const rpc = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    assert.equal((await fetch(s.url, { method: "POST", headers: { origin: "https://evil.example" }, body: rpc })).status, 403);
    // Claude's own origin passes the origin check (and then needs a credential like any request)
    assert.equal((await fetch(s.url, { method: "POST", headers: { origin: "https://claude.ai" }, body: rpc })).status, 401);
    assert.equal((await fetch(s.url, { method: "POST", headers: { origin: "https://chatgpt.com" }, body: rpc })).status, 401);
    // a body without a credential isn't read at all
    const big = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { pad: "x".repeat(2_000_000) } });
    assert.equal((await fetch(s.url, { method: "POST", body: big })).status, 401);
    assert.equal(s.seen.length, 0);
  } finally {
    s.server.close();
  }
});

test("the bare address explains the whole setup, so only the address needs giving", async () => {
  const s = await serve();
  try {
    const r = await fetch(s.url.replace("/mcp", "/"));
    assert.equal(r.status, 200);
    const page = await r.text();
    for (const want of ["https://mcp.test/mcp", "https://x.test/api/oauth/authorize", "https://x.test/api/oauth/token",
      "https://x.test/api/oauth/register", "deploy (write)", "account (read-only)", "Title: Flinger"])
      assert.ok(page.includes(want), want);
  } finally {
    s.server.close();
  }
});

test("llms.txt, robots.txt and sitemap.xml describe this host and point back to flinger.ai", async () => {
  const s = await serve();
  try {
    const get = (p: string) => fetch(s.url.replace("/mcp", p));
    const llms = await get("/llms.txt");
    assert.equal(llms.status, 200);
    assert.match(llms.headers.get("content-type") ?? "", /text\/markdown/);
    const body = await llms.text();
    assert.match(body, /^# Flinger MCP server\n\n> /);
    for (const want of ["https://mcp.test/mcp", "](https://mcp.test/)", "https://flinger.ai/mcp/", "github.com/flingerapps/mcp",
      "list_apps (read-only)", "confirms it by name", "https://flinger.ai/terms/", "https://flinger.ai/policy/"])
      assert.ok(body.includes(want), want);

    const robots = await (await get("/robots.txt")).text();
    assert.match(robots, /^User-agent: \*\nAllow: \/\nDisallow: \/mcp\n/);
    assert.ok(robots.includes("Sitemap: https://mcp.test/sitemap.xml"));

    const map = await (await get("/sitemap.xml")).text();
    assert.ok(map.includes("<loc>https://mcp.test/</loc>") && map.includes("<loc>https://mcp.test/llms.txt</loc>"));

    const head = await fetch(s.url.replace("/mcp", "/llms.txt"), { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal((await head.text()).length, 0);
    assert.equal(s.seen.length, 0); // nothing here calls Flinger
  } finally {
    s.server.close();
  }
});

test("a signed-in deploy that Flinger put up unclaimed (plan full) says so plainly, with no sign-in advice", async () => {
  const fetchImpl = (async (u: URL) => {
    if (String(u).endsWith("/v1/agent/me")) return new Response(JSON.stringify({ linked: true }));
    if (String(u).endsWith("/v1/fling"))
      return new Response(JSON.stringify({ ok: true, claim_url: "https://go.test/#/claim/c1?t=x", claim_id: "c1", poll_secret: "p",
        fqdn: "blog.flinger.app", plan_full: true, plan_note: "Pro hosts up to 5 apps." }));
    if (String(u).includes("/v1/fling/c1")) return new Response(JSON.stringify({ live: true, fqdn: "blog.flinger.app" }));
    return new Response(JSON.stringify({ apps: [] }));
  }) as unknown as typeof fetch;
  const server = await startHttp(0, { host: "127.0.0.1", apiBase: "https://x.test/api", fetchImpl, waitSeconds: 0 });
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
    const c = new Client({ name: "muse", version: "1.0.0" });
    await c.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization: "Bearer fla_a.b" } } }));
    const r: any = await c.callTool({ name: "deploy", arguments: { files: { "index.html": "x" }, name: "blog" } });
    const text = r.content[0].text;
    assert.match(text, /TEMPORARY app[\s\S]*plan is full[\s\S]*upgrade or free up room/);
    assert.match(text, /status and list_apps won't show it/);
    assert.doesNotMatch(text, /sign in the tool/i);
  } finally {
    server.close();
  }
});

test("a listed indexer can initialize and list tools without signing in, but never call one; AI apps still get the sign-in", async () => {
  const rpc = (method: string, params: object = {}) => JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const init = rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "idx", version: "1" } });
  const headers = (ua: string) => ({ "user-agent": ua, "content-type": "application/json", accept: "application/json, text/event-stream" });
  const off = await serve();
  try {
    // off by default: the indexer is asked to sign in like anyone
    assert.equal((await fetch(off.url, { method: "POST", headers: headers("mcptry.com indexer"), body: init })).status, 401);
  } finally {
    off.server.close();
  }
  const s = await serve({ publicDiscoveryAgents: ["mcptry"] });
  try {
    const ok = await fetch(s.url, { method: "POST", headers: headers("mcptry.com indexer"), body: init });
    assert.equal(ok.status, 200);
    const list = await (await fetch(s.url, { method: "POST", headers: headers("mcptry.com indexer"), body: rpc("tools/list") })).json();
    assert.ok(list.result.tools.some((t: { name: string }) => t.name === "deploy"));
    // a tool call, or a batch hiding one, still needs a sign-in
    const call = rpc("tools/call", { name: "list_apps", arguments: {} });
    assert.equal((await fetch(s.url, { method: "POST", headers: headers("mcptry.com indexer"), body: call })).status, 401);
    const batch = JSON.stringify([JSON.parse(rpc("tools/list")), JSON.parse(call)]);
    assert.equal((await fetch(s.url, { method: "POST", headers: headers("mcptry.com indexer"), body: batch })).status, 401);
    // an AI app (any other user agent) gets the 401 that brings up sign-in
    const app = await fetch(s.url, { method: "POST", headers: headers("Claude-User"), body: init });
    assert.equal(app.status, 401);
    assert.match(app.headers.get("www-authenticate") ?? "", /resource_metadata=/);
    assert.equal(s.seen.length, 0); // nothing reached Flinger
  } finally {
    s.server.close();
  }
});

test("OpenAI's domain check: the challenge token when one is set, a 404 when not", async () => {
  const off = await serve();
  try {
    assert.equal((await fetch(off.url.replace("/mcp", "/.well-known/openai-apps-challenge"))).status, 404);
  } finally {
    off.server.close();
  }
  const on = await serve({ openaiChallenge: " tok-123\n" });
  try {
    const r = await fetch(on.url.replace("/mcp", "/.well-known/openai-apps-challenge"));
    assert.equal(r.status, 200);
    assert.equal(await r.text(), "tok-123");
  } finally {
    on.server.close();
  }
});

test("the sign-in metadata names the issuer in answers, offers userinfo and the identity scopes", async () => {
  const s = await serve();
  try {
    const a = await (await fetch(s.url.replace("/mcp", "/.well-known/oauth-authorization-server"))).json();
    assert.equal(a.issuer, "https://mcp.test");
    assert.equal(a.authorization_response_iss_parameter_supported, true);
    assert.equal(a.userinfo_endpoint, "https://x.test/api/oauth/userinfo");
    assert.deepEqual(a.scopes_supported, ["apps:deploy", "account:read", "openid", "email"]);
    assert.deepEqual(a.code_challenge_methods_supported, ["S256"]);
    for (const path of ["/.well-known/openid-configuration", "/.well-known/openid-configuration/mcp", "/mcp/.well-known/openid-configuration"]) {
      const res = await fetch(s.url.replace("/mcp", path));
      assert.equal(res.status, 200, path);
      assert.equal((await res.json()).issuer, "https://mcp.test");
    }
    const r = await (await fetch(s.url.replace("/mcp", "/.well-known/oauth-protected-resource"))).json();
    assert.equal(r.resource, "https://mcp.test/mcp");
  } finally {
    s.server.close();
  }
});

test("every tool states all three hints, as OpenAI's review requires", async () => {
  const s = await serve();
  try {
    const c = await s.connect({ authorization: "Bearer fla_a1.ok" });
    for (const t of (await c.listTools()).tools)
      for (const h of ["readOnlyHint", "destructiveHint", "openWorldHint"] as const)
        assert.equal(typeof t.annotations?.[h], "boolean", `${t.name}.${h}`);
    await c.close();
  } finally {
    s.server.close();
  }
});

test("the setup page and llms.txt name every tool the connector offers", async () => {
  const s = await serve();
  try {
    const page = await (await fetch(s.url.replace("/mcp", "/"))).text();
    const llms = await (await fetch(s.url.replace("/mcp", "/llms.txt"))).text();
    for (const name of ["design_guide", "deploy", "status", "list_apps", "account", "download", "design_review", "libraries", "medic", "delete_app"])
      for (const body of [page, llms]) assert.ok(body.includes(`- ${name} (`), name);
  } finally {
    s.server.close();
  }
});

test("a client naming a protocol version newer than the SDK knows is still answered", async () => {
  const s = await serve();
  try {
    const r = await fetch(s.url, rpc({ authorization: "Bearer fla_a1.ok", "mcp-protocol-version": "2026-07-28" }));
    assert.equal(r.status, 200);
    assert.ok((await r.json()).result.tools.length > 0);
  } finally {
    s.server.close();
  }
});
