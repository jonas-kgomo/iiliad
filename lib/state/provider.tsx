"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getStore, type Profile, type IliadStore } from "@/lib/store";
import { STORE_EVENT } from "@/lib/store/local";
import { DEFAULT_PREFERENCES, type TravellerPreferences, type Trip } from "@/lib/wonderful/types";
import { uid } from "@/lib/utils";
import { apiCreateTrip, apiStatus, getForceMock, type WonderfulStatus } from "./api";

interface IliadContextValue {
  store: IliadStore;
  ready: boolean;
  profile: Profile | null;
  updateProfile: (p: Partial<Profile>) => Promise<void>;
  defaultPrefs: TravellerPreferences;
  saveDefaultPrefs: (p: TravellerPreferences) => Promise<void>;
  saved: string[];
  toggleSaved: (slug: string) => Promise<void>;
  status: WonderfulStatus | null;
  forceMock: boolean;
  createTrip: (opts?: { title?: string; prompt?: string; preferences?: Partial<TravellerPreferences>; groupCode?: string; sampleParty?: true }) => Promise<Trip>;
}

const Ctx = createContext<IliadContextValue | null>(null);

/** Preferences that follow the traveller across trips. Trip-specific fields (dates) are not carried over. */
export function persistentPrefs(p: TravellerPreferences): TravellerPreferences {
  return { ...p, startDate: undefined, endDate: undefined, tripDays: undefined, destination: undefined };
}

export function IliadProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => getStore(), []);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [defaultPrefs, setDefaultPrefs] = useState<TravellerPreferences>(DEFAULT_PREFERENCES);
  const [saved, setSaved] = useState<string[]>([]);
  const [status, setStatus] = useState<WonderfulStatus | null>(null);
  const [forceMock, setForceMockState] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [p, prefs, s] = await Promise.all([store.getProfile(), store.getDefaultPreferences(), store.listSaved()]);
        if (!alive) return;
        setProfile(p);
        setDefaultPrefs(prefs);
        setSaved(s);
      } catch (e) {
        console.warn("[iliad] store init failed", e);
      } finally {
        if (alive) setReady(true);
      }
    })();
    apiStatus()
      .then((s) => alive && setStatus(s))
      .catch(() => undefined);
    setForceMockState(getForceMock());
    const onForce = () => setForceMockState(getForceMock());
    const onStore = (e: Event) => {
      const key = (e as CustomEvent).detail?.key as string | undefined;
      if (key === "saved") store.listSaved().then((s) => alive && setSaved(s));
      if (key === "prefs") store.getDefaultPreferences().then((p) => alive && setDefaultPrefs(p));
      if (key === "profile") store.getProfile().then((p) => alive && setProfile(p));
    };
    window.addEventListener("iliad:forcemock", onForce);
    window.addEventListener(STORE_EVENT, onStore);
    return () => {
      alive = false;
      window.removeEventListener("iliad:forcemock", onForce);
      window.removeEventListener(STORE_EVENT, onStore);
    };
  }, [store]);

  const updateProfile = useCallback(
    async (p: Partial<Profile>) => {
      const next = { ...(profile ?? { id: uid("user"), name: "Guest traveller" }), ...p } as Profile;
      setProfile(next);
      await store.saveProfile(next);
    },
    [profile, store],
  );

  const saveDefaultPrefs = useCallback(
    async (p: TravellerPreferences) => {
      const next = persistentPrefs(p);
      setDefaultPrefs(next);
      await store.saveDefaultPreferences(next);
    },
    [store],
  );

  const toggleSaved = useCallback(
    async (slug: string) => {
      setSaved((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [slug, ...cur]));
      setSaved(await store.toggleSaved(slug));
    },
    [store],
  );

  const createTrip = useCallback<IliadContextValue["createTrip"]>(
    async (opts = {}) => {
      const preferences: Partial<TravellerPreferences> = { ...defaultPrefs, ...opts.preferences, mandatory: { ...defaultPrefs.mandatory, ...opts.preferences?.mandatory } };
      let trip: Trip;
      try {
        trip = await apiCreateTrip({ title: opts.title, preferences, groupCode: opts.groupCode });
      } catch {
        const now = new Date().toISOString();
        trip = {
          id: uid("trip"),
          title: opts.title ?? "New trip",
          conversationId: uid("conv"),
          status: "draft",
          stage: "discovery",
          preferences: { ...DEFAULT_PREFERENCES, ...preferences } as TravellerPreferences,
          flights: null,
          hotels: null,
          cars: null,
          selection: { optionIds: [] },
          itinerary: [],
          groupCode: opts.groupCode,
          createdAt: now,
          updatedAt: now,
        };
      }
      trip.pendingPrompt = opts.prompt;
      if (opts.sampleParty) trip.sampleParty = true;
      await store.saveTrip(trip);
      return trip;
    },
    [defaultPrefs, store],
  );

  const value = useMemo<IliadContextValue>(
    () => ({ store, ready, profile, updateProfile, defaultPrefs, saveDefaultPrefs, saved, toggleSaved, status, forceMock, createTrip }),
    [store, ready, profile, updateProfile, defaultPrefs, saveDefaultPrefs, saved, toggleSaved, status, forceMock, createTrip],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useIliad() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useIliad must be used inside <IliadProvider>");
  return v;
}
