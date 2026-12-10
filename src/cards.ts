// The picture cards `design_review` shows inside the chat (MCP Apps: https://github.com/modelcontextprotocol/ext-apps).
// One self-contained page: it gets the review from the host, asks `design_preview` for each look's picture, and sends the
// person's choice back as a chat message. The hosted server shows them unless DESIGN_CARDS=0.
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as tools from "./tools.js";

// the address is also the host's cache key: change the number when the page changes
export const CARDS_URI = "ui://flinger/design-looks-v5.html";
const MIME = "text/html;profile=mcp-app";

/** What `design_review` carries so the host draws the cards with its result. */
export const CARDS_TOOL_META = { ui: { resourceUri: CARDS_URI }, "openai/outputTemplate": CARDS_URI };

export const CARDS_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light dark; --text: #17171a; --soft: #62626b; --line: #dcdce1; --card: #fff; --btn: #17171a; --btn-text: #fff; }
  :root[data-theme="dark"] { --text: #f2f2f4; --soft: #a5a5ae; --line: #3a3a40; --card: #222226; --btn: #f2f2f4; --btn-text: #17171a; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4px; font: 14px/1.4 system-ui, sans-serif; color: var(--text); background: transparent; }
  h2 { font-size: 15px; margin: 0 0 10px; }
  #looks { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
  article { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--card); }
  .shot { aspect-ratio: 16 / 10; display: flex; align-items: center; justify-content: center; border-bottom: 1px solid var(--line); color: var(--soft); font-size: 12px; text-align: center; padding: 0 12px; }
  .shot.ready { padding: 0; aspect-ratio: auto; }
  .shot img { display: block; width: 100%; height: auto; cursor: zoom-in; }
  article.big { grid-column: 1 / -1; }
  article.big img { cursor: zoom-out; }
  .words { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
  h3 { font-size: 14px; margin: 0; }
  p { margin: 0; color: var(--soft); font-size: 13px; flex: 1; }
  button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 8px 12px; background: var(--btn); color: var(--btn-text); cursor: pointer; }
  button:disabled { opacity: .55; cursor: default; }
  button:focus-visible, img:focus-visible { outline: 2px solid #4c8dff; outline-offset: 2px; }
  footer { margin-top: 10px; color: var(--soft); font-size: 12px; }
</style>
</head>
<body>
<h2 id="title" hidden></h2>
<div id="looks"></div>
<footer id="note" hidden>Previews are concepts of each look, not the finished design.</footer>
<script>
(function () {
  var waiting = {}, nextId = 1, drawn = false;
  function post(msg) { msg.jsonrpc = "2.0"; window.parent.postMessage(msg, "*"); }
  function ask(method, params) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      waiting[id] = { resolve: resolve, reject: reject };
      post({ id: id, method: method, params: params });
    });
  }
  function theme(ctx) { if (ctx && ctx.theme) document.documentElement.dataset.theme = ctx.theme; }
  function el(tag, text, cls) {
    var e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  function draw(data) {
    if (drawn || !data || !data.looks || !data.looks.length) return;
    drawn = true;
    var title = document.getElementById("title");
    title.textContent = "Scored " + data.score + " out of 100. Pick a new look:";
    title.hidden = false;
    document.getElementById("note").hidden = false;
    var list = document.getElementById("looks"), queue = [], moving = [];
    data.looks.forEach(function (look) {
      var card = el("article"), shot = el("div", "Drawing preview…", "shot"), words = el("div", "", "words");
      var use = el("button", "Use this look");
      use.type = "button";
      use.onclick = function () {
        var text = 'Use the "' + look.name + '" look on ' + data.address + ". Change only the look, then deploy it again.";
        use.disabled = true;
        ask("ui/message", { role: "user", content: [{ type: "text", text: text }] })
          .then(function () { use.textContent = "Selected"; })
          .catch(function () { use.disabled = false; use.textContent = 'Type: use ' + look.name; });
      };
      words.append(el("h3", look.name), el("p", look.feels), use);
      card.append(shot, words);
      list.append(card);
      queue.push({ look: look, card: card, shot: shot });
    });
    // after the stills, swap each for its moving version (an animated image); if that can't be made, the still stays
    function animate() {
      var item = moving.shift();
      if (!item) return;
      ask("tools/call", { name: "design_preview", arguments: { app: data.app, look: item.look.id, clip: true } })
        .then(function (r) {
          var src = r && r.structuredContent && r.structuredContent.image;
          if (src && src.indexOf("data:image/") === 0 && item.img) item.img.src = src;
        })
        .catch(function () {})
        .then(animate);
    }
    // two at a time: each is drawn in a real browser on Flinger's side
    var workers = 2;
    function next() {
      var item = queue.shift();
      if (!item) {
        // the last one to finish starts the moving versions
        if (--workers === 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) animate();
        return;
      }
      moving.push(item);
      ask("tools/call", { name: "design_preview", arguments: { app: data.app, look: item.look.id } })
        .then(function (r) {
          var src = r && r.structuredContent && r.structuredContent.image;
          if (!src || src.indexOf("data:image/") !== 0) throw new Error("no picture");
          var img = new Image();
          img.alt = "Preview of the " + item.look.name + " look";
          img.src = src;
          img.tabIndex = 0;
          img.onclick = function () { item.card.classList.toggle("big"); };
          img.onkeydown = function (e) { if (e.key === "Enter") img.onclick(); };
          item.img = img;
          item.shot.textContent = "";
          item.shot.classList.add("ready");
          item.shot.append(img);
        })
        .catch(function () { item.shot.textContent = "No preview for this one. You can still pick it."; })
        .then(next);
    }
    next();
    next();
  }

  window.addEventListener("message", function (event) {
    var m = event.data;
    if (event.source !== window.parent || !m || m.jsonrpc !== "2.0") return;
    if (m.id !== undefined && waiting[m.id] && !m.method) {
      var w = waiting[m.id];
      delete waiting[m.id];
      if (m.error) w.reject(m.error); else w.resolve(m.result);
    } else if (m.method === "ui/notifications/tool-result") draw(m.params && m.params.structuredContent);
    else if (m.method === "ui/notifications/host-context-changed") theme(m.params);
    else if (m.method === "ui/resource-teardown") post({ id: m.id, result: {} });
  });

  new ResizeObserver(function () {
    post({ method: "ui/notifications/size-changed", params: { width: document.body.scrollWidth, height: document.body.scrollHeight } });
  }).observe(document.body);

  ask("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "flinger-design-looks", version: "1.0.0" }, appCapabilities: { availableDisplayModes: ["inline"] } })
    .then(function (r) {
      theme(r && r.hostContext);
      post({ method: "ui/notifications/initialized", params: {} });
    });
})();
</script>
</body>
</html>
`;

/** The page, and the tool only the page calls. `origin` is this server's public address, which hosts ask a UI to declare. */
export function registerCards(server: McpServer, deps: tools.Deps, origin: string): void {
  server.registerResource("design-looks", CARDS_URI, { mimeType: MIME }, async () => ({
    contents: [
      {
        uri: CARDS_URI,
        mimeType: MIME,
        text: CARDS_HTML,
        // loads nothing from anywhere: pictures arrive as data: URLs through the host
        // no `ui.domain`: Claude only accepts its own <hash>.claudemcpcontent.com there and draws nothing for anything else.
        // ChatGPT reads its own key.
        _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } }, "openai/widgetDomain": origin },
      },
    ],
  }));

  server.registerTool(
    "design_preview",
    {
      title: "Design preview",
      description: "READ-ONLY. The picture of one look suggested by design_review. Before building the look the person picked, call this (without clip): it returns the picture and the exact HTML and CSS to copy.",
      inputSchema: {
        app: z.string().describe("App id"),
        look: z.string().describe("Look id from design_review"),
        clip: z.boolean().optional().describe("true for the animated version"),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
      _meta: { ui: { visibility: ["model", "app"] }, "openai/widgetAccessible": true },
    },
    async (a) => {
      const r = await tools.designPreview(deps, a);
      // the still also goes as an image the model can see, so it builds from the picture and not only from the words
      const still = !a.clip ? /^data:(image\/[a-z]+);base64,(.+)$/.exec(String(r.structured?.image ?? "")) : null;
      return {
        content: [{ type: "text" as const, text: r.text }, ...(still ? [{ type: "image" as const, mimeType: still[1], data: still[2] }] : [])],
        structuredContent: r.structured,
        isError: r.isError,
      };
    },
  );
}
