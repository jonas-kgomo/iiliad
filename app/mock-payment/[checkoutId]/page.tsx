"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, Clock, CreditCard, FlaskConical, Hourglass, XCircle, Ban } from "lucide-react";
import { ErrorState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatZar } from "@/lib/format";
import { apiGetCheckout } from "@/lib/state/api";
import { useIliad } from "@/lib/state/provider";
import type { Checkout, CheckoutStatus } from "@/lib/wonderful/types";

const OUTCOMES: { state: CheckoutStatus | "pending"; label: string; icon: React.ReactNode; variant: "brand" | "outline" | "danger"; hint: string }[] = [
  { state: "paid", label: "Pay now", icon: <CircleCheck />, variant: "brand", hint: "Simulate a successful card payment" },
  { state: "declined", label: "Decline payment", icon: <XCircle />, variant: "outline", hint: "Simulate the bank declining the card" },
  { state: "cancelled", label: "Cancel", icon: <Ban />, variant: "outline", hint: "Simulate the traveller cancelling" },
  { state: "expired", label: "Expire session", icon: <Clock />, variant: "outline", hint: "Simulate the payment session timing out" },
  { state: "pending", label: "Leave pending", icon: <Hourglass />, variant: "outline", hint: "Return without completing — status stays pending" },
];

export default function MockPaymentPage({ params }: { params: Promise<{ checkoutId: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-16"><Skeleton className="h-96 rounded-[2rem]" /></div>}>
      <MockPayment params={params} />
    </Suspense>
  );
}

function MockPayment({ params }: { params: Promise<{ checkoutId: string }> }) {
  const { checkoutId } = use(params);
  const tripId = useSearchParams().get("trip") ?? "";
  const { status } = useIliad();
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tripId) return;
    apiGetCheckout(tripId, checkoutId)
      .then(setCheckout)
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load this payment session."));
  }, [tripId, checkoutId]);

  if (!tripId) return <div className="mx-auto max-w-lg px-4 py-16"><ErrorState title="Missing trip" message="This payment link is incomplete. Start again from your trip's review page." /></div>;
  if (error) return <div className="mx-auto max-w-lg px-4 py-16"><ErrorState title="Payment session not found" message={error} /></div>;

  const live = status?.mode === "live";

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-lg flex-col justify-center px-4 py-10">
      <div className="rounded-[2rem] border border-border bg-white p-6 shadow-soft sm:p-8">
        <div className="mb-5 flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <CreditCard className="size-5 text-brand-700" /> Secure checkout
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
            <FlaskConical className="size-3.5" /> Mock payment
          </span>
        </div>

        <p className="text-sm text-muted-foreground">Amount due</p>
        {checkout ? <p className="font-serif text-5xl tabular-nums">{formatZar(checkout.amountZar)}</p> : <Skeleton className="mt-1 h-12 w-48" />}
        <p className="mt-1 break-all text-xs text-muted-foreground">Session {checkoutId.slice(0, 22)}…</p>

        <p className="mt-5 rounded-2xl bg-muted px-4 py-3 text-[13px] leading-snug text-muted-foreground">
          This is a simulated payment page for development. No card is charged. Pick an outcome to see how Iliad handles it.
        </p>

        {live && (
          <p role="alert" className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] leading-snug text-amber-900">
            Iliad is in <b>live</b> mode. Real payments happen on the payment provider's page, not here — this simulator is disabled.
          </p>
        )}

        <div className="mt-6 space-y-2.5">
          {OUTCOMES.map((o) => (
            <Button key={o.state} asChild={!live} variant={o.variant} size="lg" className="w-full justify-start" disabled={live} title={o.hint}>
              {live ? (
                <span>
                  {o.icon} {o.label}
                </span>
              ) : (
                <Link href={`/trips/${encodeURIComponent(tripId)}/checkout/${encodeURIComponent(checkoutId)}${o.state === "pending" ? "" : `?mockState=${o.state}`}`}>
                  {o.icon} {o.label}
                  <span className="ml-auto hidden text-xs opacity-70 sm:inline">{o.hint}</span>
                </Link>
              )}
            </Button>
          ))}
        </div>
      </div>
    </main>
  );
}
