/**
 * localStorage-backed store — used in demo mode (no Supabase credentials).
 * All reads are SSR-safe (return empty values on the server).
 */
import type { GroupTrip } from "@/lib/group/types";
import { DEFAULT_PREFERENCES, type TravellerPreferences, type Trip } from "@/lib/wonderful/types";
import { uid } from "@/lib/utils";
import type { ChatMessage, Profile, IliadStore } from "./types";

// Persisted key prefix predates the rename to Iliad; changing it would orphan trips already saved in browsers.
const P = "travello:v1:";
export const STORE_EVENT = "iliad:store";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(P + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(P + key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { key } }));
  } catch (e) {
    console.warn("[iliad] could not persist to localStorage", e);
  }
}

export class LocalStore implements IliadStore {
  readonly kind = "local" as const;

  async getProfile(): Promise<Profile> {
    const existing = read<Profile | null>("profile", null);
    if (existing) return existing;
    const p: Profile = { id: uid("user"), name: "Guest traveller", homeCity: "JNB" };
    write("profile", p);
    return p;
  }
  async saveProfile(p: Profile) {
    write("profile", p);
    return p;
  }
  async getDefaultPreferences(): Promise<TravellerPreferences> {
    return { ...DEFAULT_PREFERENCES, ...read<Partial<TravellerPreferences>>("prefs", {}), mandatory: { ...read<Partial<TravellerPreferences>>("prefs", {}).mandatory } };
  }
  async saveDefaultPreferences(p: TravellerPreferences) {
    write("prefs", p);
  }
  async listTrips(): Promise<Trip[]> {
    const index = read<string[]>("trips", []);
    return index
      .map((id) => read<Trip | null>(`trip:${id}`, null))
      .filter((t): t is Trip => !!t)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async getTrip(id: string) {
    return read<Trip | null>(`trip:${id}`, null);
  }
  async saveTrip(trip: Trip) {
    const index = read<string[]>("trips", []);
    if (!index.includes(trip.id)) write("trips", [trip.id, ...index]);
    write(`trip:${trip.id}`, trip);
  }
  async deleteTrip(id: string) {
    write("trips", read<string[]>("trips", []).filter((x) => x !== id));
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(P + `trip:${id}`);
      window.localStorage.removeItem(P + `msgs:${id}`);
    }
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { key: "trips" } }));
  }
  async getMessages(tripId: string) {
    return read<ChatMessage[]>(`msgs:${tripId}`, []);
  }
  async saveMessages(tripId: string, messages: ChatMessage[]) {
    write(`msgs:${tripId}`, messages.slice(-200));
  }
  async listSaved() {
    return read<string[]>("saved", []);
  }
  async toggleSaved(slug: string) {
    const cur = read<string[]>("saved", []);
    const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [slug, ...cur];
    write("saved", next);
    return next;
  }
  async listGroups(): Promise<GroupTrip[]> {
    return read<string[]>("groups", [])
      .map((c) => read<GroupTrip | null>(`group:${c}`, null))
      .filter((g): g is GroupTrip => !!g);
  }
  async getGroup(code: string) {
    return read<GroupTrip | null>(`group:${code}`, null);
  }
  async saveGroup(group: GroupTrip) {
    const idx = read<string[]>("groups", []);
    if (!idx.includes(group.code)) write("groups", [group.code, ...idx]);
    write(`group:${group.code}`, group);
  }
}
