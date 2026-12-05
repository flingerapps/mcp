import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FlingerClient, VERSION } from "../src/client.js";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));

test("the extension and both plugins carry the release's version", () => {
  for (const f of ["mcpb/manifest.json", "plugins/claude/.claude-plugin/plugin.json", "plugins/cursor/.cursor-plugin/plugin.json"])
    assert.equal(read(f).version, VERSION, f);
});

// the Claude directory blocks a plugin whose launcher isn't pinned to an exact version
test("both plugins start exactly this version of the package", () => {
  for (const f of ["plugins/claude/.mcp.json", "plugins/cursor/mcp.json"])
    assert.deepEqual(read(f).mcpServers.flinger.args, ["-y", `flinger-mcp@${VERSION}`], f);
});

test("the extension names the tools the server offers by default, and asks for the key safely", () => {
  const m = read("mcpb/manifest.json");
  assert.deepEqual(m.tools.map((t: { name: string }) => t.name), ["deploy", "status", "sign_in", "download", "delete_app", "logs", "rollback", "set_keys", "ask"]);
  assert.equal(m.user_config.flinger_key.sensitive, true);
  assert.equal(m.user_config.flinger_key.required, false);
});

// an optional setting left empty can arrive as its own placeholder: that must mean "no key", not a bad key
test("an unfilled key placeholder counts as no key", () => {
  for (const key of ["${user_config.flinger_key}", "${FLINGER_KEY}", "  ", ""])
    assert.equal(new FlingerClient({ key }).hasKey, false, JSON.stringify(key));
  assert.equal(new FlingerClient({ key: " kid.secret " }).key, "kid.secret");
});
