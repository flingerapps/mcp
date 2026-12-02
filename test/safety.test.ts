import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { matchApps } from "../src/apps.js";
import { FlingerClient } from "../src/client.js";
import { collectFiles, filterFiles, secretReason } from "../src/files.js";
import * as tools from "../src/tools.js";

type Reply = { status?: number; body: unknown } | undefined;
function mock(route: (url: URL, init: RequestInit) => Reply, key: string | null = "k.s") {
  const calls: string[] = [];
  const fetchImpl = (async (u: URL, init: RequestInit) => {
    const url = new URL(String(u));
    calls.push(`${init.method} ${url.pathname}`);
    const hit = route(url, init) ?? { status: 404, body: { detail: "Not Found" } };
    return new Response(JSON.stringify(hit.body), { status: hit.status ?? 200 });
  }) as unknown as typeof fetch;
  const client = new FlingerClient({ apiBase: "https://x.test/api", key: key ?? undefined, fetchImpl });
  return { calls, deps: { client, sleep: async () => {}, waitSeconds: 0.02 } as tools.Deps };
}

function folder(files: Record<string, string | Buffer>): string {
  const d = mkdtempSync(path.join(tmpdir(), "app-"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), text);
  }
  return d;
}

const KEY_BLOCK = `-----BEGIN PRIVATE KEY-----\n${"A".repeat(64)}\n-----END PRIVATE KEY-----`;
const SECRETS: Record<string, string> = {
  ".env": "A=1",
  ".env.production": "A=1",
  "prod.env": "A=1",
  ".envrc": "export A=1",
  ".dev.vars": "A=1",
  ".netrc": "machine x",
  ".pypirc": "x",
  ".npmrc": "//registry.npmjs.org/:_authToken=npm_abc123",
  "secrets.json": "{}",
  "config/credentials.json": "{}",
  "service-account.json": "{}",
  "my-app-firebase-adminsdk-ab1.json": "{}",
  "innocent-name.json": '{ "type": "service_account" }',
  "client_secret_123.json": "{}",
  "id_ed25519": "x",
  "certs/server.PEM": "x",
  "terraform.tfstate": "{}",
  ".aws/credentials": "x",
  ".ssh/config": "x",
  "notes.txt": KEY_BLOCK,
  "key.js": `const k = "${KEY_BLOCK.replace(/\n/g, "\\n")}";`,
};
const SAFE: Record<string, string> = {
  "index.html": "<h1>hi</h1>",
  ".env.example": "A=",
  ".npmrc": "legacy-peer-deps=true\n//registry.npmjs.org/:_authToken=${NPM_TOKEN}",
  "src/pem.js": "if (s.startsWith('-----BEGIN PRIVATE KEY-----')) parse(s);",
  "src/secrets.ts": "export const read = (n) => process.env[n];",
};

test("secrets are never uploaded from a folder", async () => {
  const got = await collectFiles(folder({ ...SECRETS, "index.html": "x" }));
  assert.deepEqual(Object.keys(got.files), ["index.html"]);
});

test("secrets are never uploaded when files are passed inline", () => {
  const got = filterFiles({ ...SECRETS, "index.html": "x" });
  assert.deepEqual(Object.keys(got.files), ["index.html"]);
  for (const name of Object.keys(SECRETS)) assert.ok(got.skipped.some((s) => s.path === name && s.secret), name);
});

test("ordinary files that only resemble secrets are uploaded", () => {
  for (const [name, text] of Object.entries(SAFE)) assert.equal(secretReason(name, text), undefined, name);
});

test("only secrets given: refuses and says why", () => {
  assert.throws(() => filterFiles({ ".env": "A=1" }), /Left out: \.env/);
});

test("deploy reports every file it left out", async () => {
  const m = mock(() => ({ body: { ok: false, reply: "no" } }), null);
  const dir = folder({ "index.html": "x", "data.sqlite": Buffer.from([0, 1, 0]), "prod.env": "A=1", "node_modules/a.js": "x" });
  const r = await tools.deploy(m.deps, { path: dir });
  assert.match(r.text, /data\.sqlite \(binary/);
  assert.match(r.text, /prod\.env/);
  assert.doesNotMatch(r.text, /node_modules/);
  assert.doesNotMatch(r.text, /set_keys/);
});

test("a relative path is refused", async () => {
  const r = await tools.deploy(mock(() => undefined).deps, { path: "." });
  assert.ok(r.isError);
});

const shop = { tenant_id: "t-shop", name: "shop", fqdn: "shop.flinger.ai", live: true };
const cafe = { tenant_id: "t-cafe", name: "Solo Cafe", fqdn: "solo-cafe.flinger.ai", live: true };

test("apps match exactly: id, address, name, label, spelling", () => {
  for (const w of ["t-cafe", "https://solo-cafe.flinger.ai/", "solo cafe", "solo-cafe", "Solo_Cafe"])
    assert.deepEqual(matchApps([shop, cafe], w), [cafe], w);
  for (const w of ["solo", "caf", "", "other"]) assert.deepEqual(matchApps([shop, cafe], w), [], w);
});

test("rollback and set_keys never touch an app that wasn't named", async () => {
  // a server that ignores ?name=
  const m = mock((u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [shop] } } : undefined));
  for (const r of [await tools.rollback(m.deps, { app: "cafe" }), await tools.setKeys(m.deps, { app: "cafe", keys: { A: "b" } })]) {
    assert.ok(r.isError);
    assert.match(r.text, /No app called "cafe"/);
  }
  assert.ok(!m.calls.some((c) => c.startsWith("POST")));
});

test("two apps of one name: asks which, changes nothing", async () => {
  const twin = { ...shop, tenant_id: "t-2", fqdn: "shop-2.flinger.ai" };
  const m = mock((u) => (u.pathname === "/api/v1/account/apps" ? { body: { apps: [{ ...shop, fqdn: "shop-1.flinger.ai" }, twin] } } : undefined));
  const r = await tools.rollback(m.deps, { app: "shop" });
  assert.match(r.text, /More than one app/);
  assert.match(r.text, /shop-2\.flinger\.ai/);
  assert.ok(!m.calls.some((c) => c.startsWith("POST")));
});

test("status reports a build that has no app yet", async () => {
  const m = mock(() => ({ body: { apps: [], build: { state: "failed", failed: true, why: "bad config" } } }));
  assert.match((await tools.status(m.deps, { app: "new" })).text, /failed to deploy: bad config/);
});

/** An account that already has `shop`; its status answers come from `polls`, the last one repeating. */
function updating(polls: object[], before: object = shop) {
  let i = 0;
  return mock((u, init) => {
    if (init.method === "POST") return { body: { ok: true, tenant_id: "t-shop", fqdn: shop.fqdn } };
    if (u.pathname === "/api/v1/account/apps") return { body: { apps: [before] } };
    if (u.pathname === "/api/v1/account/apps/t-shop") return { body: polls[Math.min(i++, polls.length - 1)] };
    return undefined;
  });
}
const go = (m: ReturnType<typeof mock>) => tools.deploy(m.deps, { files: { "index.html": "x" }, name: "shop" });

test("an update isn't called live because the old version still answers", async () => {
  const r = await go(updating([shop]));
  assert.ok(!r.isError);
  assert.doesNotMatch(r.text, /"shop" is live/);
  assert.match(r.text, /isn't finished or can't be confirmed/);
});

test("an update that rebuilt is still not claimed as the new version", async () => {
  const r = await go(updating([{ ...shop, live: false, state: "BUILDING" }, shop]));
  assert.match(r.text, /rebuilt and is answering, but Flinger can't confirm/);
});

test("a failed or rolled back update is an error", async () => {
  const failed = await go(updating([{ ...shop, live: false, failed: true, why: "build broke" }]));
  assert.ok(failed.isError);
  assert.match(failed.text, /build broke/);
  const back = await go(updating([{ ...shop, live: false, state: "ROLLED_BACK" }]));
  assert.ok(back.isError);
  assert.match(back.text, /previous one back/);
});

test("an earlier failure isn't reported as this update's", async () => {
  const broken = { ...shop, live: false, failed: true };
  const r = await go(updating([broken], broken));
  assert.ok(!r.isError);
  assert.doesNotMatch(r.text, /failed to deploy/);
});

test("a question from Flinger is not reported as a deploy", async () => {
  const m = mock(() => ({ body: { ok: true, action: "need_update_choice", reply: "Update shop, or create new?", tenant_id: "t-shop" } }), null);
  const r = await go(m);
  assert.ok(r.isError);
  assert.match(r.text, /Nothing was deployed/);
  assert.equal(m.calls.length, 1);
});
