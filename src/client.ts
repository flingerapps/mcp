// Thin HTTP client for the Flinger API. All limits are enforced server-side; this only attaches
// identity (X-Flinger-Key / X-Flinger-Agent), tags every call "via MCP", and turns failures into
// sentences a model can act on.

export const DEFAULT_API = "https://go.flinger.ai/api"; // production. Never bake a staging address in here.
export const VERSION = "0.2.2";

export interface ClientConfig {
  apiBase?: string;
  key?: string; // the account key (Flinger → Settings → Connected tools)
  fetchImpl?: typeof fetch;
}

export class FlingerError extends Error {
  constructor(
    message: string,
    readonly status: number,
    // true when the route doesn't exist on this Flinger yet (older server): say so, don't pretend it failed
    readonly unavailable = false,
  ) {
    super(message);
  }
}

export class FlingerClient {
  readonly apiBase: string;
  readonly key?: string;
  agentKey?: string; // issued on a first anonymous deploy; kept for this session only
  private readonly doFetch: typeof fetch;

  constructor(cfg: ClientConfig = {}) {
    this.apiBase = (cfg.apiBase || DEFAULT_API).replace(/\/+$/, "");
    // a host that has no value for a setting may pass the placeholder through, such as "${user_config.flinger_key}"
    const key = cfg.key?.trim();
    this.key = key && !/^\$\{.*\}$/.test(key) ? key : undefined;
    this.doFetch = cfg.fetchImpl ?? fetch;
  }

  get hasKey(): boolean {
    return !!this.key;
  }

  async request<T = any>(
    method: string,
    path: string,
    opts: { body?: unknown; query?: Record<string, string>; headers?: Record<string, string> } = {},
  ): Promise<T> {
    const url = new URL(this.apiBase + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);
    const headers: Record<string, string> = {
      accept: "application/json",
      "x-flinger-client": `mcp/${VERSION}`,
      ...(opts.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(this.key ? { "x-flinger-key": this.key } : {}),
      ...(this.agentKey ? { "x-flinger-agent": this.agentKey } : {}),
      ...opts.headers,
    };
    let res: Response;
    try {
      res = await this.doFetch(url, {
        method,
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      });
    } catch (e) {
      throw new FlingerError(
        `Couldn't reach Flinger at ${this.apiBase} (${(e as Error).message}). Check the network and try again once.`,
        0,
      );
    }
    const text = await res.text();
    let data: any = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      /* non-JSON body */
    }
    if (res.ok) return (data ?? {}) as T;
    throw this.explain(res.status, data, text);
  }

  private explain(status: number, data: any, text: string): FlingerError {
    const detail = typeof data?.detail === "string" ? data.detail : typeof data?.message === "string" ? data.message : "";
    if (status === 404 || status === 405) {
      return new FlingerError(
        detail && status === 404 && !/not found$/i.test(detail)
          ? detail
          : "That isn't available on this Flinger yet (or the app name/id is wrong). Don't retry; tell the person.",
        status,
        true,
      );
    }
    if (status === 401)
      return new FlingerError(
        detail ||
          "Flinger didn't accept the key. It may have been replaced or revoked: make a new one in Flinger → Settings → Connected tools and set FLINGER_KEY.",
        status,
      );
    if (status === 403)
      return new FlingerError(detail || "This key isn't allowed to do that. Don't retry; tell the person what was refused.", status);
    if (status === 409)
      return new FlingerError(detail || "Flinger is busy with this app (probably still deploying). Wait for it to finish, then try again.", status);
    if (status === 429)
      return new FlingerError(detail || "Flinger is rate-limiting this key. Wait a minute before the next call; don't loop.", status);
    return new FlingerError(detail || `Flinger answered ${status}. ${text.slice(0, 200)}`.trim(), status);
  }
}
