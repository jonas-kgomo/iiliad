"use client";

import Image from "next/image";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Car, Hotel, Loader2, Plane, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import { EmptyState, ErrorState, PageContainer } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { safePaymentUrl } from "@/lib/booking";
import { computeBudget, selectedOptions } from "@/lib/budget";
import { cityName } from "@/lib/destinations";
import { formatDate, formatDateRange, formatDateTime, formatDuration, formatZar, pluralise } from "@/lib/format";
import { ApiError, apiCreateCheckout } from "@/lib/state/api";
import { useStoredTrip } from "@/lib/state/use-stored-trip";
import type { CarOption, FlightOption, HotelOption } from "@/lib/wonderful/types";

function Block({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-border p-5">
      <h2 className="mb-3 flex items-center gap-2 font-serif text-xl">
        <span className="flex size-8 items-center justify-center rounded-full bg-tint text-brand-700 [&_svg]:size-4">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ left, sub, right }: { left: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-border/70">
      <div className="min-w-0">
        <p className="font-medium leading-snug">{left}</p>
        {sub && <p className="text-[13px] text-muted-foreground">{sub}</p>}
      </div>
      {right !== undefined && <p className="shrink-0 font-semibold tabular-nums">{right}</p>}
    </div>
  );
}

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { trip, loading, error, update } = useStoredTrip(id);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; hint?: string } | null>(null);

  const budget = useMemo(() => (trip ? computeBudget(trip) : null), [trip]);
  const sel = useMemo(() => (trip ? selectedOptions(trip) : []), [trip]);

  if (loading)
    return (
      <PageContainer>
        <Skeleton className="mb-8 h-12 w-80" />
        <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-5">
            <Skeleton className="h-40 rounded-3xl" />
            <Skeleton className="h-40 rounded-3xl" />
          </div>
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      </PageContainer>
    );
  if (error) return <PageContainer narrow><ErrorState message={error} onRetry={() => location.reload()} /></PageContainer>;
  if (!trip || !budget)
    return (
      <PageContainer narrow>
        <EmptyState icon={<Plane />} title="Trip not found" description="We couldn't find this trip in this browser." action={{ href: "/trips", label: "My trips" }} />
      </PageContainer>
    );
  if (!sel.length)
    return (
      <PageContainer narrow>
        <EmptyState icon={<ShieldCheck />} title="Nothing to review yet" description="Choose at least one flight, stay or car in the planner, then come back to review and book." action={{ href: `/trips/${trip.id}`, label: "Back to planner" }} />
      </PageContainer>
    );

  const flights = sel.filter((o): o is FlightOption => o.kind === "flight").sort((a) => (a.direction === "outbound" ? -1 : 1));
  const hotel = sel.find((o): o is HotelOption => o.kind === "hotel");
  const car = sel.find((o): o is CarOption => o.kind === "car");
  const p = trip.preferences;
  const missing = [!flights.some((f) => f.direction === "outbound") && "outbound flight", !flights.some((f) => f.direction === "return") && "return flight", !hotel && "stay"].filter(Boolean) as string[];

  async function proceed() {
    if (!trip || !approved || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const checkout = await apiCreateCheckout(trip);
      const dest = safePaymentUrl(checkout.paymentUrl);
      if (!dest) throw new ApiError("The payment provider didn't return a valid payment link.", "bad_payment_url", 502);
      await update({ checkoutId: checkout.id, status: "checkout" });
      if (dest.kind === "internal") router.push(dest.href);
      else window.location.assign(dest.href);
    } catch (e) {
      setBusy(false);
      setFailure({ message: e instanceof Error ? e.message : "Couldn't start checkout.", hint: e instanceof ApiError ? e.hint : undefined });
    }
  }

  return (
    <PageContainer>
      <Link href={`/trips/${trip.id}`} className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to planner
      </Link>
      <header className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-brand-700">Step 1 of 2 · Review</p>
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Review your trip</h1>
        <p className="mt-2 leading-snug text-muted-foreground">
          {p.destination ? cityName(p.destination) : trip.title} · {formatDateRange(p.startDate, p.endDate)} · {pluralise(p.travellers, "traveller")}
        </p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-5">
          <Block icon={<Plane />} title="Flights">
            {flights.length ? (
              flights.map((f) => (
                <Row
                  key={f.id}
                  left={`${f.direction === "outbound" ? "Outbound" : "Return"} · ${cityName(f.from)} → ${cityName(f.to)}`}
                  sub={`${f.airline} ${f.flightNumber} · ${formatDateTime(f.departTime)} · ${formatDuration(f.durationMin)} · ${f.stops === 0 ? "Direct" : `${f.stops} stop`} · ${f.baggage}`}
                  right={formatZar(f.totalPriceZar)}
                />
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No flights selected.</p>
            )}
          </Block>

          <Block icon={<Hotel />} title="Stay">
            {hotel ? (
              <div className="flex gap-4">
                <Image src={hotel.image} alt="" width={96} height={96} className="size-24 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <Row left={hotel.name} sub={`${hotel.stars}★ · ${hotel.area} · ${pluralise(hotel.nights, "night")} · ${formatDate(p.startDate)} – ${formatDate(p.endDate)}${hotel.breakfastIncluded ? " · Breakfast included" : ""}`} right={formatZar(hotel.totalPriceZar)} />
                  <p className="text-xs text-muted-foreground">{formatZar(hotel.pricePerNightZar)} per night · {hotel.freeCancellation ? "Free cancellation" : "Non-refundable"}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No stay selected.</p>
            )}
          </Block>

          <Block icon={<Car />} title="Car">
            {car ? (
              <Row left={`${car.model} · ${car.supplier}`} sub={`${car.transmission} · ${pluralise(car.days, "day")} · Pick-up: ${car.pickupName}${car.unlimitedKm ? " · Unlimited km" : ""}`} right={formatZar(car.totalPriceZar)} />
            ) : (
              <p className="text-sm text-muted-foreground">No car selected.</p>
            )}
          </Block>

          <Block icon={<Users />} title="Passengers">
            <p className="text-sm">
              {pluralise(p.travellers, "traveller")} — passenger names and ID details are collected by the payment provider.
            </p>
          </Block>
        </div>

        {/* summary */}
        <aside className="space-y-4 lg:sticky lg:top-24" aria-label="Price summary">
          <div className="rounded-3xl border border-border p-5 shadow-soft">
            <h2 className="mb-2 font-serif text-xl">Cost breakdown</h2>
            <ul>
              {budget.lines.map((l) => (
                <li key={l.optionId} className="flex items-baseline justify-between gap-3 border-b border-border/70 py-2 text-sm">
                  <span className="text-muted-foreground">{l.label}</span>
                  <span className="font-medium tabular-nums">{formatZar(l.amountZar)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-medium">Total (ZAR)</span>
              <span className="font-serif text-3xl tabular-nums">{formatZar(budget.totalZar)}</span>
            </div>
            {budget.budgetZar !== undefined && (
              <p className={budget.overBudget ? "mt-1 text-sm text-red-700" : "mt-1 text-sm text-muted-foreground"}>
                {budget.overBudget ? `${formatZar(Math.abs(budget.remainingZar ?? 0))} over your ${formatZar(budget.budgetZar)} budget` : `${formatZar(budget.remainingZar)} under your ${formatZar(budget.budgetZar)} budget`}
              </p>
            )}
          </div>

          {missing.length > 0 && (
            <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>You haven't chosen a {missing.join(", ")}. You can still continue with what's selected.</span>
            </p>
          )}
          {budget.overBudget && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>This total is above your budget. You can still book, or go back and pick cheaper options.</span>
            </p>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-4 text-sm leading-snug">
            <Checkbox checked={approved} onCheckedChange={(v) => setApproved(v === true)} className="mt-0.5" aria-describedby="approval-copy" />
            <span id="approval-copy">
              I've reviewed the flights, stay, car, dates, passengers and the total of <b>{formatZar(budget.totalZar)}</b>, and I approve proceeding to payment.
            </span>
          </label>

          {failure && (
            <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
              <p className="font-medium">{failure.message}</p>
              {failure.hint && <p className="mt-0.5">{failure.hint}</p>}
            </div>
          )}

          <Button variant="brand" size="lg" className="w-full" disabled={!approved || busy} onClick={proceed}>
            {busy ? <><Loader2 className="animate-spin" /> Preparing payment…</> : "Confirm and proceed to payment"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Nothing is charged until you complete payment on the next screen.</p>
        </aside>
      </div>
    </PageContainer>
  );
}
