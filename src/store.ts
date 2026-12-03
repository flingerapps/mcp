// Keeps this tool's agent key on disk, so being signed in to Flinger outlives one session.
// One file, readable only by its owner, with a key per Flinger address (production and staging never mix).
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import * as path from "node:path";
import type { KeyStore } from "./client.js";

export function defaultStorePath(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(env.FLINGER_HOME || path.join(homedir(), ".flinger"), "mcp.json");
}

export function fileStore(file: string): KeyStore {
  const read = (): Record<string, { agent_key?: string }> => {
    try {
      const data = JSON.parse(readFileSync(file, "utf8"));
      return data && typeof data === "object" && data.agents && typeof data.agents === "object" ? data.agents : {};
    } catch {
      return {};
    }
  };
  return {
    load(apiBase) {
      const k = read()[apiBase]?.agent_key;
      return typeof k === "string" && k ? k : undefined;
    },
    save(apiBase, key) {
      const agents = read();
      if (key) agents[apiBase] = { agent_key: key };
      else delete agents[apiBase];
      mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify({ agents }, null, 2) + "\n", { mode: 0o600 });
      chmodSync(tmp, 0o600);
      renameSync(tmp, file);
    },
  };
}
