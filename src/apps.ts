// Find the one app somebody means. rollback and set_keys change a live app, so "the first result" is never
// good enough: only an exact match counts, and two matches are a question for the person.
import type { AppStatus } from "./summary.js";

export type App = AppStatus & { tenant_id: string };

const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();
const host = (s?: string | null) => norm(s).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
/** "Solo Cafe", "solo-cafe" and "solo_cafe" are one app to Flinger. */
const slug = (s?: string | null) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The apps matching an id, full address, name or address label: the strongest kind of match only. */
export function matchApps(apps: App[], wanted: string): App[] {
  const want = norm(wanted);
  if (!want) return [];
  const tiers: ((a: App) => boolean)[] = [
    (a) => norm(a.tenant_id) === want,
    (a) => host(a.fqdn) === host(want),
    (a) => norm(a.name) === want || host(a.fqdn).split(".")[0] === want,
    (a) => !!slug(want) && slug(a.name) === slug(want),
  ];
  for (const is of tiers) {
    const hits = apps.filter(is);
    if (hits.length) return hits;
  }
  return [];
}
