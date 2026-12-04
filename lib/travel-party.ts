const NUMBER_WORDS = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
];

export const NUMBER_PATTERN = `(\\d+|${NUMBER_WORDS.slice(1).join("|")})`;

export function numberOf(value: string): number | undefined {
  const text = value.toLowerCase().trim();
  if (/^\d+$/.test(text)) return Number(text);
  if (text === "a") return 1;
  if (text === "a_couple") return 2;
  const index = NUMBER_WORDS.indexOf(text);
  return index > 0 ? index : undefined;
}

/** Recognises explicit party sizes without mistaking trip durations for headcounts. */
export function explicitPartySize(text: string): number | undefined {
  const t = text.toLowerCase();
  if (/\b(solo|by myself|alone|just me|on my own)\b/.test(t)) return 1;
  const group = t.match(new RegExp(`\\b(?:family|group|party) of ${NUMBER_PATTERN}\\b`));
  if (group) return numberOf(group[1]);
  const people = t.match(new RegExp(`\\b${NUMBER_PATTERN}\\s*(?:people|persons?|adults?|travell?ers?|guests?|pax|of us|friends)\\b`));
  return people ? numberOf(people[1]) : undefined;
}

function isSampleSize(size: number | undefined): size is number {
  return size !== undefined && Number.isInteger(size) && size >= 1 && size <= 12;
}

export function samplePartySize(text: string): number | undefined {
  const size = explicitPartySize(text);
  return isSampleSize(size) ? size : undefined;
}

const SAMPLE_NAMES = ["You", "Naledi", "Thabo", "Mia", "Aisha", "Luca", "Lerato", "Sam", "Sofia", "Sipho", "Jade", "Theo"];

export function sampleTravellerNames(size: number): string[] {
  if (!isSampleSize(size)) return [];
  return SAMPLE_NAMES.slice(0, size);
}
