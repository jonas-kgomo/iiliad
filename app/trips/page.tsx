"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Luggage, Plus, Trash2 } from "lucide-react";
import { CardGridSkeleton, EmptyState, ErrorState, PageContainer, PageHeader } from "@/components/layout/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { computeBudget } from "@/lib/budget";
import { cityName, getDestination, IMAGES } from "@/lib/destinations";
import { formatDateRange, formatZar, relativeTime } from "@/lib/format";
import { useTravello } from "@/lib/state/provider";
import type { Trip, TripStatus } from "@/lib/wonderful/types";

const STATUS: Record<TripStatus, { label: string; variant: "default" | "brand" | "solid" | "warn" }> = {
  draft: { label: "Draft", variant: "default" },
  planning: { label: "Planning", variant: "brand" },
  ready_to_book: { label: "Ready to book", variant: "brand" },
  checkout: { label: "Awaiting payment", variant: "warn" },
  booked: { label: "Booked", variant: "solid" },
};

export default function TripsPage() {
  const { store, ready } = useTravello();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    store
      .listTrips()
      .then((t) => setTrips(t.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))))
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load your trips."));
  }, [store]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  async function remove(id: string) {
    if (!confirm("Delete this trip? This can't be undone.")) return;
    await store.deleteTrip(id);
    load();
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Your journeys"
        title="My trips"
        description="Every conversation with Travello lives here as its own trip."
        action={
          <Button asChild variant="brand">
            <Link href="/trips/new">
              <Plus /> New trip
            </Link>
          </Button>
        }
      />
      {error ? (
        <ErrorState title="Couldn't load your trips" message={error} onRetry={load} />
      ) : trips === null ? (
        <CardGridSkeleton />
      ) : trips.length === 0 ? (
        <EmptyState icon={<Luggage />} title="No trips yet" description="Tell Travello where you'd like to go and your first trip will show up here." action={{ href: "/", label: "Plan a trip" }} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trips.map((t) => {
            const dest = getDestination(t.preferences.destination);
            const total = computeBudget(t).totalZar;
            const st = STATUS[t.status] ?? STATUS.draft;
            return (
              <li key={t.id} className="group relative overflow-hidden rounded-3xl border border-border bg-white transition hover:shadow-soft">
                <Link href={`/trips/${t.id}`} className="block" aria-label={`Open ${t.title}`}>
                  <div className="relative h-40 bg-muted">
                    <Image src={dest?.image ?? IMAGES.hero} alt="" fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    <Badge variant={st.variant} className="absolute left-3 top-3 bg-white/95 shadow-sm">
                      {st.label}
                    </Badge>
                  </div>
                  <div className="p-4">
                    <h2 className="truncate font-serif text-xl">{t.title}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {t.preferences.departureCity ? `${cityName(t.preferences.departureCity)} → ` : ""}
                      {t.preferences.destination ? cityName(t.preferences.destination) : "Destination not set"} · {formatDateRange(t.preferences.startDate, t.preferences.endDate)}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Updated {relativeTime(t.updatedAt)}</span>
                      {total > 0 && <span className="font-semibold tabular-nums">{formatZar(total)}</span>}
                    </div>
                    {t.bookingReference && <p className="mt-2 font-mono text-xs text-brand-700">Ref {t.bookingReference}</p>}
                  </div>
                </Link>
                <button type="button" onClick={() => remove(t.id)} aria-label={`Delete ${t.title}`} className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-white/95 text-muted-foreground shadow-sm transition hover:text-red-600 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer">
                  <Trash2 className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
