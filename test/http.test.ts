import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { startHttp } from "../src/http.js";

async function serve() {
  const seen: { url: string; key?: string; body?: any }[] = [];
  const logs: string[] = [];
  const fetchImpl = (async (u: URL, init: RequestInit) => {
    const h = init.headers as Record<string, string>;
    seen.push({ url: String(u), key: h["x-flinger-key"], body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (String(u).includes("/v1/account/apps"))
      return new Response(JSON.stringify({ apps: [{ tenant_id: "t1", name: "cafe", fqdn: "cafe.flinger.app", live: true }] }));
    return new Response(JSON.stringify({ ok: true, tenant_id: "t1", fqdn: "cafe.flinger.app" }));
  }) as unknown as typeof fetch;
  const server = await startHttp(0, { host: "127.0.0.1", apiBase: "https://x.test/api", fetchImpl, waitSeconds: 0, log: (l) => logs.push(l) });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  const connect = async (headers: Record<string, string> = {}) => {
    const c = new Client({ name: "muse", version: "1.0.0" });
    await c.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }));
    return c;
  };
  return { server, url, seen, logs, connect };
}

test("tools are listed without a key, each one marked read-only or write", async () => {
  const s = await serve();
  try {
    const c = await s.connect();
    const { tools, nextCursor } = await c.listTools();
    assert.equal(nextCursor, undefined);
    assert.deepEqual(tools.map((t) => t.name), ["deploy", "status", "list_apps"]);
    for (const t of tools) assert.equal(t.inputSchema.type, "object", t.name);
    assert.deepEqual(tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name), ["status", "list_apps"]);
    await c.close();
  } finally {
    s.server.close();
  }
});

test("a call without a key fails as a tool error and reaches nothing", async () => {
  const s = await serve();
  try {
    const c = await s.connect();
    const r: any = await c.callTool({ name: "list_apps", arguments: {} });
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, /no Flinger key/);
    assert.equal(s.seen.length, 0);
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
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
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
    assert.equal((await fetch(s.url, { method: "POST", body: "{nope" })).status, 400);
    assert.equal((await fetch(s.url, { method: "GET" })).status, 405);
    assert.equal((await fetch(s.url.replace("/mcp", "/other"))).status, 404);
    assert.equal((await fetch(s.url.replace("/mcp", "/healthz"))).status, 200);
  } finally {
    s.server.close();
  }
});
