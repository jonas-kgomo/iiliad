/**
 * MOCK implementation of the travel-API operations that don't involve conversation:
 * select_options, clear_selection, get_trip, create_checkout, get_checkout, lookup_locations, create_trip.
 *
 * ──────── MOCK ONLY — state is simulated. ────────
 * The server is stateless-friendly: checkout ids encode what is needed to rebuild them, booking
 * references are derived from the id, and the simulated payment outcome is carried by the client
 * (`mockState`) so it works across serverless invocations (e.g. Vercel). A process-local Map is used
 * as a cache when available.
 */
import { computeBudget, normaliseSelection } from "@/lib/budget";
import { LOCATIONS } from "@/lib/destinations";
import { uid } from "@/lib/utils";
import type {
  Checkout,
  CheckoutStatus,
  ClearSelectionParams,
  CreateCheckoutParams,
  CreateTripInput,
  CreateTripResult,
  GetCheckoutParams,
  LookupLocationsParams,
  LookupLocationsResult,
  OperationContext,
  SelectOptionsParams,
  SelectOptionsResult,
  Trip,
  TripSnapshot,
} from "@/lib/wonderful/types";
import { DEFAULT_PREFERENCES } from "@/lib/wonderful/types";

const g = globalThis as unknown as { __travelloMock?: { trips: Map<string, Trip>; checkouts: Map<string, Checkout> } };
const db = (g.__travelloMock ??= { trips: new Map(), checkouts: new Map() });

export class MockNotFoundError extends Error {}

export function mockCreateTrip(input: CreateTripInput): CreateTripResult {
  const now = new Date().toISOString();
  const trip: Trip = {
    id: uid("trip"),
    title: input.title ?? "New trip",
    conversationId: uid("conv"),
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
  db.trips.set(trip.id, trip);
  return { trip };
}

export function mockGetTrip(tripId: string): Trip {
  const t = db.trips.get(tripId);
  if (!t) throw new MockNotFoundError(`Trip ${tripId} is not known to the mock server (demo trips live in your browser's storage).`);
  return t;
}

export function mockLookupLocations({ query, limit = 8 }: LookupLocationsParams): LookupLocationsResult {
  const q = query.trim().toLowerCase();
  const locations = LOCATIONS.filter(
    (l) => !q || l.code.toLowerCase() === q || l.city.toLowerCase().includes(q) || l.name.toLowerCase().includes(q) || l.province.toLowerCase().includes(q),
  ).slice(0, limit);
  return { locations };
}

export function mockSelectOptions(params: SelectOptionsParams, ctx: OperationContext): SelectOptionsResult {
  const snap = requireSnapshot(ctx);
  const optionIds = normaliseSelection(snap, params.optionIds);
  const next: TripSnapshot = { ...snap, selection: { optionIds } };
  return { selection: next.selection, budget: computeBudget(next) };
}

export function mockClearSelection(params: ClearSelectionParams, ctx: OperationContext): SelectOptionsResult {
  const snap = requireSnapshot(ctx);
  const kinds = new Map<string, string>();
  [...(snap.flights?.options ?? []), ...(snap.hotels?.options ?? []), ...(snap.cars?.options ?? [])].forEach((o) => kinds.set(o.id, o.kind));
  const optionIds = params.kind ? snap.selection.optionIds.filter((id) => kinds.get(id) !== params.kind) : [];
  const next: TripSnapshot = { ...snap, selection: { optionIds } };
  return { selection: next.selection, budget: computeBudget(next) };
}

function requireSnapshot(ctx: OperationContext): TripSnapshot {
  if (!ctx.snapshot) throw new Error("Trip snapshot required in mock mode.");
  return ctx.snapshot;
}

// ── checkout ─────────────────────────────────────────────────────────────
const EXPIRY_MS = 15 * 60_000;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mockBookingReference(checkoutId: string): string {
  return `TRV-${hash(checkoutId).toString(36).toUpperCase().padStart(6, "0").slice(0, 6)}`;
}

export function mockCreateCheckout(params: CreateCheckoutParams, ctx: OperationContext): Checkout {
  if (params.approved !== true) throw new Error("Checkout requires explicit traveller approval.");
  const snap = requireSnapshot(ctx);
  const budget = computeBudget(snap);
  if (!budget.lines.length) throw new Error("Nothing selected to book.");
  const createdMs = Date.now();
  const id = `chk_${b64(`${params.tripId}|${budget.totalZar}|${createdMs}`)}`;
  const checkout: Checkout = {
    id,
    tripId: params.tripId,
    status: "pending",
    paymentUrl: `/mock-payment/${id}?trip=${encodeURIComponent(params.tripId)}`,
    amountZar: budget.totalZar,
    currency: "ZAR",
    lines: budget.lines,
    createdAt: new Date(createdMs).toISOString(),
    expiresAt: new Date(createdMs + EXPIRY_MS).toISOString(),
  };
  db.checkouts.set(id, checkout);
  return checkout;
}

function rebuildCheckout(id: string, tripId: string): Checkout {
  const raw = id.startsWith("chk_") ? id.slice(4) : id;
  let amount = 0;
  let created = Date.now();
  try {
    const [, a, c] = unb64(raw).split("|");
    amount = Number(a) || 0;
    created = Number(c) || created;
  } catch {
    throw new MockNotFoundError(`Checkout ${id} not found.`);
  }
  return {
    id,
    tripId,
    status: "pending",
    paymentUrl: `/mock-payment/${id}?trip=${encodeURIComponent(tripId)}`,
    amountZar: amount,
    currency: "ZAR",
    lines: [],
    createdAt: new Date(created).toISOString(),
    expiresAt: new Date(created + EXPIRY_MS).toISOString(),
  };
}

const MOCK_MESSAGES: Record<CheckoutStatus, string> = {
  pending: "Waiting for payment confirmation…",
  paid: "Payment received.",
  declined: "Your bank declined the payment.",
  expired: "The payment session expired before it was completed.",
  cancelled: "The payment was cancelled.",
};

export function mockGetCheckout(params: GetCheckoutParams, ctx: OperationContext): Checkout {
  const base = db.checkouts.get(params.checkoutId) ?? rebuildCheckout(params.checkoutId, params.tripId);
  let status: CheckoutStatus = ctx.mockState ?? base.status;
  if (status === "pending" && base.expiresAt && Date.now() > new Date(base.expiresAt).getTime()) status = "expired";
  const out: Checkout = {
    ...base,
    status,
    statusMessage: MOCK_MESSAGES[status],
    bookingReference: status === "paid" ? mockBookingReference(base.id) : undefined,
    paidAt: status === "paid" ? new Date().toISOString() : undefined,
  };
  db.checkouts.set(out.id, { ...out, paidAt: undefined, bookingReference: undefined });
  return out;
}
