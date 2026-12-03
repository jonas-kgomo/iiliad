/**
 * A booking reference is only ever shown as a confirmation when the checkout is paid AND the reference
 * looks real. Anything empty, placeholder-like or malformed is rejected.
 */
const PLACEHOLDERS = new Set(["N/A", "NA", "NONE", "NULL", "UNDEFINED", "TBD", "PENDING", "UNKNOWN", "PLACEHOLDER", "XXXXXX", "TRV-XXXXXX"]);

export function isValidBookingReference(ref: unknown): ref is string {
  if (typeof ref !== "string") return false;
  const r = ref.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{4,31}$/.test(r)) return false;
  if (PLACEHOLDERS.has(r)) return false;
  if (/^(.)\1+$/.test(r.replace(/-/g, ""))) return false; // "000000", "AAAAAA"
  return true;
}

/** Only follow payment URLs that are same-site paths or https/http URLs — never javascript:, data: etc. */
export function safePaymentUrl(url: unknown): { kind: "internal" | "external"; href: string } | null {
  if (typeof url !== "string" || !url.trim()) return null;
  const u = url.trim();
  if (u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/\\")) return { kind: "internal", href: u };
  try {
    const parsed = new URL(u);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return { kind: "external", href: parsed.toString() };
  } catch {
    /* fallthrough */
  }
  return null;
}
