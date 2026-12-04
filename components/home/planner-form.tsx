"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIliad } from "@/lib/state/provider";
import { samplePartySize } from "@/lib/travel-party";

const GROUP_EXAMPLE = "Plan a five-day trip from Johannesburg to Cape Town for four friends next month. Our total budget is R30,000. We’d like direct flights, a hotel with breakfast, beach walks and good food.";

export function PlannerForm({ onLeaving }: { onLeaving?: () => void }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { createTrip } = useIliad();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [usingExample, setUsingExample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const prompt = text.trim();
      const size = usingExample ? samplePartySize(prompt) : undefined;
      const trip = await createTrip({
        prompt: prompt || undefined,
        title: "New trip",
        ...(size === undefined ? {} : { sampleParty: true, preferences: { travellers: size } }),
      });
      onLeaving?.();
      if (!reduce) await new Promise((resolve) => setTimeout(resolve, 650));
      router.push(`/trips/${trip.id}`);
    } catch {
      setError("Couldn’t open your planner. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-4 text-left sm:p-5" aria-label="Plan a trip">
      <Label htmlFor="trip-prompt" className="text-[15px] font-semibold">Describe your trip</Label>
      <p id="trip-prompt-help" className="mt-1 text-sm text-muted-foreground">
        Where, when, who’s coming, and anything that matters to you.
      </p>
      <Textarea
        ref={promptRef}
        id="trip-prompt"
        aria-describedby="trip-prompt-help"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          if (!event.target.value.trim()) setUsingExample(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="A beach weekend near Durban, with breakfast included…"
        disabled={busy}
        rows={4}
        className="mt-3 min-h-[108px] rounded-xl bg-muted/40 text-[15px] leading-snug"
      />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 text-left text-sm text-brand-700 underline underline-offset-4 disabled:opacity-50"
          disabled={busy}
          onClick={() => {
            setText(GROUP_EXAMPLE);
            setUsingExample(true);
            promptRef.current?.focus();
          }}
        >
          <Users className="size-4 shrink-0" aria-hidden /> Try a Cape Town trip for four friends
        </button>
        <Button type="submit" variant="brand" className="h-11" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="order-last size-5" />}
          {busy ? "Opening your planner…" : "Plan my trip"}
        </Button>
      </div>
    </form>
  );
}
