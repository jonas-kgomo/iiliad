"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, Compass, Loader2, Mountain, PawPrint, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIliad } from "@/lib/state/provider";
import { samplePartySize } from "@/lib/travel-party";
import { TRIP_EXAMPLES } from "@/lib/trip-examples";

const EXAMPLE_ICONS = { friends: Users, solo: Mountain, family: PawPrint };

export function PlannerForm({ onLeaving }: { onLeaving?: () => void }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { createTrip } = useIliad();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [example, setExample] = useState<(typeof TRIP_EXAMPLES)[number]["id"]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const prompt = text.trim();
      const size = example ? samplePartySize(prompt) : undefined;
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
    <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-4 text-left squircle sm:p-5" aria-label="Plan a trip">
      <Label htmlFor="trip-prompt" className="text-[15px] font-semibold">What’s your kind of getaway?</Label>
      <p id="trip-prompt-help" className="mt-1 text-sm text-muted-foreground">
        Start with an example, or tell us where, when, and who’s coming.
      </p>
      <div className="relative mt-3">
        <Compass aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-brand-700" />
        <Textarea
          ref={promptRef}
          id="trip-prompt"
          aria-describedby="trip-prompt-help"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (!event.target.value.trim()) setExample(undefined);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Think ocean air, slow mornings and a table with a view…"
          disabled={busy}
          rows={4}
          className="min-h-[108px] rounded-xl border-brand-100 bg-brand-50/40 pl-9 text-base leading-snug squircle sm:text-[15px]"
        />
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Trip examples">
        {TRIP_EXAMPLES.map((preset) => {
          const Icon = EXAMPLE_ICONS[preset.id];
          return (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={example === preset.id ? "tint" : "outline"}
              className="min-h-9 rounded-lg px-2.5 text-xs squircle [&_svg]:size-3.5"
              aria-controls="trip-prompt"
              disabled={busy}
              onClick={() => {
                setText(preset.prompt);
                setExample(preset.id);
                promptRef.current?.focus();
              }}
            >
              <Icon aria-hidden="true" className="text-brand-700" />
              {preset.label}
            </Button>
          );
        })}
      </div>
      <div className="mt-3 flex justify-end">
        <Button type="submit" variant="brand" className="h-11 rounded-xl squircle" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="order-last size-5" />}
          {busy ? "Opening your planner…" : "Plan my trip"}
        </Button>
      </div>
    </form>
  );
}
