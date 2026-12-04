/**
 * Iliad ⇄ Wonderful — shared types.
 *
 * Two layers live here:
 *  1. Wonderful Chat API v3 wire types (ChatEvent, session create/send, …) — taken from the official docs.
 *  2. Iliad domain types + the operations exposed by the Wonderful agent's SA travel API
 *     (create_trip, lookup_locations, search_flights, search_hotels, search_cars, get_search,
 *      refine_results, select_options, clear_selection, get_trip, create_checkout, get_checkout).
 *
 * NOTE: The Chat API returns the agent's TEXT (plus optional `links` / generative `ui` payloads).
 * The travel-API operations are invoked *by the agent* as tools. The frontend types below describe the
 * structured data the UI needs; the live adapter extracts it ONLY from what the agent actually returns.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Agent identity
// ─────────────────────────────────────────────────────────────────────────────

export const ILIAD_SKILLS = ["traveller_discovery", "itinerary_planning", "booking_management"] as const;
export type IliadSkill = (typeof ILIAD_SKILLS)[number];

export type WonderfulMode = "mock" | "live";

export type Currency = "ZAR";

/** Preferred timezone for all date formatting. */
export const TIMEZONE = "Africa/Johannesburg";

// ─────────────────────────────────────────────────────────────────────────────
// Wonderful Chat API v3 (wire types)
// ─────────────────────────────────────────────────────────────────────────────

export type ChatSpeaker = "customer" | "agent" | "system" | "human_agent";

export type ChatEventDataType =
  | "text"
  | "text_delta"
  | "text_delta_retract"
  | "image"
  | "document"
  | "voice"
  | "audio"
  | "action"
  | "location"
  | "error"
  | "function_call"
  | "system_prompt"
  | "resource_attachment"
  | "form_reply"
  | "assistant_presence_change"
  | "assistant_typing"
  | "ui";

export type ChatEventActionType = "start" | "end" | "hangup" | "forward" | "processing_status";

export interface ChatMessageLink {
  label: string;
  url: string;
  style?: "default" | "primary";
}

export interface ChatEventData {
  type: ChatEventDataType;
  text?: string;
  message_id?: string;
  links?: ChatMessageLink[];
  media_url?: string;
  file_name?: string;
  action?: { type: ChatEventActionType; metadata?: Record<string, unknown> };
  /** Generative UI payload (only for sessions that negotiated a UI grant). Opaque to Iliad. */
  ui?: unknown;
  ui_error?: unknown;
}

export interface ChatEvent {
  event_id?: string;
  session_id?: string;
  cursor?: string;
  speaker?: ChatSpeaker;
  data: ChatEventData;
  author?: { type: "agent" | "human"; display_name?: string };
  metadata?: Record<string, unknown>;
  created_at?: number;
}

export interface StartSessionRequest {
  agent_id: string;
  source: "whatsapp" | "in_app" | "in_website";
  from?: string;
  from_type?: "phone" | "email" | "name";
  data?: ChatEventData;
  metadata?: Record<string, unknown>;
  capabilities?: { text_streaming?: { protocol: 1 } };
}

export interface StartSessionResponse {
  session_id: string;
  cursor: string;
}

export interface SendMessageRequest {
  data: ChatEventData;
  metadata?: Record<string, unknown>;
}

export interface SendMessageResponse {
  event_id?: string;
  status?: string;
}

export interface PollEventsResponse {
  events: ChatEvent[];
  cursor: string;
  has_more: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Locations
// ─────────────────────────────────────────────────────────────────────────────

export type LocationKind = "airport" | "city" | "area" | "park";

export interface TravelLocation {
  /** IATA code for airports (JNB, CPT, DUR, MQP, GRJ) or a stable slug. */
  code: string;
  name: string;
  city: string;
  province: string;
  kind: LocationKind;
  lat: number;
  lng: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Traveller preferences
// ─────────────────────────────────────────────────────────────────────────────

export type DepartureTime = "any" | "morning" | "afternoon" | "evening";
export type CarTransmission = "any" | "automatic" | "manual";

export const TRAVEL_INTERESTS = [
  "beach",
  "safari",
  "food & wine",
  "culture",
  "hiking",
  "adventure",
  "nightlife",
  "family",
  "relaxation",
] as const;
export type TravelInterest = (typeof TRAVEL_INTERESTS)[number];

export interface TravellerPreferences {
  /** Airport/location code, e.g. "JNB" */
  departureCity?: string;
  /** Airport/location code, e.g. "CPT" */
  destination?: string;
  /** ISO date YYYY-MM-DD (Africa/Johannesburg calendar date) */
  startDate?: string;
  endDate?: string;
  /** Trip length in days, remembered when the traveller states it before choosing dates. */
  tripDays?: number;
  flexibleDates: boolean;
  travellers: number;
  /** Total trip budget in ZAR */
  budgetZar?: number;
  departureTime: DepartureTime;
  directOnly: boolean;
  /** Minimum hotel stars (0 = any) */
  hotelStars: number;
  breakfastIncluded: boolean;
  carTransmission: CarTransmission;
  wantsCar: boolean;
  interests: string[];
  /** Per-field "Must have" flag. Anything not true is a flexible "Nice to have". */
  mandatory: Partial<Record<PreferenceKey, boolean>>;
}

export type PreferenceKey =
  | "departureCity"
  | "destination"
  | "dates"
  | "travellers"
  | "budgetZar"
  | "departureTime"
  | "directOnly"
  | "hotelStars"
  | "breakfastIncluded"
  | "carTransmission"
  | "interests";

export const DEFAULT_PREFERENCES: TravellerPreferences = {
  flexibleDates: false,
  travellers: 1,
  departureTime: "any",
  directOnly: false,
  hotelStars: 0,
  breakfastIncluded: false,
  carTransmission: "any",
  wantsCar: false,
  interests: [],
  mandatory: {},
};

// ─────────────────────────────────────────────────────────────────────────────
// Travel options (search results)
// ─────────────────────────────────────────────────────────────────────────────

export type OptionKind = "flight" | "hotel" | "car";

interface BaseOption {
  id: string;
  kind: OptionKind;
  /** Total price for the whole party in ZAR, as reported by the API. */
  totalPriceZar: number;
  /** Always `true` for MockAdapter data so the UI can label it. */
  sample?: boolean;
}

export interface FlightOption extends BaseOption {
  kind: "flight";
  direction: "outbound" | "return";
  airline: string;
  flightNumber: string;
  from: string;
  to: string;
  /** ISO-8601 with offset (+02:00) */
  departTime: string;
  arriveTime: string;
  durationMin: number;
  stops: number;
  stopLocation?: string;
  cabin: "Economy" | "Premium Economy" | "Business";
  baggage: string;
  /** Per-passenger fare */
  pricePerPersonZar: number;
}

export interface HotelOption extends BaseOption {
  kind: "hotel";
  name: string;
  area: string;
  destination: string;
  stars: number;
  rating: number;
  reviewCount: number;
  breakfastIncluded: boolean;
  freeCancellation: boolean;
  pricePerNightZar: number;
  nights: number;
  amenities: string[];
  image: string;
  lat: number;
  lng: number;
  blurb: string;
}

export interface CarOption extends BaseOption {
  kind: "car";
  supplier: string;
  model: string;
  category: "Economy" | "Compact" | "SUV" | "Premium";
  transmission: "automatic" | "manual";
  seats: number;
  bags: number;
  pricePerDayZar: number;
  days: number;
  pickupCode: string;
  pickupName: string;
  unlimitedKm: boolean;
  image: string;
  lat: number;
  lng: number;
}

export type TravelOption = FlightOption | HotelOption | CarOption;

export interface SearchResult<T extends TravelOption = TravelOption> {
  searchId: string;
  kind: OptionKind;
  options: T[];
  /** Human-readable summary of refinements applied, e.g. ["direct flights only"] */
  appliedFilters: string[];
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Itinerary
// ─────────────────────────────────────────────────────────────────────────────

export interface ItineraryItem {
  id: string;
  time?: string; // "09:00"
  title: string;
  description: string;
  placeName?: string;
  lat?: number;
  lng?: number;
  image?: string;
  tags?: string[];
}

export interface ItineraryDay {
  day: number;
  /** ISO date */
  date?: string;
  title: string;
  items: ItineraryItem[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Trip
// ─────────────────────────────────────────────────────────────────────────────

export type TripStage = "discovery" | "flights" | "hotels" | "cars" | "review";
export type TripStatus = "draft" | "planning" | "ready_to_book" | "checkout" | "booked";

export interface SelectedItems {
  /** option ids that are currently selected, at most one per (kind, direction) */
  optionIds: string[];
}

export interface Trip {
  id: string;
  title: string;
  /** One conversation id per trip — maps to a Wonderful chat session in live mode. */
  conversationId?: string;
  /** Live mode: Chat API stream cursor for the conversation */
  conversationCursor?: string;
  status: TripStatus;
  stage: TripStage;
  preferences: TravellerPreferences;
  flights: SearchResult<FlightOption> | null;
  hotels: SearchResult<HotelOption> | null;
  cars: SearchResult<CarOption> | null;
  selection: SelectedItems;
  itinerary: ItineraryDay[];
  /** Set when a group plan produced this trip */
  groupCode?: string;
  /** Show synthetic traveller profiles for the landing-page example. */
  sampleParty?: true;
  checkoutId?: string;
  bookingReference?: string;
  /** Prompt waiting to be sent when the workspace opens (set by the hero form). */
  pendingPrompt?: string;
  /** Live mode: the agent replied but returned no structured results yet. */
  awaitingStructured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetSummary {
  /** Sum of API-provided prices of the selected options */
  totalZar: number;
  budgetZar?: number;
  remainingZar?: number;
  overBudget: boolean;
  lines: { optionId: string; kind: OptionKind; label: string; amountZar: number }[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Travel-API operations (create_trip … get_checkout)
// ─────────────────────────────────────────────────────────────────────────────

export interface CreateTripInput {
  title?: string;
  preferences?: Partial<TravellerPreferences>;
  groupCode?: string;
}
export type CreateTripResult = { trip: Trip };

export interface LookupLocationsParams {
  query: string;
  limit?: number;
}
export type LookupLocationsResult = { locations: TravelLocation[] };

export interface SearchFlightsParams {
  tripId: string;
  from: string;
  to: string;
  departDate: string;
  returnDate?: string;
  travellers: number;
  directOnly?: boolean;
  departureTime?: DepartureTime;
}
export interface SearchHotelsParams {
  tripId: string;
  destination: string;
  checkIn: string;
  checkOut: string;
  travellers: number;
  minStars?: number;
  breakfastIncluded?: boolean;
}
export interface SearchCarsParams {
  tripId: string;
  pickupLocation: string;
  pickupDate: string;
  dropoffDate: string;
  transmission?: CarTransmission;
}
export type SearchFlightsResult = SearchResult<FlightOption>;
export type SearchHotelsResult = SearchResult<HotelOption>;
export type SearchCarsResult = SearchResult<CarOption>;

export interface GetSearchParams {
  searchId: string;
}
export type GetSearchResult = SearchResult;

export interface RefineResultsParams {
  searchId: string;
  refinements: {
    directOnly?: boolean;
    maxPriceZar?: number;
    sort?: "price" | "duration" | "rating";
    departureTime?: DepartureTime;
    minStars?: number;
    breakfastIncluded?: boolean;
    transmission?: CarTransmission;
  };
}
export type RefineResultsResult = SearchResult;

export interface SelectOptionsParams {
  tripId: string;
  optionIds: string[];
}
export interface SelectOptionsResult {
  selection: SelectedItems;
  budget: BudgetSummary;
}

export interface ClearSelectionParams {
  tripId: string;
  /** If omitted, the whole selection is cleared. */
  kind?: OptionKind;
}
export type ClearSelectionResult = SelectOptionsResult;

export interface GetTripParams {
  tripId: string;
}
export type GetTripResult = { trip: Trip };

export interface CreateCheckoutParams {
  tripId: string;
  /** The traveller explicitly approved the itinerary + total. Required. */
  approved: true;
  returnUrl?: string;
}
export type CheckoutStatus = "pending" | "paid" | "declined" | "expired" | "cancelled";

export interface Checkout {
  id: string;
  tripId: string;
  status: CheckoutStatus;
  /** Where to send the traveller to pay. Returned by the backend — never constructed client-side in live mode. */
  paymentUrl: string;
  /** Present when status === "paid" */
  bookingReference?: string;
  amountZar: number;
  currency: Currency;
  lines: BudgetSummary["lines"];
  createdAt: string;
  expiresAt?: string;
  paidAt?: string;
  statusMessage?: string;
}
export type CreateCheckoutResult = { checkout: Checkout };

export interface GetCheckoutParams {
  tripId: string;
  checkoutId: string;
}
export type GetCheckoutResult = { checkout: Checkout };

/** The full set of travel-API operations, as the frontend models them. */
export interface TravelApi {
  create_trip(input: CreateTripInput): Promise<CreateTripResult>;
  lookup_locations(params: LookupLocationsParams): Promise<LookupLocationsResult>;
  search_flights(params: SearchFlightsParams): Promise<SearchFlightsResult>;
  search_hotels(params: SearchHotelsParams): Promise<SearchHotelsResult>;
  search_cars(params: SearchCarsParams): Promise<SearchCarsResult>;
  get_search(params: GetSearchParams): Promise<GetSearchResult>;
  refine_results(params: RefineResultsParams): Promise<RefineResultsResult>;
  select_options(params: SelectOptionsParams): Promise<SelectOptionsResult>;
  clear_selection(params: ClearSelectionParams): Promise<ClearSelectionResult>;
  get_trip(params: GetTripParams): Promise<GetTripResult>;
  create_checkout(params: CreateCheckoutParams): Promise<CreateCheckoutResult>;
  get_checkout(params: GetCheckoutParams): Promise<GetCheckoutResult>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Iliad chat request / stream (browser ⇄ /api/chat)
// ─────────────────────────────────────────────────────────────────────────────

/** Minimal trip snapshot the browser sends so a stateless server can reason about current state. */
export interface TripSnapshot {
  id: string;
  stage: TripStage;
  preferences: TravellerPreferences;
  flights: SearchResult<FlightOption> | null;
  hotels: SearchResult<HotelOption> | null;
  cars: SearchResult<CarOption> | null;
  selection: SelectedItems;
}

export interface ChatRequest {
  tripId: string;
  /** Present after the first turn. In live mode this is the Wonderful session_id. */
  conversationId?: string;
  message: string;
  /** Live mode: stream position returned by the previous turn (`cursor` chunk). */
  cursor?: string;
  skill?: IliadSkill;
  trip: TripSnapshot;
  /** "Africa/Johannesburg" etc — forwarded to the agent as metadata */
  timezone?: string;
}

export type ChatStreamChunk =
  | { type: "meta"; conversationId: string; mode: WonderfulMode; skill: IliadSkill }
  | { type: "status"; text: string }
  | { type: "cursor"; cursor: string }
  | { type: "text_delta"; messageId: string; text: string }
  | { type: "text_retract"; messageId: string }
  | { type: "text"; messageId: string; text: string; links?: ChatMessageLink[] }
  | { type: "suggestions"; items: string[] }
  | { type: "preferences"; preferences: Partial<TravellerPreferences> }
  | { type: "stage"; stage: TripStage }
  | { type: "options"; kind: OptionKind; result: SearchResult }
  | { type: "itinerary"; days: ItineraryDay[] }
  | { type: "trip_patch"; patch: Partial<Pick<Trip, "title" | "status" | "awaitingStructured">> }
  | { type: "navigate"; href: string; label: string }
  | { type: "awaiting_structured"; message: string }
  | { type: "error"; code: string; message: string; recoverable: boolean; hint?: string }
  | { type: "done" };

/** Result of parsing agent output for structured travel data (see adapter.parseStructuredTravelData). */
export interface StructuredTravelData {
  preferences?: Partial<TravellerPreferences>;
  flights?: SearchResult<FlightOption>;
  hotels?: SearchResult<HotelOption>;
  cars?: SearchResult<CarOption>;
  itinerary?: ItineraryDay[];
  checkout?: Checkout;
  suggestions?: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Adapter interface
// ─────────────────────────────────────────────────────────────────────────────

export interface AdapterStatus {
  mode: WonderfulMode;
  configured: boolean;
  hasApiKey: boolean;
  hasAgentId: boolean;
  apiUrl: string;
  skills: readonly IliadSkill[];
  message: string;
  /** Present in live mode when the config is incomplete */
  missing: string[];
}

/** Extra context the (stateless) server needs for trip operations. */
export interface OperationContext {
  snapshot?: TripSnapshot;
  /** Wonderful session id for this trip (live mode) */
  conversationId?: string;
  cursor?: string;
  /** Mock mode only: simulated payment outcome carried by the client between serverless invocations. */
  mockState?: CheckoutStatus;
}

export interface TravelAgentAdapter {
  readonly mode: WonderfulMode;
  status(): AdapterStatus;
  /** Streams normalised chunks for one user turn. */
  chat(request: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamChunk>;
  createTrip(input: CreateTripInput): Promise<CreateTripResult>;
  lookupLocations(params: LookupLocationsParams): Promise<LookupLocationsResult>;
  selectOptions(params: SelectOptionsParams, ctx: OperationContext): Promise<SelectOptionsResult>;
  clearSelection(params: ClearSelectionParams, ctx: OperationContext): Promise<ClearSelectionResult>;
  getTrip(params: GetTripParams, ctx: OperationContext): Promise<GetTripResult>;
  createCheckout(params: CreateCheckoutParams, ctx: OperationContext): Promise<CreateCheckoutResult>;
  getCheckout(params: GetCheckoutParams, ctx: OperationContext): Promise<GetCheckoutResult>;
}
