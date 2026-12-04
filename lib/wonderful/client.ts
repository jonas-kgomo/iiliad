/**
 * Low-level HTTP client for the Wonderful Chat API v3.
 *
 * SERVER-SIDE ONLY — it holds the API key. Never import this from a client component.
 *
 * Chat base: /api/v3/chat or /api/workspace/{workspace_id}/v3/chat.
 *   POST {chatBase}               create session   -> { status, data: { session_id, cursor } } or legacy flat shape
 *   POST {chatBase}/{session_id}  send event       -> { event_id, status }
 *   GET  {chatBase}/{session_id}  poll / long-poll -> { events, cursor, has_more }, flat or in { status, data }
 *   GET  {chatBase}/{session_id}  Accept: text/event-stream (SSE)
 * Auth: `x-api-key` header on every request.
 * Errors: 400 invalid, 401 bad key, 403 missing permission, 404 agent/session not found,
 *         410 session ended, 5xx server.
 */
import type {
  ChatEvent,
  ChatEventActionType,
  ChatEventDataType,
  ChatSpeaker,
  PollEventsResponse,
  SendMessageRequest,
  SendMessageResponse,
  StartSessionRequest,
  StartSessionResponse,
} from "./types";

type WonderfulOperation = "create" | "send" | "poll" | "stream";

const operationLabels: Record<WonderfulOperation, string> = {
  create: "creating a chat session",
  send: "sending an event",
  poll: "polling for events",
  stream: "opening the event stream",
};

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
  constructor(message: string, detail?: unknown, operation?: WonderfulOperation) {
    const stage = operation ? ` while ${operationLabels[operation]}` : "";
    super(`Wonderful resource not found${stage} (404): ${message}`, {
      status: 404,
      code: "not_found",
      hint: operation === "create"
        ? "Check that the configured agent, workspace, and API origin belong to the same Wonderful environment."
        : "Check that this chat session belongs to the configured Wonderful workspace and API environment.",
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
      hint: "Iliad will start a fresh session automatically.",
      detail,
    });
    this.name = "WonderfulSessionEndedError";
  }
}

type WonderfulTransport = "poll" | "sse";

export interface WonderfulClientConfig {
  baseUrl: string;
  apiKey: string;
  agentId: string;
  workspaceId?: string;
  transport?: WonderfulTransport;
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

// Never enumerate upstream keys: they may contain identifiers or arbitrary user data.
const createFields = [
  "session_id", "sessionId", "sessionID", "chat_id", "chatId", "conversation_id", "conversationId",
  "id", "cursor", "next_cursor", "nextCursor", "event_id", "eventId", "status", "success", "error", "message",
] as const;
const createContainers = ["data", "result", "session", "chat", "conversation", "response", "payload", "body"] as const;
const maxCreateShapeFields = 32;

function shapeType(value: unknown): string {
  if (value === undefined) return "missing";
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function createResponseShape(body: unknown) {
  const fields: Record<string, string> = {};
  let count = 0;
  let truncated = false;
  function visit(value: unknown, path = "", depth = 0) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return;
    const obj = value as Record<string, unknown>;
    for (const key of [...createFields, ...createContainers]) {
      if (!Object.hasOwn(obj, key)) continue;
      if (count === maxCreateShapeFields) {
        truncated = true;
        return;
      }
      const field = `${path}${key}`;
      fields[field] = shapeType(obj[key]);
      count++;
      if (depth < 2 && createContainers.some((container) => container === key)) {
        visit(obj[key], `${field}.`, depth + 1);
        if (truncated) return;
      }
    }
  }
  visit(body);
  return { bodyType: shapeType(body), fields, truncated };
}

function responseContentType(header: string | null): string {
  const mediaType = header?.split(";", 1)[0].trim().toLowerCase();
  switch (mediaType) {
    case "application/json":
    case "application/problem+json":
    case "application/octet-stream":
    case "text/html":
    case "text/plain":
    case "text/event-stream":
      return mediaType;
    case undefined:
    case "":
      return "missing";
    default:
      return mediaType.endsWith("+json") ? "other-json" : "other";
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function readCreatedSession(result: Record<string, unknown> | undefined): StartSessionResponse | undefined {
  if (typeof result?.session_id !== "string" || !result.session_id.trim()) return undefined;
  return {
    session_id: result.session_id,
    cursor: typeof result.cursor === "string" && result.cursor ? result.cursor : "0-0",
  };
}

function parseCreatedSession(body: unknown, res: Response): StartSessionResponse {
  const root = asRecord(body);
  const result = readCreatedSession(root) ??
    (typeof root?.status === "number" ? readCreatedSession(asRecord(root.data)) : undefined);
  if (!result) {
    console.warn(`wonderful.chat.create.invalid_response ${JSON.stringify({
      status: res.status,
      contentType: responseContentType(res.headers.get("content-type")),
      ...createResponseShape(body),
    })}`);
    throw new WonderfulError("Wonderful did not return a session ID when creating the chat.", {
      status: 502,
      code: "invalid_create_response",
      hint: "Check the Wonderful create-session response for a non-empty session_id in the data envelope or the legacy flat response.",
    });
  }
  return result;
}

const speakers = ["customer", "agent", "system", "human_agent"] as const satisfies readonly ChatSpeaker[];
const eventTypes = [
  "text", "text_delta", "text_delta_retract", "image", "document", "voice", "audio", "action", "location",
  "error", "function_call", "system_prompt", "resource_attachment", "form_reply", "assistant_presence_change",
  "assistant_typing", "ui",
] as const satisfies readonly ChatEventDataType[];
const actionTypes = ["start", "end", "hangup", "forward", "processing_status"] as const satisfies readonly ChatEventActionType[];

function isOneOf(value: unknown, allowed: readonly string[]): boolean {
  return typeof value === "string" && allowed.includes(value);
}

function optionalStrings(obj: Record<string, unknown>, fields: readonly string[]): boolean {
  return fields.every((key) => obj[key] === undefined || typeof obj[key] === "string");
}

function isPollEvent(value: unknown): value is ChatEvent {
  const event = asRecord(value);
  const data = asRecord(event?.data);
  if (!event || !data || !isOneOf(data.type, eventTypes)) return false;
  if (!optionalStrings(event, ["event_id", "session_id", "cursor"]) ||
      !optionalStrings(data, ["text", "message_id", "media_url", "file_name"])) return false;
  if (event.speaker !== undefined && !isOneOf(event.speaker, speakers)) return false;
  if (event.created_at !== undefined && !Number.isFinite(event.created_at)) return false;
  if (event.metadata !== undefined && !asRecord(event.metadata)) return false;
  if (event.author !== undefined) {
    const author = asRecord(event.author);
    if (!author || !isOneOf(author.type, ["agent", "human"]) || !optionalStrings(author, ["display_name"])) return false;
  }
  if (data.action !== undefined) {
    const action = asRecord(data.action);
    if (!action || !isOneOf(action.type, actionTypes) ||
        (action.metadata !== undefined && !asRecord(action.metadata))) return false;
  }
  if (data.links !== undefined) {
    if (!Array.isArray(data.links) || !data.links.every((value: unknown) => {
      const link = asRecord(value);
      return link && typeof link.label === "string" && typeof link.url === "string" &&
        (link.style === undefined || isOneOf(link.style, ["default", "primary"]));
    })) return false;
  }
  return true;
}

function readPolledEvents(result: Record<string, unknown> | undefined): PollEventsResponse | undefined {
  if (!result) return undefined;
  const { events, cursor, has_more } = result;
  if (typeof cursor !== "string" || !cursor.trim() || typeof has_more !== "boolean" ||
      !Array.isArray(events) || !events.every(isPollEvent)) return undefined;
  return { events, cursor, has_more };
}

const pollShapeFields = [
  "status", "data", "events", "cursor", "has_more", "next_cursor", "nextCursor", "hasMore",
  "result", "response", "payload", "body", "items", "messages", "error", "message",
] as const;
const maxPollShapeFields = 32;

function pollResponseShape(body: unknown) {
  const fields: Record<string, string> = {};
  let count = 0;
  let truncated = false;
  function record(value: unknown, keys: readonly string[], path = "") {
    const obj = asRecord(value);
    if (!obj) return;
    for (const key of keys) {
      if (!Object.hasOwn(obj, key)) continue;
      if (count === maxPollShapeFields) {
        truncated = true;
        return;
      }
      fields[`${path}${key}`] = shapeType(obj[key]);
      count++;
    }
  }
  const root = asRecord(body);
  record(root, pollShapeFields);
  record(root?.data, pollShapeFields, "data.");
  for (const [result, path] of [[root, ""], [asRecord(root?.data), "data."]] as const) {
    // Sample one position per events array; never log indices, counts, or values.
    const events = result?.events;
    if (!Array.isArray(events) || !events.length) continue;
    const eventPath = `${path}events[].`;
    const first = events[0];
    if (count < maxPollShapeFields) {
      fields[`${path}events[]`] = shapeType(first);
      count++;
    } else {
      truncated = true;
    }
    record(first, ["event_id", "session_id", "cursor", "speaker", "data", "author", "metadata", "created_at"], eventPath);
    record(asRecord(first)?.data, ["type", "text", "message_id", "action", "links", "ui"], `${eventPath}data.`);
  }
  return { bodyType: shapeType(body), fields, truncated };
}

function parsePolledEvents(body: unknown, res: Response): PollEventsResponse {
  const root = asRecord(body);
  const result = readPolledEvents(root) ??
    (Number.isFinite(root?.status) ? readPolledEvents(asRecord(root?.data)) : undefined);
  if (result) return result;

  console.warn(`wonderful.chat.poll.invalid_response ${JSON.stringify({
    status: res.status,
    contentType: responseContentType(res.headers.get("content-type")),
    ...pollResponseShape(body),
  })}`);
  throw new WonderfulError("Wonderful returned an invalid chat poll response.", {
    status: 502,
    code: "invalid_poll_response",
    hint: "Check the Wonderful event poll response for events, cursor, and has_more.",
  });
}

function messageOf(body: unknown): string {
  if (!body) return "";
  if (typeof body === "string") return body.slice(0, 300);
  const b = body as Record<string, unknown>;
  return String(b.message ?? b.error ?? b.detail ?? JSON.stringify(body)).slice(0, 300);
}

export function errorForResponse(status: number, body: unknown, operation?: WonderfulOperation): WonderfulError {
  const msg = messageOf(body);
  if (status === 401) return new WonderfulAuthError(body);
  if (status === 403) return new WonderfulPermissionError(msg, body);
  if (status === 404) return new WonderfulNotFoundError(msg, body, operation);
  if (status === 410) return new WonderfulSessionEndedError(body);
  if (status === 400) return new WonderfulError(`The Wonderful API rejected the request (400): ${msg}`, { status, code: "bad_request", detail: body });
  if (status === 429) return new WonderfulError("Rate limited by the Wonderful API (429).", { status, code: "rate_limited", hint: "Wait a moment and retry.", detail: body });
  return new WonderfulError(`Wonderful API error (${status}): ${msg}`, { status, code: "server_error", detail: body });
}

export class WonderfulClient {
  private readonly base: string;
  private readonly chatPath: string;
  private readonly fetchImpl: typeof fetch;
  readonly transport: WonderfulTransport;

  constructor(private readonly cfg: WonderfulClientConfig) {
    this.base = cfg.baseUrl.replace(/\/+$/, "");
    const workspaceId = cfg.workspaceId?.trim();
    this.chatPath = workspaceId ? `/api/workspace/${encodeURIComponent(workspaceId)}/v3/chat` : "/api/v3/chat";
    this.fetchImpl = cfg.fetchImpl ?? fetch;
    this.transport = cfg.transport ?? (workspaceId ? "poll" : "sse");
  }

  get agentId() {
    return this.cfg.agentId;
  }

  private sessionPath(sessionId: string): string {
    return `${this.chatPath}/${encodeURIComponent(sessionId)}`;
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    return { "x-api-key": this.cfg.apiKey, "Content-Type": "application/json", ...extra };
  }

  private async request<T>(
    operation: WonderfulOperation,
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
    decode?: (body: unknown, res: Response) => T,
  ): Promise<T> {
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
      if (!res.ok) throw errorForResponse(res.status, parsed, operation);
      return decode ? decode(parsed, res) : parsed as T;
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

  /** Create a chat session. */
  createSession(req: Omit<StartSessionRequest, "agent_id" | "source"> & Partial<Pick<StartSessionRequest, "source">>): Promise<StartSessionResponse> {
    return this.request("create", "POST", this.chatPath, {
      agent_id: this.cfg.agentId,
      source: "in_website",
      capabilities: { text_streaming: { protocol: 1 } },
      ...req,
    }, undefined, parseCreatedSession);
  }

  /** Send an event to a chat session. */
  sendMessage(sessionId: string, req: SendMessageRequest): Promise<SendMessageResponse> {
    return this.request<SendMessageResponse>("send", "POST", this.sessionPath(sessionId), req);
  }

  /** End the session politely. */
  hangup(sessionId: string): Promise<SendMessageResponse> {
    return this.sendMessage(sessionId, { data: { type: "action", action: { type: "hangup" } } });
  }

  /** JSON poll or long-poll (block ≤ 30s). */
  pollEvents(sessionId: string, cursor = "0-0", opts: { block?: number; limit?: number; signal?: AbortSignal } = {}): Promise<PollEventsResponse> {
    const q = new URLSearchParams({ cursor });
    if (opts.block) q.set("block", String(Math.min(30, opts.block)));
    if (opts.limit) q.set("limit", String(opts.limit));
    return this.request("poll", "GET", `${this.sessionPath(sessionId)}?${q}`, undefined, opts.signal, parsePolledEvents);
  }

  /**
   * GET the session with `Accept: text/event-stream` — fetch-based SSE
   * (browser EventSource can't send the x-api-key header).
   * Yields every event; the stream ends on a terminal action (end / forward).
   */
  async *streamEvents(sessionId: string, cursor = "0-0", signal?: AbortSignal): AsyncGenerator<ChatEvent> {
    const res = await this.fetchImpl(`${this.base}${this.sessionPath(sessionId)}?cursor=${encodeURIComponent(cursor)}`, {
      method: "GET",
      headers: { "x-api-key": this.cfg.apiKey, Accept: "text/event-stream" },
      signal,
      cache: "no-store",
    });
    if (!res.ok) throw errorForResponse(res.status, await readBody(res), "stream");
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
  workspaceId?: string;
  transport?: WonderfulTransport;
}

/** Reads server env. Never returns secrets to callers outside the server. */
export function readWonderfulEnv(env: NodeJS.ProcessEnv = process.env): WonderfulEnv {
  const transport = env.WONDERFUL_TRANSPORT?.toLowerCase();
  return {
    mode: (env.WONDERFUL_MODE ?? "mock").toLowerCase() === "live" ? "live" : "mock",
    apiUrl: env.WONDERFUL_API_URL || "https://sa-hackathon.api.demo.wonderful.ai",
    apiKey: env.WONDERFUL_API_KEY ?? "",
    agentId: env.WONDERFUL_AGENT_ID ?? "",
    workspaceId: env.WONDERFUL_WORKSPACE_ID,
    transport: transport === "poll" || transport === "sse" ? transport : undefined,
  };
}

export function createClientFromEnv(env: WonderfulEnv = readWonderfulEnv()): WonderfulClient {
  const missing: string[] = [];
  if (!env.apiKey) missing.push("WONDERFUL_API_KEY");
  if (!env.agentId) missing.push("WONDERFUL_AGENT_ID");
  if (!env.apiUrl) missing.push("WONDERFUL_API_URL");
  if (missing.length) throw new WonderfulConfigError(missing);
  return new WonderfulClient({
    baseUrl: env.apiUrl,
    apiKey: env.apiKey,
    agentId: env.agentId,
    workspaceId: env.workspaceId,
    transport: env.transport,
  });
}
