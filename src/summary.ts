// Turn Flinger's structured status into a sentence the model can repeat to a person.

export interface AppStatus {
  name?: string;
  fqdn?: string | null;
  live?: boolean;
  failed?: boolean;
  state?: string | null;
  why?: string | null;
}

export function address(fqdn?: string | null): string | undefined {
  if (!fqdn) return undefined;
  return /^https?:\/\//.test(fqdn) ? fqdn : `https://${fqdn}`;
}

export function summarize(s: AppStatus): string {
  const who = s.name ? `"${s.name}"` : "The app";
  const url = address(s.fqdn);
  if (s.failed) return `${who} failed to deploy${s.why ? `: ${s.why}` : ""}. Fix the cause and deploy again.`;
  if (s.live) return `${who} is live${url ? ` at ${url}` : ""}.`;
  if (s.state === "ROLLED_BACK")
    return `${who}'s new version didn't work, so Flinger is putting the previous one back${url ? ` at ${url}` : ""}. Fix the cause and deploy again.`;
  if (s.state === "REVIEW")
    return `${who} is held for a safety review before it goes live${url ? ` (it will be at ${url})` : ""}. Nothing is needed right now.`;
  return `${who} is still ${(s.state || "building").toLowerCase()}${url ? ` (it will be at ${url})` : ""}. Check status again shortly.`;
}
