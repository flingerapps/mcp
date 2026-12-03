import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { FlingerClient } from "../src/client.js";
import { collectFiles } from "../src/files.js";
import * as tools from "../src/tools.js";

type Route = (url: URL, init: RequestInit) => { status?: number; body: unknown } | undefined;
function mock(routes: Route[], key?: string) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const fetchImpl = (async (u: URL, init: RequestInit) => {
    const url = new URL(String(u));
    calls.push({ url, init });
    for (const r of routes) {
      const hit = r(url, init);
      if (hit) return new Response(JSON.stringify(hit.body), { status: hit.status ?? 200 });
    }
    return new Response(JSON.stringify({ detail: "Not Found" }), { status: 404 });
  }) as unknown as typeof fetch;
  const client = new FlingerClient({ apiBase: "https://x.test/api", key, fetchImpl });
  return { client, calls, deps: { client, sleep: async () => {}, waitSeconds: 5 } };
}

test("collectFiles skips secrets, deps and binaries", async () => {
  const d = mkdtempSync(path.join(tmpdir(), "app-"));
  writeFileSync(path.join(d, "index.html"), "<h1>hi</h1>");
  writeFileSync(path.join(d, ".env"), "SECRET=1");
  writeFileSync(path.join(d, ".env.example"), "SECRET=");
  writeFileSync(path.join(d, "data.sqlite"), Buffer.from([0, 1, 2, 0]));
  mkdirSync(path.join(d, "node_modules")); writeFileSync(path.join(d, "node_modules", "x.js"), "x");
  const got = await collectFiles(d);
  assert.deepEqual(Object.keys(got.files).sort(), [".env.example", "index.html"]);
  assert.ok(got.skipped.some((s) => s.path === ".env"));
  assert.ok(got.skipped.some((s) => s.path === "data.sqlite"));
});

test("anonymous deploy returns claim link tagged via=mcp and warns about 1 hour", async () => {
  const m = mock([
    (u, i) => (i.method === "POST" && u.pathname === "/api/v1/fling"
      ? { body: { ok: true, fqdn: "cafe.flinger.ai", claim_id: "c1", poll_secret: "ps", claim_url: "https://go.flinger.ai/#/claim/abc", agent_key: "AK" } } : undefined),
    (u) => (u.pathname === "/api/v1/fling/c1" ? { body: { live: true, fqdn: "cafe.flinger.ai", state: "ready" } } : undefined),
  ]);
  const r = await tools.deploy(m.deps, { files: { "index.html": "x" }, name: "cafe" });
  assert.ok(!r.isError);
  assert.match(r.text, /live at https:\/\/cafe\.flinger\.ai/);
  assert.match(r.text, /UNCLAIMED/);
  assert.match(r.text, /via=mcp/);
  assert.equal(m.client.agentKey, "AK");
  const post = m.calls[0];
  assert.equal((post.init.headers as any)["x-flinger-client"].startsWith("mcp/"), true);
});

test("keyed deploy sends flinger_key and polls the account route", async () => {
  const m = mock([
    (u, i) => (i.method === "POST" && u.pathname === "/api/v1/fling" ? { body: { ok: true, tenant_id: "t1", fqdn: "cafe.flinger.ai", claimed: true } } : undefined),
    (u) => (u.pathname === "/api/v1/account/apps/t1" ? { body: { name: "cafe", live: true, fqdn: "cafe.flinger.ai" } } : undefined),
    (u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [] } } : undefined),
  ], "kid.secret");
  const r = await tools.deploy(m.deps, { files: { "a": "b" }, name: "cafe" });
  assert.match(r.text, /"cafe" is live/);
  const post = m.calls.find((c) => c.init.method === "POST")!;
  assert.equal(JSON.parse(String(post.init.body)).flinger_key, "kid.secret");
  assert.doesNotMatch(r.text, /UNCLAIMED/);
});

test("region choice is passed to the person, not guessed", async () => {
  const m = mock([() => ({ body: { ok: false, action: "need_region_choice", reply: "Where?", needs_region: [{ id: "eu", label: "EU", detail: "Frankfurt", default: true }] } })]);
  const r = await tools.deploy(m.deps, { files: { a: "b" } });
  assert.match(r.text, /Ask the person which region/);
  assert.match(r.text, /eu: EU/);
});

test("a refused deploy surfaces file, line and fix", async () => {
  const m = mock([() => ({ body: { ok: false, reply: "Refused.", problems: [{ file: "server.js", line: 3, what: "reads local disk", fix: "use the database" }] } })]);
  const r = await tools.deploy(m.deps, { files: { a: "b" } });
  assert.ok(r.isError);
  assert.match(r.text, /server\.js:3/);
});

test("account tools without a key explain how to get one", async () => {
  const m = mock([]);
  for (const r of [await tools.status(m.deps, { app: "x" }), await tools.rollback(m.deps, { app: "x" }), await tools.logs(m.deps, { app: "x" })]) {
    assert.ok(r.isError); assert.match(r.text, /FLINGER_KEY/);
  }
});

test("rollback resolves a name, and says plainly when the route isn't on this Flinger yet", async () => {
  const m = mock([(u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [{ tenant_id: "t1", name: "cafe" }] } } : undefined)], "k.s");
  const r = await tools.rollback(m.deps, { app: "cafe" });
  assert.ok(r.isError);
  assert.match(r.text, /isn't available on this Flinger yet/);
});

test("set_keys never echoes values", async () => {
  const m = mock([
    (u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [{ tenant_id: "t1", name: "cafe" }] } } : undefined),
    (u, i) => (i.method === "POST" && u.pathname === "/api/v1/account/apps/t1/keys" ? { body: { ok: true } } : undefined),
  ], "k.s");
  const r = await tools.setKeys(m.deps, { app: "cafe", keys: { RESEND_API_KEY: "re_supersecretvalue" } });
  assert.match(r.text, /RESEND_API_KEY/);
  assert.doesNotMatch(r.text, /supersecret/);
});

test("429 and 401 give actionable messages", async () => {
  const a = mock([() => ({ status: 429, body: {} })], "k.s");
  assert.match((await tools.status(a.deps, {})).text, /rate-limiting/);
  const b = mock([() => ({ status: 401, body: {} })], "k.s");
  assert.match((await tools.status(b.deps, {})).text, /revoked/);
});

// ── signing in without FLINGER_KEY ─────────────────────────────────────────────────────────────────────────────
import { defaultStorePath, fileStore } from "../src/store.js";
import { statSync } from "node:fs";

function memStore(initial?: string) {
  const saved: (string | undefined)[] = [];
  let v = initial;
  return { saved, store: { load: () => v, save: (_b: string, k: string | undefined) => { v = k; saved.push(k); } } };
}

test("the agent key from an anonymous deploy is kept, so a later session is the same tool", async () => {
  const s = memStore();
  const fetchImpl = (async (u: URL) => {
    const p = new URL(String(u)).pathname;
    if (p === "/api/v1/fling") return new Response(JSON.stringify({ ok: true, claim_id: "c1", poll_secret: "ps", claim_url: "https://go.flinger.ai/#/claim/abc?t=1", agent_key: "a1.s" }));
    return new Response(JSON.stringify({ live: true, fqdn: "cafe.flinger.ai" }));
  }) as unknown as typeof fetch;
  const c = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl, store: s.store });
  const r = await tools.deploy({ client: c, sleep: async () => {}, waitSeconds: 5 }, { files: { a: "b" }, name: "cafe" });
  assert.match(r.text, /sign in the tool that sent it/);
  assert.deepEqual(s.saved, ["a1.s"]);
  assert.equal(new FlingerClient({ apiBase: "https://x.test/api", store: s.store }).agentKey, "a1.s");
});

test("a signed-in tool (agent key only, no FLINGER_KEY) can use status", async () => {
  const m = mock([(u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [{ tenant_id: "t1", name: "cafe", live: true, fqdn: "cafe.flinger.ai" }] } } : undefined)]);
  m.client.agentKey = "a1.s";
  const r = await tools.status(m.deps, {});
  assert.ok(!r.isError, r.text);
  assert.match(r.text, /cafe/);
  assert.equal((m.calls[0].init.headers as any)["x-flinger-agent"], "a1.s");
  assert.equal((m.calls[0].init.headers as any)["x-flinger-key"], undefined);
});

test("a tool that isn't signed in yet is pointed to sign_in", async () => {
  const m = mock([() => ({ status: 403, body: { detail: "This tool isn't signed in to an account. Use the Flinger key, or sign the tool in." } })]);
  m.client.agentKey = "a1.s";
  const r = await tools.status(m.deps, { app: "cafe" });
  assert.ok(r.isError);
  assert.match(r.text, /sign_in/);
});

test("sign_in gives a link, keeps a newly issued key, and confirms once approved", async () => {
  let linked = false;
  const s = memStore();
  const fetchImpl = (async (u: URL, init: RequestInit) => {
    const p = new URL(String(u)).pathname;
    if (init.method === "POST" && p === "/api/v1/agent/link")
      return new Response(JSON.stringify({ url: "https://go.flinger.ai/#/link/CODE", expires_in_s: 900, signed_in_as: null, agent_key: "a2.s" }));
    if (p === "/api/v1/agent/me") return new Response(JSON.stringify(linked ? { linked: true, account_hint: "a***@example.com" } : { linked: false }));
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  const c = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl, store: s.store });
  const first = await tools.signIn({ client: c }, {});
  assert.match(first.text, /#\/link\/CODE\?via=mcp/);
  assert.match(first.text, /15 minutes/);
  assert.equal(c.agentKey, "a2.s");
  assert.deepEqual(s.saved, ["a2.s"]);
  linked = true;
  const second = await tools.signIn({ client: c }, {});
  assert.match(second.text, /Signed in to Flinger as a\*\*\*@example\.com/);
  assert.doesNotMatch(second.text, /#\/link/);
});

test("an agent key Flinger no longer knows is forgotten", async () => {
  const s = memStore("old.s");
  const fetchImpl = (async () => new Response(JSON.stringify({ detail: "Unknown agent key." }), { status: 401 })) as unknown as typeof fetch;
  const c = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl, store: s.store });
  const r = await tools.status({ client: c }, {});
  assert.ok(r.isError);
  assert.match(r.text, /sign_in/);
  assert.equal(c.agentKey, undefined);
  assert.deepEqual(s.saved, [undefined]);
});

test("the file store keeps one key per Flinger address, readable only by its owner", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "flinger-home-"));
  const file = defaultStorePath({ FLINGER_HOME: dir });
  const st = fileStore(file);
  assert.equal(st.load("https://a/api"), undefined);
  st.save("https://a/api", "k1.s");
  st.save("https://b/api", "k2.s");
  assert.equal(fileStore(file).load("https://a/api"), "k1.s");
  assert.equal(fileStore(file).load("https://b/api"), "k2.s");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  st.save("https://a/api", undefined);
  assert.equal(fileStore(file).load("https://a/api"), undefined);
  assert.equal(fileStore(file).load("https://b/api"), "k2.s");
});
