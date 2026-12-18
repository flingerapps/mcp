import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FlingerClient, VERSION } from "../src/client.js";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));

test("the extension and the Cursor plugin carry the release's version", () => {
  for (const f of ["mcpb/manifest.json", "plugins/cursor/.cursor-plugin/plugin.json"])
    assert.equal(read(f).version, VERSION, f);
});

// the Claude directory blocks a plugin whose launcher isn't pinned to an exact version
test("the Cursor plugin starts exactly this version of the package", () => {
  assert.deepEqual(read("plugins/cursor/mcp.json").mcpServers.flinger.args, ["-y", `flinger-mcp@${VERSION}`]);
});

// The Claude and OpenAI plugins (5 Dec) connect to the hosted connector, so they work in a browser chat too, and carry the
// skills (scripts/build_plugins.py in the flinger repo). Their version is their own: bump it whenever either changes.
const HOSTED = "https://mcp.flinger.ai/mcp";
const SEMVER = /^\d+\.\d+\.\d+$/;

test("the Claude plugin uses the hosted connector, is in the marketplace, and has a version of its own", () => {
  const p = read("plugins/claude/.claude-plugin/plugin.json");
  assert.match(p.version, SEMVER);
  assert.equal(p.name, "flinger");
  assert.deepEqual(read("plugins/claude/.mcp.json").mcpServers.flinger, { type: "http", url: HOSTED });
  const m = read(".claude-plugin/marketplace.json");
  assert.deepEqual(m.plugins.map((e: { name: string; source: string }) => [e.name, e.source]), [["flinger", "./plugins/claude"]]);
});

test("the OpenAI plugin uses the hosted connector with OAuth, fits the listing limits and has five + three test cases", () => {
  const p = read("plugins/openai/plugin.json");
  assert.match(p.version, SEMVER);
  assert.equal(p.version, read("plugins/claude/.claude-plugin/plugin.json").version, "release the two plugins together");
  assert.ok(p.description.length <= 1024);
  const ui = p.extensions["com.openai"].interface;
  assert.ok(ui.displayName.length <= 30 && ui.shortDescription.length <= 30 && ui.longDescription.length <= 4000);
  assert.ok(ui.capabilities.length <= 20 && ui.capabilities.every((c: string) => c.length <= 120));
  assert.ok(ui.defaultPrompt.length <= 3 && ui.defaultPrompt.every((c: string) => c.length <= 128 && !c.includes("@")));
  for (const k of ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]) assert.match(ui[k], /^https:\/\//, k);
  const cases = p.extensions["com.openai"].review.test_cases;
  assert.equal(cases.positive.length, 5);
  assert.equal(cases.negative.length, 3);
  const servers = read("plugins/openai/mcp.json").mcpServers;
  assert.deepEqual(Object.keys(servers), ["flinger"], "one MCP server per plugin");
  assert.equal(servers.flinger.type, "streamable-http");
  assert.equal(servers.flinger.url, HOSTED);
  assert.deepEqual(servers.flinger.extensions["com.openai"].auth, { type: "oauth", client: { mode: "dcr" } });
  // the tools the test cases call are ones the hosted connector has
  const hosted = new Set(["deploy", "status", "list_apps", "account", "download", "design_guide", "design_review", "libraries", "medic", "delete_app"]);
  for (const c of cases.positive) for (const t of c.tools_triggered) assert.ok(hosted.has(t), t);
});

test("the extension names the tools the server offers by default, and asks for the key safely", () => {
  const m = read("mcpb/manifest.json");
  assert.deepEqual(m.tools.map((t: { name: string }) => t.name), ["deploy", "status", "design_guide", "design_review", "libraries", "medic", "sign_in", "download", "delete_app", "logs", "rollback", "set_keys", "ask"]);
  assert.equal(m.user_config.flinger_key.sensitive, true);
  assert.equal(m.user_config.flinger_key.required, false);
});

// an optional setting left empty can arrive as its own placeholder: that must mean "no key", not a bad key
test("an unfilled key placeholder counts as no key", () => {
  for (const key of ["${user_config.flinger_key}", "${FLINGER_KEY}", "  ", ""])
    assert.equal(new FlingerClient({ key }).hasKey, false, JSON.stringify(key));
  assert.equal(new FlingerClient({ key: " kid.secret " }).key, "kid.secret");
});
