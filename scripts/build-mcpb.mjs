// Build the Claude Desktop extension: build/flinger.mcpb. It carries the compiled server and its runtime
// dependencies, so the person installing it needs nothing else. Run: npm run mcpb
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stage = join(root, "build", "mcpb");
const out = join(root, "build", "flinger.mcpb");
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
const read = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));

const { version } = read("package.json");
if (read("mcpb/manifest.json").version !== version) throw new Error("mcpb/manifest.json and package.json versions differ");

run("npm", ["run", "build"], root);
rmSync(stage, { recursive: true, force: true });
rmSync(out, { force: true });
mkdirSync(join(stage, "dist"), { recursive: true });
cpSync(join(root, "dist", "src"), join(stage, "dist", "src"), { recursive: true });
for (const f of ["package.json", "package-lock.json", "README.md", "LICENSE"]) cpSync(join(root, f), join(stage, f));
cpSync(join(root, "mcpb", "manifest.json"), join(stage, "manifest.json"));
cpSync(join(root, "assets", "icon-512.png"), join(stage, "icon.png"));
// runtime dependencies only; --ignore-scripts also stops "prepare" from looking for the TypeScript sources
run("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], stage);
const mcpb = ["--yes", "@anthropic-ai/mcpb@2.1.2"];
run("npx", [...mcpb, "validate", join(stage, "manifest.json")], root);
run("npx", [...mcpb, "pack", stage, out], root);
console.log(`\nBuilt ${out}`);
