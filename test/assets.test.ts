import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { FlingerClient } from "../src/client.js";
import { B64_PREFIX, collectFiles, MAX_ASSET_BYTES } from "../src/files.js";
import * as tools from "../src/tools.js";

function folder(files: Record<string, string | Buffer>): string {
  const d = mkdtempSync(path.join(tmpdir(), "app-"));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    writeFileSync(path.join(d, rel), content);
  }
  return d;
}
const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0xfe, 0x00, 0x80]);
const decode = (v: string) => Buffer.from(v.slice(B64_PREFIX.length), "base64");

test("images and fonts arrive byte for byte", async () => {
  const names = ["logo.png", "img/photo.JPG", "img/a.jpeg", "a.gif", "a.webp", "a.avif", "a.bmp", "favicon.ico",
    "f.woff", "f.woff2", "f.ttf", "f.eot", "f.otf"];
  const got = await collectFiles(folder({ "index.html": "<p>x</p>", ...Object.fromEntries(names.map((n) => [n, bytes])) }));
  assert.equal(got.files["index.html"], "<p>x</p>");
  for (const n of names) {
    assert.ok(got.files[n]?.startsWith(B64_PREFIX), n);
    assert.deepEqual(decode(got.files[n]), bytes, n);
  }
  assert.equal(got.assetBytes, names.length * bytes.length);
  assert.equal(got.totalBytes, 8);
});

test("SVG stays text, and other binaries stay on this machine", async () => {
  const got = await collectFiles(folder({ "i.svg": "<svg/>", "db.sqlite": bytes, "v.mp4": bytes, "d.pdf": bytes }));
  assert.deepEqual(Object.keys(got.files), ["i.svg"]);
  assert.deepEqual(got.skipped.map((s) => s.path).sort(), ["d.pdf", "db.sqlite", "v.mp4"]);
});

test("an image over the limit is left out and named", async () => {
  const got = await collectFiles(folder({ "index.html": "x", "huge.png": Buffer.alloc(MAX_ASSET_BYTES + 1) }));
  assert.deepEqual(Object.keys(got.files), ["index.html"]);
  assert.match(got.skipped.find((s) => s.path === "huge.png")!.why, /over 8 MB/);
});

test("an image at the limit is carried", async () => {
  const got = await collectFiles(folder({ "big.png": Buffer.alloc(MAX_ASSET_BYTES) }));
  assert.equal(decode(got.files["big.png"]).length, MAX_ASSET_BYTES);
});

test("too many images together are refused before anything is sent", async () => {
  const one = Buffer.alloc(7_000_000);
  const dir = folder({ "index.html": "x", "1.png": one, "2.png": one, "3.png": one, "4.png": one });
  await assert.rejects(collectFiles(dir), /28\.0 MB, over the 25 MB limit/);
});

test("images don't count against the text limit", async () => {
  const text = "a".repeat(900_000);
  const texts = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => [`${i}.js`, text]));
  const got = await collectFiles(folder({ ...texts, "a.png": Buffer.alloc(5_000_000) }));
  assert.equal(Object.keys(got.files).length, 9);
});

test("secrets don't get through by looking like images", async () => {
  const key = `-----BEGIN PRIVATE KEY-----\n${"A".repeat(60)}\n`;
  const dir = folder({ "index.html": "x", "key.png": key, ".ssh/pic.png": bytes, "ok.png": bytes });
  symlinkSync(path.join(dir, "ok.png"), path.join(dir, "link.png"));
  const got = await collectFiles(dir);
  assert.deepEqual(Object.keys(got.files).sort(), ["index.html", "ok.png"]);
  assert.equal(got.assetBytes, bytes.length);
});

test("deploy sends the images to Flinger", async () => {
  let sent: Record<string, string> = {};
  const fetchImpl = (async (_u: URL, init: RequestInit) => {
    if (init.body) sent = JSON.parse(String(init.body)).files;
    return new Response(JSON.stringify({ ok: true, fqdn: "x.test" }));
  }) as unknown as typeof fetch;
  const client = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl });
  const r = await tools.deploy({ client, sleep: async () => {}, waitSeconds: 0 },
    { path: folder({ "index.html": "x", "logo.png": bytes }) });
  assert.deepEqual(decode(sent["logo.png"]), bytes);
  assert.doesNotMatch(r.text, /logo\.png/);
});
