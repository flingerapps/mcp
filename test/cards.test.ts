import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { CARDS_HTML, CARDS_URI } from "../src/cards.js";
import { FlingerClient } from "../src/client.js";
import { createServer } from "../src/server.js";

async function connect(cards?: string) {
  const fetchImpl = (async (u: URL) => {
    const path = new URL(u).pathname;
    if (new URL(u).searchParams.get("clip") === "true")
      return new Response(JSON.stringify({ available: true, mime: "image/webp", image_b64: "BBBB" }));
    const body = path.endsWith("/v1/account/apps")
      ? { apps: [{ tenant_id: "t1", name: "gym", fqdn: "gym.flinger.ai", live: true }] }
      : path.endsWith("/design-review/concept")
        ? { available: true, mime: "image/jpeg", image_b64: "AAAA" }
        : { available: true, address: "gym.flinger.ai", score: 71, grade: "C", options: [{ id: "arcade", name: "Arcade", feels: "dark", why: "w", prompt: "p" }] };
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  const client = new FlingerClient({ apiBase: "https://x.test/api", fetchImpl, key: "k" });
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  await createServer({ client, hosted: true, cards }).connect(theirs);
  const host = new Client({ name: "t", version: "1" });
  await host.connect(mine);
  return host;
}

test("without cards the tools are as they were", async () => {
  const host = await connect();
  const { tools } = await host.listTools();
  assert.ok(!tools.some((t) => t.name === "design_preview"));
  assert.equal(tools.find((t) => t.name === "design_review")?._meta, undefined);
  const r: any = await host.callTool({ name: "design_review", arguments: { app: "gym" } });
  assert.equal(r.structuredContent, undefined);
  assert.deepEqual(r.content.slice(1), [{ type: "text", text: "Arcade:" }, { type: "image", mimeType: "image/jpeg", data: "AAAA" }]); // the model sees it
});

test("with cards, design_review carries the looks and points at the page", async () => {
  const host = await connect("https://mcp.test");
  const { tools } = await host.listTools();
  assert.equal((tools.find((t) => t.name === "design_review")?._meta as any).ui.resourceUri, CARDS_URI);
  assert.deepEqual((tools.find((t) => t.name === "design_preview")?._meta as any).ui.visibility, ["model", "app"]);
  const r: any = await host.callTool({ name: "design_review", arguments: { app: "gym" } });
  assert.deepEqual(r.structuredContent, { app: "t1", address: "gym.flinger.ai", score: 71, looks: [{ id: "arcade", name: "Arcade", feels: "dark" }] });
  assert.match(r.content[0].text, /Arcade/); // a host that draws no cards still gets the list
  assert.equal(r.content.length, 1); // no pictures here: a big result stops the cards loading
  const page: any = await host.readResource({ uri: CARDS_URI });
  assert.equal(page.contents[0].mimeType, "text/html;profile=mcp-app");
  assert.equal(page.contents[0]._meta.ui.domain, undefined); // Claude refuses to draw a domain that isn't its own
  assert.equal(page.contents[0]._meta["openai/widgetDomain"], "https://mcp.test");
});

test("design_preview returns the picture as a data URL", async () => {
  const host = await connect("https://mcp.test");
  const r: any = await host.callTool({ name: "design_preview", arguments: { app: "t1", look: "arcade" } });
  assert.equal(r.structuredContent.image, "data:image/jpeg;base64,AAAA");
  assert.deepEqual(r.content[1], { type: "image", mimeType: "image/jpeg", data: "AAAA" }); // the model can see it
  const moving: any = await host.callTool({ name: "design_preview", arguments: { app: "t1", look: "arcade", clip: true } });
  assert.equal(moving.structuredContent.image, "data:image/webp;base64,BBBB");
});

test("the page's script parses", () => {
  const script = CARDS_HTML.split("<script>")[1].split("</script>")[0];
  assert.doesNotThrow(() => new Function(script));
});
