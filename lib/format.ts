import { TIMEZONE } from "@/lib/wonderful/types";

const zar = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  maximumFractionDigits: 0,
});

/** "R 15 000" style (en-ZA) */
export function formatZar(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return "—";
  // Intl en-ZA uses a non-breaking space group separator and "R" symbol
  return zar.format(amount).replace(/\u00a0/g, " ");
}

/** ISO date (YYYY-MM-DD) for "now" in Africa/Johannesburg. */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Parse a YYYY-MM-DD date as midday SAST so timezone shifts can never change the calendar day. */
export function dateFromISO(iso: string): Date {
  return new Date(`${iso}T12:00:00+02:00`);
}

export function addDays(iso: string, days: number): string {
  const d = dateFromISO(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return todayISO(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((dateFromISO(b).getTime() - dateFromISO(a).getTime()) / 86_400_000);
}

export function weekdayIndex(iso: string): number {
  // 0 = Sunday … 6 = Saturday, evaluated in SAST
  const wd = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, weekday: "short" }).format(dateFromISO(iso));
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
}

export function formatDate(iso: string | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!iso) return "—";
  const d = iso.length === 10 ? dateFromISO(iso) : new Date(iso);
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    ...opts,
  }).format(d);
}

export function formatDateLong(iso: string | undefined): string {
  return formatDate(iso, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

export function formatDateRange(start?: string, end?: string): string {
  if (!start) return "Dates not set";
  if (!end) return formatDate(start, { year: "numeric" });
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDate(start, sameYear ? {} : { year: "numeric" })} – ${formatDate(end, { year: "numeric" })}`;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function pluralise(n: number, one: string, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return formatDate(iso, { year: "numeric" });
}
