"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Trip } from "@/lib/wonderful/types";
import { useTravello } from "./provider";

/** Loads a single trip from the active store (localStorage or Supabase). */
export function useStoredTrip(tripId: string) {
  const { store } = useTravello();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<Trip | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    store
      .getTrip(tripId)
      .then((t) => {
        if (!alive) return;
        ref.current = t;
        setTrip(t);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Couldn't load this trip."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [store, tripId]);

  const update = useCallback(
    async (patch: Partial<Trip>) => {
      if (!ref.current) return;
      const next = { ...ref.current, ...patch, updatedAt: new Date().toISOString() };
      ref.current = next;
      setTrip(next);
      await store.saveTrip(next);
    },
    [store],
  );

  return { trip, loading, error, update };
}
