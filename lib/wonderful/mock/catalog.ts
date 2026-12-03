/**
 * ──────────────────────────────────────────────────────────────────────────
 *  MOCK DATA — NOT REAL PRICES OR AVAILABILITY.
 *  Deterministic sample catalogue used by MockAdapter so Travello is fully
 *  functional without a Wonderful agent. Hotel / car supplier names are fictional.
 *  Airline names are used generically for realism only; fares are invented.
 * ──────────────────────────────────────────────────────────────────────────
 */
import { addDays, diffDays, weekdayIndex } from "@/lib/format";
import { getDestination, getLocation, IMAGES } from "@/lib/destinations";
import type {
  CarOption,
  FlightOption,
  HotelOption,
  ItineraryDay,
  ItineraryItem,
  SearchResult,
  TravellerPreferences,
} from "@/lib/wonderful/types";

// ── seeded RNG ───────────────────────────────────────────────────────────
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

// ── flights ──────────────────────────────────────────────────────────────
type RouteKey = string;
const routeKey = (a: string, b: string): RouteKey => [a, b].sort().join("-");

const ROUTE_MIN: Record<RouteKey, number> = {
  [routeKey("JNB", "CPT")]: 125,
  [routeKey("JNB", "DUR")]: 75,
  [routeKey("JNB", "MQP")]: 65,
  [routeKey("JNB", "GRJ")]: 105,
  [routeKey("CPT", "DUR")]: 150,
  [routeKey("CPT", "GRJ")]: 60,
  [routeKey("CPT", "MQP")]: 140,
  [routeKey("DUR", "GRJ")]: 125,
  [routeKey("DUR", "MQP")]: 85,
  [routeKey("GRJ", "MQP")]: 150,
};
const ROUTE_BASE_ZAR: Record<RouteKey, number> = {
  [routeKey("JNB", "CPT")]: 1650,
  [routeKey("JNB", "DUR")]: 1150,
  [routeKey("JNB", "MQP")]: 1500,
  [routeKey("JNB", "GRJ")]: 1750,
  [routeKey("CPT", "DUR")]: 2200,
  [routeKey("CPT", "GRJ")]: 1300,
  [routeKey("CPT", "MQP")]: 2100,
  [routeKey("DUR", "GRJ")]: 2000,
  [routeKey("DUR", "MQP")]: 1700,
  [routeKey("GRJ", "MQP")]: 2300,
};

const AIRLINES = [
  { name: "FlySafair", code: "FA", factor: 0.86, bag: "Carry-on only · checked bag +R 280" },
  { name: "LIFT", code: "GE", factor: 0.95, bag: "Carry-on + 1 × 23kg checked bag" },
  { name: "Airlink", code: "4Z", factor: 1.08, bag: "Carry-on + 1 × 23kg checked bag" },
  { name: "South African Airways", code: "SA", factor: 1.16, bag: "Carry-on + 1 × 23kg checked bag" },
];

const DEPART_SLOTS = [
  { h: 6, m: 10 },
  { h: 8, m: 25 },
  { h: 11, m: 5 },
  { h: 13, m: 40 },
  { h: 16, m: 15 },
  { h: 18, m: 30 },
  { h: 20, m: 45 },
];

function isoAt(date: string, h: number, m: number, plusMin = 0): string {
  // SAST is a fixed UTC+2 (no DST)
  const base = new Date(`${date}T00:00:00+02:00`).getTime() + (h * 60 + m + plusMin) * 60_000;
  const d = new Date(base + 2 * 3_600_000);
  return d.toISOString().replace("Z", "").slice(0, 19) + "+02:00";
}

function buildFlightLeg(
  searchId: string,
  direction: "outbound" | "return",
  from: string,
  to: string,
  date: string,
  travellers: number,
): FlightOption[] {
  const key = routeKey(from, to);
  const baseMin = ROUTE_MIN[key] ?? 120;
  const basePrice = ROUTE_BASE_ZAR[key] ?? 1800;
  const r = rng(`${searchId}:${direction}:${from}:${to}:${date}`);
  const wd = weekdayIndex(date);
  const weekendPremium = wd === 5 || wd === 0 ? 1.12 : 1;
  const viaJnb = from !== "JNB" && to !== "JNB" && !(key === routeKey("CPT", "GRJ"));
  const out: FlightOption[] = [];

  DEPART_SLOTS.forEach((slot, i) => {
    const airline = AIRLINES[Math.floor(r() * AIRLINES.length)];
    // Only Airlink serves some small airports in this sample
    const a = to === "MQP" || from === "MQP" ? (i % 2 === 0 ? AIRLINES[2] : AIRLINES[0]) : airline;
    const stops = viaJnb && r() < 0.6 ? 1 : 0;
    const duration = baseMin + (stops ? 55 + Math.floor(r() * 70) : Math.floor(r() * 10));
    const peak = slot.h < 9 || (slot.h >= 16 && slot.h < 20) ? 1.12 : 0.96;
    const stopDiscount = stops ? 0.9 : 1;
    const price = roundTo(basePrice * a.factor * peak * weekendPremium * stopDiscount * (0.9 + r() * 0.28), 10);
    const num = 100 + Math.floor(r() * 880);
    out.push({
      id: `${searchId}_${direction === "outbound" ? "o" : "r"}${i + 1}`,
      kind: "flight",
      direction,
      airline: a.name,
      flightNumber: `${a.code}${num}`,
      from,
      to,
      departTime: isoAt(date, slot.h, slot.m + Math.floor(r() * 4) * 5),
      arriveTime: isoAt(date, slot.h, slot.m, duration),
      durationMin: duration,
      stops,
      stopLocation: stops ? "JNB" : undefined,
      cabin: "Economy",
      baggage: a.bag,
      pricePerPersonZar: price,
      totalPriceZar: price * travellers,
      sample: true,
    });
  });
  return out;
}

export interface FlightSearchInput {
  from: string;
  to: string;
  departDate: string;
  returnDate?: string;
  travellers: number;
  preferences: Pick<TravellerPreferences, "directOnly" | "departureTime" | "mandatory">;
  sort?: "price" | "duration";
  maxPriceZar?: number;
  seed?: string;
}

export function mockSearchFlights(input: FlightSearchInput): SearchResult<FlightOption> {
  const seed = input.seed ?? `${input.from}${input.to}${input.departDate}${input.returnDate ?? ""}`;
  const searchId = `srch_fl_${hash(seed).toString(36)}`;
  let options = [
    ...buildFlightLeg(searchId, "outbound", input.from, input.to, input.departDate, input.travellers),
    ...(input.returnDate
      ? buildFlightLeg(searchId, "return", input.to, input.from, input.returnDate, input.travellers)
      : []),
  ];
  const applied: string[] = [];
  const mand = input.preferences.mandatory;

  if (input.preferences.directOnly) {
    if (mand.directOnly) {
      options = options.filter((o) => o.stops === 0);
      applied.push("Direct flights only");
    } else {
      applied.push("Direct preferred");
    }
  }
  const t = input.preferences.departureTime;
  if (t !== "any") {
    const inWindow = (o: FlightOption) => {
      const h = Number(o.departTime.slice(11, 13));
      return t === "morning" ? h < 12 : t === "afternoon" ? h >= 12 && h < 17 : h >= 17;
    };
    if (mand.departureTime) {
      options = options.filter(inWindow);
      applied.push(`${t[0].toUpperCase()}${t.slice(1)} departures only`);
    } else {
      applied.push(`${t[0].toUpperCase()}${t.slice(1)} departures preferred`);
    }
  }
  if (input.maxPriceZar) {
    options = options.filter((o) => o.pricePerPersonZar <= input.maxPriceZar!);
    applied.push("Cheaper fares");
  }

  const preferDirect = input.preferences.directOnly && !mand.directOnly;
  const preferTime = t !== "any" && !mand.departureTime;
  const timeMatch = (o: FlightOption) => {
    const h = Number(o.departTime.slice(11, 13));
    return t === "morning" ? h < 12 : t === "afternoon" ? h >= 12 && h < 17 : h >= 17;
  };
  options.sort((a, b) => {
    if (a.direction !== b.direction) return a.direction === "outbound" ? -1 : 1;
    if (preferDirect && a.stops !== b.stops) return a.stops - b.stops;
    if (preferTime && timeMatch(a) !== timeMatch(b)) return timeMatch(a) ? -1 : 1;
    if (input.sort === "price") return a.pricePerPersonZar - b.pricePerPersonZar;
    if (input.sort === "duration") return a.durationMin - b.durationMin;
    return a.departTime.localeCompare(b.departTime);
  });
  if (input.sort === "price") applied.push("Cheapest first");

  return { searchId, kind: "flight", options, appliedFilters: applied, createdAt: new Date().toISOString() };
}

// ── hotels ───────────────────────────────────────────────────────────────
type HotelSeed = Omit<HotelOption, "id" | "kind" | "totalPriceZar" | "nights" | "sample" | "destination">;

const HOTELS: Record<string, HotelSeed[]> = {
  CPT: [
    { name: "Atlantic Sands Hotel", area: "Camps Bay", stars: 5, rating: 9.2, reviewCount: 812, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 5200, amenities: ["Pool", "Sea view", "Spa", "Restaurant"], image: IMAGES.capeTown, lat: -33.95, lng: 18.377, blurb: "Beachfront luxury beneath the Twelve Apostles." },
    { name: "Harbour Lights Suites", area: "V&A Waterfront", stars: 4, rating: 8.8, reviewCount: 1240, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 3400, amenities: ["Harbour view", "Gym", "Parking"], image: IMAGES.va, lat: -33.9036, lng: 18.4207, blurb: "Walk to restaurants, the Zeitz MOCAA and the Robben Island ferry." },
    { name: "The Bo-Kaap House", area: "Bo-Kaap", stars: 4, rating: 9.0, reviewCount: 356, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 2300, amenities: ["Rooftop terrace", "Boutique", "Wi-Fi"], image: IMAGES.bokaap, lat: -33.9205, lng: 18.4155, blurb: "Restored Cape Malay townhouse with mountain views." },
    { name: "Long Street Loft", area: "City Bowl", stars: 3, rating: 8.1, reviewCount: 603, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1350, amenities: ["Kitchenette", "Wi-Fi"], image: IMAGES.lionsHead, lat: -33.9249, lng: 18.417, blurb: "Compact design loft in the heart of the city." },
    { name: "Sea Point Promenade Inn", area: "Sea Point", stars: 3, rating: 8.3, reviewCount: 910, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1150, amenities: ["Promenade", "Wi-Fi", "Lift"], image: IMAGES.va, lat: -33.915, lng: 18.384, blurb: "Simple, bright rooms steps from the seafront promenade." },
    { name: "Constantia Vine Retreat", area: "Constantia", stars: 5, rating: 9.4, reviewCount: 274, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 6800, amenities: ["Vineyard", "Pool", "Spa", "Restaurant"], image: IMAGES.tableMountain, lat: -34.0237, lng: 18.419, blurb: "Cottage suites among the vines, 20 minutes from the city." },
  ],
  DUR: [
    { name: "Umhlanga Oceanview Resort", area: "Umhlanga", stars: 5, rating: 9.1, reviewCount: 702, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 4200, amenities: ["Sea view", "Pool", "Spa"], image: IMAGES.durban, lat: -29.726, lng: 31.084, blurb: "Rooms above the Umhlanga promenade and lighthouse." },
    { name: "Golden Mile Beach Hotel", area: "Beachfront", stars: 4, rating: 8.4, reviewCount: 1510, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 2100, amenities: ["Beach access", "Pool", "Restaurant"], image: IMAGES.durbanGolden, lat: -29.8525, lng: 31.039, blurb: "Wake up to the Indian Ocean on the Golden Mile." },
    { name: "Florida Road Guesthouse", area: "Morningside", stars: 3, rating: 8.7, reviewCount: 431, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 1250, amenities: ["Garden", "Wi-Fi", "Bar"], image: IMAGES.stadium, lat: -29.834, lng: 31.012, blurb: "Leafy guesthouse on Durban's restaurant strip." },
    { name: "Moses View Apartments", area: "Stadium Precinct", stars: 3, rating: 8.0, reviewCount: 285, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 950, amenities: ["Kitchen", "Parking"], image: IMAGES.stadium, lat: -29.829, lng: 31.03, blurb: "Self-catering apartments beside the arch." },
    { name: "Ballito Dunes Lodge", area: "Ballito", stars: 4, rating: 9.0, reviewCount: 366, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 2900, amenities: ["Dune walk", "Pool", "Restaurant"], image: IMAGES.durban, lat: -29.539, lng: 31.214, blurb: "Quiet dunes and rock pools on the Dolphin Coast." },
  ],
  JNB: [
    { name: "Sandton Skyline Hotel", area: "Sandton", stars: 5, rating: 9.0, reviewCount: 1830, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 3800, amenities: ["Rooftop pool", "Gym", "Spa"], image: IMAGES.jhb, lat: -26.1076, lng: 28.0567, blurb: "Glass-tower luxury minutes from Sandton City." },
    { name: "Maboneng Warehouse Loft", area: "Maboneng", stars: 4, rating: 8.9, reviewCount: 412, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 1900, amenities: ["Rooftop", "Art gallery", "Wi-Fi"], image: IMAGES.maboneng, lat: -26.2043, lng: 28.0602, blurb: "Industrial-chic loft in the arts precinct." },
    { name: "Rosebank Garden Inn", area: "Rosebank", stars: 4, rating: 8.6, reviewCount: 960, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1700, amenities: ["Garden", "Gautrain nearby", "Pool"], image: IMAGES.jhbSkyline, lat: -26.1457, lng: 28.0436, blurb: "Walk to Rosebank's rooftop market and the Gautrain." },
    { name: "Melville Studio House", area: "Melville", stars: 3, rating: 8.5, reviewCount: 233, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 1050, amenities: ["Courtyard", "Wi-Fi"], image: IMAGES.maboneng, lat: -26.1773, lng: 28.01, blurb: "Cosy studios on the 7th Street bar-and-café strip." },
    { name: "OR Tambo Airport Hotel", area: "Airport", stars: 3, rating: 7.9, reviewCount: 2210, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1400, amenities: ["Airport shuttle", "Restaurant"], image: IMAGES.jhbSkyline, lat: -26.135, lng: 28.23, blurb: "Easy overnight stop before an early flight." },
  ],
  MQP: [
    { name: "Sabie River Safari Lodge", area: "Sabi Sand Reserve", stars: 5, rating: 9.6, reviewCount: 388, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 7500, amenities: ["Game drives", "Plunge pool", "Full board"], image: IMAGES.krugerLion, lat: -24.82, lng: 31.44, blurb: "Private-reserve suites with twice-daily game drives." },
    { name: "Hazyview Bushveld Camp", area: "Hazyview", stars: 4, rating: 8.7, reviewCount: 502, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 2600, amenities: ["Pool", "Bush walks", "Restaurant"], image: IMAGES.krugerElephant, lat: -25.039, lng: 31.129, blurb: "Close to Phabeni Gate with a boma dinner every night." },
    { name: "Skukuza Rest Camp Chalet", area: "Skukuza, Kruger", stars: 3, rating: 8.2, reviewCount: 1180, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1650, amenities: ["Inside the park", "Pool", "Restaurant"], image: IMAGES.krugerElephant2, lat: -24.996, lng: 31.592, blurb: "Self-drive base inside the park gates." },
    { name: "Marloth Park Bush House", area: "Marloth Park", stars: 3, rating: 8.6, reviewCount: 340, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1300, amenities: ["Wildlife on doorstep", "Braai area"], image: IMAGES.krugerLion2, lat: -25.35, lng: 31.87, blurb: "Zebra and kudu wander past your braai." },
    { name: "Leopard Ridge Tented Camp", area: "Lower Sabie", stars: 4, rating: 9.1, reviewCount: 214, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 3900, amenities: ["Luxury tents", "Guided drives", "Boma"], image: IMAGES.krugerLion, lat: -24.9, lng: 31.5, blurb: "Canvas-and-teak tents above a dry riverbed." },
  ],
  GRJ: [
    { name: "Knysna Lagoon Lodge", area: "Knysna", stars: 4, rating: 9.0, reviewCount: 520, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 2700, amenities: ["Lagoon view", "Pool", "Deck"], image: IMAGES.lagoon, lat: -34.036, lng: 23.048, blurb: "Timber suites on the edge of the lagoon." },
    { name: "Wilderness Dunes Retreat", area: "Wilderness", stars: 4, rating: 9.2, reviewCount: 296, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 2400, amenities: ["Beach access", "Spa", "Restaurant"], image: IMAGES.wilderness, lat: -33.993, lng: 22.576, blurb: "Sand-dune cottages on the quietest stretch of coast." },
    { name: "Plett Bay Boutique Hotel", area: "Plettenberg Bay", stars: 5, rating: 9.3, reviewCount: 410, breakfastIncluded: true, freeCancellation: false, pricePerNightZar: 4600, amenities: ["Sea view", "Pool", "Spa", "Restaurant"], image: IMAGES.knysna, lat: -34.0527, lng: 23.3716, blurb: "Whale-watching from the terrace in season." },
    { name: "George Garden Guesthouse", area: "George", stars: 3, rating: 8.3, reviewCount: 244, breakfastIncluded: true, freeCancellation: true, pricePerNightZar: 1150, amenities: ["Garden", "Airport pick-up"], image: IMAGES.bloukrans, lat: -33.963, lng: 22.4617, blurb: "Friendly base, ten minutes from George airport." },
    { name: "Tsitsikamma Forest Cabins", area: "Storms River", stars: 3, rating: 8.8, reviewCount: 189, breakfastIncluded: false, freeCancellation: true, pricePerNightZar: 1450, amenities: ["Forest setting", "Braai", "Hiking trails"], image: IMAGES.canoe, lat: -33.964, lng: 23.889, blurb: "Cabins near the Storms River suspension bridge." },
  ],
};

export interface HotelSearchInput {
  destination: string;
  checkIn: string;
  checkOut: string;
  travellers: number;
  preferences: Pick<TravellerPreferences, "hotelStars" | "breakfastIncluded" | "mandatory">;
  sort?: "price" | "rating";
  maxNightlyZar?: number;
  seed?: string;
}

export function mockSearchHotels(input: HotelSearchInput): SearchResult<HotelOption> {
  const seed = input.seed ?? `${input.destination}${input.checkIn}${input.checkOut}`;
  const searchId = `srch_ht_${hash(seed).toString(36)}`;
  const nights = Math.max(1, diffDays(input.checkIn, input.checkOut));
  const rooms = Math.max(1, Math.ceil(input.travellers / 2));
  const base = HOTELS[input.destination] ?? HOTELS.CPT;
  const r = rng(searchId);
  let options: HotelOption[] = base.map((h, i) => {
    const jitter = 0.95 + r() * 0.12;
    const nightly = roundTo(h.pricePerNightZar * jitter, 10);
    return {
      ...h,
      id: `${searchId}_h${i + 1}`,
      kind: "hotel",
      destination: input.destination,
      pricePerNightZar: nightly,
      nights,
      totalPriceZar: nightly * nights * rooms,
      sample: true,
    };
  });
  const applied: string[] = [];
  const p = input.preferences;
  if (p.hotelStars > 0) {
    if (p.mandatory.hotelStars) {
      options = options.filter((o) => o.stars >= p.hotelStars);
      applied.push(`${p.hotelStars}★ and up`);
    } else applied.push(`${p.hotelStars}★ preferred`);
  }
  if (p.breakfastIncluded) {
    if (p.mandatory.breakfastIncluded) {
      options = options.filter((o) => o.breakfastIncluded);
      applied.push("Breakfast included");
    } else applied.push("Breakfast preferred");
  }
  if (input.maxNightlyZar) {
    options = options.filter((o) => o.pricePerNightZar <= input.maxNightlyZar!);
    applied.push("Cheaper stays");
  }
  const softStars = p.hotelStars > 0 && !p.mandatory.hotelStars;
  const softBreakfast = p.breakfastIncluded && !p.mandatory.breakfastIncluded;
  const score = (o: HotelOption) =>
    (softStars && o.stars >= p.hotelStars ? 2 : 0) + (softBreakfast && o.breakfastIncluded ? 1 : 0);
  options.sort((a, b) => {
    if (score(a) !== score(b)) return score(b) - score(a);
    if (input.sort === "price") return a.totalPriceZar - b.totalPriceZar;
    return b.rating - a.rating;
  });
  if (input.sort === "price") applied.push("Cheapest first");
  return { searchId, kind: "hotel", options, appliedFilters: applied, createdAt: new Date().toISOString() };
}

// ── cars ─────────────────────────────────────────────────────────────────
const CAR_SEEDS: Omit<CarOption, "id" | "kind" | "totalPriceZar" | "days" | "pickupCode" | "pickupName" | "lat" | "lng" | "image" | "sample">[] = [
  { supplier: "Mzansi Motors", model: "Suzuki Swift", category: "Economy", transmission: "manual", seats: 5, bags: 2, pricePerDayZar: 380, unlimitedKm: false },
  { supplier: "Table Bay Wheels", model: "Suzuki Swift Auto", category: "Economy", transmission: "automatic", seats: 5, bags: 2, pricePerDayZar: 470, unlimitedKm: false },
  { supplier: "Karoo Car Hire", model: "VW Polo Vivo", category: "Compact", transmission: "manual", seats: 5, bags: 3, pricePerDayZar: 450, unlimitedKm: true },
  { supplier: "Savanna Rentals", model: "Haval Jolion", category: "SUV", transmission: "automatic", seats: 5, bags: 4, pricePerDayZar: 890, unlimitedKm: true },
  { supplier: "Mzansi Motors", model: "Renault Duster", category: "SUV", transmission: "manual", seats: 5, bags: 4, pricePerDayZar: 740, unlimitedKm: true },
  { supplier: "Table Bay Wheels", model: "BMW 3 Series", category: "Premium", transmission: "automatic", seats: 5, bags: 3, pricePerDayZar: 1480, unlimitedKm: true },
];

export interface CarSearchInput {
  pickupCode: string;
  pickupDate: string;
  dropoffDate: string;
  preferences: Pick<TravellerPreferences, "carTransmission" | "mandatory">;
  sort?: "price";
  maxDailyZar?: number;
  seed?: string;
}

export function mockSearchCars(input: CarSearchInput): SearchResult<CarOption> {
  const seed = input.seed ?? `${input.pickupCode}${input.pickupDate}${input.dropoffDate}`;
  const searchId = `srch_cr_${hash(seed).toString(36)}`;
  const days = Math.max(1, diffDays(input.pickupDate, input.dropoffDate));
  const loc = getLocation(input.pickupCode);
  const dest = getDestination(input.pickupCode);
  const r = rng(searchId);
  let options: CarOption[] = CAR_SEEDS.map((c, i) => {
    const daily = roundTo(c.pricePerDayZar * (0.94 + r() * 0.14), 10);
    return {
      ...c,
      id: `${searchId}_c${i + 1}`,
      kind: "car",
      pricePerDayZar: daily,
      days,
      totalPriceZar: daily * days,
      pickupCode: input.pickupCode,
      pickupName: loc ? `${loc.name} (${loc.code})` : input.pickupCode,
      lat: (loc?.lat ?? -26.14) + (r() - 0.5) * 0.004,
      lng: (loc?.lng ?? 28.24) + (r() - 0.5) * 0.004,
      image: dest?.gallery[i % Math.max(1, dest.gallery.length)] ?? dest?.image ?? IMAGES.hero,
      sample: true,
    };
  });
  const applied: string[] = [];
  const t = input.preferences.carTransmission;
  const soft = t !== "any" && !input.preferences.mandatory.carTransmission;
  if (t !== "any") {
    if (input.preferences.mandatory.carTransmission) {
      options = options.filter((o) => o.transmission === t);
      applied.push(`${t[0].toUpperCase()}${t.slice(1)} only`);
    } else applied.push(`${t[0].toUpperCase()}${t.slice(1)} preferred`);
  }
  if (input.maxDailyZar) {
    options = options.filter((o) => o.pricePerDayZar <= input.maxDailyZar!);
    applied.push("Cheaper cars");
  }
  options.sort((a, b) => {
    if (soft && (a.transmission === t) !== (b.transmission === t)) return a.transmission === t ? -1 : 1;
    return a.pricePerDayZar - b.pricePerDayZar;
  });
  return { searchId, kind: "car", options, appliedFilters: applied, createdAt: new Date().toISOString() };
}

// ── itinerary ────────────────────────────────────────────────────────────
interface Activity {
  title: string;
  description: string;
  placeName: string;
  lat: number;
  lng: number;
  image: string;
  tags: string[];
  time: string;
}

const ACTIVITIES: Record<string, Activity[]> = {
  CPT: [
    { title: "Table Mountain cable car", description: "Ride the rotating cable car to the summit for sweeping views over the Atlantic.", placeName: "Table Mountain", lat: -33.9628, lng: 18.4098, image: IMAGES.tableMountain, tags: ["hiking", "adventure"], time: "09:00" },
    { title: "Bo-Kaap walking tour", description: "Cobbled streets, Cape Malay history and a cooking class.", placeName: "Bo-Kaap", lat: -33.9205, lng: 18.4155, image: IMAGES.bokaap, tags: ["culture", "food & wine"], time: "10:30" },
    { title: "V&A Waterfront lunch & harbour cruise", description: "Seafood on the quay, then a sunset sail with seals.", placeName: "V&A Waterfront", lat: -33.9036, lng: 18.4207, image: IMAGES.va, tags: ["food & wine", "relaxation"], time: "13:00" },
    { title: "Camps Bay beach sundowners", description: "Swim, stroll and sundowners at the Atlantic's most photogenic beach.", placeName: "Camps Bay", lat: -33.95, lng: 18.377, image: IMAGES.capeTown, tags: ["beach", "relaxation", "nightlife"], time: "16:30" },
    { title: "Lion's Head sunrise hike", description: "A 2-hour climb that rewards you with golden-hour views of the city bowl.", placeName: "Lion's Head", lat: -33.9358, lng: 18.389, image: IMAGES.lionsHead, tags: ["hiking", "adventure"], time: "05:45" },
    { title: "Cape Point & Boulders Beach", description: "Windswept cape, then swim beside African penguins.", placeName: "Cape Point", lat: -34.3568, lng: 18.4973, image: IMAGES.hero, tags: ["adventure", "family", "beach"], time: "08:30" },
    { title: "Stellenbosch winelands lunch", description: "Three tastings and a long lunch among the vines.", placeName: "Stellenbosch", lat: -33.9321, lng: 18.8602, image: IMAGES.tableMountain, tags: ["food & wine", "culture"], time: "11:00" },
    { title: "Kirstenbosch Gardens picnic", description: "Treetop walkway and sunset concert season picnics.", placeName: "Kirstenbosch", lat: -33.988, lng: 18.432, image: IMAGES.lionsHead, tags: ["relaxation", "family", "hiking"], time: "10:00" },
  ],
  DUR: [
    { title: "Golden Mile morning walk", description: "Stroll the promenade, hire a bike and watch the surfers at North Beach.", placeName: "Golden Mile", lat: -29.8525, lng: 31.039, image: IMAGES.durbanGolden, tags: ["beach", "relaxation", "family"], time: "07:30" },
    { title: "Moses Mabhida SkyCar", description: "Ride the funicular to the top of the arch for views of the harbour.", placeName: "Moses Mabhida Stadium", lat: -29.829, lng: 31.03, image: IMAGES.stadium, tags: ["adventure", "culture", "family"], time: "10:00" },
    { title: "uShaka Marine World", description: "Aquarium, dolphin show and a beach right alongside.", placeName: "uShaka Marine World", lat: -29.868, lng: 31.045, image: IMAGES.durban, tags: ["family", "beach"], time: "11:00" },
    { title: "Bunny chow lunch on Florida Road", description: "Durban's signature street food, then café-hopping.", placeName: "Florida Road", lat: -29.834, lng: 31.012, image: IMAGES.durbanGolden, tags: ["food & wine", "nightlife", "culture"], time: "13:00" },
    { title: "Umhlanga promenade sunset", description: "Walk to the red-and-white lighthouse and watch the sun go down.", placeName: "Umhlanga Rocks", lat: -29.726, lng: 31.084, image: IMAGES.durban, tags: ["beach", "relaxation"], time: "17:00" },
    { title: "Valley of a Thousand Hills", description: "Zulu cultural village visit and views across the valley.", placeName: "Valley of a Thousand Hills", lat: -29.7, lng: 30.7, image: IMAGES.stadium, tags: ["culture", "hiking"], time: "09:00" },
  ],
  JNB: [
    { title: "Maboneng street-art walk", description: "Murals, galleries and the Sunday Market on Fox Street.", placeName: "Maboneng", lat: -26.2043, lng: 28.0602, image: IMAGES.maboneng, tags: ["culture", "food & wine", "nightlife"], time: "10:00" },
    { title: "Apartheid Museum", description: "A powerful, essential walk through South Africa's recent history.", placeName: "Apartheid Museum", lat: -26.2376, lng: 28.0089, image: IMAGES.jhbSkyline, tags: ["culture"], time: "10:00" },
    { title: "Soweto bicycle tour", description: "Vilakazi Street, Regina Mundi church and shebeen lunch.", placeName: "Soweto", lat: -26.238, lng: 27.906, image: IMAGES.jhb, tags: ["culture", "adventure", "food & wine"], time: "09:00" },
    { title: "Constitution Hill", description: "The Old Fort, Number Four and the Constitutional Court.", placeName: "Constitution Hill", lat: -26.1894, lng: 28.043, image: IMAGES.jhbSkyline, tags: ["culture"], time: "14:00" },
    { title: "Rooftop sundowners in Rosebank", description: "Market browsing then golden hour over the northern suburbs.", placeName: "Rosebank", lat: -26.1457, lng: 28.0436, image: IMAGES.jhb, tags: ["nightlife", "relaxation", "food & wine"], time: "17:00" },
    { title: "Cradle of Humankind", description: "Maropeng visitor centre and the Sterkfontein Caves.", placeName: "Cradle of Humankind", lat: -26.017, lng: 27.797, image: IMAGES.maboneng, tags: ["culture", "family", "adventure"], time: "10:00" },
  ],
  MQP: [
    { title: "Dawn game drive", description: "Leave at first light for lions, leopards and elephants on the move.", placeName: "Skukuza", lat: -24.996, lng: 31.592, image: IMAGES.krugerLion, tags: ["safari"], time: "05:15" },
    { title: "Sunset drive on the Sabie River", description: "Hippos, crocodiles and a bush sundowner.", placeName: "Lower Sabie", lat: -25.118, lng: 31.92, image: IMAGES.krugerElephant, tags: ["safari", "relaxation"], time: "16:00" },
    { title: "Panorama Route: God's Window & Blyde Canyon", description: "A day trip to the Drakensberg escarpment viewpoints.", placeName: "God's Window", lat: -24.875, lng: 30.889, image: IMAGES.krugerElephant2, tags: ["hiking", "adventure"], time: "08:30" },
    { title: "Guided bush walk", description: "Track animals on foot with an armed ranger.", placeName: "Hazyview", lat: -25.039, lng: 31.129, image: IMAGES.krugerLion2, tags: ["safari", "adventure", "hiking"], time: "06:00" },
    { title: "Boma dinner under the stars", description: "Traditional braai, storytelling and a sky full of stars.", placeName: "Marloth Park", lat: -25.35, lng: 31.87, image: IMAGES.krugerElephant, tags: ["relaxation", "food & wine", "family"], time: "19:00" },
  ],
  GRJ: [
    { title: "Knysna Heads viewpoint & oysters", description: "Watch the lagoon meet the ocean, then fresh oysters on Thesen Island.", placeName: "Knysna Heads", lat: -34.082, lng: 23.056, image: IMAGES.knysna, tags: ["food & wine", "relaxation", "beach"], time: "10:00" },
    { title: "Bloukrans Bridge", description: "Walk the arch or take the world's highest commercial bridge bungy.", placeName: "Bloukrans Bridge", lat: -33.964, lng: 23.657, image: IMAGES.bloukrans, tags: ["adventure"], time: "10:30" },
    { title: "Storms River Mouth suspension bridge", description: "Boardwalks, rock pools and the suspension bridge in Tsitsikamma.", placeName: "Tsitsikamma", lat: -34.021, lng: 23.899, image: IMAGES.canoe, tags: ["hiking", "adventure", "family"], time: "09:00" },
    { title: "Wilderness lagoon canoe", description: "Paddle the Touw River lagoon among kingfishers.", placeName: "Wilderness", lat: -33.993, lng: 22.576, image: IMAGES.wilderness, tags: ["relaxation", "beach", "adventure"], time: "09:30" },
    { title: "Robberg Nature Reserve hike", description: "A coastal peninsula with Cape fur seals and wide ocean views.", placeName: "Robberg", lat: -34.107, lng: 23.4, image: IMAGES.knysna, tags: ["hiking", "beach"], time: "09:00" },
    { title: "Knysna forest & food market", description: "Forest walk, then craft beer and Saturday market stalls.", placeName: "Knysna", lat: -34.036, lng: 23.048, image: IMAGES.lagoon, tags: ["food & wine", "culture", "relaxation"], time: "11:00" },
  ],
};

export function buildItinerary(prefs: TravellerPreferences): ItineraryDay[] {
  const dest = prefs.destination ?? "CPT";
  const pool = ACTIVITIES[dest] ?? ACTIVITIES.CPT;
  const start = prefs.startDate;
  const end = prefs.endDate;
  const dayCount = start && end ? Math.max(1, diffDays(start, end) + 1) : 4;
  const interests = prefs.interests;
  const scored = [...pool]
    .map((a) => ({ a, score: a.tags.filter((t) => interests.includes(t)).length }))
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
  const days: ItineraryDay[] = [];
  let cursor = 0;
  const destName = getDestination(dest)?.name ?? dest;
  for (let d = 1; d <= dayCount; d++) {
    const date = start ? addDays(start, d - 1) : undefined;
    const items: ItineraryItem[] = [];
    const count = d === 1 || d === dayCount ? 1 : 2;
    for (let k = 0; k < count; k++) {
      const a = scored[cursor % scored.length];
      cursor++;
      items.push({
        id: `it_${dest}_${d}_${k}`,
        time: d === 1 ? "16:30" : d === dayCount ? "09:00" : k === 0 ? a.time : "15:00",
        title: a.title,
        description: a.description,
        placeName: a.placeName,
        lat: a.lat,
        lng: a.lng,
        image: a.image,
        tags: a.tags,
      });
    }
    days.push({
      day: d,
      date,
      title:
        d === 1 ? `Arrive in ${destName}` : d === dayCount ? "Last morning & departure" : items.map((i) => i.placeName).join(" & "),
      items,
    });
  }
  return days;
}
