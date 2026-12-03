/**
 * ──────────────────────────────────────────────────────────────────────────
 *  MOCK CONCIERGE — scripted state machine (NOT the Wonderful agent).
 *  Parses natural language, asks for missing details with context-aware
 *  suggested replies, "searches" the sample catalogue and refines results.
 *  Everything it returns is sample data. The real agent is used when
 *  WONDERFUL_MODE=live (see lib/wonderful/adapter.ts → LiveAdapter).
 * ──────────────────────────────────────────────────────────────────────────
 */
import { addDays, diffDays, formatDate, formatZar, todayISO, weekdayIndex } from "@/lib/format";
import { cityName, getDestination } from "@/lib/destinations";
import { sleep, uid } from "@/lib/utils";
import type {
  CarOption,
  ChatRequest,
  ChatStreamChunk,
  FlightOption,
  HotelOption,
  OptionKind,
  PreferenceKey,
  SearchResult,
  TravelloSkill,
  TravellerPreferences,
  TripStage,
} from "@/lib/wonderful/types";
import { buildItinerary, mockSearchCars, mockSearchFlights, mockSearchHotels } from "./catalog";
import { parseMessage } from "./parser";

type Missing = "destination" | "departureCity" | "dates";

function missingFields(p: TravellerPreferences): Missing[] {
  const out: Missing[] = [];
  if (!p.destination) out.push("destination");
  if (!p.departureCity) out.push("departureCity");
  if (!p.startDate) out.push("dates");
  return out;
}

function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

function nextFriday(from: string): string {
  let d = from;
  for (let i = 0; i < 8 && weekdayIndex(d) !== 5; i++) d = addDays(d, 1);
  return d;
}

export function skillForStage(stage: TripStage): TravelloSkill {
  if (stage === "discovery") return "traveller_discovery";
  if (stage === "review") return "booking_management";
  return "itinerary_planning";
}

function describePrefs(p: TravellerPreferences): string {
  const bits: string[] = [];
  if (p.startDate && p.endDate) bits.push(`${diffDays(p.startDate, p.endDate) + 1}-day`);
  const dest = p.destination ? cityName(p.destination) : undefined;
  bits.push(dest ? `trip to ${dest}` : "trip");
  if (p.departureCity) bits.push(`from ${cityName(p.departureCity)}`);
  bits.push(`for ${p.travellers} ${p.travellers === 1 ? "traveller" : "travellers"}`);
  if (p.budgetZar) bits.push(`with a ${formatZar(p.budgetZar)} budget`);
  return bits.join(" ");
}

async function* streamText(text: string, links?: { label: string; url: string }[]): AsyncGenerator<ChatStreamChunk> {
  const messageId = uid("msg");
  const words = text.split(/(\s+)/);
  let buf = "";
  let n = 0;
  for (const w of words) {
    buf += w;
    n++;
    if (n % 3 === 0 || /[.!?]\s*$/.test(buf)) {
      yield { type: "text_delta", messageId, text: buf };
      buf = "";
      await sleep(26);
    }
  }
  if (buf) yield { type: "text_delta", messageId, text: buf };
  yield { type: "text", messageId, text, links: links?.map((l) => ({ ...l, style: "default" as const })) };
}

export async function* runMockTurn(req: ChatRequest): AsyncGenerator<ChatStreamChunk> {
  const today = todayISO();
  const trip = req.trip;
  const prev = trip.preferences;
  const missingBefore = missingFields(prev);
  const parsed = parseMessage(req.message, prev, today, missingBefore[0]);

  yield { type: "status", text: "Reading your request…" };
  await sleep(350);

  // ── merge preferences ──────────────────────────────────────────────
  const mandatory = { ...prev.mandatory };
  parsed.mandatory.forEach((k) => (mandatory[k] = true));
  parsed.soft.forEach((k) => {
    if (mandatory[k] === undefined) mandatory[k] = false;
  });
  const next: TravellerPreferences = { ...prev, ...parsed.prefs, mandatory };

  // flexible dates with no start → propose a start three weeks out
  if (parsed.flexible && !next.startDate) {
    next.startDate = nextFriday(addDays(today, 21));
    next.flexibleDates = true;
    const days = parsed.days ?? prev.tripDays ?? 5;
    next.endDate = addDays(next.startDate, days - 1);
  }
  // remember a stated duration until dates are chosen
  if (parsed.days && !next.startDate) next.tripDays = parsed.days;
  // dates given without a length → reuse a duration mentioned earlier
  if (parsed.prefs.startDate && !parsed.days && prev.tripDays && !parsed.prefs.endDate) {
    next.endDate = addDays(parsed.prefs.startDate, prev.tripDays - 1);
  }
  if (next.startDate && !next.endDate) next.endDate = addDays(next.startDate, 4);
  if (next.startDate && next.startDate < today) {
    next.startDate = undefined;
    next.endDate = undefined;
  }
  if (parsed.wantsCars && parsed.prefs.carTransmission) next.wantsCar = true;

  const patch: Partial<TravellerPreferences> = {};
  (Object.keys(next) as (keyof TravellerPreferences)[]).forEach((k) => {
    if (JSON.stringify(next[k]) !== JSON.stringify(prev[k])) (patch as any)[k] = next[k];
  });
  const hasPatch = Object.keys(patch).length > 0;
  if (hasPatch) yield { type: "preferences", preferences: patch };

  const core = (p: TravellerPreferences) =>
    [p.destination, p.departureCity, p.startDate, p.endDate, p.travellers].join("|");
  const coreChanged = core(prev) !== core(next);

  // ── group trip hand-off ────────────────────────────────────────────
  if (parsed.group) {
    yield* streamText(
      "Group trips are best planned together. I'll set up a shared trip where everyone adds their own dates, budget and must-haves — budgets stay private and I'll only tell the group whether everyone's constraints are met.",
    );
    yield { type: "navigate", href: "/group/new", label: "Create a group trip" };
    yield { type: "suggestions", items: ["Create a group trip", "Actually, just plan for me"] };
    yield { type: "done" };
    return;
  }

  // ── discovery: ask for what's missing ──────────────────────────────
  const missing = missingFields(next);
  if (missing.length) {
    yield { type: "stage", stage: "discovery" };
    const ack = parsed.greeting || (!hasPatch && !req.message.trim())
      ? "Hi, I'm Travello — your South Africa travel concierge."
      : hasPatch
        ? `Got it — ${describePrefs(next)}.`
        : "Thanks.";
    let q = "";
    let suggestions: string[] = [];
    const first = missing[0];
    if (first === "destination") {
      q = next.interests.includes("beach")
        ? "Where should we send you? Durban is warm and easy, Cape Town is dramatic, and the Garden Route is wild and green."
        : next.interests.includes("safari")
          ? "Kruger is the classic. Want me to look at flying into Kruger Mpumalanga?"
          : "Where would you like to go?";
      suggestions = next.interests.includes("safari")
        ? ["Kruger National Park", "Garden Route", "Cape Town"]
        : next.interests.includes("beach")
          ? ["Durban", "Cape Town", "Garden Route"]
          : ["Cape Town", "Durban", "Kruger National Park", "Garden Route"];
    } else if (first === "departureCity") {
      q = "Where will you be flying from?";
      suggestions = ["Johannesburg", "Cape Town", "Durban"].filter((c) => cityName(next.destination) !== c);
    } else {
      q = next.tripDays ? `When would you like to leave? I'll plan for ${next.tripDays} days.` : "When would you like to travel, and for how many days?";
      suggestions = ["Next weekend", "Mid-December for 5 days", "In 3 weeks for 7 days", "My dates are flexible"];
    }
    // light-touch hints for optional details, shown once things are mostly known
    if (first === "dates" && !next.budgetZar) q += " If you have a budget in mind, tell me and I'll keep an eye on it.";
    yield* streamText(`${ack} ${q}`.trim());
    yield { type: "suggestions", items: suggestions };
    yield { type: "done" };
    return;
  }

  // ── planning ───────────────────────────────────────────────────────
  const stage = trip.stage;
  const dest = next.destination!;
  const from = next.departureCity!;
  const destName = cityName(dest);
  const nights = Math.max(1, diffDays(next.startDate!, next.endDate!));

  const focus: OptionKind = parsed.wantsHotels
    ? "hotel"
    : parsed.wantsCars
      ? "car"
      : parsed.wantsFlights
        ? "flight"
        : stage === "hotels"
          ? "hotel"
          : stage === "cars"
            ? "car"
            : "flight";

  // booking review
  if (parsed.review || (parsed.advance && stage === "cars" && !parsed.wantsHotels && !parsed.wantsFlights && !parsed.cheaper)) {
    if (trip.selection.optionIds.length === 0) {
      yield* streamText(
        "Before we review, pick at least one option on the right — an outbound and return flight is a good start — and I'll put together the booking summary.",
      );
      yield { type: "suggestions", items: ["Show me flights", "Show me hotels"] };
    } else {
      yield { type: "stage", stage: "review" };
      yield* streamText(
        "Here's your booking summary. You'll see every line item and the total, and nothing is charged until you explicitly approve and continue to payment.",
      );
      yield { type: "navigate", href: `/trips/${trip.id}/review`, label: "Review & book" };
      yield { type: "suggestions", items: ["Change something", "Find cheaper options"] };
    }
    yield { type: "done" };
    return;
  }

  const hotelsExist = !!trip.hotels;
  const carsExist = !!trip.cars;
  const runFlights =
    !trip.flights ||
    coreChanged ||
    parsed.refresh ||
    parsed.refinesFlights ||
    (parsed.cheaper && focus === "flight") ||
    (parsed.wantsFlights && !parsed.advance);
  let runHotels =
    (hotelsExist && (coreChanged || parsed.refresh || parsed.refinesHotels || (parsed.cheaper && focus === "hotel"))) ||
    parsed.wantsHotels ||
    (parsed.advance && stage === "flights" && !hotelsExist);
  let runCars =
    (carsExist && (coreChanged || parsed.refresh || parsed.refinesCars || (parsed.cheaper && focus === "car"))) ||
    parsed.wantsCars ||
    (parsed.advance && stage === "hotels" && !parsed.noCar && !carsExist) ||
    (next.wantsCar && !carsExist && stage !== "flights" && stage !== "discovery");
  if (parsed.noCar) runCars = false;
  // flights already shown and nothing else asked → move forward to hotels
  if (!runFlights && !runHotels && !runCars) {
    if (!hotelsExist) runHotels = true;
    else if (!carsExist && !parsed.noCar) runCars = true;
  }

  const lines: string[] = [];
  const outChunks: ChatStreamChunk[] = [];
  let newStage: TripStage = stage === "discovery" ? "flights" : stage;
  const merged = {
    flights: trip.flights,
    hotels: trip.hotels,
    cars: trip.cars,
  } as { flights: SearchResult<FlightOption> | null; hotels: SearchResult<HotelOption> | null; cars: SearchResult<CarOption> | null };

  if (parsed.noCar) {
    lines.push("No problem, I'll leave the car out.");
    outChunks.push({ type: "preferences", preferences: { wantsCar: false } });
    outChunks.push({ type: "stage", stage: "cars" });
    newStage = "cars";
  }

  if (runFlights) {
    yield { type: "status", text: `Searching flights ${from} → ${dest}…` };
    await sleep(900);
    const baseInput = {
      from,
      to: dest,
      departDate: next.startDate!,
      returnDate: next.endDate!,
      travellers: next.travellers,
      preferences: next,
    };
    const prevSorted = trip.flights?.appliedFilters.includes("Cheapest first") && !coreChanged && !parsed.refinesFlights;
    const sort: "price" | undefined = parsed.cheaper && focus === "flight" ? "price" : prevSorted ? "price" : undefined;
    let maxPriceZar: number | undefined;
    if (parsed.cheaper && focus === "flight") {
      const all = mockSearchFlights({ ...baseInput, sort: "price" });
      maxPriceZar = median(all.options.map((o) => o.pricePerPersonZar));
    }
    const res = mockSearchFlights({ ...baseInput, sort, maxPriceZar });
    merged.flights = res;
    outChunks.push({ type: "options", kind: "flight", result: res });
    const outbound = res.options.filter((o) => o.direction === "outbound");
    const cheapest = [...outbound].sort((a, b) => a.pricePerPersonZar - b.pricePerPersonZar)[0];
    if (!outbound.length) {
      lines.push(
        `I couldn't find flights matching all of your must-haves (${res.appliedFilters.join(", ") || "current filters"}). Try relaxing one of them.`,
      );
    } else {
      const direct = outbound.filter((o) => o.stops === 0).length;
      if (parsed.cheaper && focus === "flight") lines.push(`Here are lower fares — I've kept the cheaper half and sorted by price.`);
      lines.push(
        `I found ${res.options.length} sample flights ${from} → ${dest} for ${formatDate(next.startDate)} – ${formatDate(next.endDate)}. ` +
          `The cheapest outbound is ${formatZar(cheapest.pricePerPersonZar)} per person on ${cheapest.airline}, and ${direct} of ${outbound.length} outbound options are direct.`,
      );
      if (res.appliedFilters.length) lines.push(`Filters applied: ${res.appliedFilters.join(", ")}.`);
    }
    newStage = stage === "hotels" || stage === "cars" ? stage : "flights";
    if (coreChanged || !trip.flights || next.interests.join() !== prev.interests.join()) {
      outChunks.push({ type: "itinerary", days: buildItinerary(next) });
    }
    outChunks.push({ type: "trip_patch", patch: { title: `${destName} · ${diffDays(next.startDate!, next.endDate!) + 1} days`, status: "planning" } });
  }

  if (runHotels) {
    yield { type: "status", text: `Finding stays in ${destName}…` };
    await sleep(800);
    const input = {
      destination: dest,
      checkIn: next.startDate!,
      checkOut: next.endDate!,
      travellers: next.travellers,
      preferences: next,
    };
    const prevSorted = trip.hotels?.appliedFilters.includes("Cheapest first") && !coreChanged && !parsed.refinesHotels;
    const sort: "price" | undefined = parsed.cheaper && focus === "hotel" ? "price" : prevSorted ? "price" : undefined;
    let maxNightlyZar: number | undefined;
    if (parsed.cheaper && focus === "hotel") {
      const all = mockSearchHotels({ ...input, sort: "price" });
      maxNightlyZar = median(all.options.map((o) => o.pricePerNightZar));
    }
    const res = mockSearchHotels({ ...input, sort, maxNightlyZar });
    merged.hotels = res;
    outChunks.push({ type: "options", kind: "hotel", result: res });
    if (!res.options.length) {
      lines.push("No stays match all your must-haves — try lowering the star rating or dropping the breakfast requirement.");
    } else {
      const min = Math.min(...res.options.map((o) => o.pricePerNightZar));
      lines.push(
        `${runFlights ? "I've also shortlisted" : "Here are"} ${res.options.length} sample stays in ${destName} for ${nights} ${nights === 1 ? "night" : "nights"}, from ${formatZar(min)} a night.` +
          (res.appliedFilters.length ? ` Filters: ${res.appliedFilters.join(", ")}.` : ""),
      );
    }
    newStage = "hotels";
  }

  if (runCars) {
    const pickupCode = dest;
    yield { type: "status", text: `Checking rental cars at ${pickupCode}…` };
    await sleep(700);
    const input = { pickupCode, pickupDate: next.startDate!, dropoffDate: next.endDate!, preferences: next };
    const prevSorted = trip.cars?.appliedFilters.includes("Cheapest first");
    let maxDailyZar: number | undefined;
    if (parsed.cheaper && focus === "car") {
      const all = mockSearchCars(input);
      maxDailyZar = median(all.options.map((o) => o.pricePerDayZar));
    }
    const res = mockSearchCars({ ...input, maxDailyZar, sort: prevSorted ? "price" : undefined });
    merged.cars = res;
    outChunks.push({ type: "options", kind: "car", result: res });
    outChunks.push({ type: "preferences", preferences: { wantsCar: true } });
    lines.push(
      res.options.length
        ? `I've lined up ${res.options.length} sample rental cars at ${res.options[0].pickupName}, from ${formatZar(Math.min(...res.options.map((o) => o.pricePerDayZar)))} a day.`
        : "No cars match your must-haves — try relaxing the transmission requirement.",
    );
    newStage = "cars";
  }

  // budget commentary uses sums of the (sample) prices returned above
  const budget = next.budgetZar;
  if (budget) {
    const cheapestFlights = (["outbound", "return"] as const).reduce((sum, dir) => {
      const opts = merged.flights?.options.filter((o) => o.direction === dir) ?? [];
      return sum + (opts.length ? Math.min(...opts.map((o) => o.totalPriceZar)) : 0);
    }, 0);
    const cheapestHotel = merged.hotels?.options.length ? Math.min(...merged.hotels.options.map((o) => o.totalPriceZar)) : 0;
    const cheapestCar = next.wantsCar && merged.cars?.options.length ? Math.min(...merged.cars.options.map((o) => o.totalPriceZar)) : 0;
    const floor = cheapestFlights + cheapestHotel + cheapestCar;
    if (floor > 0) {
      lines.push(
        floor > budget
          ? `Heads-up: the cheapest combination so far comes to ${formatZar(floor)}, which is ${formatZar(floor - budget)} over your ${formatZar(budget)} budget.`
          : `The cheapest combination so far is ${formatZar(floor)}, comfortably inside your ${formatZar(budget)} budget.`,
      );
    }
  }

  // closing call-to-action + suggestions
  let suggestions: string[];
  if (newStage === "flights") {
    lines.push("Pick an outbound and return flight on the right and I'll keep your running total up to date.");
    suggestions = ["Direct flights only", "Find cheaper flights", "Morning departures", "Looks good — show me hotels"];
  } else if (newStage === "hotels") {
    lines.push("Choose a stay you like. Want me to add a rental car after that?");
    suggestions = ["Breakfast included", "4-star and up", "Find cheaper stays", "Add a rental car", "No car — review booking"];
  } else {
    lines.push("Select a car, or tell me what you'd like to change. When you're happy, I'll prepare the booking summary.");
    suggestions = ["Automatic only", "Find cheaper cars", "Review my booking"];
  }
  if (!budget) suggestions.splice(1, 0, "Set budget to R20,000");
  suggestions = suggestions.slice(0, 5);

  yield { type: "stage", stage: newStage };
  yield* streamText(lines.join("\n\n"));
  for (const c of outChunks) {
    yield c;
    await sleep(120);
  }
  yield { type: "stage", stage: newStage };
  yield { type: "suggestions", items: suggestions };
  yield { type: "done" };
}

export function mockDestinationBlurb(code?: string): string {
  return getDestination(code)?.description ?? "";
}

export const _internals = { median };
export type { PreferenceKey };
