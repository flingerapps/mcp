// Read an app folder into the {path: content} map that POST /v1/fling takes: text as it is, images and fonts
// base64-encoded. Skips what must never be uploaded (secrets, dependencies, VCS data, other binaries) and says so.
// The same secret rules apply to files passed inline, so there is no way round them.
import { promises as fs } from "node:fs";
import * as path from "node:path";

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", ".nuxt", ".svelte-kit", ".turbo", ".cache", ".venv", "venv",
  "__pycache__", ".idea", ".vscode", "coverage", ".claude", ".flinger",
]);
const SECRET_DIRS = new Set([".aws", ".ssh", ".gnupg", ".azure", ".kube", ".docker", ".vercel", ".wrangler"]);
const SKIP_FILES = new Set([".ds_store", "thumbs.db"]);

export const MAX_FILE_BYTES = 1_000_000;
export const MAX_TOTAL_BYTES = 8_000_000;
export const MAX_ASSET_BYTES = 8_000_000; // Flinger's own limit for one image or font
export const MAX_ASSET_TOTAL_BYTES = 25_000_000; // ours: keeps one upload to a size that gets through

// Carried as bytes. An allow list: any other binary (a database, an archive, a video) stays on this machine.
const ASSET = /\.(png|jpe?g|gif|webp|avif|bmp|ico|woff2?|ttf|eot|otf)$/i;
/** How Flinger's upload marks a value as the base64 of a file's bytes (must match the server's). */
export const B64_PREFIX = "__FORGE_B64__";

export interface Skipped {
  path: string;
  why: string;
  secret?: boolean;
  routine?: boolean; // dependencies, tooling: expected, not worth telling the person about
}

export interface Collected {
  files: Record<string, string>;
  skipped: Skipped[];
  totalBytes: number; // text
  assetBytes: number; // images and fonts
}

// Documentation of which keys exist: safe and useful. Still checked for real key material below.
const TEMPLATE = /\.(example|sample|template)$/;
const SECRET_NAMES: RegExp[] = [
  /^\.env(\..+)?$/, // .env, .env.local, .env.production …
  /\.env$/, // prod.env, local.env
  /^\.envrc$/,
  /^\.dev\.vars(\..+)?$/,
  /\.(pem|key|p12|pfx|ppk|jks|keystore)$/,
  /^id_(rsa|dsa|ecdsa|ed25519)$/,
  /^\.(netrc|pypirc|git-credentials|htpasswd|pgpass)$/,
  /^(credentials|secrets?)\.(json|ya?ml|toml|ini)$/,
  /^client_secret.*\.json$/,
  /service[-_]?account.*\.json$/,
  /firebase-adminsdk.*\.json$/,
  /\.tfstate(\.backup)?$/,
  /\.tfvars$/,
];

// A PEM header followed by actual key data (code that merely mentions the header is left alone).
const PRIVATE_KEY = /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:\\r|\\n|\s)+[A-Za-z0-9+/=]{40,}/;
const REGISTRY_TOKEN = /(_authToken|_auth|_password|npmAuthToken|npmAuthIdent)\s*[=:]\s*(?!["']?\$\{)\S+/;

/** Why a file must stay on this machine, or undefined if it may be uploaded. */
export function secretReason(relPath: string, content?: string): string | undefined {
  const parts = relPath.toLowerCase().split(/[\\/]+/);
  const name = parts.pop() ?? "";
  if (parts.some((p) => SECRET_DIRS.has(p))) return "inside a credentials folder";
  if (!TEMPLATE.test(name) && SECRET_NAMES.some((r) => r.test(name))) return "looks like a secrets file";
  if (content === undefined) return undefined;
  if (PRIVATE_KEY.test(content)) return "contains a private key";
  if (/^\.(npmrc|yarnrc(\.yml)?)$/.test(name) && REGISTRY_TOKEN.test(content)) return "contains a registry token";
  if (name.endsWith(".json") && /"type"\s*:\s*"service_account"/.test(content)) return "is a service account key";
  return undefined;
}

function looksBinary(buf: Buffer): boolean {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

function add(out: Collected, rel: string, text: string, bytes: number): void {
  const why = secretReason(rel, text);
  if (why) out.skipped.push({ path: rel, why, secret: true });
  else if (bytes > MAX_FILE_BYTES) out.skipped.push({ path: rel, why: `over ${MAX_FILE_BYTES / 1e6} MB` });
  else {
    out.files[rel] = text;
    out.totalBytes += bytes;
  }
}

async function addAsset(out: Collected, rel: string, full: string): Promise<void> {
  const { size } = await fs.stat(full);
  if (size > MAX_ASSET_BYTES) {
    out.skipped.push({ path: rel, why: `over ${MAX_ASSET_BYTES / 1e6} MB` });
    return;
  }
  out.assetBytes += size;
  // past the total the upload is refused anyway: keep counting, stop reading
  if (out.assetBytes > MAX_ASSET_TOTAL_BYTES) return;
  const buf = await fs.readFile(full);
  // a key saved under an image's name is still a key
  const why = looksBinary(buf) ? undefined : secretReason(rel, buf.toString("utf8"));
  if (why) {
    out.assetBytes -= size;
    out.skipped.push({ path: rel, why, secret: true });
  } else out.files[rel] = B64_PREFIX + buf.toString("base64");
}

function checkTotal(out: Collected, nothing: string): Collected {
  if (out.assetBytes > MAX_ASSET_TOTAL_BYTES)
    throw new Error(
      `The app's images and fonts come to ${(out.assetBytes / 1e6).toFixed(1)} MB, over the ${MAX_ASSET_TOTAL_BYTES / 1e6} MB limit. Compress the images or remove ones the app doesn't use, then try again.`,
    );
  if (Object.keys(out.files).length === 0) {
    const left = out.skipped.filter((s) => !s.routine).map((s) => `${s.path} (${s.why})`);
    throw new Error(left.length ? `${nothing} Left out: ${left.slice(0, 20).join(", ")}.` : nothing);
  }
  if (out.totalBytes > MAX_TOTAL_BYTES)
    throw new Error(
      `The app is ${(out.totalBytes / 1e6).toFixed(1)} MB of text, over the ${MAX_TOTAL_BYTES / 1e6} MB limit. Remove build output or large data files and try again.`,
    );
  return out;
}

/** The same rules for files handed over inline instead of read from a folder. */
export function filterFiles(files: Record<string, string>): Collected {
  const out: Collected = { files: {}, skipped: [], totalBytes: 0, assetBytes: 0 };
  for (const [rel, text] of Object.entries(files)) add(out, rel, text, Buffer.byteLength(text, "utf8"));
  return checkTotal(out, "No uploadable files were given.");
}

export async function collectFiles(root: string): Promise<Collected> {
  const abs = path.resolve(root);
  const st = await fs.stat(abs).catch(() => null);
  if (!st || !st.isDirectory()) throw new Error(`"${root}" isn't a folder. Pass the app's project folder.`);

  const out: Collected = { files: {}, skipped: [], totalBytes: 0, assetBytes: 0 };
  async function walk(dir: string): Promise<void> {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(abs, full).split(path.sep).join("/");
      const lower = e.name.toLowerCase();
      if (e.isSymbolicLink()) {
        out.skipped.push({ path: rel, why: "symlink" });
      } else if (e.isDirectory()) {
        if (SECRET_DIRS.has(lower)) out.skipped.push({ path: rel + "/", why: "credentials folder", secret: true });
        else if (SKIP_DIRS.has(lower))
          out.skipped.push({ path: rel + "/", why: "dependencies / tooling", routine: true });
        else await walk(full);
      } else if (e.isFile()) {
        if (SKIP_FILES.has(lower)) continue;
        // by name first, so a secrets file is never even read
        const byName = secretReason(rel);
        if (byName) {
          out.skipped.push({ path: rel, why: byName, secret: true });
          continue;
        }
        if (ASSET.test(rel)) {
          await addAsset(out, rel, full);
          continue;
        }
        const buf = await fs.readFile(full);
        if (looksBinary(buf))
          out.skipped.push({ path: rel, why: "binary file (only images and fonts are uploaded besides text)" });
        else add(out, rel, buf.toString("utf8"), buf.length);
      }
    }
  }
  await walk(abs);
  return checkTotal(out, `No uploadable files found in "${root}".`);
}
