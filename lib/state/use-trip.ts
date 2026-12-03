"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { computeBudget, toggleSelection } from "@/lib/budget";
import type { ChatMessage } from "@/lib/store";
import { uid } from "@/lib/utils";
import {
  TIMEZONE,
  type BudgetSummary,
  type ChatStreamChunk,
  type OptionKind,
  type TravelOption,
  type TravellerPreferences,
  type Trip,
} from "@/lib/wonderful/types";
import { ApiError, apiClearSelection, apiSelectOptions, setForceMock, snapshotOf, streamChat } from "./api";
import { useTravello } from "./provider";

export interface WorkspaceError {
  code: string;
  message: string;
  hint?: string;
  recoverable: boolean;
}

interface State {
  hydrated: boolean;
  notFound: boolean;
  trip: Trip | null;
  messages: ChatMessage[];
  suggestions: string[];
  busy: boolean;
  status?: string;
  error?: WorkspaceError;
  cta?: { href: string; label: string };
  mode?: "mock" | "live";
}

type Action =
  | { type: "hydrate"; trip: Trip | null; messages: ChatMessage[] }
  | { type: "user_message"; message: ChatMessage }
  | { type: "busy"; busy: boolean }
  | { type: "trip"; update: (t: Trip) => Trip }
  | { type: "chunk"; chunk: ChatStreamChunk }
  | { type: "error"; error: WorkspaceError }
  | { type: "clear_error" }
  | { type: "set_suggestions"; items: string[] };

const initial: State = { hydrated: false, notFound: false, trip: null, messages: [], suggestions: [], busy: false };

function mergePrefs(a: TravellerPreferences, patch: Partial<TravellerPreferences>): TravellerPreferences {
  return { ...a, ...patch, mandatory: { ...a.mandatory, ...(patch.mandatory ?? {}) } };
}

function upsertAssistant(messages: ChatMessage[], id: string, text: string, mode: "append" | "replace", links?: ChatMessage["links"]): ChatMessage[] {
  const idx = messages.findIndex((m) => m.id === id);
  if (idx === -1) return [...messages, { id, role: "assistant", text, createdAt: new Date().toISOString(), links }];
  const next = [...messages];
  next[idx] = { ...next[idx], text: mode === "append" ? next[idx].text + text : text, links: links ?? next[idx].links };
  return next;
}

function pruneSelection(trip: Trip): Trip {
  const ids = new Set<string>([...(trip.flights?.options ?? []), ...(trip.hotels?.options ?? []), ...(trip.cars?.options ?? [])].map((o) => o.id));
  const optionIds = trip.selection.optionIds.filter((id) => ids.has(id));
  return optionIds.length === trip.selection.optionIds.length ? trip : { ...trip, selection: { optionIds } };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return { ...state, hydrated: true, notFound: !action.trip, trip: action.trip, messages: action.messages };
    case "user_message":
      return { ...state, messages: [...state.messages, action.message], suggestions: [], cta: undefined, error: undefined };
    case "busy":
      return { ...state, busy: action.busy, status: action.busy ? state.status : undefined };
    case "trip":
      return state.trip ? { ...state, trip: action.update(state.trip) } : state;
    case "set_suggestions":
      return { ...state, suggestions: action.items };
    case "error":
      return {
        ...state,
        error: action.error,
        messages: [
          ...state.messages,
          { id: uid("err"), role: "assistant", kind: "error", text: action.error.message, createdAt: new Date().toISOString() },
        ],
      };
    case "clear_error":
      return { ...state, error: undefined };
    case "chunk": {
      const c = action.chunk;
      if (!state.trip) return state;
      const t = state.trip;
      switch (c.type) {
        case "meta":
          return { ...state, mode: c.mode, trip: { ...t, conversationId: c.conversationId } };
        case "cursor":
          return { ...state, trip: { ...t, conversationCursor: c.cursor } };
        case "status":
          return { ...state, status: c.text };
        case "text_delta":
          return { ...state, status: undefined, messages: upsertAssistant(state.messages, c.messageId, c.text, "append") };
        case "text_retract":
          return { ...state, messages: state.messages.filter((m) => m.id !== c.messageId) };
        case "text":
          if (!c.text.trim() && !c.links?.length) return { ...state, messages: state.messages.filter((m) => m.id !== c.messageId) };
          return { ...state, status: undefined, messages: upsertAssistant(state.messages, c.messageId, c.text, "replace", c.links) };
        case "suggestions":
          return { ...state, suggestions: c.items };
        case "preferences":
          return { ...state, trip: { ...t, preferences: mergePrefs(t.preferences, c.preferences) } };
        case "stage":
          return { ...state, trip: { ...t, stage: c.stage } };
        case "options": {
          const key = c.kind === "flight" ? "flights" : c.kind === "hotel" ? "hotels" : "cars";
          return { ...state, trip: pruneSelection({ ...t, [key]: c.result, awaitingStructured: false } as Trip) };
        }
        case "itinerary":
          return { ...state, trip: { ...t, itinerary: c.days } };
        case "trip_patch":
          return { ...state, trip: { ...t, ...c.patch } };
        case "navigate":
          return { ...state, cta: { href: c.href, label: c.label } };
        case "awaiting_structured":
          return { ...state, trip: { ...t, awaitingStructured: true } };
        case "error":
          return {
            ...state,
            error: { code: c.code, message: c.message, hint: c.hint, recoverable: c.recoverable },
            messages: [...state.messages, { id: uid("err"), role: "assistant", kind: "error", text: c.message, createdAt: new Date().toISOString() }],
          };
        case "done":
          return state;
      }
      return state;
    }
  }
}

export function useTripWorkspace(tripId: string) {
  const { store, saveDefaultPrefs, defaultPrefs } = useTravello();
  const [state, dispatch] = useReducer(reducer, initial);
  const tripRef = useRef<Trip | null>(null);
  const busyRef = useRef(false);
  const bootedRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  tripRef.current = state.trip;
  const saveDefaultsRef = useRef(saveDefaultPrefs);
  saveDefaultsRef.current = saveDefaultPrefs;

  // ── load ────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    (async () => {
      const [trip, messages] = await Promise.all([store.getTrip(tripId), store.getMessages(tripId)]);
      if (alive) dispatch({ type: "hydrate", trip, messages });
    })();
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, [store, tripId]);

  // ── persist (debounced) ─────────────────────────────────────────────
  useEffect(() => {
    if (!state.trip) return;
    const t = setTimeout(() => {
      const trip = { ...state.trip!, updatedAt: new Date().toISOString() };
      store.saveTrip(trip).catch((e) => console.warn("[travello] saveTrip failed", e));
      store.saveMessages(trip.id, state.messages).catch((e) => console.warn("[travello] saveMessages failed", e));
    }, state.busy ? 1200 : 350);
    return () => clearTimeout(t);
  }, [state.trip, state.messages, state.busy, store]);

  // ── send a user turn ────────────────────────────────────────────────
  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      const trip = tripRef.current;
      if (!message || !trip || busyRef.current) return;
      busyRef.current = true;
      dispatch({ type: "user_message", message: { id: uid("msg"), role: "user", text: message, createdAt: new Date().toISOString() } });
      dispatch({ type: "busy", busy: true });
      dispatch({ type: "trip", update: (t) => ({ ...t, awaitingStructured: false }) });
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        for await (const chunk of streamChat(
          {
            tripId: trip.id,
            conversationId: trip.conversationId,
            cursor: trip.conversationCursor,
            message,
            trip: snapshotOf(trip),
            timezone: TIMEZONE,
          },
          ctrl.signal,
        )) {
          dispatch({ type: "chunk", chunk });
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          const err = e instanceof ApiError ? e : null;
          dispatch({
            type: "error",
            error: { code: err?.code ?? "network", message: err?.message ?? "Couldn't reach Travello. Check your connection and try again.", hint: err?.hint, recoverable: true },
          });
        }
      } finally {
        busyRef.current = false;
        dispatch({ type: "busy", busy: false });
        // preferences the concierge picked up from chat follow the traveller too
        setTimeout(() => {
          if (tripRef.current) void saveDefaultsRef.current(tripRef.current.preferences);
        }, 0);
      }
    },
    [],
  );

  // auto-send the prompt handed over by the homepage (once per trip)
  useEffect(() => {
    if (!state.hydrated || !state.trip?.pendingPrompt || bootedRef.current === state.trip.id) return;
    bootedRef.current = state.trip.id;
    const prompt = state.trip.pendingPrompt;
    dispatch({ type: "trip", update: (t) => ({ ...t, pendingPrompt: undefined }) });
    void send(prompt);
  }, [state.hydrated, state.trip, send]);

  // greet when a brand-new empty trip is opened without a prompt
  useEffect(() => {
    if (!state.hydrated || !state.trip || state.trip.pendingPrompt || state.messages.length > 0 || bootedRef.current === state.trip.id) return;
    bootedRef.current = state.trip.id;
    void send("Hi");
  }, [state.hydrated, state.trip, state.messages.length, send]);

  // ── selection ───────────────────────────────────────────────────────
  const select = useCallback(async (option: TravelOption) => {
    const trip = tripRef.current;
    if (!trip) return;
    const prev = trip.selection;
    const optionIds = toggleSelection(trip, option);
    dispatch({ type: "trip", update: (t) => ({ ...t, selection: { optionIds } }) });
    try {
      const res = await apiSelectOptions({ ...trip, selection: { optionIds } }, optionIds);
      dispatch({ type: "trip", update: (t) => ({ ...t, selection: res.selection }) });
    } catch (e) {
      dispatch({ type: "trip", update: (t) => ({ ...t, selection: prev }) });
      dispatch({ type: "error", error: { code: "select_failed", message: e instanceof Error ? e.message : "Couldn't update your selection.", recoverable: true } });
    }
  }, []);

  const clearSelection = useCallback(async (kind?: OptionKind) => {
    const trip = tripRef.current;
    if (!trip) return;
    const prev = trip.selection;
    const kinds = new Map<string, string>();
    [...(trip.flights?.options ?? []), ...(trip.hotels?.options ?? []), ...(trip.cars?.options ?? [])].forEach((o) => kinds.set(o.id, o.kind));
    const optionIds = kind ? prev.optionIds.filter((id) => kinds.get(id) !== kind) : [];
    dispatch({ type: "trip", update: (t) => ({ ...t, selection: { optionIds } }) });
    try {
      const res = await apiClearSelection(trip, kind);
      dispatch({ type: "trip", update: (t) => ({ ...t, selection: res.selection }) });
    } catch {
      dispatch({ type: "trip", update: (t) => ({ ...t, selection: prev }) });
    }
  }, []);

  // ── preferences ─────────────────────────────────────────────────────
  const updatePreferences = useCallback(
    (patch: Partial<TravellerPreferences>) => {
      const trip = tripRef.current;
      if (!trip) return;
      const next = mergePrefs(trip.preferences, patch);
      dispatch({ type: "trip", update: (t) => ({ ...t, preferences: next }) });
      void saveDefaultPrefs(next);
    },
    [saveDefaultPrefs],
  );

  const refreshResults = useCallback(() => send("Refresh my options with my updated preferences."), [send]);

  const switchToDemo = useCallback(() => {
    setForceMock(true);
    dispatch({ type: "clear_error" });
  }, []);

  const budget: BudgetSummary | null = useMemo(() => (state.trip ? computeBudget(state.trip) : null), [state.trip]);

  return {
    ...state,
    budget,
    defaultPrefs,
    send,
    select,
    clearSelection,
    updatePreferences,
    refreshResults,
    switchToDemo,
    stop: () => abortRef.current?.abort(),
  };
}
