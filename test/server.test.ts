import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { FlingerClient, VERSION } from "../src/client.js";
import { createServer } from "../src/server.js";

async function connect(hostName: string, keyTools = false) {
  const bodies: any[] = [];
  const fetchImpl = (async (_u: URL, init: RequestInit) => {
    if (init.body) bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ ok: false, reply: "Refused." }));
  }) as unknown as typeof fetch;
  const client = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl });
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  await createServer({ client, keyTools }).connect(theirs);
  const host = new Client({ name: hostName, version: "1.0.0" });
  await host.connect(mine);
  return { host, bodies };
}

test("the server says what it is for, and every tool is titled and marked", async () => {
  const { host } = await connect("claude-ai", true);
  assert.match(host.getInstructions() ?? "", /websites and web apps online/);
  const { tools } = await host.listTools();
  assert.equal(tools.length, 13);
  const readOnly = tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name).sort();
  assert.deepEqual(readOnly, ["ask", "design_guide", "design_review", "libraries", "logs", "medic", "status"]);
  for (const t of tools) {
    assert.ok(t.title, t.name);
    if (!t.annotations?.readOnlyHint && t.name !== "sign_in" && t.name !== "download") assert.equal(t.annotations?.destructiveHint, true, t.name);
  }
});

test("FLINGER_PREVIEW_TOOLS=0 leaves out logs, rollback, set_keys and ask", async () => {
  const { host } = await connect("claude-ai");
  assert.deepEqual((await host.listTools()).tools.map((t) => t.name), ["deploy", "status", "design_guide", "design_review", "libraries", "medic", "sign_in", "download", "delete_app"]);
});

test("deploy tells Flinger which AI app it came from", async () => {
  const { host, bodies } = await connect("claude-ai");
  await host.callTool({ name: "deploy", arguments: { files: { "index.html": "x" } } });
  assert.equal(bodies[0].built_with, "claude-ai (MCP)");
});

test("deploy passes this chat's own address on, and drops one that isn't https", async () => {
  const { host, bodies } = await connect("claude-ai");
  const url = "https://claude.ai/chat/0b1c";
  await host.callTool({ name: "deploy", arguments: { files: { "index.html": "x" }, session_url: url } });
  await host.callTool({ name: "deploy", arguments: { files: { "index.html": "x" }, session_url: "javascript:alert(1)" } });
  await host.callTool({ name: "deploy", arguments: { files: { "index.html": "x" } } });
  assert.equal(bodies[0].session_url, url);
  assert.equal("session_url" in bodies[1], false);
  assert.equal("session_url" in bodies[2], false);
});

test("a very long host name is cut short", async () => {
  const { host, bodies } = await connect("x".repeat(200));
  await host.callTool({ name: "deploy", arguments: { files: { "index.html": "x" } } });
  assert.ok(bodies[0].built_with.length <= 60);
  assert.match(bodies[0].built_with, /\(MCP\)$/);
});

// the registry rejects a publish when these drift apart
test("package.json, server.json and the code agree on name and version", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
  const pkg = read("package.json");
  const reg = read("server.json");
  assert.equal(reg.name, pkg.mcpName);
  assert.ok(reg.description.length <= 100);
  assert.deepEqual([pkg.version, reg.version, reg.packages[0].version], [VERSION, VERSION, VERSION]);
  assert.equal(reg.packages[0].identifier, pkg.name);
});

