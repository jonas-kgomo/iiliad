/** Browser-side wrappers for Iliad's API routes. */
import type {
  Checkout,
  ChatRequest,
  ChatStreamChunk,
  CheckoutStatus,
  OptionKind,
  SelectOptionsResult,
  Trip,
  TripSnapshot,
  TravellerPreferences,
} from "@/lib/wonderful/types";

export interface ApiErrorShape {
  code: string;
  message: string;
  hint?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly hint?: string,
  ) {
    super(message);
  }
}

// Shares the persisted localStorage prefix in lib/store/local.ts, which predates the rename to Iliad.
const FORCE_MOCK_KEY = "travello:forceMock";
export function getForceMock(): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(FORCE_MOCK_KEY) === "1";
}
export function setForceMock(v: boolean) {
  if (typeof window === "undefined") return;
  if (v) window.localStorage.setItem(FORCE_MOCK_KEY, "1");
  else window.localStorage.removeItem(FORCE_MOCK_KEY);
  window.dispatchEvent(new CustomEvent("iliad:forcemock"));
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (getForceMock()) h["x-iliad-force-mock"] = "1";
  return h;
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (body as { error?: ApiErrorShape }).error;
    throw new ApiError(e?.message ?? `Request failed (${res.status})`, e?.code ?? "request_failed", res.status, e?.hint);
  }
  return body as T;
}

export function snapshotOf(trip: Trip): TripSnapshot {
  return {
    id: trip.id,
    stage: trip.stage,
    preferences: trip.preferences,
    flights: trip.flights,
    hotels: trip.hotels,
    cars: trip.cars,
    selection: trip.selection,
  };
}

/** create_trip */
export async function apiCreateTrip(input: { title?: string; preferences?: Partial<TravellerPreferences>; groupCode?: string }): Promise<Trip> {
  const res = await fetch("/api/trips", { method: "POST", headers: headers(), body: JSON.stringify(input) });
  return (await json<{ trip: Trip }>(res)).trip;
}

/** select_options */
export async function apiSelectOptions(trip: Trip, optionIds: string[]): Promise<SelectOptionsResult> {
  const res = await fetch("/api/trips", {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify({
      action: "select_options",
      tripId: trip.id,
      optionIds,
      snapshot: snapshotOf(trip),
      conversationId: trip.conversationId,
      cursor: trip.conversationCursor,
    }),
  });
  return json<SelectOptionsResult>(res);
}

/** clear_selection */
export async function apiClearSelection(trip: Trip, kind?: OptionKind): Promise<SelectOptionsResult> {
  const res = await fetch("/api/trips", {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify({ action: "clear_selection", tripId: trip.id, kind, snapshot: snapshotOf(trip) }),
  });
  return json<SelectOptionsResult>(res);
}

/** create_checkout — `approved` must be true */
export async function apiCreateCheckout(trip: Trip): Promise<Checkout> {
  const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}/checkout`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      approved: true,
      snapshot: snapshotOf(trip),
      conversationId: trip.conversationId,
      cursor: trip.conversationCursor,
      returnUrl: `${window.location.origin}/trips/${trip.id}`,
    }),
  });
  return (await json<{ checkout: Checkout }>(res)).checkout;
}

/** get_checkout */
export async function apiGetCheckout(tripId: string, checkoutId: string, opts: { mockState?: CheckoutStatus | null; conversationId?: string; cursor?: string } = {}): Promise<Checkout> {
  const q = new URLSearchParams();
  if (opts.mockState) q.set("mockState", opts.mockState);
  if (opts.conversationId) q.set("conversationId", opts.conversationId);
  if (opts.cursor) q.set("cursor", opts.cursor);
  const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/checkout/${encodeURIComponent(checkoutId)}?${q}`, {
    headers: headers(),
    cache: "no-store",
  });
  return (await json<{ checkout: Checkout }>(res)).checkout;
}

export interface WonderfulStatus {
  mode: "mock" | "live";
  configured: boolean;
  hasApiKey: boolean;
  hasAgentId: boolean;
  missing: string[];
  message: string;
  canFallbackToMock: boolean;
  supabase: boolean;
}
export async function apiStatus(): Promise<WonderfulStatus> {
  const res = await fetch("/api/wonderful/status", { cache: "no-store" });
  return json<WonderfulStatus>(res);
}

/** POST /api/chat → async iterator of chunks (NDJSON) */
export async function* streamChat(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamChunk> {
  const res = await fetch("/api/chat", { method: "POST", headers: headers(), body: JSON.stringify(req), signal });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    const e = (body as { error?: ApiErrorShape }).error;
    throw new ApiError(e?.message ?? `Chat request failed (${res.status})`, e?.code ?? "request_failed", res.status, e?.hint);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        yield JSON.parse(line) as ChatStreamChunk;
      } catch {
        /* ignore partial line */
      }
    }
  }
  const tail = buf.trim();
  if (tail) {
    try {
      yield JSON.parse(tail) as ChatStreamChunk;
    } catch {
      /* ignore */
    }
  }
}
