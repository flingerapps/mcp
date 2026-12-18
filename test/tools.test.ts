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

// ── download and delete_app (5 Dec) ─────────────────────────────────────────────────────────────────────────
const CAFE = { tenant_id: "t1", name: "solo-cafe", fqdn: "solo-cafe.flinger.ai", live: true };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const CODE = {
  tenant_id: "t1", name: "solo-cafe", fqdn: "solo-cafe.flinger.ai", version: { id: "v1", at: "2026-12-05T10:00:00Z" },
  files: { "index.html": "<h1>cafe</h1>", "img/logo.png": "__FORGE_B64__" + PNG.toString("base64"), "../escape.txt": "no" },
  left_out: [".env"],
};
const accountRoutes = (onDelete?: (body: any) => unknown): Route[] => [
  (u) => (u.pathname.endsWith("/v1/account/apps") ? { body: { apps: [CAFE] } } : undefined),
  (u) => (u.pathname.endsWith("/v1/account/apps/t1/code") ? { body: CODE } : undefined),
  (u, init) => (u.pathname.endsWith("/v1/account/apps/t1/delete")
    ? { body: onDelete?.(JSON.parse(String(init.body))) ?? { ok: true, name: "solo-cafe", steps: ["Took it offline"], left: [] } }
    : undefined),
];

test("download writes the latest code with real image bytes, and nothing outside the folder", async () => {
  const m = mock(accountRoutes(), "k.s");
  const root = mkdtempSync(path.join(tmpdir(), "dl-"));
  const dest = path.join(root, "cafe");
  const r = await tools.download(m.deps, { app: "solo-cafe", path: dest });
  assert.ok(!r.isError, r.text);
  const { readFileSync, existsSync } = await import("node:fs");
  assert.equal(readFileSync(path.join(dest, "index.html"), "utf8"), "<h1>cafe</h1>");
  assert.deepEqual(readFileSync(path.join(dest, "img/logo.png")), PNG);
  assert.ok(!existsSync(path.join(root, "escape.txt")));
  assert.match(r.text, /\.env/);
});

test("download never replaces files already there unless told to", async () => {
  const m = mock(accountRoutes(), "k.s");
  const d = mkdtempSync(path.join(tmpdir(), "dl-"));
  writeFileSync(path.join(d, "index.html"), "mine");
  const r = await tools.download(m.deps, { app: "solo-cafe", path: d });
  assert.ok(r.isError);
  const { readFileSync } = await import("node:fs");
  assert.equal(readFileSync(path.join(d, "index.html"), "utf8"), "mine");
  assert.ok(!(await tools.download(m.deps, { app: "solo-cafe", path: d, overwrite: true })).isError);
  assert.equal(readFileSync(path.join(d, "index.html"), "utf8"), "<h1>cafe</h1>");
});

test("hosted download returns the text files in the reply and names the images", async () => {
  const m = mock(accountRoutes(), "k.s");
  const r = await tools.download({ ...m.deps, hosted: true }, { app: "solo-cafe" });
  assert.ok(!r.isError, r.text);
  assert.match(r.text, /=== index\.html ===\n<h1>cafe<\/h1>/);
  assert.match(r.text, /not shown: img\/logo\.png/);
});

test("a big app comes to a hosted connector in parts, and only the changes go back", async () => {
  const big = { ...CODE, keeps_rest: true, files: { "index.html": "<h1>atlas</h1>", "a.js": "a".repeat(60_000), "b.js": "b".repeat(60_000),
    "data.json": "d".repeat(100_000), "img/logo.png": CODE.files["img/logo.png"] } };
  const m = mock([(u) => (u.pathname.endsWith("/v1/account/apps/t1/code") ? { body: big } : undefined), ...accountRoutes()], "k.s");
  const hosted = { ...m.deps, hosted: true };
  const list = await tools.download(hosted, { app: "solo-cafe" });
  assert.match(list.text, /keep_rest: true/);
  assert.match(list.text, /- a\.js \(60 KB\)/);
  assert.ok(list.text.length < 2_000 && !list.text.includes("<h1>"));
  const some = await tools.download(hosted, { app: "solo-cafe", files: ["index.html", "a.js", "b.js", "nope.css"] });
  assert.match(some.text, /=== index\.html ===\n<h1>atlas<\/h1>/);
  assert.match(some.text, /=== a\.js ===/);
  assert.match(some.text, /ask for them next\): b\.js/);
  assert.match(some.text, /No text file called: nope\.css/);
  const second = await tools.download(hosted, { app: "solo-cafe", files: ["data.json"], part: 2 });
  assert.match(second.text, /data\.json \(part 2 of 2\) ===\nd{20000}\n/);
});

test("a Flinger that can't keep the rest is never offered a big app in parts", async () => {
  const big = { ...CODE, files: { "a.js": "a".repeat(100_000) } };
  const m = mock([(u) => (u.pathname.endsWith("/v1/account/apps/t1/code") ? { body: big } : undefined), ...accountRoutes()], "k.s");
  const r = await tools.download({ ...m.deps, hosted: true }, { app: "solo-cafe", files: ["a.js"] });
  assert.match(r.text, /Download latest version/);
  assert.ok(!r.text.includes("keep_rest"));
});

test("a big app can go up as a zip through a one-time link, with one by one as the way round a block", async () => {
  const big = { ...CODE, keeps_rest: true, upload_link: true, files: { "a.js": "a".repeat(100_000) } };
  const link = { url: "https://go.flinger.ai/api/v1/upload/tok", code_zip: "https://go.flinger.ai/api/v1/upload/tok/code.zip", minutes: 15 };
  const m = mock([
    (u) => (u.pathname.endsWith("/v1/account/apps/t1/code") ? { body: big } : undefined),
    (u) => (u.pathname.endsWith("/v1/account/apps/t1/upload-link") ? { body: link } : undefined),
    ...accountRoutes(),
  ], "k.s");
  const hosted = { ...m.deps, hosted: true };
  assert.match((await tools.download(hosted, { app: "solo-cafe" })).text, /upload_link: true/);
  const r = await tools.deploy(hosted, { name: "solo-cafe", upload_link: true });
  assert.ok(!r.isError, r.text);
  assert.match(r.text, /--data-binary @changes\.zip 'https:\/\/go\.flinger\.ai\/api\/v1\/upload\/tok'/);
  assert.match(r.text, /allow go\.flinger\.ai/);
  assert.match(r.text, /keep_rest: true/);
  assert.ok(!m.calls.some((c) => String((c as any).url ?? "").endsWith("/v1/fling")));
  assert.ok((await tools.deploy(hosted, { upload_link: true })).isError);
});

test("delete_app does nothing on its first call, then sends the confirmed name", async () => {
  const sent: any[] = [];
  const m = mock(accountRoutes((b) => (sent.push(b), undefined)), "k.s");
  const first = await tools.deleteApp(m.deps, { app: "solo-cafe" });
  assert.match(first.text, /Nothing was deleted/);
  assert.match(first.text, /confirm: "solo-cafe"/);
  assert.equal(sent.length, 0);
  assert.ok(!m.calls.some((c) => c.init.method === "POST"));
  const second = await tools.deleteApp(m.deps, { app: "solo-cafe", confirm: "solo-cafe" });
  assert.match(second.text, /Deleted "solo-cafe"/);
  assert.deepEqual(sent, [{ confirm: "solo-cafe" }]);
});

test("delete_app passes on Flinger's refusal of the account key", async () => {
  const m = mock([
    ...accountRoutes(),
    (u: URL) => (u.pathname.endsWith("/delete") ? { status: 403, body: { detail: "needs a tool signed in" } } : undefined),
  ].reverse(), "k.s");
  const r = await tools.deleteApp(m.deps, { app: "solo-cafe", confirm: "solo-cafe" });
  assert.ok(r.isError);
  assert.match(r.text, /signed in/);
});

// ── "update it, or a new app?" (5 Dec) ──────────────────────────────────────────────────────────────────────
test("Flinger's update-or-new question says how to answer each way, and new: true is sent", async () => {
  const bodies: any[] = [];
  const m = mock([
    (u) => (u.pathname.endsWith("/v1/account/apps") ? { body: { apps: [] } } : undefined),
    (u, init) => {
      if (!u.pathname.endsWith("/v1/fling")) return undefined;
      const b = JSON.parse(String(init.body));
      bodies.push(b);
      return b.new
        ? { body: { ok: true, tenant_id: "t9", fqdn: "rosas-bakery.flinger.ai", claimed: true } }
        : { body: { ok: false, action: "need_update_choice", reply: "Looks like an update to mcp-try-example. Update it, or a new app?" } };
    },
    (u) => (u.pathname.endsWith("/v1/account/apps/t9") ? { body: { tenant_id: "t9", name: "rosas-bakery", fqdn: "rosas-bakery.flinger.ai", live: true } } : undefined),
  ], "k.s");
  const asked = await tools.deploy(m.deps, { files: { "index.html": "x" }, name: "rosas-bakery" });
  assert.ok(asked.isError);
  assert.match(asked.text, /Nothing was deployed/);
  assert.match(asked.text, /new: true/);
  assert.equal(bodies[0].new, undefined);                       // never sent unless the person chose it
  const made = await tools.deploy(m.deps, { files: { "index.html": "x" }, name: "rosas-bakery", new: true });
  assert.ok(!made.isError, made.text);
  assert.equal(bodies[1].new, true);
});

test("the always-on question goes to the person, and their yes is sent as always_on", async () => {
  const m = mock([
    () => ({ body: { ok: false, action: "need_always_on_choice", reply: "**shop** would be an always-on app. Put it online as always-on?" } }),
  ]);
  const r = await tools.deploy(m.deps, { files: { a: "b" }, name: "shop" });
  assert.ok(r.isError);
  assert.match(r.text, /Nothing was deployed/);
  assert.match(r.text, /always_on: true/);
  assert.doesNotMatch(r.text, /with the `name` they choose/);

  const m2 = mock([() => ({ body: { ok: true, fqdn: "shop.flinger.ai" } })]);
  await tools.deploy(m2.deps, { files: { a: "b" }, name: "shop", always_on: true });
  const post = m2.calls.find((c) => c.init.method === "POST")!;
  assert.equal(JSON.parse(String(post.init.body)).always_on, true);
});

test("design_review asks Pilot about an account app and hands over the looks and the upsell", async () => {
  const m = mock([
    (u) => (u.pathname.endsWith("/v1/account/apps") ? { body: { apps: [{ tenant_id: "t1", name: "gym", fqdn: "gym.flinger.ai", live: true }] } } : undefined),
    (u, init) =>
      u.pathname.endsWith("/v1/account/apps/t1/design-review") && init.method === "POST"
        ? { body: { available: true, address: "gym.flinger.ai", score: 71, grade: "C", summary: "Fix those.",
            findings: [{ severity: "fix", what: "Text is hard to read.", fix: "Darken it." }],
            options: [{ name: "Notebook", feels: "warm", why: "Suits it.", prompt: "Restyle in Notebook." }],
            upsell: "Move up to Pro to get 5 looks.", cannot_see: "taste" } }
        : undefined,
  ], "k");
  const r = await tools.designReview(m.deps, { app: "gym" });
  assert.ok(!r.isError);
  assert.match(r.text, /71 out of 100/);
  assert.match(r.text, /Notebook/);
  assert.match(r.text, /Move up to Pro/);
  const hosted = await tools.designReview({ ...m.deps, hosted: true }, { app: "gym" });
  assert.match(hosted.text, /Notebook/);
  assert.doesNotMatch(hosted.text, /Move up to Pro/);
});

test("design_review with no app and no account says what to pass", async () => {
  const m = mock([]);
  const r = await tools.designReview(m.deps, {});
  assert.ok(r.isError);
});

test("design_guide fetches the guide without needing an account", async () => {
  const m = mock([(u) => (u.pathname.endsWith("/v1/design/guide") ? { body: { guide: "FLINGER DESIGN GUIDE\n1. ASK…" } } : undefined)]);
  const r = await tools.designGuide(m.deps, { runtime: "react" });
  assert.ok(!r.isError);
  assert.match(r.text, /FLINGER DESIGN GUIDE/);
  assert.equal(m.calls[0].url.searchParams.get("runtime"), "react");
  assert.equal(m.calls[0].url.searchParams.get("format"), "json");
});

test("a hosted design_review never uses a claim remembered from somebody's deploy", async () => {
  const m = mock([], "k");
  const r = await tools.designReview({ ...m.deps, hosted: true }, {});
  assert.ok(r.isError);
  assert.match(r.text, /Pass `app`/);
});

test("a hosted unclaimed deploy can be reviewed by the person who made it, and by nobody else", async () => {
  const routes: Route[] = [
    (u, i) => (i.method === "POST" && u.pathname === "/api/v1/fling"
      ? { body: { ok: true, fqdn: "numbers.flinger.app", claim_id: "c9", poll_secret: "ps9", claim_url: "https://go.test/#/claim/c9", plan_full: true } } : undefined),
    (u) => (u.pathname === "/api/v1/fling/c9" ? { body: { live: true, fqdn: "numbers.flinger.app" } } : undefined),
    (u) => (u.pathname === "/api/v1/fling/c9/design-review" ? { body: { available: true, score: 71, address: "numbers.flinger.app" } } : undefined),
    (u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [] } } : undefined),
  ];
  const mine = mock(routes, "owner-key");
  const deployed = await tools.deploy({ ...mine.deps, hosted: true }, { files: { "index.html": "x" }, name: "numbers" });
  assert.match(deployed.text, /First give the person the link[\s\S]*design_review/);
  for (const app of [undefined, "numbers", "https://numbers.flinger.app/"]) {
    const r = await tools.designReview({ ...mine.deps, hosted: true }, { app });
    assert.ok(!r.isError, r.text);
    assert.match(r.text, /71 out of 100/);
  }
  const other = mock(routes, "someone-else");
  for (const app of [undefined, "numbers"]) {
    const r = await tools.designReview({ ...other.deps, hosted: true }, { app });
    assert.ok(r.isError);
  }
  assert.ok(!other.calls.some((c) => c.url.pathname.includes("/c9")));
});

const appRoute: Route = (u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [{ tenant_id: "t1", name: "cafe", fqdn: "cafe.flinger.ai", live: true }] } } : undefined);

test("libraries gives a Pro account the list, and a Free account the one line about Pro", async () => {
  const pro = mock([appRoute, (u) => (u.pathname === "/api/v1/account/apps/t1/libraries" ? { body: { pro: true, for_tool: "express 4.17 is behind." } } : undefined)], "K");
  const r = await tools.libraries(pro.deps, { app: "cafe" });
  assert.match(r.text, /express 4\.17 is behind/);
  assert.match(r.text, /information only/i);
  const free = mock([appRoute, (u) => (u.pathname === "/api/v1/account/apps/t1/libraries" ? { body: { pro: false, summary: "2 behind", upgrade: "Pro lists them." } } : undefined)], "K");
  const f = await tools.libraries(free.deps, { app: "cafe" });
  assert.match(f.text, /Pro lists them/);
});

test("medic says what fails, adds the CSV only when asked, and gives Free nothing of the list", async () => {
  const body = { pro: true, state: "ready", summary: "1 of 4 checks fail.", failing: [{ id: "PAGE /menu", title: "Menu page", detail: "The page answered 500." }], sheets: { bugs: "Summary\nMenu", all: "x" } };
  const pro = mock([appRoute, (u) => (u.pathname === "/api/v1/account/apps/t1/medic" ? { body } : undefined)], "K");
  const plain = await tools.medic(pro.deps, { app: "cafe" });
  assert.match(plain.text, /FAIL PAGE \/menu: Menu page \(The page answered 500\.\)/);
  assert.ok(!plain.text.includes("Summary\nMenu"));
  assert.equal(pro.calls.at(-1)!.url.searchParams.get("sheet"), null);
  const withSheet = await tools.medic(pro.deps, { app: "cafe", sheet: "bugs" });
  assert.match(withSheet.text, /Summary\nMenu/);
  const free = mock([appRoute, (u) => (u.pathname === "/api/v1/account/apps/t1/medic" ? { body: { pro: false, upgrade: "Pro only." } } : undefined)], "K");
  assert.equal((await tools.medic(free.deps, { app: "cafe", sheet: "all" })).text, "Pro only.");
});
