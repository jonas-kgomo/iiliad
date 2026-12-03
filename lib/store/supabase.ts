/**
 * Supabase-backed store (see supabase/migrations/0001_init.sql).
 * Chosen automatically when NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY are set.
 *
 * Auth: uses Supabase anonymous sign-in so demo users get a real `auth.uid()` for RLS without a login form.
 *       Enable "Anonymous sign-ins" in Supabase → Authentication → Providers (or add your own auth UI).
 *
 * NOTE: this implementation could not be exercised against a live Supabase project in the build
 * environment — it compiles and follows the schema, but treat it as unverified until you run it.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GroupTrip, Participant } from "@/lib/group/types";
import { DEFAULT_PREFERENCES, type TravelOption, type TravellerPreferences, type Trip } from "@/lib/wonderful/types";
import { allOptions } from "@/lib/budget";
import type { ChatMessage, Profile, TravelloStore } from "./types";

type Row = Record<string, any>;

export class SupabaseStore implements TravelloStore {
  readonly kind = "supabase" as const;
  private sb: SupabaseClient;
  private uid?: string;

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  }

  private async userId(): Promise<string> {
    if (this.uid) return this.uid;
    const { data } = await this.sb.auth.getUser();
    if (data.user) return (this.uid = data.user.id);
    const res = await this.sb.auth.signInAnonymously();
    if (res.error || !res.data.user) throw new Error(`Supabase sign-in failed: ${res.error?.message ?? "no user"}`);
    return (this.uid = res.data.user.id);
  }

  // ── profile ─────────────────────────────────────────────────────────
  async getProfile(): Promise<Profile> {
    const id = await this.userId();
    const { data } = await this.sb.from("profiles").select("*").eq("id", id).maybeSingle();
    return { id, name: data?.display_name ?? "Traveller", email: data?.email ?? undefined, homeCity: data?.home_city ?? undefined };
  }
  async saveProfile(p: Profile) {
    const id = await this.userId();
    await this.sb.from("profiles").upsert({ id, display_name: p.name, email: p.email, home_city: p.homeCity });
    return { ...p, id };
  }

  // ── default preferences (traveller_preferences with trip_id null; budget in traveller_budgets) ──
  async getDefaultPreferences(): Promise<TravellerPreferences> {
    const id = await this.userId();
    const [{ data: pr }, { data: bu }] = await Promise.all([
      this.sb.from("traveller_preferences").select("*").eq("user_id", id).is("trip_id", null).maybeSingle(),
      this.sb.from("traveller_budgets").select("budget_zar").eq("user_id", id).is("trip_id", null).maybeSingle(),
    ]);
    return { ...DEFAULT_PREFERENCES, ...(pr ? rowToPrefs(pr) : {}), budgetZar: bu ? Number(bu.budget_zar) : undefined };
  }
  async saveDefaultPreferences(p: TravellerPreferences) {
    const id = await this.userId();
    await this.upsertPrefs(id, null, p);
  }

  private async upsertPrefs(userId: string, tripId: string | null, p: TravellerPreferences, extra: Row = {}) {
    const existing = await this.sb
      .from("traveller_preferences")
      .select("id")
      .eq("user_id", userId)
      [tripId ? "eq" : "is"]("trip_id", tripId)
      .maybeSingle();
    const row = { ...prefsToRow(p), user_id: userId, trip_id: tripId, ...extra };
    if (existing.data) await this.sb.from("traveller_preferences").update(row).eq("id", existing.data.id);
    else await this.sb.from("traveller_preferences").insert(row);
    if (p.budgetZar !== undefined) {
      const b = await this.sb.from("traveller_budgets").select("id").eq("user_id", userId)[tripId ? "eq" : "is"]("trip_id", tripId).maybeSingle();
      if (b.data) await this.sb.from("traveller_budgets").update({ budget_zar: p.budgetZar }).eq("id", b.data.id);
      else await this.sb.from("traveller_budgets").insert({ user_id: userId, trip_id: tripId, budget_zar: p.budgetZar });
    }
  }

  // ── trips ───────────────────────────────────────────────────────────
  async listTrips(): Promise<Trip[]> {
    const id = await this.userId();
    const { data } = await this.sb.from("trips").select("snapshot,updated_at").eq("owner_id", id).order("updated_at", { ascending: false });
    return (data ?? []).map((r) => r.snapshot as Trip).filter((t) => t?.id);
  }
  async getTrip(tripId: string): Promise<Trip | null> {
    const { data } = await this.sb.from("trips").select("snapshot").eq("id", tripId).maybeSingle();
    return (data?.snapshot as Trip) ?? null;
  }
  async saveTrip(trip: Trip) {
    const id = await this.userId();
    await this.sb.from("trips").upsert({
      id: trip.id,
      owner_id: id,
      title: trip.title,
      status: trip.status,
      stage: trip.stage,
      destination: trip.preferences.destination ?? null,
      departure_city: trip.preferences.departureCity ?? null,
      start_date: trip.preferences.startDate ?? null,
      end_date: trip.preferences.endDate ?? null,
      travellers: trip.preferences.travellers,
      conversation_id: trip.conversationId ?? null,
      checkout_id: trip.checkoutId ?? null,
      booking_reference: trip.bookingReference ?? null,
      snapshot: trip,
    });
    if (trip.conversationId) {
      await this.sb.from("conversations").upsert({ id: trip.conversationId, trip_id: trip.id, user_id: id, wonderful_session_id: trip.conversationId.startsWith("conv_") ? null : trip.conversationId });
    }
    await this.upsertPrefs(id, trip.id, trip.preferences);
    // normalised option + selection tables
    const options: TravelOption[] = allOptions(trip);
    if (options.length) {
      await this.sb.from("travel_options").upsert(
        options.map((o) => ({
          id: o.id,
          trip_id: trip.id,
          kind: o.kind,
          search_id: (o.kind === "flight" ? trip.flights : o.kind === "hotel" ? trip.hotels : trip.cars)?.searchId ?? null,
          total_price_zar: o.totalPriceZar,
          payload: o,
        })),
      );
    }
    await this.sb.from("selected_items").delete().eq("trip_id", trip.id);
    if (trip.selection.optionIds.length) {
      await this.sb.from("selected_items").insert(trip.selection.optionIds.map((option_id) => ({ trip_id: trip.id, option_id })));
    }
  }
  async deleteTrip(tripId: string) {
    await this.sb.from("trips").delete().eq("id", tripId);
  }

  // ── messages ────────────────────────────────────────────────────────
  async getMessages(tripId: string): Promise<ChatMessage[]> {
    const { data } = await this.sb.from("messages").select("*").eq("trip_id", tripId).order("created_at");
    return (data ?? []).map((m) => ({ id: m.id, role: m.role, text: m.content, createdAt: m.created_at, links: m.links ?? undefined, kind: m.kind }));
  }
  async saveMessages(tripId: string, messages: ChatMessage[]) {
    const id = await this.userId();
    const trip = await this.sb.from("trips").select("conversation_id").eq("id", tripId).maybeSingle();
    const conversationId = trip.data?.conversation_id;
    if (!conversationId || !messages.length) return;
    await this.sb.from("messages").upsert(
      messages.map((m) => ({ id: m.id, conversation_id: conversationId, trip_id: tripId, user_id: id, role: m.role, content: m.text, kind: m.kind ?? "text", links: m.links ?? null, created_at: m.createdAt })),
    );
  }

  // ── saved destinations ──────────────────────────────────────────────
  async listSaved() {
    const id = await this.userId();
    const { data } = await this.sb.from("saved_destinations").select("slug").eq("user_id", id).order("created_at", { ascending: false });
    return (data ?? []).map((r) => r.slug as string);
  }
  async toggleSaved(slug: string) {
    const id = await this.userId();
    const cur = await this.listSaved();
    if (cur.includes(slug)) await this.sb.from("saved_destinations").delete().eq("user_id", id).eq("slug", slug);
    else await this.sb.from("saved_destinations").insert({ user_id: id, slug });
    return this.listSaved();
  }

  // ── groups (shared trips) ───────────────────────────────────────────
  // Maps GroupTrip ⇄ trips(is_shared) + trip_participants + availability + traveller_preferences (+ traveller_budgets for YOU only).
  async listGroups(): Promise<GroupTrip[]> {
    const { data } = await this.sb.from("trips").select("share_code").eq("is_shared", true);
    const groups = await Promise.all((data ?? []).map((r) => this.getGroup(r.share_code)));
    return groups.filter((g): g is GroupTrip => !!g);
  }
  async getGroup(code: string): Promise<GroupTrip | null> {
    const me = await this.userId();
    const { data: trip } = await this.sb.from("trips").select("*").eq("share_code", code).maybeSingle();
    if (!trip) return null;
    const [{ data: parts }, { data: avail }, { data: prefs }, { data: myBudget }] = await Promise.all([
      this.sb.from("trip_participants").select("*").eq("trip_id", trip.id),
      this.sb.from("availability").select("user_id,available_date").eq("trip_id", trip.id),
      this.sb.from("traveller_preferences").select("*").eq("trip_id", trip.id),
      this.sb.from("traveller_budgets").select("budget_zar").eq("trip_id", trip.id).eq("user_id", me).maybeSingle(),
    ]);
    const snap = (trip.snapshot ?? {}) as Partial<GroupTrip>;
    const participants: Participant[] = (parts ?? []).map((p) => {
      const pr = (prefs ?? []).find((x) => x.user_id === p.user_id);
      const base: TravellerPreferences = pr ? { ...DEFAULT_PREFERENCES, ...rowToPrefs(pr) } : DEFAULT_PREFERENCES;
      return {
        id: p.user_id,
        name: p.display_name,
        isYou: p.user_id === me,
        joinedAt: p.joined_at,
        submitted: p.submitted,
        departureCity: base.departureCity ?? "JNB",
        availableDates: (avail ?? []).filter((a) => a.user_id === p.user_id).map((a) => a.available_date as string),
        // other participants' budgets are NOT readable (RLS) — only yours is populated
        budgetZar: p.user_id === me && myBudget ? Number(myBudget.budget_zar) : undefined,
        destinationVotes: pr?.destination_votes ?? [],
        accommodation: { minStars: base.hotelStars, breakfast: base.breakfastIncluded },
        activities: base.interests,
        constraints: { excludedDestinations: pr?.excluded_destinations ?? [], directFlightsOnly: base.directOnly },
      };
    });
    return {
      code,
      name: trip.title,
      ownerId: trip.owner_id,
      createdAt: trip.created_at,
      windowStart: snap.windowStart ?? trip.start_date ?? trip.created_at.slice(0, 10),
      tripDays: snap.tripDays ?? 5,
      destinationOptions: snap.destinationOptions ?? [],
      participants,
      tripId: snap.tripId,
    };
  }
  async saveGroup(group: GroupTrip) {
    const me = await this.userId();
    const isOwner = group.ownerId === me || group.participants.length <= 1;
    const { data: existing } = await this.sb.from("trips").select("id").eq("share_code", group.code).maybeSingle();
    let tripId = existing?.id as string | undefined;
    if (!tripId && isOwner) {
      tripId = `group_${group.code}`;
      await this.sb.from("trips").insert({
        id: tripId,
        owner_id: me,
        title: group.name,
        is_shared: true,
        share_code: group.code,
        snapshot: { windowStart: group.windowStart, tripDays: group.tripDays, destinationOptions: group.destinationOptions, tripId: group.tripId },
      });
      await this.sb.from("trip_participants").upsert({ trip_id: tripId, user_id: me, display_name: group.participants.find((p) => p.isYou)?.name ?? "Organiser", role: "owner" });
    }
    if (!tripId) {
      const you = group.participants.find((p) => p.isYou);
      const { data } = await this.sb.rpc("join_trip", { p_share_code: group.code, p_display_name: you?.name ?? "Traveller" });
      tripId = data as string;
    }
    const you = group.participants.find((p) => p.isYou);
    if (!you || !tripId) return;
    await this.sb.from("trip_participants").update({ display_name: you.name, submitted: you.submitted }).eq("trip_id", tripId).eq("user_id", me);
    await this.sb.from("availability").delete().eq("trip_id", tripId).eq("user_id", me);
    if (you.availableDates.length) {
      await this.sb.from("availability").insert(you.availableDates.map((d) => ({ trip_id: tripId, user_id: me, available_date: d })));
    }
    await this.upsertPrefs(me, tripId, {
      ...DEFAULT_PREFERENCES,
      departureCity: you.departureCity,
      hotelStars: you.accommodation.minStars,
      breakfastIncluded: you.accommodation.breakfast,
      directOnly: you.constraints.directFlightsOnly,
      interests: you.activities as string[],
      budgetZar: you.budgetZar,
    }, { destination_votes: you.destinationVotes, excluded_destinations: you.constraints.excludedDestinations });
    if (isOwner && group.tripId) {
      await this.sb.from("trips").update({ snapshot: { windowStart: group.windowStart, tripDays: group.tripDays, destinationOptions: group.destinationOptions, tripId: group.tripId } }).eq("id", tripId);
    }
  }
}

function rowToPrefs(r: Row): Partial<TravellerPreferences> {
  return {
    departureCity: r.departure_city ?? undefined,
    destination: r.destination ?? undefined,
    startDate: r.start_date ?? undefined,
    endDate: r.end_date ?? undefined,
    flexibleDates: r.flexible_dates,
    travellers: r.travellers,
    departureTime: r.departure_time,
    directOnly: r.direct_only,
    hotelStars: r.hotel_stars,
    breakfastIncluded: r.breakfast_included,
    carTransmission: r.car_transmission,
    wantsCar: r.wants_car,
    interests: r.interests ?? [],
    mandatory: r.mandatory ?? {},
  };
}

function prefsToRow(p: TravellerPreferences): Row {
  return {
    departure_city: p.departureCity ?? null,
    destination: p.destination ?? null,
    start_date: p.startDate ?? null,
    end_date: p.endDate ?? null,
    flexible_dates: p.flexibleDates,
    travellers: p.travellers,
    departure_time: p.departureTime,
    direct_only: p.directOnly,
    hotel_stars: p.hotelStars,
    breakfast_included: p.breakfastIncluded,
    car_transmission: p.carTransmission,
    wants_car: p.wantsCar,
    interests: p.interests,
    mandatory: p.mandatory,
  };
}
