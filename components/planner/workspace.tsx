"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { Compass, MessageCircle, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTripWorkspace } from "@/lib/state/use-trip";
import { ChatPanel } from "./chat-panel";
import { ItineraryPanel } from "./itinerary-panel";

function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="grid h-[calc(100dvh-4rem)] lg:grid-cols-[2fr_3fr]" aria-busy="true" aria-label="Loading your trip">
      <div className="space-y-4 border-r border-border p-6">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-24 w-4/5 rounded-3xl" />
        <Skeleton className="h-16 w-3/5 rounded-3xl" />
      </div>
      <div className="hidden space-y-4 p-6 lg:block">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-56 w-full rounded-3xl" />
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-28 w-full rounded-3xl" />
      </div>
    </div>
  );
}

export function TripWorkspace({ tripId }: { tripId: string }) {
  const ws = useTripWorkspace(tripId);
  const [tab, setTab] = useState<"chat" | "itinerary">("chat");
  const [seenCount, setSeenCount] = useState(0);
  const isDesktop = useIsDesktop();

  const { trip } = ws;
  const resultCount = (trip?.flights?.options.length ?? 0) + (trip?.hotels?.options.length ?? 0) + (trip?.cars?.options.length ?? 0);
  useEffect(() => {
    if (tab === "itinerary") setSeenCount(resultCount);
  }, [tab, resultCount]);

  if (!ws.hydrated) return <WorkspaceSkeleton />;

  if (ws.notFound || !trip) {
    return (
      <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-md flex-col items-center justify-center px-6 text-center">
        <span className="mb-5 flex size-14 items-center justify-center rounded-full bg-tint text-brand-700">
          <Compass className="size-7" />
        </span>
        <h1 className="font-serif text-3xl">We couldn't find that trip</h1>
        <p className="mt-2 leading-snug text-muted-foreground">It may have been deleted, or it was created on another device. Trips are stored in this browser unless Supabase is connected.</p>
        <div className="mt-6 flex gap-2">
          <Button asChild variant="brand">
            <Link href="/trips/new">Plan a new trip</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/trips">My trips</Link>
          </Button>
        </div>
      </div>
    );
  }

  const chat = (
    <ChatPanel
      trip={trip}
      messages={ws.messages}
      suggestions={ws.suggestions}
      busy={ws.busy}
      status={ws.status}
      error={ws.error}
      cta={ws.cta}
      onSend={ws.send}
      onPrefsChange={ws.updatePreferences}
      onRefresh={ws.refreshResults}
      onSwitchToDemo={ws.switchToDemo}
    />
  );
  const itinerary = ws.budget && (
    <ItineraryPanel
      trip={trip}
      budget={ws.budget}
      busy={ws.busy}
      mode={ws.mode}
      onSelect={ws.select}
      onRemove={(id) => {
        const o = [...(trip.flights?.options ?? []), ...(trip.hotels?.options ?? []), ...(trip.cars?.options ?? [])].find((x) => x.id === id);
        if (o) void ws.select(o);
      }}
      onSend={ws.send}
    />
  );

  const unseen = tab === "chat" && resultCount > seenCount;

  if (isDesktop)
    return (
      <div className="grid h-[calc(100dvh-4rem)] grid-cols-[2fr_3fr] overflow-hidden">
        <motion.div initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 22 }} className="min-h-0 border-r border-border">
          {chat}
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 140, damping: 22, delay: 0.08 }} className="min-h-0">
          {itinerary}
        </motion.div>
      </div>
    );

  return (
      <Tabs value={tab} onValueChange={(v) => setTab(v as "chat" | "itinerary")} className="flex h-[calc(100dvh-4rem)] flex-col">
        <div className="border-b border-border bg-white px-4 py-2">
          <TabsList className="w-full">
            <TabsTrigger value="chat">
              <MessageCircle className="size-4" /> Chat
            </TabsTrigger>
            <TabsTrigger value="itinerary">
              <Route className="size-4" /> Itinerary
              {unseen && <span className="size-2 rounded-full bg-brand-600" aria-label="New results" />}
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="chat" className="min-h-0 flex-1">
          {chat}
        </TabsContent>
        <TabsContent value="itinerary" className="min-h-0 flex-1">
          {itinerary}
        </TabsContent>
      </Tabs>
  );
}
