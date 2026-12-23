// Turn Flinger's structured status into a sentence the model can repeat to a person.

export interface AppStatus {
  name?: string;
  fqdn?: string | null;
  live?: boolean;
  failed?: boolean;
  state?: string | null;
  why?: string | null;
  // what the plan says about the app (new pricing only; older servers send nothing)
  plan_state?: { state?: string; days_left?: number; delete_on?: string; days_to_delete?: number; plan?: string } | null;
}

// "A temporary fling with 9 days left" / "asleep until it is paid for" — said after the app's own status, so the person hears it
function planNote(s: AppStatus): string {
  const p = s.plan_state;
  if (!p) return "";
  if (p.state === "tryout") {
    const d = p.days_left ?? 0;
    return ` It is a temporary fling with ${d} day${d === 1 ? "" : "s"} left; after that it goes to sleep unless it is launched ($9 a month) or covered by Pro. The person does this in Settings → Plan.`;
  }
  if (p.state === "sleeping")
    return ` It is asleep: its 14 days ended and nobody has paid for it, so it is offline and hidden${p.delete_on ? ` and will be deleted on ${p.delete_on}` : ""}. Paying wakes it: the person opens Settings → Plan.`;
  return "";
}

export function address(fqdn?: string | null): string | undefined {
  if (!fqdn) return undefined;
  return /^https?:\/\//.test(fqdn) ? fqdn : `https://${fqdn}`;
}

export function summarize(s: AppStatus): string {
  const who = s.name ? `"${s.name}"` : "The app";
  const url = address(s.fqdn);
  const note = planNote(s);
  if (s.state === "suspended" || s.plan_state?.state === "sleeping") return `${who} is not live.${note || " It is asleep for want of payment: the person opens Settings → Plan to wake it."}`;
  if (s.failed) return `${who} failed to deploy${s.why ? `: ${s.why}` : ""}. Fix the cause and deploy again.`;
  if (s.live) return `${who} is live${url ? ` at ${url}` : ""}.${note}`;
  if (s.state === "ROLLED_BACK")
    return `${who}'s new version didn't work, so Flinger is putting the previous one back${url ? ` at ${url}` : ""}. Fix the cause and deploy again.`;
  if (s.state === "REVIEW")
    return `${who} is held for a safety review before it goes live${url ? ` (it will be at ${url})` : ""}. Nothing is needed right now.`;
  return `${who} is still ${(s.state || "building").toLowerCase()}${url ? ` (it will be at ${url})` : ""}. Check status again shortly.`;
}
