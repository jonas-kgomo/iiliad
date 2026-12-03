import type { GroupTrip } from "@/lib/group/types";
import type { ChatMessageLink, TravellerPreferences, Trip } from "@/lib/wonderful/types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  createdAt: string;
  links?: ChatMessageLink[];
  /** "error" messages render with a warning style */
  kind?: "text" | "error";
}

export interface Profile {
  id: string;
  name: string;
  email?: string;
  homeCity?: string;
}

export interface TravelloStore {
  readonly kind: "local" | "supabase";
  getProfile(): Promise<Profile>;
  saveProfile(p: Profile): Promise<Profile>;
  /** Traveller preferences that follow the user across trips/conversations. */
  getDefaultPreferences(): Promise<TravellerPreferences>;
  saveDefaultPreferences(p: TravellerPreferences): Promise<void>;
  listTrips(): Promise<Trip[]>;
  getTrip(id: string): Promise<Trip | null>;
  saveTrip(trip: Trip): Promise<void>;
  deleteTrip(id: string): Promise<void>;
  getMessages(tripId: string): Promise<ChatMessage[]>;
  saveMessages(tripId: string, messages: ChatMessage[]): Promise<void>;
  listSaved(): Promise<string[]>;
  toggleSaved(slug: string): Promise<string[]>;
  listGroups(): Promise<GroupTrip[]>;
  getGroup(code: string): Promise<GroupTrip | null>;
  saveGroup(group: GroupTrip): Promise<void>;
}
