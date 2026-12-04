"use client";

import Link from "next/link";
import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Ban, CircleCheck, Clock, Loader2, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isValidBookingReference, safePaymentUrl } from "@/lib/booking";
import { computeBudget } from "@/lib/budget";
import { cityName } from "@/lib/destinations";
import { formatDateRange, formatDateTime, formatZar } from "@/lib/format";
import { ApiError, apiGetCheckout } from "@/lib/state/api";
import { useStoredTrip } from "@/lib/state/use-stored-trip";
import type { Checkout, CheckoutStatus, Trip } from "@/lib/wonderful/types";
import { cn } from "@/lib/utils";

const POLL_MS = 2500;
const STATUSES: CheckoutStatus[] = ["pending", "paid", "declined", "expired", "cancelled"];

export default function CheckoutStatusPage({ params }: { params: Promise<{ id: string; checkoutId: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-xl px-4 py-16"><Skeleton className="h-96 rounded-[2rem]" /></div>}>
      <CheckoutStatusInner params={params} />
    </Suspense>
  );
}

function CheckoutStatusInner({ params }: { params: Promise<{ id: string; checkoutId: string }> }) {
  const { id, checkoutId } = use(params);
  const rawMock = useSearchParams().get("mockState");
  const mockState = STATUSES.includes(rawMock as CheckoutStatus) ? (rawMock as CheckoutStatus) : null;
  const { trip, loading: tripLoading, update } = useStoredTrip(id);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [polls, setPolls] = useState(0);
  const tripRef = useRef<Trip | null>(null);
  tripRef.current = trip;
  const terminal = checkout && checkout.status !== "pending";

  const fetchOnce = useCallback(async () => {
    try {
      const t = tripRef.current;
      const c = await apiGetCheckout(id, checkoutId, { mockState, conversationId: t?.conversationId, cursor: t?.conversationCursor });
      setCheckout(c);
      setError(null);
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : "Couldn't check the payment status.", hint: e instanceof ApiError ? e.hint : undefined });
    } finally {
      setPolls((n) => n + 1);
    }
  }, [id, checkoutId, mockState]);

  // poll while pending (or while we have no answer yet)
  useEffect(() => {
    if (terminal || tripLoading) return;
    void fetchOnce();
    const t = setInterval(fetchOnce, POLL_MS);
    return () => clearInterval(t);
  }, [fetchOnce, terminal, tripLoading]);

  // persist the outcome on the trip
  const bookedRef = checkout?.status === "paid" && isValidBookingReference(checkout.bookingReference) ? checkout.bookingReference : undefined;
  useEffect(() => {
    if (bookedRef && trip && trip.bookingReference !== bookedRef) void update({ bookingReference: bookedRef, status: "booked", checkoutId });
  }, [bookedRef, trip, update, checkoutId]);

  const loading = !checkout && !error;
  const budget = trip ? computeBudget(trip) : null;
  const lines = checkout?.lines?.length ? checkout.lines : (budget?.lines ?? []);
  const payUrl = safePaymentUrl(checkout?.paymentUrl);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-xl flex-col justify-center px-4 py-10">
      <div className="rounded-[2rem] border border-border bg-white p-6 shadow-soft sm:p-9" aria-live="polite">
        {loading && (
          <div className="space-y-4" aria-busy="true" aria-label="Checking payment">
            <Skeleton className="mx-auto size-16 rounded-full" />
            <Skeleton className="mx-auto h-8 w-2/3" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        )}

        {!checkout && error && (
          <StatusShell tone="amber" icon={<TriangleAlert />} title="We couldn't check your payment" body={error.message}>
            {error.hint && <p className="text-sm text-muted-foreground">{error.hint}</p>}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button variant="brand" onClick={() => void fetchOnce()}>
                <RefreshCw /> Try again
              </Button>
              <Button asChild variant="outline">
                <Link href={`/trips/${id}/review`}>Back to review</Link>
              </Button>
            </div>
          </StatusShell>
        )}

        {checkout?.status === "pending" && (
          <StatusShell tone="neutral" icon={<Loader2 className="animate-spin" />} title="Waiting for your payment" body={checkout.statusMessage ?? "We're waiting for the payment provider to confirm."}>
            <p className="text-sm text-muted-foreground">This page updates automatically — you don't need to refresh.</p>
            {error && <p className="mt-2 text-sm text-amber-700">Couldn't reach the server just now — still trying ({error.message}).</p>}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {payUrl && (
                <Button asChild variant="brand">
                  {payUrl.kind === "internal" ? <Link href={payUrl.href}>Open payment page</Link> : <a href={payUrl.href}>Open payment page</a>}
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href={`/trips/${id}`}>Back to my trip</Link>
              </Button>
            </div>
            {checkout.expiresAt && <p className="mt-4 text-xs text-muted-foreground">Payment link valid until {formatDateTime(checkout.expiresAt)}</p>}
          </StatusShell>
        )}

        {checkout?.status === "paid" &&
          (bookedRef ? (
            <StatusShell tone="green" icon={<CircleCheck />} title="You're booked!" body={`Payment of ${formatZar(checkout.amountZar)} received. Pack your bags${trip?.preferences.destination ? ` for ${cityName(trip.preferences.destination)}` : ""}.`}>
              <div className="mt-5 rounded-2xl border border-dashed border-brand-600/50 bg-brand-50/60 px-5 py-4">
                <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Booking reference</p>
                <p className="font-mono text-3xl font-semibold tracking-wider" data-testid="booking-reference">
                  {bookedRef}
                </p>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button asChild variant="brand">
                  <Link href="/trips">View my trips</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={`/trips/${id}`}>Back to itinerary</Link>
                </Button>
              </div>
            </StatusShell>
          ) : (
            <StatusShell tone="amber" icon={<Clock />} title="Payment received — confirming your booking" body="Your payment went through, but we haven't received a valid booking reference yet. We won't show a confirmation until we have one.">
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button variant="brand" onClick={() => void fetchOnce()}>
                  <RefreshCw /> Check again
                </Button>
              </div>
            </StatusShell>
          ))}

        {checkout?.status === "declined" && (
          <StatusShell tone="red" icon={<XCircle />} title="Payment declined" body={checkout.statusMessage ?? "The payment wasn't approved. You haven't been charged."}>
            <RetryActions id={id} label="Try a different payment" />
          </StatusShell>
        )}
        {checkout?.status === "expired" && (
          <StatusShell tone="amber" icon={<Clock />} title="Payment session expired" body={checkout.statusMessage ?? "The payment link timed out. Your trip is still saved — start a new checkout when you're ready."}>
            <RetryActions id={id} label="Start a new checkout" />
          </StatusShell>
        )}
        {checkout?.status === "cancelled" && (
          <StatusShell tone="neutral" icon={<Ban />} title="Payment cancelled" body={checkout.statusMessage ?? "You cancelled the payment. Nothing was charged and your selections are saved."}>
            <RetryActions id={id} label="Back to review" />
          </StatusShell>
        )}

        {/* order summary */}
        {checkout && trip && (
          <div className="mt-8 border-t border-border pt-5 text-sm">
            <p className="mb-2 font-medium">
              {trip.preferences.destination ? cityName(trip.preferences.destination) : trip.title} · {formatDateRange(trip.preferences.startDate, trip.preferences.endDate)}
            </p>
            <ul className="space-y-1.5 text-muted-foreground">
              {lines.map((l) => (
                <li key={l.optionId} className="flex justify-between gap-3">
                  <span>{l.label}</span>
                  <span className="tabular-nums">{formatZar(l.amountZar)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatZar(checkout.amountZar)}</span>
            </p>
          </div>
        )}
        <p className="sr-only">Checks made: {polls}</p>
      </div>
    </main>
  );
}

function RetryActions({ id, label }: { id: string; label: string }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <Button asChild variant="brand">
        <Link href={`/trips/${id}/review`}>{label}</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href={`/trips/${id}`}>Edit my trip</Link>
      </Button>
    </div>
  );
}

const TONES = {
  green: "bg-brand-50 text-brand-700",
  red: "bg-red-50 text-red-600",
  amber: "bg-amber-50 text-amber-600",
  neutral: "bg-muted text-foreground",
} as const;

function StatusShell({ tone, icon, title, body, children }: { tone: keyof typeof TONES; icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center" data-status={title}>
      <span className={cn("mx-auto mb-5 flex size-16 items-center justify-center rounded-full [&_svg]:size-8", TONES[tone])}>{icon}</span>
      <h1 className="font-serif text-3xl leading-tight">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm leading-snug text-muted-foreground">{body}</p>
      {children}
    </motion.div>
  );
}
