/**
 * Iliad ⇄ Wonderful adapter layer.
 *
 *   TravelAgentAdapter ─┬─ MockAdapter  (clearly labelled MOCK: scripted concierge + sample SA travel data)
 *                       └─ LiveAdapter  (real Wonderful Chat API v3 via ./client.ts)
 *
 * `getAdapter()` picks one from `WONDERFUL_MODE=mock|live` (default: mock).
 * SERVER-SIDE ONLY.
 */
import { computeBudget, normaliseSelection } from "@/lib/budget";
import { uid } from "@/lib/utils";
import { LOCATIONS } from "@/lib/destinations";
import {
  createClientFromEnv,
  readWonderfulEnv,
  WonderfulClient,
  WonderfulConfigError,
  WonderfulError,
  WonderfulSessionEndedError,
} from "./client";
import {
  mockClearSelection,
  mockCreateCheckout,
  mockCreateTrip,
  mockGetCheckout,
  mockGetTrip,
  mockLookupLocations,
  mockSelectOptions,
} from "./mock/api";
import { runMockTurn, skillForStage } from "./mock/engine";
import {
  DEFAULT_PREFERENCES,
  TIMEZONE,
  ILIAD_SKILLS,
  type AdapterStatus,
  type Checkout,
  type CheckoutStatus,
  type ChatEvent,
  type ChatMessageLink,
  type ChatRequest,
  type ChatStreamChunk,
  type ClearSelectionParams,
  type ClearSelectionResult,
  type CreateCheckoutParams,
  type CreateCheckoutResult,
  type CreateTripInput,
  type CreateTripResult,
  type FlightOption,
  type GetCheckoutParams,
  type GetCheckoutResult,
  type GetTripParams,
  type GetTripResult,
  type HotelOption,
  type CarOption,
  type ItineraryDay,
  type LookupLocationsParams,
  type LookupLocationsResult,
  type OperationContext,
  type SearchResult,
  type SelectOptionsParams,
  type SelectOptionsResult,
  type StructuredTravelData,
  type TravelAgentAdapter,
  type Trip,
  type TripSnapshot,
} from "./types";

// ═════════════════════════════════════════════════════════════════════════
//  MOCK ADAPTER  — NOT the real agent. Sample data only.
// ═════════════════════════════════════════════════════════════════════════
export class MockAdapter implements TravelAgentAdapter {
  readonly mode = "mock" as const;

  status(): AdapterStatus {
    const env = readWonderfulEnv();
    return {
      mode: "mock",
      configured: true,
      hasApiKey: !!env.apiKey,
      hasAgentId: !!env.agentId,
      apiUrl: env.apiUrl,
      skills: ILIAD_SKILLS,
      missing: [],
      message: "Mock mode — scripted concierge with sample South African travel data. Set WONDERFUL_MODE=live to use the real agent.",
    };
  }

  async *chat(req: ChatRequest): AsyncGenerator<ChatStreamChunk> {
    const conversationId = req.conversationId ?? uid("conv");
    yield { type: "meta", conversationId, mode: "mock", skill: skillForStage(req.trip.stage) };
    yield* runMockTurn(req);
  }

  async createTrip(input: CreateTripInput): Promise<CreateTripResult> {
    return mockCreateTrip(input);
  }
  async lookupLocations(params: LookupLocationsParams): Promise<LookupLocationsResult> {
    return mockLookupLocations(params);
  }
  async selectOptions(params: SelectOptionsParams, ctx: OperationContext): Promise<SelectOptionsResult> {
    return mockSelectOptions(params, ctx);
  }
  async clearSelection(params: ClearSelectionParams, ctx: OperationContext): Promise<ClearSelectionResult> {
    return mockClearSelection(params, ctx);
  }
  async getTrip(params: GetTripParams): Promise<GetTripResult> {
    return { trip: mockGetTrip(params.tripId) };
  }
  async createCheckout(params: CreateCheckoutParams, ctx: OperationContext): Promise<CreateCheckoutResult> {
    return { checkout: mockCreateCheckout(params, ctx) };
  }
  async getCheckout(params: GetCheckoutParams, ctx: OperationContext): Promise<GetCheckoutResult> {
    return { checkout: mockGetCheckout(params, ctx) };
  }
}

// ═════════════════════════════════════════════════════════════════════════
//  STRUCTURED RESULT PARSING  — the ONE place that turns agent output into travel data
// ═════════════════════════════════════════════════════════════════════════
/**
 * TODO(wonderful-agent): confirm the exact structured-result format with the Iliad agent's configuration.
 *
 * The Chat API returns the agent's TEXT (+ `links`, + optional generative `ui` payloads). It does NOT
 * return flight/hotel/car JSON. Until the agent is configured to emit a documented structure, Iliad
 * accepts structured data from exactly two places and NOTHING is invented if they're absent:
 *
 *   1. A fenced code block in the agent's message, tagged `travello` (or `json` containing a top-level
 *      `travello` key), whose JSON matches `StructuredTravelData` (lib/wonderful/types.ts):
 *
 *        ```travello
 *        { "flights": { "searchId": "...", "kind": "flight", "options": [ {…FlightOption…} ], … },
 *          "hotels": {…}, "cars": {…}, "itinerary": […], "checkout": {…}, "suggestions": ["…"] }
 *        ```
 *
 *   2. `event.metadata.travello` on the agent event (same shape).
 *
 * The `travello` tag/key, `app: "travello"` and `travello_structured_v1` are wire identifiers shared with
 * the Wonderful agent's configuration. They keep the product's original name on purpose: renaming them
 * here without changing the agent would silently drop all structured results.
 *
 * Generative `ui` payloads (data.ui) are A2UI widget payloads meant for Wonderful's hosted renderer
 * (@wonderful/genui-react); they are intentionally NOT interpreted here.
 *
 * Returns the structured data (or null) and the message text with the structured block removed.
 */
export function parseStructuredTravelData(
  text: string,
  event?: Pick<ChatEvent, "metadata" | "data">,
): { data: StructuredTravelData | null; displayText: string } {
  let displayText = text;
  let raw: unknown = undefined;

  const fence = /```(travello|json)\s*\n([\s\S]*?)```/gi;
  let m: RegExpExecArray | null;
  while ((m = fence.exec(text))) {
    try {
      const parsed = JSON.parse(m[2]);
      const candidate = m[1].toLowerCase() === "travello" ? parsed : parsed?.travello;
      if (candidate && typeof candidate === "object") {
        raw = candidate;
        displayText = displayText.replace(m[0], "").trim();
        break;
      }
    } catch {
      /* not JSON — leave in the text */
    }
  }
  if (!raw && event?.metadata && typeof (event.metadata as any).travello === "object") {
    raw = (event.metadata as any).travello;
  }
  if (!raw) return { data: null, displayText };
  const data = sanitiseStructured(raw as Record<string, any>);
  return { data: Object.keys(data).length ? data : null, displayText };
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function validFlight(o: any): o is FlightOption {
  return o && str(o.id) && o.kind === "flight" && num(o.totalPriceZar) && str(o.from) && str(o.to) && str(o.departTime) && str(o.arriveTime) && str(o.airline);
}
function validHotel(o: any): o is HotelOption {
  return o && str(o.id) && o.kind === "hotel" && num(o.totalPriceZar) && str(o.name) && num(o.lat) && num(o.lng);
}
function validCar(o: any): o is CarOption {
  return o && str(o.id) && o.kind === "car" && num(o.totalPriceZar) && str(o.model);
}
function sanitiseSearch<T extends { id: string }>(s: any, kind: string, ok: (o: any) => o is T): SearchResult<any> | undefined {
  if (!s || !Array.isArray(s.options)) return undefined;
  const options = s.options.filter(ok);
  if (!options.length) return undefined;
  return {
    searchId: str(s.searchId) ? s.searchId : uid("srch"),
    kind: kind as any,
    options: options.map((o: any) => ({ ...o, direction: o.direction, sample: false })),
    appliedFilters: Array.isArray(s.appliedFilters) ? s.appliedFilters.filter(str) : [],
    createdAt: str(s.createdAt) ? s.createdAt : new Date().toISOString(),
  };
}
const CHECKOUT_STATUSES: CheckoutStatus[] = ["pending", "paid", "declined", "expired", "cancelled"];
function sanitiseCheckout(c: any): Checkout | undefined {
  if (!c || !str(c.id) || !CHECKOUT_STATUSES.includes(c.status)) return undefined;
  if (c.paymentUrl && !/^https?:\/\//i.test(c.paymentUrl)) return undefined;
  return {
    id: c.id,
    tripId: str(c.tripId) ? c.tripId : "",
    status: c.status,
    paymentUrl: c.paymentUrl ?? "",
    bookingReference: str(c.bookingReference) ? c.bookingReference : undefined,
    amountZar: num(c.amountZar) ? c.amountZar : 0,
    currency: "ZAR",
    lines: Array.isArray(c.lines) ? c.lines : [],
    createdAt: str(c.createdAt) ? c.createdAt : new Date().toISOString(),
    expiresAt: str(c.expiresAt) ? c.expiresAt : undefined,
    paidAt: str(c.paidAt) ? c.paidAt : undefined,
    statusMessage: str(c.statusMessage) ? c.statusMessage : undefined,
  };
}
function sanitiseStructured(raw: Record<string, any>): StructuredTravelData {
  const out: StructuredTravelData = {};
  const flights = sanitiseSearch(raw.flights, "flight", validFlight);
  const hotels = sanitiseSearch(raw.hotels, "hotel", validHotel);
  const cars = sanitiseSearch(raw.cars, "car", validCar);
  if (flights) out.flights = flights as SearchResult<FlightOption>;
  if (hotels) out.hotels = hotels as SearchResult<HotelOption>;
  if (cars) out.cars = cars as SearchResult<CarOption>;
  if (Array.isArray(raw.itinerary)) out.itinerary = raw.itinerary.filter((d: any) => d && num(d.day) && Array.isArray(d.items)) as ItineraryDay[];
  if (raw.preferences && typeof raw.preferences === "object") out.preferences = raw.preferences;
  if (Array.isArray(raw.suggestions)) out.suggestions = raw.suggestions.filter(str).slice(0, 6);
  const checkout = sanitiseCheckout(raw.checkout);
  if (checkout) out.checkout = checkout;
  return out;
}

// ═════════════════════════════════════════════════════════════════════════
//  LIVE ADAPTER — real Wonderful Chat API v3
// ═════════════════════════════════════════════════════════════════════════
const TURN_IDLE_MS = 2500;
const TURN_MAX_MS = 90_000;

function errorChunk(e: unknown): ChatStreamChunk {
  if (e instanceof WonderfulError) {
    return { type: "error", code: e.code, message: e.message, hint: e.hint, recoverable: e.code !== "live_not_configured" };
  }
  return { type: "error", code: "unknown", message: (e as Error)?.message ?? "Unexpected error talking to the agent.", recoverable: true };
}

function buildMetadata(req: ChatRequest, extra: Record<string, unknown> = {}) {
  const p = req.trip.preferences;
  return {
    app: "travello",
    trip_id: req.tripId,
    conversation_id: req.conversationId,
    timezone: req.timezone ?? TIMEZONE,
    currency: "ZAR",
    locale: "en-ZA",
    skill: req.skill ?? skillForStage(req.trip.stage),
    stage: req.trip.stage,
    selected_option_ids: req.trip.selection.optionIds,
    preferences: {
      departure_city: p.departureCity,
      destination: p.destination,
      start_date: p.startDate,
      end_date: p.endDate,
      flexible_dates: p.flexibleDates,
      travellers: p.travellers,
      budget_zar: p.budgetZar,
      departure_time: p.departureTime,
      direct_flights_only: p.directOnly,
      hotel_stars: p.hotelStars,
      breakfast_included: p.breakfastIncluded,
      car_transmission: p.carTransmission,
      wants_car: p.wantsCar,
      interests: p.interests,
      mandatory_fields: Object.entries(p.mandatory).filter(([, v]) => v).map(([k]) => k),
    },
    // Hint for agent builders: see parseStructuredTravelData() in lib/wonderful/adapter.ts
    response_format: "travello_structured_v1",
    ...extra,
  };
}

async function* eventFeed(client: WonderfulClient, sessionId: string, cursor: string, signal?: AbortSignal): AsyncGenerator<ChatEvent> {
  const transport = (process.env.WONDERFUL_TRANSPORT ?? "sse").toLowerCase();
  if (transport === "poll") {
    let c = cursor;
    while (!signal?.aborted) {
      const res = await client.pollEvents(sessionId, c, { block: 10, signal });
      for (const ev of res.events) yield ev;
      c = res.cursor ?? c;
    }
    return;
  }
  yield* client.streamEvents(sessionId, cursor, signal);
}

export class LiveAdapter implements TravelAgentAdapter {
  readonly mode = "live" as const;

  status(): AdapterStatus {
    const env = readWonderfulEnv();
    const missing: string[] = [];
    if (!env.apiKey) missing.push("WONDERFUL_API_KEY");
    if (!env.agentId) missing.push("WONDERFUL_AGENT_ID");
    return {
      mode: "live",
      configured: missing.length === 0,
      hasApiKey: !!env.apiKey,
      hasAgentId: !!env.agentId,
      apiUrl: env.apiUrl,
      skills: ILIAD_SKILLS,
      missing,
      message: missing.length
        ? `Live mode is selected but ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set.`
        : "Live mode — chatting with the Wonderful Iliad agent. Chat permission (agents.chats:create) is verified on first message.",
    };
  }

  async *chat(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamChunk> {
    let client: WonderfulClient;
    try {
      client = createClientFromEnv();
    } catch (e) {
      yield errorChunk(e);
      return;
    }
    const skill = req.skill ?? skillForStage(req.trip.stage);
    const metadata = buildMetadata(req);
    const textEvent = { type: "text" as const, text: req.message };
    let sessionId = req.conversationId && !req.conversationId.startsWith("conv_") ? req.conversationId : undefined;
    let cursor = req.cursor ?? "0-0";

    try {
      let startedNew = false;
      if (sessionId) {
        try {
          await client.sendMessage(sessionId, { data: textEvent, metadata });
        } catch (e) {
          if (!(e instanceof WonderfulSessionEndedError)) throw e;
          sessionId = undefined; // session ended → fall through and start a fresh one
          yield { type: "status", text: "Previous session ended — starting a new one…" };
        }
      }
      if (!sessionId) {
        const s = await client.createSession({ data: textEvent, metadata });
        sessionId = s.session_id;
        cursor = s.cursor;
        startedNew = true;
      }
      yield { type: "meta", conversationId: sessionId, mode: "live", skill };
      if (startedNew) yield { type: "status", text: "Connected to the Iliad agent…" };
      yield* this.consumeTurn(client, sessionId, cursor, req, signal);
    } catch (e) {
      yield errorChunk(e);
    }
  }

  private async *consumeTurn(
    client: WonderfulClient,
    sessionId: string,
    startCursor: string,
    req: ChatRequest,
    signal?: AbortSignal,
    sink?: { structured: StructuredTravelData | null },
  ): AsyncGenerator<ChatStreamChunk> {
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener("abort", onAbort);
    const feed = eventFeed(client, sessionId, startCursor, ctrl.signal)[Symbol.asyncIterator]();
    let cursor = startCursor;
    let finalSeen = false;
    let gotStructured = false;
    let ended = false;
    const started = Date.now();
    let pending: Promise<IteratorResult<ChatEvent>> | null = null;

    try {
      while (true) {
        if (Date.now() - started > TURN_MAX_MS) {
          yield { type: "error", code: "timeout", message: "The agent didn't finish replying in time.", recoverable: true };
          break;
        }
        pending ??= feed.next();
        const wait = finalSeen ? TURN_IDLE_MS : 15_000;
        const r = await Promise.race([pending, new Promise<"idle">((res) => setTimeout(() => res("idle"), wait))]);
        if (r === "idle") {
          if (finalSeen) break; // quiet after a final reply → turn complete
          continue; // keep waiting for the agent
        }
        pending = null;
        if (r.done) break;
        const ev = r.value;
        if (ev.cursor) cursor = ev.cursor;
        if (ev.speaker === "customer") continue; // echo of our own message

        const d = ev.data ?? { type: "text" as const };
        switch (d.type) {
          case "action": {
            const t = d.action?.type;
            if (t === "processing_status") {
              const label = (d.action?.metadata as any)?.status ?? (d.action?.metadata as any)?.text;
              yield { type: "status", text: typeof label === "string" ? label : "Iliad is thinking…" };
            } else if (t === "end" || t === "forward") {
              ended = true;
              yield {
                type: "status",
                text: t === "end" ? "The agent ended this session — your next message will start a new one." : "The conversation was forwarded to a human agent.",
              };
            }
            break;
          }
          case "text_delta":
            if (d.text) yield { type: "text_delta", messageId: d.message_id ?? "agent", text: d.text };
            break;
          case "text_delta_retract":
            yield { type: "text_retract", messageId: d.message_id ?? "agent" };
            break;
          case "text": {
            const { data, displayText } = parseStructuredTravelData(d.text ?? "", ev);
            yield { type: "text", messageId: d.message_id ?? uid("msg"), text: displayText, links: d.links };
            finalSeen = true;
            if (data) {
              gotStructured = true;
              if (sink) sink.structured = { ...(sink.structured ?? {}), ...data };
              yield* structuredToChunks(data);
            }
            break;
          }
          case "error":
            yield { type: "error", code: "agent_error", message: d.text ?? "The agent reported an error.", recoverable: true };
            break;
          default:
            break; // ui / media / presence events are not rendered by Iliad yet
        }
        if (ended) break;
      }
    } finally {
      ctrl.abort();
      signal?.removeEventListener("abort", onAbort);
      feed.return?.(undefined as never)?.catch?.(() => undefined);
    }

    yield { type: "cursor", cursor };
    const planning = req.trip.stage !== "discovery" || !!req.trip.preferences.destination;
    if (!gotStructured && planning) {
      yield {
        type: "awaiting_structured",
        message:
          "The agent replied in text but didn't include structured flight/hotel/car results, so nothing is shown here yet. Ask it for options, or see the README on the structured-result format.",
      };
    }
    yield { type: "done" };
  }

  async createTrip(input: CreateTripInput): Promise<CreateTripResult> {
    // create_trip is a tool the agent calls; the browser just needs a local trip shell.
    const now = new Date().toISOString();
    const trip: Trip = {
      id: uid("trip"),
      title: input.title ?? "New trip",
      status: "draft",
      stage: "discovery",
      preferences: { ...DEFAULT_PREFERENCES, ...input.preferences, mandatory: { ...(input.preferences?.mandatory ?? {}) } },
      flights: null,
      hotels: null,
      cars: null,
      selection: { optionIds: [] },
      itinerary: [],
      groupCode: input.groupCode,
      createdAt: now,
      updatedAt: now,
    };
    return { trip };
  }

  async lookupLocations(params: LookupLocationsParams): Promise<LookupLocationsResult> {
    // The Chat API exposes no lookup endpoint; static airport list is only used for type-ahead.
    const q = params.query.toLowerCase();
    return { locations: LOCATIONS.filter((l) => l.city.toLowerCase().includes(q) || l.code.toLowerCase() === q).slice(0, params.limit ?? 8) };
  }

  /** Selection only picks among API-provided options; totals sum API-provided prices. The agent learns
   *  about the selection via `selected_option_ids` metadata on the next chat turn and at checkout. */
  async selectOptions(params: SelectOptionsParams, ctx: OperationContext): Promise<SelectOptionsResult> {
    if (!ctx.snapshot) throw new WonderfulError("Trip snapshot required.", { status: 400, code: "bad_request" });
    const optionIds = normaliseSelection(ctx.snapshot, params.optionIds);
    const next: TripSnapshot = { ...ctx.snapshot, selection: { optionIds } };
    return { selection: next.selection, budget: computeBudget(next) };
  }
  async clearSelection(params: ClearSelectionParams, ctx: OperationContext): Promise<ClearSelectionResult> {
    if (!ctx.snapshot) throw new WonderfulError("Trip snapshot required.", { status: 400, code: "bad_request" });
    const kinds = new Map<string, string>();
    [...(ctx.snapshot.flights?.options ?? []), ...(ctx.snapshot.hotels?.options ?? []), ...(ctx.snapshot.cars?.options ?? [])].forEach((o) => kinds.set(o.id, o.kind));
    const optionIds = params.kind ? ctx.snapshot.selection.optionIds.filter((id) => kinds.get(id) !== params.kind) : [];
    const next: TripSnapshot = { ...ctx.snapshot, selection: { optionIds } };
    return { selection: next.selection, budget: computeBudget(next) };
  }

  async getTrip(_params: GetTripParams): Promise<GetTripResult> {
    throw new WonderfulError("get_trip is performed by the agent; there is no REST endpoint in the Chat API. Ask the agent to summarise the trip.", {
      status: 501,
      code: "not_supported",
    });
  }

  async createCheckout(params: CreateCheckoutParams, ctx: OperationContext): Promise<CreateCheckoutResult> {
    if (params.approved !== true) throw new WonderfulError("Checkout requires explicit traveller approval.", { status: 400, code: "approval_required" });
    const result = await this.runOperation("create_checkout", ctx, {
      tripId: params.tripId,
      message:
        "The traveller has explicitly reviewed and approved the itinerary and total. Please create the checkout for the currently selected options and return the payment link.",
      metadata: { operation: "create_checkout", approved: true, return_url: params.returnUrl },
    });
    const checkout = result.structured?.checkout;
    if (!checkout || !checkout.paymentUrl) {
      throw new WonderfulError(
        "The agent did not return a checkout with a payment URL. Iliad never builds payment links itself. Confirm the agent's structured checkout format (see README).",
        { status: 502, code: "no_structured_result", detail: result.text?.slice(0, 300) },
      );
    }
    return { checkout: { ...checkout, tripId: params.tripId } };
  }

  async getCheckout(params: GetCheckoutParams, ctx: OperationContext): Promise<GetCheckoutResult> {
    const result = await this.runOperation("get_checkout", ctx, {
      tripId: params.tripId,
      message: `Please report the current status of checkout ${params.checkoutId}.`,
      metadata: { operation: "get_checkout", checkout_id: params.checkoutId },
    });
    const checkout = result.structured?.checkout;
    if (!checkout) {
      throw new WonderfulError("The agent did not return a checkout status. Confirm the agent's structured checkout format (see README).", {
        status: 502,
        code: "no_structured_result",
        detail: result.text?.slice(0, 300),
      });
    }
    return { checkout: { ...checkout, tripId: params.tripId } };
  }

  /** Runs one chat turn on the trip's existing conversation and returns the structured data (if any). */
  private async runOperation(
    operation: string,
    ctx: OperationContext,
    opts: { tripId: string; message: string; metadata: Record<string, unknown> },
  ): Promise<{ structured: StructuredTravelData | null; text: string; links: ChatMessageLink[] }> {
    if (!ctx.conversationId || ctx.conversationId.startsWith("conv_")) {
      throw new WonderfulError("There is no live conversation for this trip yet. Chat with the concierge first.", { status: 409, code: "no_conversation" });
    }
    const snapshot: TripSnapshot = ctx.snapshot ?? {
      id: opts.tripId,
      stage: "review",
      preferences: { ...DEFAULT_PREFERENCES },
      flights: null,
      hotels: null,
      cars: null,
      selection: { optionIds: [] },
    };
    const req: ChatRequest = {
      tripId: snapshot.id,
      conversationId: ctx.conversationId,
      cursor: ctx.cursor,
      message: opts.message,
      trip: snapshot,
    };
    const client = createClientFromEnv();
    const metadata = buildMetadata(req, { operation, ...opts.metadata });
    await client.sendMessage(ctx.conversationId, { data: { type: "text", text: opts.message }, metadata });
    let structured: StructuredTravelData | null = null;
    let text = "";
    let links: ChatMessageLink[] = [];
    const sink: { structured: StructuredTravelData | null } = { structured: null };
    for await (const chunk of this.consumeTurn(client, ctx.conversationId, ctx.cursor ?? "0-0", req, undefined, sink)) {
      if (chunk.type === "text") {
        text = chunk.text;
        links = chunk.links ?? [];
      } else if (chunk.type === "error") {
        throw new WonderfulError(chunk.message, { status: 502, code: chunk.code, hint: chunk.hint });
      } else if (chunk.type === "options" || chunk.type === "itinerary" || chunk.type === "preferences") {
        /* not needed for operations */
      }
    }
    // consumeTurn already converted structured data into chunks; re-parse the final text for the checkout.
    structured = sink.structured;
    return { structured, text, links };
  }
}

function* structuredToChunks(data: StructuredTravelData): Generator<ChatStreamChunk> {
  if (data.preferences) yield { type: "preferences", preferences: data.preferences };
  if (data.flights) yield { type: "options", kind: "flight", result: data.flights };
  if (data.hotels) yield { type: "options", kind: "hotel", result: data.hotels };
  if (data.cars) yield { type: "options", kind: "car", result: data.cars };
  if (data.itinerary) yield { type: "itinerary", days: data.itinerary };
  if (data.flights && !data.hotels && !data.cars) yield { type: "stage", stage: "flights" };
  if (data.hotels && !data.cars) yield { type: "stage", stage: "hotels" };
  if (data.cars) yield { type: "stage", stage: "cars" };
  if (data.suggestions) yield { type: "suggestions", items: data.suggestions };
}

// ═════════════════════════════════════════════════════════════════════════
//  Factory
// ═════════════════════════════════════════════════════════════════════════
const mock = new MockAdapter();
const live = new LiveAdapter();

export function getAdapter(opts: { forceMock?: boolean } = {}): TravelAgentAdapter {
  if (opts.forceMock && process.env.NODE_ENV !== "production") return mock;
  return readWonderfulEnv().mode === "live" ? live : mock;
}

export { WonderfulConfigError };
