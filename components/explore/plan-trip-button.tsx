"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useTravello } from "@/lib/state/provider";

/** Starts a new trip pre-filled with a destination and sends the traveller into the planner. */
export function PlanTripButton({ code, name, label, ...props }: { code: string; name: string; label?: string } & Omit<ButtonProps, "onClick">) {
  const router = useRouter();
  const { createTrip, ready } = useTravello();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function go() {
    setBusy(true);
    setFailed(false);
    try {
      const trip = await createTrip({ title: `${name} trip`, prompt: `I'd like to plan a trip to ${name}.`, preferences: { destination: code } });
      router.push(`/trips/${trip.id}`);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant="brand" size="lg" onClick={go} disabled={busy || !ready} {...props}>
        {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {label ?? `Plan a trip to ${name}`}
      </Button>
      {failed && <span role="alert" className="text-xs text-red-700">Couldn't start the trip — please try again.</span>}
    </span>
  );
}
