// The tools. Handlers return plain text written for the model to repeat to a person. delete_app (5 Dec) destroys a
// live app, so it is locked three ways: a first call that only describes, a `confirm` that must be the app's own name,
// and Flinger itself, which takes it only from a tool the person signed in (never the account key).
import { createHash } from "node:crypto";
import * as path from "node:path";
import { matchApps, type App } from "./apps.js";
import { FlingerClient, FlingerError } from "./client.js";
import { collectFiles, filterFiles, type Skipped } from "./files.js";
import { address, summarize, type AppStatus } from "./summary.js";

export interface ToolResult {
  text: string;
  isError?: boolean;
  structured?: Record<string, unknown>; // data for a UI to draw (design_review's cards)
  images?: { name: string; mimeType: string; data: string }[]; // pictures the model sees (design_review's looks)
}

export interface Deps {
  client: FlingerClient;
  sleep?: (ms: number) => Promise<void>;
  waitSeconds?: number; // how long deploy waits for "live" before handing back
  keyTools?: boolean; // whether set_keys is offered, so replies only name tools that exist
  host?: string; // the AI app's own name, as it introduced itself over MCP
  hosted?: boolean; // served over HTTP: the key comes with each request, and there is no disk to read or remember
  cards?: string; // hosted only: show design_review's looks as picture cards; the value is this server's public address
}

const NO_KEY_HOSTED =
  "This connector isn't signed in to Flinger. The person connects it again (sign in with Flinger), or adds an account key " +
  "from Flinger → Settings → Connected tools. Nothing was done.";

const NO_KEY =
  "This needs the person's Flinger account, and this tool isn't signed in yet. Use sign_in: it returns a link the person " +
  "opens to connect this tool to their account (no key to copy). Alternatively they can set FLINGER_KEY in this MCP server's config. " +
  "(Deploying without signing in still works, but creates an unclaimed app that is taken down after 1 hour unless the person claims it.)";

const ok = (text: string): ToolResult => ({ text });
const fail = (e: unknown): ToolResult => ({
  text: e instanceof FlingerError || e instanceof Error ? e.message : String(e),
  isError: true,
});
const via = (url?: string) => (url ? url + (url.includes("?") ? "&" : "?") + "via=mcp" : url);

interface AppList {
  apps?: App[];
  build?: AppStatus; // a build with no app record yet (queued, or failed before one was made)
}

/** The account's apps matching `wanted`, checked here rather than trusting the server's filter. */
async function findApps(c: FlingerClient, wanted: string): Promise<{ hits: App[]; build?: AppStatus }> {
  const named = await c.request<AppList>("GET", "/v1/account/apps", { query: { name: wanted } });
  let hits = matchApps(named.apps ?? [], wanted);
  // the server filters by name only: an id, an address or another spelling needs the whole list
  if (!hits.length) hits = matchApps((await c.request<AppList>("GET", "/v1/account/apps")).apps ?? [], wanted);
  return { hits, build: hits.length ? undefined : named.build };
}

function onlyOne(hits: App[], wanted: string): App {
  if (!hits.length)
    throw new Error(`No app called "${wanted}" in this account. Use status with no name to see the account's apps.`);
  if (hits.length > 1)
    throw new Error(
      `More than one app matches "${wanted}":\n` +
        hits.map((a) => `- ${a.name} — ${a.fqdn ?? "no address yet"} (id ${a.tenant_id})`).join("\n") +
        "\nNothing was changed. Ask the person which one they mean, then pass its address or id.",
    );
  return hits[0];
}

async function resolveApp(c: FlingerClient, wanted: string): Promise<App> {
  if (!c.mayHaveAccount) throw new Error(NO_KEY);
  const { hits } = await findApps(c, wanted);
  if (hits.length) return onlyOne(hits, wanted);
  // an app beyond the end of the list can still be asked for by id
  try {
    const app = await c.request<App>("GET", `/v1/account/apps/${encodeURIComponent(wanted)}`);
    if (app.tenant_id === wanted) return app;
  } catch (e) {
    if (!(e instanceof FlingerError && e.status === 404)) throw e;
  }
  return onlyOne([], wanted);
}

// ── deploy ────────────────────────────────────────────────────────────────────────────────────────────────────
export interface DeployArgs {
  path?: string;
  files?: Record<string, string>;
  name?: string;
  region?: string;
  new?: boolean; // the person's answer to "update it, or a new app?": a separate app
  always_on?: boolean; // the person's yes to "put it online as an always-on app?"
  session_url?: string; // this chat's own address, only when the AI can see it; Flinger keeps only a known AI tool's https address
  upload_link?: boolean; // no files: a one-time link to fetch the code and send back a .zip
  keep_rest?: boolean; // `files` holds only what changed; the app keeps the others
  remove?: string[]; // with keep_rest: files to delete
}

/**
 * Which AI the deploy came from. Flinger keeps only names it recognises ("claude-ai" counts as Claude), so the
 * host's own name goes first; the marker keeps MCP visible, and the cut keeps it inside the 60 characters read.
 */
function builtWith(host?: string): string {
  const name = host?.trim().slice(0, 50);
  return name ? `${name} (MCP)` : "MCP";
}

const LISTED = 20;
function leftOut(skipped: Skipped[], keyTools?: boolean): string[] {
  const list = (s: Skipped[]) =>
    s.slice(0, LISTED).map((x) => `${x.path} (${x.why})`).join(", ") +
    (s.length > LISTED ? `, and ${s.length - LISTED} more` : "");
  const secrets = skipped.filter((s) => s.secret);
  const others = skipped.filter((s) => !s.secret && !s.routine);
  const lines: string[] = [];
  if (secrets.length)
    lines.push(
      `Not uploaded, to keep secrets on this machine: ${list(secrets)}. If the app needs a value from these, ` +
        (keyTools ? "use set_keys." : "the person adds it in Flinger, under the app's keys."),
    );
  if (others.length)
    lines.push(`Not uploaded, so anything that depends on these will be missing: ${list(others)}. Tell the person.`);
  return lines;
}

/**
 * For an app too big to type out: a link this one app's .zip can be fetched from and sent to, once. It needs a workspace
 * that can reach Flinger; where that is blocked, the code still goes over a few files at a time.
 */
async function uploadLink(d: Deps, name: string): Promise<ToolResult> {
  if (!name.trim()) return { text: "Give `name`: the app the link is for.", isError: true };
  const app = await resolveApp(d.client, name);
  const r = await d.client.request<{ url: string; code_zip: string; minutes: number }>(
    "POST", `/v1/account/apps/${app.tenant_id}/upload-link`, { body: {} });
  const host = new URL(r.url).host;
  return ok([
    `A private link for "${app.name}". It lasts ${r.minutes} minutes, publishes once, and can only update this app. Nothing is deployed yet.`,
    "In your own workspace (run code):",
    `1. Get the code:  curl -fsS -o app.zip '${r.code_zip}'  then unzip it into a folder.`,
    "2. Make the change there.",
    `3. Zip what you changed, with the app's own paths (the whole app is fine too):  curl -sS --data-binary @changes.zip '${r.url}'`,
    `   Files you left out stay as they are. To delete some, add ?remove=path1,path2 to the address.`,
    "The answer is JSON: `ok`, `reply`, and `problems` when Flinger refused it (fix them and send again; the link still works). Then check `status`.",
    `If your workspace can't reach ${host}: tell the person they can allow ${host} in the code execution network settings and you'll ` +
      "try again. If they can't or would rather not, go a few files at a time instead: `download` with `files`, then `deploy` with keep_rest: true.",
  ].join("\n"));
}

export async function deploy(d: Deps, a: DeployArgs): Promise<ToolResult> {
  try {
    if (d.hosted) {
      if (!d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
      if (a.path) return { text: "This connector runs on a server and can't read folders. Pass the app as `files` instead.", isError: true };
    }
    if (a.upload_link) return await uploadLink(d, a.name ?? "");
    if (!a.path && !a.files) return { text: "Give either `path` (the project folder) or `files` ({ \"path\": \"text\" }).", isError: true };
    if (a.path && !path.isAbsolute(a.path))
      return { text: `\`path\` must be the full path to the project folder, not "${a.path}".`, isError: true };
    const got = a.path ? await collectFiles(a.path) : filterFiles(a.files!);
    // A name is how a later deploy finds this app again, so a folder deploy always has one.
    const name = a.name?.trim() || (a.path ? path.basename(path.resolve(a.path)) : undefined);
    const c = d.client;

    // Is this an update? Asked BEFORE uploading: afterwards a new app and an old one look the same.
    // If the question can't be answered (undefined), the reply below stays as cautious as for an update.
    const before: App[] | undefined =
      c.mayHaveAccount && name ? await findApps(c, name).then((f) => f.hits, () => undefined) : [];

    const caller = claimOwner(d); // read before the deploy, which may hand back a new agent key
    const res = await c.request<any>("POST", "/v1/fling", {
      body: {
        files: got.files, name, region: a.region, built_with: builtWith(d.host),
        ...(a.new ? { new: true } : {}),
        ...(a.keep_rest ? { keep_rest: true, ...(a.remove?.length ? { remove: a.remove } : {}) } : {}),
        ...(a.always_on ? { always_on: true } : {}),
        ...(a.session_url?.startsWith("https://") ? { session_url: a.session_url.trim().slice(0, 500) } : {}),
        ...(c.key ? { flinger_key: c.key } : {}),
      },
    });
    if (res.agent_key) c.agentKey = res.agent_key;
    if (res.claim_id && res.poll_secret) rememberClaim(caller, { claim_id: res.claim_id, poll_secret: res.poll_secret, name, fqdn: res.fqdn });

    if (res.action === "need_region_choice") {
      const opts = (res.needs_region ?? []).map((r: any) => `- ${r.id}: ${r.label}${r.default ? " (default)" : ""} — ${r.detail}`).join("\n");
      return ok(`${res.reply}\nAsk the person which region, then call deploy again with \`region\`. It can't be changed later without downtime.\n${opts}`);
    }
    // A question back means nothing was deployed, even when the reply says ok and names an existing app.
    if (res.action === "need_update_choice" && c.mayHaveAccount) {
      return {
        text:
          `Nothing was deployed. Flinger asked: ${res.reply ?? "update the app it found, or make a new one?"}\n` +
          "Ask the person which they want, and don't choose for them. To UPDATE the app Flinger named, deploy again with " +
          "`name` set to that app's name. For a SEPARATE new app, deploy again with `new: true` (and the `name` they want).",
        isError: true,
      };
    }
    // Without this branch the generic one below said "deploy again with the name they choose": the yes was never sent,
    // so Flinger asked again on every deploy and the person gave up on the connector (8 Dec).
    if (res.action === "need_always_on_choice") {
      return {
        text:
          `Nothing was deployed. Flinger asked: ${res.reply ?? "put it online as an always-on app?"}\n` +
          "Put this question to the person in your own words, with the reasons, and don't choose for them. If they say yes, " +
          "deploy again with the same files, `name` (and `new`, if you sent it) plus `always_on: true`. If they say no, change the app so it no longer needs a server running all the time, then deploy it again.",
        isError: true,
      };
    }
    if (/^(need|confirm)_/.test(res.action ?? "")) {
      return {
        text:
          `Nothing was deployed. Flinger asked: ${res.reply ?? res.action}\n` +
          (c.mayHaveAccount
            ? "Ask the person, then deploy again with the `name` they choose."
            : "To update an app in their account, use sign_in first. To make a separate app, deploy with a different `name`."),
        isError: true,
      };
    }
    if (res.ok === false) {
      const probs = (res.problems ?? []).map((p: any) => `- ${p.file ?? "?"}${p.line ? `:${p.line}` : ""} ${p.what ?? p.kind ?? ""}${p.fix ? ` → ${p.fix}` : ""}`).join("\n");
      const text = [`Flinger didn't deploy this. ${res.reply ?? ""}`.trim(), probs, ...leftOut(got.skipped, d.keyTools)];
      return { text: text.filter(Boolean).join("\n"), isError: true };
    }

    const updating =
      !res.claim_url &&
      (!before || (res.tenant_id ? before.some((x) => x.tenant_id === res.tenant_id) : before.length > 0));
    // with two apps of one name and no id in the reply, there's no telling which one to watch
    const old = !updating ? undefined : (before?.find((x) => x.tenant_id === res.tenant_id) ?? (before?.length === 1 ? before[0] : undefined));
    const { status, rebuilt } = await waitUntilSettled(d, res, name, updating, old);
    const who = name ?? status.name;
    const lines: string[] = [];
    if (updating && !status.failed && status.state !== "ROLLED_BACK") {
      const url = address(status.fqdn);
      // never "your change is live": Flinger also answers "live" while an old version serves after a failed build
      lines.push(
        `Flinger accepted the deploy of "${who}"${url ? ` (${url})` : ""}. ` +
          (rebuilt && status.live
            ? "It rebuilt and is answering, but Flinger can't confirm which version that is. "
            : "It isn't finished or can't be confirmed yet. ") +
          "The previous version can stay up while a new one builds or if it fails, so don't say the change is live " +
          "until the person (or you) has opened the app and seen it.",
      );
    } else lines.push(summarize({ ...status, name: who }));

    if (res.claim_url && d.hosted) {
      // signed in, but Flinger put it up unclaimed (in practice: the plan is full). The connector is already signed in,
      // so there is no tool to sign in at the claim, and status reads the account, which doesn't have this app yet.
      lines.push(
        `This went up as a TEMPORARY app, not in the person's account${res.plan_full ? " (their plan is full)" : ""}. ` +
          `It is taken down after about 1 hour unless they open ${via(res.claim_url)} to claim it` +
          `${res.plan_full ? ", where they can upgrade or free up room" : ""}. Tell them this. ` +
          "Until it is claimed, status and list_apps won't show it; check it by opening the address.",
      );
    } else if (res.claim_url) {
      lines.push(
        `This is an UNCLAIMED app: it is taken down after about 1 hour unless the person opens ${via(res.claim_url)} to claim it. Tell them this. ` +
          `Also tell them to leave "Also sign in the tool that sent it" ticked when claiming: this tool is then signed in to their ` +
          `account, so later deploys update this app at the same address and status works.`,
      );
    }
    if (res.plan_note) lines.push(res.plan_note);
    // what deploying again does while it is unclaimed: same app, same address (Flinger says it; older servers say nothing)
    if (res.redeploy_note) lines.push(res.redeploy_note);
    if (res.ai_note) lines.push(res.ai_note);
    if (res.missing_secrets?.length)
      lines.push(
        `The app needs these keys before parts of it work: ${res.missing_secrets.join(", ")}. ` +
          (d.keyTools
            ? "Ask the person for them, then use set_keys."
            : `The person adds them in Flinger, under the app's keys${res.claim_url ? " (after claiming it)" : ""}.`),
      );
    lines.push(...leftOut(got.skipped, d.keyTools));
    const id = res.tenant_id || old?.tenant_id;
    if (d.hosted && id) lines.push(`App id: ${id} (pass it to status to check this app).`);
    const broke = status.failed || status.state === "ROLLED_BACK";
    // said here because an instruction read before building is forgotten by now
    if (!broke)
      lines.push("First give the person the link. Then, once it is live, call `design_review` for this app and tell them what it says. If it lists other looks, ask which they'd like; if it lists only small improvements, keep the current look and offer just those. On a Pro account, `libraries` and `medic` also report on the app; call them only if the person asks about updates, security or testing.");
    return { text: lines.join("\n"), isError: broke };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Poll until the deploy settles. During an update the first answers still describe the OLD version, so "live"
 * only counts once the app has been seen rebuilding (`rebuilt`), and an old failure isn't the new one's.
 */
async function waitUntilSettled(
  d: Deps,
  res: any,
  name: string | undefined,
  updating: boolean,
  old: App | undefined,
): Promise<{ status: AppStatus; rebuilt: boolean }> {
  const sleep = d.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const deadline = Date.now() + (d.waitSeconds ?? 60) * 1000;
  const c = d.client;
  const tenantId: string | undefined = res.tenant_id || old?.tenant_id;
  let last: AppStatus = { fqdn: res.fqdn ?? old?.fqdn, live: false, state: res.queued ? "queued" : "building" };
  let rebuilt = false;
  // two apps of one name and no id back: nothing trustworthy to poll
  if (updating && !tenantId) return { status: last, rebuilt };
  for (;;) {
    try {
      let seen: AppStatus | undefined;
      if (res.claim_id && res.poll_secret) {
        const s = await c.request<any>("GET", `/v1/fling/${res.claim_id}`, { headers: { "x-poll-secret": res.poll_secret } });
        seen = { fqdn: s.fqdn, live: s.live, failed: s.failed, state: s.deploy_state ?? s.state, why: s.why };
      } else if (tenantId) {
        seen = await c.request<any>("GET", `/v1/account/apps/${tenantId}`);
      } else if (c.mayHaveAccount && name) {
        // queued: no app record yet — look it up by name once the worker has made it
        const found = await findApps(c, name);
        seen = found.hits[0] ?? found.build;
      }
      if (seen) {
        if (!seen.live && !seen.failed) rebuilt = true;
        if (updating && old?.failed && seen.failed && !rebuilt) seen = { ...seen, failed: false, state: "queued" };
        last = { ...seen, fqdn: seen.fqdn ?? last.fqdn };
      }
    } catch (e) {
      if (e instanceof FlingerError && e.status === 404) break; // status route unavailable: report what we know
    }
    const settled = last.failed || last.state === "ROLLED_BACK" || (last.live && (!updating || rebuilt));
    if (settled || Date.now() >= deadline) break;
    await sleep(3000);
  }
  return { status: last, rebuilt };
}

// ── status ────────────────────────────────────────────────────────────────────────────────────────────────────
export async function status(d: Deps, a: { app?: string }): Promise<ToolResult> {
  try {
    if (d.hosted && !d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    if (!d.client.mayHaveAccount) return { text: NO_KEY, isError: true };
    if (d.hosted && !a.app) return { text: "Pass `app` (its name, address or id). To see every app, use list_apps.", isError: true };
    if (!a.app) {
      const r = await d.client.request<AppList>("GET", "/v1/account/apps");
      if (!r.apps?.length) return ok("This account has no apps yet.");
      return ok(r.apps.map((s) => `- ${summarize(s)}`).join("\n"));
    }
    const { hits, build } = await findApps(d.client, a.app);
    if (build) return ok(summarize({ ...build, name: a.app }));
    const app = hits.length ? onlyOne(hits, a.app) : await resolveApp(d.client, a.app);
    // the single-app route also says why a deploy failed
    return ok(summarize(app.failed ? await d.client.request<App>("GET", `/v1/account/apps/${app.tenant_id}`) : app));
  } catch (e) {
    return fail(e);
  }
}

// ── list_apps (hosted) ────────────────────────────────────────────────────────────────────────────────────────
export async function listApps(d: Deps): Promise<ToolResult> {
  try {
    if (!d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    const r = await d.client.request<AppList>("GET", "/v1/account/apps");
    if (!r.apps?.length) return ok("This account has no apps yet.");
    return ok(r.apps.map((s) => `- ${summarize(s)} (id ${s.tenant_id})`).join("\n"));
  } catch (e) {
    return fail(e);
  }
}

// ── account (hosted) ──────────────────────────────────────────────────────────────────────────────────────────
interface Entitlements extends AgentMe {
  label?: string;
  limits?: Record<string, number | null>;
  used?: Record<string, number>;
}

const counts = (o?: Record<string, number | null>) =>
  Object.entries(o ?? {})
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v === null ? "no limit" : v}`)
    .join(", ");

export async function account(d: Deps): Promise<ToolResult> {
  try {
    const c = d.client;
    if (!c.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    if (c.hasKey)
      return ok(
        "This connector uses an account key, which can deploy and read apps but not the plan. To see the plan here, " +
          "connect with \"Sign in with Flinger\" instead. The plan is also shown in Flinger → Settings.",
      );
    const me = await c.request<Entitlements>("GET", "/v1/agent/me");
    if (!me.linked) return { text: NO_KEY_HOSTED, isError: true };
    return ok(
      [
        `Signed in to Flinger as ${me.account_hint ?? "the person's account"}.`,
        `Plan: ${me.label ?? me.plan ?? "unknown"}.`,
        me.limits ? `Allows: ${counts(me.limits)}.` : "",
        me.used ? `In use: ${counts(me.used)}.` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  } catch (e) {
    return fail(e);
  }
}

// ── logs ──────────────────────────────────────────────────────────────────────────────────────────────────────
export async function logs(d: Deps, a: { app: string; lines?: number }): Promise<ToolResult> {
  try {
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<any>("GET", `/v1/account/apps/${app.tenant_id}/logs`, { query: { lines: String(a.lines ?? 100) } });
    const text = Array.isArray(r.lines) ? r.lines.join("\n") : (r.logs ?? "");
    return ok(text || "No log lines yet.");
  } catch (e) {
    return fail(e);
  }
}

// ── rollback ──────────────────────────────────────────────────────────────────────────────────────────────────
export async function rollback(d: Deps, a: { app: string }): Promise<ToolResult> {
  try {
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<any>("POST", `/v1/account/apps/${app.tenant_id}/rollback`);
    return ok(r.message || `"${a.app}" is back on its previous version.`);
  } catch (e) {
    return fail(e);
  }
}

// ── set_keys ──────────────────────────────────────────────────────────────────────────────────────────────────
export async function setKeys(d: Deps, a: { app: string; keys: Record<string, string> }): Promise<ToolResult> {
  try {
    const names = Object.keys(a.keys ?? {});
    if (!names.length) return { text: "No keys given. Pass { NAME: value }.", isError: true };
    const app = await resolveApp(d.client, a.app);
    await d.client.request("POST", `/v1/account/apps/${app.tenant_id}/keys`, { body: { secrets: a.keys } });
    // names only — values are never echoed back
    return ok(`Stored ${names.join(", ")} for "${a.app}". The app is rebuilding to pick them up; check status shortly.`);
  } catch (e) {
    return fail(e);
  }
}

// ── ask ───────────────────────────────────────────────────────────────────────────────────────────────────────
export async function ask(d: Deps, a: { app: string; question: string }): Promise<ToolResult> {
  try {
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<any>("GET", `/v1/account/apps/${app.tenant_id}/ask`, { query: { q: a.question } });
    return ok(r.answer ?? r.reply ?? "Flinger had no answer for that.");
  } catch (e) {
    return fail(e);
  }
}

// ── download ──────────────────────────────────────────────────────────────────────────────────────────────────
interface AppCode {
  tenant_id: string;
  name: string;
  fqdn?: string;
  version?: { id?: string; at?: string; label?: string | null };
  files?: Record<string, string>;
  left_out?: string[];
  keeps_rest?: boolean; // this Flinger takes an update of only the changed files, so code can be handed over in parts
  upload_link?: boolean; // …and can hand out a one-time link that takes a .zip
}

const B64 = "__FORGE_B64__"; // how Flinger carries an image or font: this, then base64 of the bytes
// characters of code a hosted reply carries before it points at Flinger instead: about 20k tokens, so one reply
// doesn't crowd out the conversation (directory review asks for reasonably sized responses)
const INLINE_MAX = 80_000;

function versionLine(r: AppCode): string {
  const v = r.version ?? {};
  return `Version: ${v.label ? `"${v.label}"` : "the latest"}${v.at ? ` from ${v.at}` : ""}, what Flinger last deployed.`;
}

function secretsLine(r: AppCode): string[] {
  return r.left_out?.length
    ? [`Not included, because secrets never leave Flinger: ${r.left_out.join(", ")}. The app's keys stay set in Flinger.`]
    : [];
}

/**
 * The app's latest kept version, to keep building it here. Locally it is written into `path` (never over files already
 * there unless `overwrite`); a hosted connector has no disk, so the text files come back in the reply.
 */
export async function download(d: Deps, a: { app: string; path?: string; overwrite?: boolean; files?: string[]; part?: number }): Promise<ToolResult> {
  try {
    if (d.hosted && !d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<AppCode>("GET", `/v1/account/apps/${app.tenant_id}/code`);
    const files = r.files ?? {};
    const head = `${r.name}${r.fqdn ? ` (${address(r.fqdn)})` : ""}, ${Object.keys(files).length} files. ${versionLine(r)}`;

    if (d.hosted) {
      const text = Object.entries(files).filter(([, t]) => !t.startsWith(B64));
      const binary = Object.keys(files).filter((p) => files[p].startsWith(B64));
      const size = text.reduce((n, [, t]) => n + t.length, 0);
      if (r.keeps_rest && (a.files?.length || size > INLINE_MAX)) return ok(inParts(head, r, text, binary, size, a));
      if (size > INLINE_MAX)
        return ok(
          [head, `It is too big to show here (${Math.round(size / 1000)} KB of text). The person downloads it as a .zip in ` +
            "Flinger: the app's Versions tab → Download latest version.", ...secretsLine(r)].join("\n"),
        );
      return ok(
        [head, ...secretsLine(r),
          ...(binary.length ? [`Images and fonts not shown: ${binary.join(", ")}. Keep referring to them by the same paths: ` +
            "when you deploy text files only, Flinger keeps these on the app."] : []),
          "Deploying files with the same `name` updates this app at its address.",
          ...text.map(([p, t]) => `\n=== ${p} ===\n${t}`)].join("\n"),
      );
    }

    if (!a.path) return { text: "Give `path`: the full path of the folder to put the app in.", isError: true };
    if (!path.isAbsolute(a.path)) return { text: `\`path\` must be a full path, not "${a.path}".`, isError: true };
    const dest = path.resolve(a.path);
    const { mkdir, writeFile, access } = await import("node:fs/promises");
    const exists = (p: string) => access(p).then(() => true, () => false);
    const targets = Object.keys(files)
      .map((p) => [p, path.resolve(dest, p)] as const)
      .filter(([, t]) => t.startsWith(dest + path.sep)); // never outside the folder, whatever a path says
    if (!a.overwrite) {
      const clash: string[] = [];
      for (const [p, t] of targets) if (await exists(t)) clash.push(p);
      if (clash.length)
        return {
          text: `${dest} already has ${clash.length} of these files (e.g. ${clash.slice(0, 3).join(", ")}). Nothing was written. ` +
            "Ask the person: a new folder, or replace those files with Flinger's latest (overwrite: true)? Other files are never touched.",
          isError: true,
        };
    }
    for (const [p, t] of targets) {
      await mkdir(path.dirname(t), { recursive: true });
      const body = files[p];
      await writeFile(t, body.startsWith(B64) ? Buffer.from(body.slice(B64.length), "base64") : body);
    }
    return ok(
      [`Downloaded ${head}`, `Into: ${dest}`, ...secretsLine(r),
        `Read BRIEF.md and BUILD_LOG.md there (if present) before changing anything. Deploying this folder with name "${r.name}" ` +
          "updates the app at the same address."].join("\n"),
    );
  } catch (e) {
    return fail(e);
  }
}

/**
 * A big app, handed to a hosted connector a few files at a time: first the list, then the files asked for (as many as fit
 * one reply), a file bigger than a reply in numbered parts. The changes go back with `keep_rest`, so nothing has to be
 * repeated just to stay.
 */
function inParts(head: string, r: AppCode, text: [string, string][], binary: string[], size: number,
                 a: { files?: string[]; part?: number }): string {
  const kb = (n: number) => `${Math.max(1, Math.round(n / 1000))} KB`;
  const back = `To change the app, deploy ONLY the files you changed, with name "${r.name}" and keep_rest: true; every other file stays. ` +
    "Each file you send must be whole. To delete a file, name it in `remove`.";
  if (!a.files?.length)
    return [
      head,
      `The code is ${kb(size)} of text, too big to show at once.`,
      ...(r.upload_link
        ? [`If you can run code, fetch and send it as a .zip instead of typing it: call deploy with name "${r.name}" and upload_link: true ` +
             "(when the person wants the change made). Otherwise, or if Flinger is blocked there:"]
        : []),
      `Call download again with \`files\` (the paths you need, about ${kb(INLINE_MAX)} a call). Read what the change touches, usually the pages and styles.`,
      back,
      ...secretsLine(r),
      ...(binary.length ? [`Images and fonts (kept on the app, not shown): ${binary.join(", ")}`] : []),
      "Text files:",
      ...text.map(([p, t]) => `- ${p} (${kb(t.length)})`),
    ].join("\n");

  const by = new Map(text);
  const shown: string[] = [];
  const later: string[] = [];
  const unknown: string[] = [];
  let used = 0;
  for (const p of a.files) {
    const t = by.get(p);
    if (t === undefined) unknown.push(p);
    else if (t.length > INLINE_MAX) {
      const parts = Math.ceil(t.length / INLINE_MAX);
      const n = Math.min(Math.max(a.part ?? 1, 1), parts);
      if (used) later.push(p);
      else {
        shown.push(`\n=== ${p} (part ${n} of ${parts}) ===\n${t.slice((n - 1) * INLINE_MAX, n * INLINE_MAX)}`,
          n < parts ? `\nThe rest: call download with files: ["${p}"] and part: ${n + 1}.` : "\nThat is the end of this file.");
        used = INLINE_MAX;
      }
    } else if (used + t.length > INLINE_MAX) later.push(p);
    else {
      shown.push(`\n=== ${p} ===\n${t}`);
      used += t.length;
    }
  }
  return [
    head,
    back,
    ...(later.length ? [`Not in this reply (ask for them next): ${later.join(", ")}`] : []),
    ...(unknown.length ? [`No text file called: ${unknown.join(", ")}`] : []),
    ...shown,
  ].join("\n");
}

// ── delete_app ────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Delete an app for good. Without `confirm` nothing happens: the reply says what would go, for the model to put to the
 * person. With `confirm` (the app's exact name, once the person has said yes) Flinger tears it down. Flinger refuses
 * the account key and a mismatched name itself; this is only the first of the locks.
 */
export async function deleteApp(d: Deps, a: { app: string; confirm?: string }): Promise<ToolResult> {
  try {
    if (d.hosted && !d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    const app = await resolveApp(d.client, a.app);
    const where = app.fqdn ? ` at ${address(app.fqdn)}` : "";
    if (!a.confirm?.trim())
      return ok(
        `Nothing was deleted. Deleting "${app.name}"${where} takes it offline and removes its database, files, saved versions ` +
          "and chat for good; nothing can bring it back, and its address is freed. Ask the person, naming the app (and offer " +
          `download first if they may want the code). Only if they say yes, call delete_app again with confirm: "${app.name}".`,
      );
    const r = await d.client.request<{ name?: string; steps?: string[]; left?: string[] }>(
      "POST", `/v1/account/apps/${app.tenant_id}/delete`, { body: { confirm: a.confirm } },
    );
    return ok(
      [`Deleted "${r.name ?? app.name}".`, ...(r.steps ?? []).map((s) => `- ${s}`),
        ...(r.left?.length ? [`Still being removed (Flinger keeps trying): ${r.left.join(", ")}.`] : [])].join("\n"),
    );
  } catch (e) {
    return fail(e);
  }
}

// ── sign_in ───────────────────────────────────────────────────────────────────────────────────────────────────
interface AgentMe {
  linked?: boolean;
  account_hint?: string;
  plan?: string;
}

/**
 * Connect this tool to the person's Flinger account. Flinger gives a link; the person opens it signed in and approves.
 * The agent key it ties to their account is kept on disk, so this is done once, not every session. Calling it again
 * after they approve confirms it.
 */
export async function signIn(d: Deps, a: { switch_account?: boolean }): Promise<ToolResult> {
  const c = d.client;
  try {
    if (c.hasKey && !a.switch_account)
      return ok("FLINGER_KEY is set, so this tool already deploys into that key's account. Nothing to sign in.");
    if (c.agentKey && !a.switch_account) {
      const me = await c.request<AgentMe>("GET", "/v1/agent/me").catch((e) => {
        if (e instanceof FlingerError && e.status === 401) return undefined; // key forgotten by Flinger: get a new one
        throw e;
      });
      if (me?.linked)
        return ok(
          `Signed in to Flinger as ${me.account_hint ?? "the person's account"}. Deploys go into that account (the same \`name\` ` +
            "updates that app) and status works. To use a different account, call sign_in with switch_account: true.",
        );
    }
    const res = await c.request<{ url: string; expires_in_s?: number; signed_in_as?: string | null; agent_key?: string }>(
      "POST",
      "/v1/agent/link",
    );
    if (res.agent_key) c.agentKey = res.agent_key;
    const mins = Math.round((res.expires_in_s ?? 900) / 60);
    return ok(
      `Give the person this link to sign this tool in to their Flinger account: ${via(res.url)}\n` +
        `They open it, sign in (or make an account) and press Approve. It works once and expires in ${mins} minutes. ` +
        (res.signed_in_as ? `This tool is currently signed in as ${res.signed_in_as}; approving switches it. ` : "") +
        "When they say they've approved, call sign_in again to confirm. Until then, deploys make unclaimed apps." +
        (c.hasKey ? " Note: FLINGER_KEY is also set and takes priority over this sign-in." : ""),
    );
  } catch (e) {
    return fail(e);
  }
}

export { address };


// ── libraries (Sentry Pro) ───────────────────────────────────────────────────────────────────────────────────
export async function libraries(d: Deps, a: { app: string; fresh?: boolean }): Promise<ToolResult> {
  try {
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<any>("GET", `/v1/account/apps/${app.tenant_id}/libraries`, { query: a.fresh ? { fresh: "true" } : undefined });
    if (r.available === false) return ok("The libraries check isn't available on this account yet.");
    if (!r.pro) return ok([r.summary, r.upgrade].filter(Boolean).join("\n"));
    return ok((r.for_tool || r.summary || "Nothing to report.") + "\n\nThis is information only: change nothing unless the person asks, and read a library's release notes before upgrading it.");
  } catch (e) {
    return fail(e);
  }
}

// ── medic (Medic Pro) ─────────────────────────────────────────────────────────────────────────────────────────
export async function medic(d: Deps, a: { app: string; sheet?: "bugs" | "all" }): Promise<ToolResult> {
  try {
    const app = await resolveApp(d.client, a.app);
    const r = await d.client.request<any>("GET", `/v1/account/apps/${app.tenant_id}/medic`, { query: a.sheet ? { sheet: "true" } : undefined });
    if (r.available === false) return ok("Medic's test sheet isn't available on this account yet.");
    if (!r.pro) return ok(r.upgrade || "Medic's test sheet is part of Pro.");
    if (r.state !== "ready") return ok(r.note || "Medic hasn't run its checks on this app yet.");
    const lines = [r.summary];
    for (const f of r.failing ?? []) lines.push(`- FAIL ${f.id}: ${f.title}${f.detail ? ` (${f.detail})` : ""}`);
    if (r.fixed?.length) lines.push(`Fixed since the last run: ${r.fixed.map((x: any) => x.title).join(", ")}.`);
    const csv = a.sheet ? r.sheets?.[a.sheet] : undefined;
    if (csv) lines.push("", `The ${a.sheet === "bugs" ? "bug" : "full test"} sheet (CSV, Jira-style) follows:`, csv);
    return ok(lines.join("\n"));
  } catch (e) {
    return fail(e);
  }
}

// ── design_review ─────────────────────────────────────────────────────────────────────────────────────────────
// Pilot opens the live app at a phone, tablet and desktop width and answers with a score, what to fix and other looks to try
// (2 on Free or unclaimed, 5 on Pro). An unclaimed app is asked about with its claim and poll secret, kept from its deploy.
// The hosted server is one process serving everybody, so claims are kept per caller: nobody is ever answered with another's.
interface Claim { claim_id: string; poll_secret: string; name?: string; fqdn?: string; at: number }
const claims = new Map<string, Claim[]>(); // caller → their unclaimed deploys, newest last
const CLAIM_MS = 60 * 60 * 1000; // an unclaimed app is taken down after about an hour
const MAX_CALLERS = 1000;

/** Whose claim it is. Hosted: a hash of the credential that came with the request. Local: the one person running it. */
function claimOwner(d: Deps): string | undefined {
  if (!d.hosted) return "local";
  const credential = d.client.key ?? d.client.agentKey;
  return credential ? createHash("sha256").update(credential).digest("hex") : undefined;
}

const liveClaims = (owner: string | undefined) => (owner ? (claims.get(owner) ?? []).filter((c) => Date.now() - c.at < CLAIM_MS) : []);

function rememberClaim(owner: string | undefined, claim: Omit<Claim, "at">): void {
  if (!owner) return;
  const kept = [...liveClaims(owner), { ...claim, at: Date.now() }].slice(-5);
  claims.delete(owner); // re-inserted, so the map's first key is always the caller idle longest
  claims.set(owner, kept);
  if (claims.size > MAX_CALLERS) claims.delete(claims.keys().next().value!);
}

/** The caller's newest unclaimed deploy, or the newest one `wanted` names (its name or address). */
function findClaim(d: Deps, wanted?: string): Claim | undefined {
  const mine = liveClaims(claimOwner(d)).reverse();
  if (!wanted) return mine[0];
  const plain = (s?: string) => (s ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const w = plain(wanted);
  return mine.find((c) => [plain(c.name), plain(c.fqdn), plain(c.fqdn).split(".")[0]].includes(w));
}

export function formatDesignReview(r: any, hosted?: boolean): string {
  if (!r?.available) return `Pilot can't review this yet: ${r?.why ?? "try again in a minute"}.`;
  const lines: string[] = [`Pilot scored ${r.address ?? "the app"} ${r.score} out of 100 (grade ${r.grade}; technical health ${r.health ?? "?"}, craft ${r.craft ?? "?"}). ${r.summary ?? ""}`.trim()];
  const fixes = (r.findings ?? []).filter((f: any) => f.severity === "fix").slice(0, 6);
  if (fixes.length) lines.push("Fix these first:", ...fixes.map((f: any) => `- ${f.what} ${f.fix}`));
  if ((r.options ?? []).length) {
    lines.push("", "Other looks the person could choose (each prompt changes the look and nothing else):");
    for (const o of r.options) lines.push(`- ${o.name}: ${o.feels}. ${o.why}`, `  Prompt: ${o.prompt}`);
  }
  // the 3 small changes (Pro, and only when the person asked): each prompt is the exact block its picture was taken with
  if ((r.polish ?? []).length) {
    lines.push("", "3 ready-to-apply changes, only to what lost points. Show the pictures, ask which they want, and apply nothing until they choose:");
    for (const o of r.polish) lines.push(`- ${o.name}: ${(o.changes ?? []).join("; ")}.${o.picture_url ? ` [Picture](${o.picture_url})` : ""}`, `  Prompt: ${o.prompt}`);
  }
  // app directories (ChatGPT's) refuse upselling, so the hosted server leaves this line out
  if (r.upsell && !hosted) lines.push("", `Tell the person, in your own words: ${r.upsell}`);
  if (r.cannot_see) lines.push("", `Pilot measures; it doesn't judge taste. It cannot see: ${r.cannot_see}`);
  return lines.join("\n");
}

// hosts cap how big one tool result may be (about 1 MB), so pictures stop here; design_preview gives any that didn't fit
const IMAGE_BUDGET = 750_000;

/** The picture of each look, to go inside the result: the model sees them without opening a link. A missing one is just left out. */
async function lookPictures(d: Deps, tenantId: string, looks: any[]): Promise<NonNullable<ToolResult["images"]>> {
  const pictures: NonNullable<ToolResult["images"]> = [];
  let used = 0;
  // one at a time: each is drawn in a real browser on Flinger's side
  for (const o of looks) {
    try {
      const r = await d.client.request<any>("POST", `/v1/account/apps/${tenantId}/design-review/concept`, { query: { look: o.id } });
      if (!r?.available || !r.image_b64 || used + r.image_b64.length > IMAGE_BUDGET) continue;
      used += r.image_b64.length;
      pictures.push({ name: o.name, mimeType: r.mime, data: r.image_b64 });
    } catch {
      // its words are still there
    }
  }
  return pictures;
}

export async function designReview(d: Deps, a: { app?: string; fresh?: boolean; asked?: boolean; revamp?: boolean }): Promise<ToolResult> {
  try {
    const both = { ...(a.fresh ? { fresh: "true" } : {}), ...(a.asked ? { asked: "true" } : {}), ...(a.revamp ? { revamp: "true" } : {}) };
    const query = Object.keys(both).length ? both : undefined;
    let claim = findClaim(d, a.app);
    let app: App | undefined;
    if (a.app && d.client.mayHaveAccount) {
      // the account first: once claimed, the app is there and its looks come with pictures
      app = await resolveApp(d.client, a.app).catch((e) => {
        if (!claim) throw e;
        return undefined;
      });
    } else if (!d.client.mayHaveAccount && !d.hosted) claim ??= findClaim(d);
    if (app) {
      const r = await d.client.request<any>("POST", `/v1/account/apps/${app.tenant_id}/design-review`, { query });
      const text = formatDesignReview(r, d.hosted);
      if (!r?.available || !r.options?.length) return ok(text);
      const watch = "Name each look in a line with its plain Watch link if it has one (a link, never image markdown), and ask which they'd like.";
      if (!d.cards) {
        const images = await lookPictures(d, app.tenant_id, r.options);
        const seen = images.length ? `\n\nPictures of ${images.map((i) => i.name).join(", ")} are attached below for you to look at.` : "";
        return { text: `${text}${seen}\n\n${watch}`, images };
      }
      // no pictures in this result: past about 150,000 characters Claude files it away and the cards never load.
      // The cards fetch each look themselves (design_preview).
      return {
        text: `${text}\n\nThe looks play as cards under this reply. ${watch}`,
        structured: {
          app: app.tenant_id,
          address: r.address ?? app.fqdn ?? app.name,
          score: r.score,
          looks: r.options.map((o: any) => ({ id: o.id, name: o.name, feels: o.feels })),
        },
      };
    }
    if (claim) {
      const r = await d.client.request<any>("POST", `/v1/fling/${claim.claim_id}/design-review`, { query, headers: { "x-poll-secret": claim.poll_secret } });
      return ok(formatDesignReview(r, d.hosted));
    }
    if (!d.client.mayHaveAccount) return { text: d.hosted ? NO_KEY_HOSTED : NO_KEY, isError: true };
    return { text: "Pass `app` (its name, address or id) to review it.", isError: true };
  } catch (e) {
    return fail(e);
  }
}


// ── design_guide ──────────────────────────────────────────────────────────────────────────────────────────────
// The short design guide for a build that has no Flinger skill (10 Dec): ask the four questions, pick a look from the list, write a
// motion plan, use the libraries, avoid the tells of generated design, then ask design_review. Public, so no account is needed.
export async function designGuide(d: Deps, a: { runtime?: string }): Promise<ToolResult> {
  try {
    const r = await d.client.request<{ guide?: string }>("GET", "/v1/design/guide", { query: { format: "json", runtime: a.runtime ?? "static" } });
    return r.guide ? ok(r.guide) : { text: "Flinger has no design guide to give just now. Carry on, and call design_review once the app is live.", isError: true };
  } catch (e) {
    return fail(e);
  }
}

/** The picture of one suggested look, or with `clip` an animated image of it, as a data: URL the cards can show. */
export async function designPreview(d: Deps, a: { app: string; look: string; clip?: boolean }): Promise<ToolResult> {
  try {
    if (!d.client.mayHaveAccount) return { text: NO_KEY_HOSTED, isError: true };
    const app = await resolveApp(d.client, a.app);
    const query: Record<string, string> = { look: a.look, ...(a.clip ? { clip: "true" } : {}) };
    const r = await d.client.request<any>("POST", `/v1/account/apps/${app.tenant_id}/design-review/concept`, { query });
    if (!r?.available || !r.image_b64) return { text: r?.why ?? "Pilot couldn't draw it just now.", isError: true };
    const build = r.source
      ? ` To build this look, copy this HTML and CSS exactly (styles, layout and animations), replacing only the sample content with the app's real content:\n\n${r.source}`
      : "";
    return { text: `Preview ready.${build}`, structured: { look: a.look, image: `data:${r.mime};base64,${r.image_b64}` } };
  } catch (e) {
    return fail(e);
  }
}
