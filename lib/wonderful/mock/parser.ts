/**
 * MOCK natural-language parser used by the scripted concierge. Not used in live mode —
 * in live mode the Wonderful agent does the understanding.
 */
import { addDays, dateFromISO, diffDays, todayISO, weekdayIndex } from "@/lib/format";
import type { PreferenceKey, TravellerPreferences } from "@/lib/wonderful/types";

const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, a: 1, a_couple: 2,
};
const numberOf = (s: string): number | undefined => {
  const t = s.toLowerCase().trim();
  if (/^\d+$/.test(t)) return Number(t);
  return NUM_WORDS[t];
};
const NUM = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";

const PLACES: { code: string; re: RegExp }[] = [
  { code: "JNB", re: /\b(johannesburg|joburg|jozi|jhb|o\.?r\.? tambo|sandton)\b/i },
  { code: "CPT", re: /\b(cape town|capetown|cpt|table mountain|camps bay)\b/i },
  { code: "DUR", re: /\b(durban|dbn|umhlanga|ballito)\b/i },
  { code: "MQP", re: /\b(kruger|skukuza|nelspruit|mbombela|mpumalanga|hazyview)\b/i },
  { code: "GRJ", re: /\b(garden route|george|knysna|plettenberg|plett|wilderness|tsitsikamma|mossel bay|gqeberha)\b/i },
];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const INTERESTS: [string, RegExp][] = [
  ["beach", /\b(beach|swim|surf|sun ?bath|coast|seaside|ocean)\b/i],
  ["safari", /\b(safari|wildlife|big five|game drive|animals)\b/i],
  ["food & wine", /\b(food|wine|winelands|foodie|restaurants?|dining|culinary|tasting)\b/i],
  ["culture", /\b(culture|cultural|history|museum|art|heritage|music)\b/i],
  ["hiking", /\b(hik(?:e|ing)|trails?|walks?|mountain)\b/i],
  ["adventure", /\b(adventure|adrenaline|bungy|bungee|zip ?line|dive|diving|kayak)\b/i],
  ["nightlife", /\b(nightlife|bars?|clubs?|party|parties)\b/i],
  ["family", /\b(family|kids|children|child-friendly)\b/i],
  ["relaxation", /\b(relax(?:ing|ation)?|spa|chill|peaceful|romantic|honeymoon|slow)\b/i],
];

export interface ParsedIntent {
  prefs: Partial<TravellerPreferences>;
  /** keys the user phrased as hard requirements */
  mandatory: PreferenceKey[];
  /** keys the user phrased as soft preferences */
  soft: PreferenceKey[];
  flexible?: boolean;
  days?: number;
  wantsHotels: boolean;
  wantsCars: boolean;
  wantsFlights: boolean;
  cheaper: boolean;
  advance: boolean;
  review: boolean;
  group: boolean;
  noCar: boolean;
  greeting: boolean;
  /** the preferences panel asked to re-run searches with edited preferences */
  refresh: boolean;
  mentionedPlaces: string[];
  refinesFlights: boolean;
  refinesHotels: boolean;
  refinesCars: boolean;
}

function nextWeekday(from: string, target: number, strictlyAfter = false): string {
  let d = from;
  let guard = 0;
  while ((weekdayIndex(d) !== target || (strictlyAfter && d === from)) && guard++ < 10) d = addDays(d, 1);
  return d;
}

export function parseDates(text: string, today: string): { start?: string; end?: string; days?: number; flexible?: boolean } {
  const t = text.toLowerCase();
  const out: { start?: string; end?: string; days?: number; flexible?: boolean } = {};

  if (/\b(flexible|anytime|whenever|any time|cheapest dates|dates? (?:are )?flexible|open on dates)\b/.test(t)) out.flexible = true;

  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/g);
  if (iso?.length) {
    out.start = iso[0];
    if (iso[1]) out.end = iso[1];
    return out;
  }

  const monthIdx = (m: string) => MONTHS.indexOf(m.slice(0, 3).toLowerCase());
  const yearFor = (m: number, d: number) => {
    const y = Number(today.slice(0, 4));
    const cand = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return cand >= today ? cand : `${y + 1}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  let m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|until|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`));
  if (m) {
    const mi = monthIdx(m[3]);
    out.start = yearFor(mi, Number(m[1]));
    out.end = addDays(out.start, Number(m[2]) - Number(m[1]));
    return out;
  }
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`)) ?? t.match(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
  if (m) {
    const first = /^\d/.test(m[1]);
    const day = Number(first ? m[1] : m[2]);
    const mon = first ? m[2] : m[1];
    if (day >= 1 && day <= 31) {
      out.start = yearFor(monthIdx(mon), day);
      return out;
    }
  }
  m = t.match(new RegExp(`\\b(early|mid|late|end of)?[\\s-]*${MONTH_RE}\\b`));
  if (m && !/\bmay i\b|\bmay be\b/.test(t) && (m[1] || /\b(in|during|for|around|by)\s+(?:early |mid |late )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(t))) {
    const q = m[1];
    const day = q === "early" ? 5 : q === "mid" ? 14 : q === "late" || q === "end of" ? 22 : 10;
    out.start = yearFor(monthIdx(m[2]), day);
    return out;
  }
  if (/\btomorrow\b/.test(t)) out.start = addDays(today, 1);
  else if (/\bnext weekend\b/.test(t)) {
    out.start = nextWeekday(addDays(nextWeekday(today, 5), 1), 5);
    out.days = out.days ?? 3;
  } else if (/\b(this weekend|the weekend|weekend getaway|long weekend)\b/.test(t)) {
    out.start = nextWeekday(today, 5);
    out.days = 3;
  } else if (/\bnext week\b/.test(t)) out.start = nextWeekday(addDays(today, 1), 1, true);
  else if (/\bnext month\b/.test(t)) out.start = addDays(today, 30);
  else {
    const w = t.match(new RegExp(`\\bin\\s+(?:about\\s+)?${NUM}\\s+(weeks?|days?)\\b`));
    if (w) {
      const n = numberOf(w[1])!;
      out.start = addDays(today, w[2].startsWith("week") ? n * 7 : n);
    }
  }
  return out;
}

function parseBudget(text: string): number | undefined {
  const cleaned = text.replace(/(\d)\s+(\d{3})\b/g, "$1$2");
  const kw = cleaned.match(/(?:under|below|max(?:imum)?|budget(?: of| is)?|up to|around|about|within|less than|no more than|cap(?:ped)? at)\s*(?:r|zar)?\s*(\d[\d,.]*)\s*(k)?/i);
  const rr = cleaned.match(/\br\s?(\d[\d,.]*)\s*(k)?\b/i);
  const m = kw ?? rr;
  if (!m) return undefined;
  let n = Number(m[1].replace(/,/g, "").replace(/\.(?=\d{3}\b)/g, ""));
  if (m[2]) n *= 1000;
  if (!Number.isFinite(n)) return undefined;
  if (n < 500) return undefined;
  return Math.round(n);
}

function parseTravellers(t: string): number | undefined {
  if (/\b(solo|by myself|alone|just me|on my own)\b/.test(t)) return 1;
  const fam = t.match(new RegExp(`\\b(?:family|group|party) of ${NUM}\\b`));
  if (fam) return numberOf(fam[1]);
  const a = t.match(new RegExp(`\\b${NUM}\\s*(?:people|persons?|adults?|travell?ers?|guests?|pax|of us|friends)\\b`));
  if (a) return numberOf(a[1]);
  const f = t.match(new RegExp(`\\bfor\\s+${NUM}\\b(?!\\s*[- ]?(?:days?|nights?|weeks?|hours?|k\\b))`));
  if (f && !/\bfor (?:a|one) (?:day|week)/.test(t)) {
    const n = numberOf(f[1]);
    if (n && n <= 12) return n;
  }
  if (/\b(couple|my (?:partner|wife|husband|girlfriend|boyfriend|fianc)|the two of us|honeymoon)\b/.test(t)) return 2;
  return undefined;
}

export function parseMessage(text: string, current: TravellerPreferences, today = todayISO(), awaiting?: "destination" | "departureCity" | "dates"): ParsedIntent {
  const t = text.toLowerCase();
  const prefs: Partial<TravellerPreferences> = {};
  const mandatory: PreferenceKey[] = [];
  const soft: PreferenceKey[] = [];

  // places
  const hits = PLACES.map((p) => {
    const m = t.match(p.re);
    return m ? { code: p.code, idx: m.index ?? 0 } : null;
  })
    .filter(Boolean)
    .sort((a, b) => a!.idx - b!.idx) as { code: string; idx: number }[];
  const mentionedPlaces = hits.map((h) => h.code);
  const fromIdx = t.search(/\bfrom\b/);
  if (hits.length >= 2) {
    // "from X to Y" or "to Y from X"
    const fromHit = fromIdx >= 0 ? hits.find((h) => h.idx > fromIdx) : undefined;
    if (fromHit) {
      prefs.departureCity = fromHit.code;
      prefs.destination = hits.find((h) => h.code !== fromHit.code)!.code;
    } else {
      prefs.departureCity = hits[0].code;
      prefs.destination = hits[1].code;
    }
  } else if (hits.length === 1) {
    const h = hits[0];
    const before = t.slice(Math.max(0, h.idx - 14), h.idx);
    if (/\bfrom\s+(?:\w+\s+)?$/.test(before) || /\b(?:leaving|depart(?:ing)?|fly(?:ing)? out of|based in|live in)\s+(?:\w+\s+)?$/.test(before)) {
      prefs.departureCity = h.code;
    } else if (/\b(?:to|visit|in|at|towards?|toward|explore|around)\s+(?:\w+\s+)?$/.test(before) || /trip|holiday|getaway|stay/.test(t.slice(h.idx))) {
      prefs.destination = h.code;
    } else if (awaiting === "departureCity") prefs.departureCity = h.code;
    else if (awaiting === "destination") prefs.destination = h.code;
    else if (!current.destination) prefs.destination = h.code;
    else if (!current.departureCity) prefs.departureCity = h.code;
    else prefs.destination = h.code;
  }
  if (!prefs.destination && !current.destination && /\b(safari|big five|game drive)\b/.test(t)) prefs.destination = "MQP";
  if (prefs.destination && prefs.destination === (prefs.departureCity ?? current.departureCity)) {
    // Can't fly JNB→JNB: treat as departure if the user said so
    if (!prefs.departureCity) delete prefs.destination;
  }

  // dates & duration
  const dates = parseDates(text, today);
  let days: number | undefined = dates.days;
  const dm = t.match(new RegExp(`\\b${NUM}[\\s-]*(day|night)s?\\b`));
  if (dm) {
    const n = numberOf(dm[1]);
    if (n) days = dm[2] === "night" ? n + 1 : n;
  } else if (/\b(a|one) week\b|\bweek-?long\b/.test(t)) days = 8;
  else if (/\b(?:a|the|this) weekend\b|weekend getaway/.test(t)) days = 3;
  else if (/\bfortnight\b|two weeks/.test(t)) days = 15;
  if (dates.flexible) {
    prefs.flexibleDates = true;
    soft.push("dates");
  }
  if (dates.start) {
    prefs.startDate = dates.start;
    prefs.flexibleDates = dates.flexible ?? false;
    if (dates.end) prefs.endDate = dates.end;
    mandatory.push("dates");
  }
  const start = prefs.startDate ?? current.startDate;
  if (start && !prefs.endDate && (days || dates.start)) {
    const d = days ?? (current.startDate && current.endDate ? diffDays(current.startDate, current.endDate) + 1 : 5);
    prefs.endDate = addDays(start, d - 1);
  }
  if (dates.end && !days && start) days = diffDays(start, dates.end) + 1;

  // travellers & budget
  const n = parseTravellers(t);
  if (n) {
    prefs.travellers = n;
    mandatory.push("travellers");
  }
  const budget = parseBudget(text);
  if (budget) {
    prefs.budgetZar = budget;
    mandatory.push("budgetZar");
  }

  // interests
  const ints = INTERESTS.filter(([, re]) => re.test(text)).map(([k]) => k);
  if (ints.length) {
    prefs.interests = Array.from(new Set([...current.interests, ...ints]));
    soft.push("interests");
  }

  // flights
  const hardWord = /\b(only|must|need|have to|required|essential|definitely|has to)\b/.test(t);
  if (/\b(direct|non-?stop)\b/.test(t) && !/\bno direct|not direct\b/.test(t)) {
    prefs.directOnly = true;
    (hardWord || /\bonly\b/.test(t) ? mandatory : soft).push("directOnly");
  }
  if (/\b(any flight|connecting flights? (?:is )?(?:fine|ok)|stops? (?:are )?(?:fine|ok))\b/.test(t)) prefs.directOnly = false;
  if (/(morning|afternoon|evening|night|early|late)\b.*\b(flight|depart|fly|leave)|\b(flight|depart|fly|leave)\b.*\b(morning|afternoon|evening|night)/.test(t)) {
    prefs.departureTime = /morning|early/.test(t) ? "morning" : /afternoon/.test(t) ? "afternoon" : "evening";
    (hardWord ? mandatory : soft).push("departureTime");
  }

  // hotels
  const star = t.match(/\b([345])[\s-]*star/) ?? t.match(/\b(three|four|five)[\s-]*star/);
  if (star) {
    const v = numberOf(star[1]) ?? ({ three: 3, four: 4, five: 5 } as Record<string, number>)[star[1]];
    prefs.hotelStars = v;
    (hardWord ? mandatory : soft).push("hotelStars");
  } else if (/\b(luxury|upmarket|high-end|five star)\b/.test(t)) {
    prefs.hotelStars = 4;
    soft.push("hotelStars");
  }
  if (/\bbreakfast\b/.test(t) && !/\bno breakfast|without breakfast\b/.test(t)) {
    prefs.breakfastIncluded = true;
    (hardWord || /\bincluded\b/.test(t) ? mandatory : soft).push("breakfastIncluded");
  }

  // cars
  const noCar = /\b(no car|without a car|skip the car|don'?t need a car|no rental)\b/.test(t);
  const wantsCarWords = /\b(add a car|car rental|rental car|hire a car|rent a car|need a car|want a car|with a car|and a car|car hire|cars?)\b/.test(t) && !noCar;
  if (noCar) prefs.wantsCar = false;
  if (wantsCarWords && /\b(add|need|want|hire|rent|with|and|rental|include|book)\b/.test(t)) prefs.wantsCar = true;
  if (/\bautomatic\b|\bauto\b/.test(t)) {
    prefs.carTransmission = "automatic";
    (hardWord ? mandatory : soft).push("carTransmission");
  } else if (/\bmanual\b|\bstick\b/.test(t)) {
    prefs.carTransmission = "manual";
    (hardWord ? mandatory : soft).push("carTransmission");
  }

  const cheaper = /\b(cheap(?:er|est)?|lower (?:the )?price|less expensive|save (?:some )?money|reduce (?:the )?(?:cost|price)|over budget|too expensive|too much|budget[- ]friendly|more affordable)\b/.test(t);
  const wantsHotels = /\b(hotels?|stays?|accommodation|where to stay|lodges?|places? to stay|sleep)\b/.test(t);
  const wantsFlights = /\b(flights?|fly|airfare|airlines?)\b/.test(t);
  const wantsCars = /\b(cars?|rental|hire|vehicle|transmission)\b/.test(t) && !noCar;
  const advance =
    t.length < 60 &&
    !/\bnext (?:week|weekend|month)\b/.test(t) &&
    /\b(looks? good|sounds? good|perfect|continue|next|proceed|go ahead|that works|great|yes|yep|sure|ok(?:ay)?|let'?s do it|show me (?:the )?(?:next|more))\b/.test(t);
  const review = /\b(review|book (?:it|this|now)|checkout|check out|pay|ready to book|confirm|finali[sz]e)\b/.test(t);
  const group = /\b(group trip|shared trip|invite (?:my )?friends|plan a group|split the cost)\b/.test(t);
  const greeting = /^\s*(hi|hello|hey|howzit|molo|sawubona|hi there|good (?:morning|afternoon|evening))\b[\s!.,]*$/i.test(text);

  return {
    prefs,
    mandatory,
    soft,
    flexible: dates.flexible,
    days,
    wantsHotels,
    wantsCars,
    wantsFlights,
    cheaper,
    advance,
    review,
    group,
    noCar,
    greeting,
    refresh: /\b(refresh|re-?run|update)\b.*\b(options|results|search|preferences)\b/.test(t),
    mentionedPlaces,
    refinesFlights: !!(prefs.directOnly !== undefined || prefs.departureTime),
    refinesHotels: !!(prefs.hotelStars || prefs.breakfastIncluded),
    refinesCars: !!prefs.carTransmission,
  };
}

/** Exposed for tests / UI helpers */
export function dateOnly(iso: string) {
  return dateFromISO(iso);
}
