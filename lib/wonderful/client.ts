/**
 * Low-level HTTP client for the Wonderful Chat API v3.
 *
 * SERVER-SIDE ONLY — it holds the API key. Never import this from a client component.
 *
 * Endpoints (from the official docs — nothing here is guessed):
 *   POST /api/v3/chat                     create session   -> 201 { session_id, cursor }
 *   POST /api/v3/chat/{session_id}        send event       -> 202 { event_id, status }
 *   GET  /api/v3/chat/{session_id}        poll / long-poll -> 200 { events, cursor, has_more }
 *   GET  /api/v3/chat/{session_id}        Accept: text/event-stream (SSE)
 * Auth: `x-api-key` header on every request.
 * Errors: 400 invalid, 401 bad key, 403 missing permission, 404 agent/session not found,
 *         410 session ended, 5xx server.
 */
import type {
  ChatEvent,
  PollEventsResponse,
  SendMessageRequest,
  SendMessageResponse,
  StartSessionRequest,
  StartSessionResponse,
} from "./types";

export class WonderfulError extends Error {
  readonly status: number;
  readonly code: string;
  readonly hint?: string;
  readonly detail?: unknown;
  constructor(message: string, opts: { status: number; code: string; hint?: string; detail?: unknown }) {
    super(message);
    this.name = "WonderfulError";
    this.status = opts.status;
    this.code = opts.code;
    this.hint = opts.hint;
    this.detail = opts.detail;
  }
}
export class WonderfulConfigError extends WonderfulError {
  readonly missing: string[];
  constructor(missing: string[]) {
    super(`Wonderful live mode is not fully configured. Missing: ${missing.join(", ")}.`, {
      status: 500,
      code: "live_not_configured",
      hint: "Set the missing variables in .env.local, or set WONDERFUL_MODE=mock.",
    });
    this.name = "WonderfulConfigError";
    this.missing = missing;
  }
}
export class WonderfulAuthError extends WonderfulError {
  constructor(detail?: unknown) {
    super("The Wonderful API rejected the API key (401).", {
      status: 401,
      code: "unauthorized",
      hint: "Check WONDERFUL_API_KEY — it is missing, revoked or for a different environment.",
      detail,
    });
    this.name = "WonderfulAuthError";
  }
}
export class WonderfulPermissionError extends WonderfulError {
  constructor(message: string, detail?: unknown) {
    super(`The Wonderful API key is valid but not permitted to do this (403): ${message}`, {
      status: 403,
      code: "forbidden",
      hint: "Grant the service account the `agents.chats:create` permission (and read access to chats), then retry.",
      detail,
    });
    this.name = "WonderfulPermissionError";
  }
}
export class WonderfulNotFoundError extends WonderfulError {
  constructor(message: string, detail?: unknown) {
    super(`Agent or session not found (404): ${message}`, {
      status: 404,
      code: "not_found",
      hint: "Check WONDERFUL_AGENT_ID — it must be the id of the Travello agent in this environment.",
      detail,
    });
    this.name = "WonderfulNotFoundError";
  }
}
export class WonderfulSessionEndedError extends WonderfulError {
  constructor(detail?: unknown) {
    super("The chat session has ended (410). A new session is needed.", {
      status: 410,
      code: "session_ended",
      hint: "Travello will start a fresh session automatically.",
      detail,
    });
    this.name = "WonderfulSessionEndedError";
  }
}

export interface WonderfulClientConfig {
  baseUrl: string;
  apiKey: string;
  agentId: string;
  fetchImpl?: typeof fetch;
  /** per-request timeout for non-streaming calls */
  timeoutMs?: number;
}

async function readBody(res: Response): Promise<unknown> {
  const text = await res.text().catch(() => "");
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function messageOf(body: unknown): string {
  if (!body) return "";
  if (typeof body === "string") return body.slice(0, 300);
  const b = body as Record<string, unknown>;
  return String(b.message ?? b.error ?? b.detail ?? JSON.stringify(body)).slice(0, 300);
}

export function errorForResponse(status: number, body: unknown): WonderfulError {
  const msg = messageOf(body);
  if (status === 401) return new WonderfulAuthError(body);
  if (status === 403) return new WonderfulPermissionError(msg, body);
  if (status === 404) return new WonderfulNotFoundError(msg, body);
  if (status === 410) return new WonderfulSessionEndedError(body);
  if (status === 400) return new WonderfulError(`The Wonderful API rejected the request (400): ${msg}`, { status, code: "bad_request", detail: body });
  if (status === 429) return new WonderfulError("Rate limited by the Wonderful API (429).", { status, code: "rate_limited", hint: "Wait a moment and retry.", detail: body });
  return new WonderfulError(`Wonderful API error (${status}): ${msg}`, { status, code: "server_error", detail: body });
}

export class WonderfulClient {
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;
  constructor(private readonly cfg: WonderfulClientConfig) {
    this.base = cfg.baseUrl.replace(/\/+$/, "");
    this.fetchImpl = cfg.fetchImpl ?? fetch;
  }

  get agentId() {
    return this.cfg.agentId;
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    return { "x-api-key": this.cfg.apiKey, "Content-Type": "application/json", ...extra };
  }

  private async request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.cfg.timeoutMs ?? 20_000);
    const onAbort = () => ctrl.abort();
    signal?.addEventListener("abort", onAbort);
    try {
      const res = await this.fetchImpl(`${this.base}${path}`, {
        method,
        headers: this.headers(),
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
        cache: "no-store",
      });
      const parsed = await readBody(res);
      if (!res.ok) throw errorForResponse(res.status, parsed);
      return parsed as T;
    } catch (e) {
      if (e instanceof WonderfulError) throw e;
      if ((e as Error).name === "AbortError") {
        throw new WonderfulError("The request to the Wonderful API timed out.", { status: 504, code: "timeout" });
      }
      throw new WonderfulError(`Could not reach the Wonderful API: ${(e as Error).message}`, { status: 502, code: "network" });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  /** POST /api/v3/chat */
  createSession(req: Omit<StartSessionRequest, "agent_id" | "source"> & Partial<Pick<StartSessionRequest, "source">>): Promise<StartSessionResponse> {
    return this.request<StartSessionResponse>("POST", "/api/v3/chat", {
      agent_id: this.cfg.agentId,
      source: "in_website",
      capabilities: { text_streaming: { protocol: 1 } },
      ...req,
    });
  }

  /** POST /api/v3/chat/{id} */
  sendMessage(sessionId: string, req: SendMessageRequest): Promise<SendMessageResponse> {
    return this.request<SendMessageResponse>("POST", `/api/v3/chat/${encodeURIComponent(sessionId)}`, req);
  }

  /** End the session politely. */
  hangup(sessionId: string): Promise<SendMessageResponse> {
    return this.sendMessage(sessionId, { data: { type: "action", action: { type: "hangup" } } });
  }

  /** GET /api/v3/chat/{id}?cursor=&block= — JSON poll or long-poll (block ≤ 30s). */
  pollEvents(sessionId: string, cursor = "0-0", opts: { block?: number; limit?: number; signal?: AbortSignal } = {}): Promise<PollEventsResponse> {
    const q = new URLSearchParams({ cursor });
    if (opts.block) q.set("block", String(Math.min(30, opts.block)));
    if (opts.limit) q.set("limit", String(opts.limit));
    return this.request<PollEventsResponse>("GET", `/api/v3/chat/${encodeURIComponent(sessionId)}?${q}`, undefined, opts.signal);
  }

  /**
   * GET /api/v3/chat/{id} with `Accept: text/event-stream` — fetch-based SSE
   * (browser EventSource can't send the x-api-key header).
   * Yields every event; the stream ends on a terminal action (end / forward).
   */
  async *streamEvents(sessionId: string, cursor = "0-0", signal?: AbortSignal): AsyncGenerator<ChatEvent> {
    const res = await this.fetchImpl(`${this.base}/api/v3/chat/${encodeURIComponent(sessionId)}?cursor=${encodeURIComponent(cursor)}`, {
      method: "GET",
      headers: { "x-api-key": this.cfg.apiKey, Accept: "text/event-stream" },
      signal,
      cache: "no-store",
    });
    if (!res.ok) throw errorForResponse(res.status, await readBody(res));
    if (!res.body) throw new WonderfulError("SSE response had no body.", { status: 502, code: "network" });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.search(/\r?\n\r?\n/)) >= 0) {
          const raw = buffer.slice(0, idx);
          buffer = buffer.slice(idx).replace(/^\r?\n\r?\n/, "");
          const data = raw
            .split(/\r?\n/)
            .filter((l) => l.startsWith("data:"))
            .map((l) => l.slice(5).trimStart())
            .join("\n");
          if (!data) continue; // keepalive comment or empty
          try {
            yield JSON.parse(data) as ChatEvent;
          } catch {
            /* ignore malformed frames */
          }
        }
      }
    } finally {
      reader.cancel().catch(() => undefined);
    }
  }
}

export interface WonderfulEnv {
  mode: "mock" | "live";
  apiUrl: string;
  apiKey: string;
  agentId: string;
}

/** Reads server env. Never returns secrets to callers outside the server. */
export function readWonderfulEnv(env: NodeJS.ProcessEnv = process.env): WonderfulEnv {
  return {
    mode: (env.WONDERFUL_MODE ?? "mock").toLowerCase() === "live" ? "live" : "mock",
    apiUrl: env.WONDERFUL_API_URL || "https://sa-hackathon.api.demo.wonderful.ai",
    apiKey: env.WONDERFUL_API_KEY ?? "",
    agentId: env.WONDERFUL_AGENT_ID ?? "",
  };
}

export function createClientFromEnv(env: WonderfulEnv = readWonderfulEnv()): WonderfulClient {
  const missing: string[] = [];
  if (!env.apiKey) missing.push("WONDERFUL_API_KEY");
  if (!env.agentId) missing.push("WONDERFUL_AGENT_ID");
  if (!env.apiUrl) missing.push("WONDERFUL_API_URL");
  if (missing.length) throw new WonderfulConfigError(missing);
  return new WonderfulClient({ baseUrl: env.apiUrl, apiKey: env.apiKey, agentId: env.agentId });
}
