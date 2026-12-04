"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Binoculars, CalendarDays, Loader2, Minus, Plane, Plus, SlidersHorizontal, Umbrella, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip, StepBadge } from "@/components/ui/chip";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cityName, DESTINATIONS } from "@/lib/destinations";
import { useIliad } from "@/lib/state/provider";
import type { TravellerPreferences } from "@/lib/wonderful/types";

const VIBES = [
  { id: "weekend", label: "Weekend getaway", icon: CalendarDays, phrase: "Make it a weekend getaway." },
  { id: "beach", label: "Beach holiday", icon: Umbrella, phrase: "I'm after a beach holiday." },
  { id: "safari", label: "Safari adventure", icon: Binoculars, phrase: "I'd love a safari adventure." },
  { id: "flights", label: "Find cheap flights", icon: Plane, phrase: "Find me the cheapest flights." },
  { id: "group", label: "Plan a group trip", icon: Users, phrase: "" },
] as const;

const PLACEHOLDER = "Plan a five-day trip to Cape Town from Johannesburg for two people under R15,000.";

export function PlannerForm({ onLeaving }: { onLeaving?: () => void }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { createTrip } = useIliad();
  const [text, setText] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [vibes, setVibes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState<Partial<TravellerPreferences>>({});
  const [quickOpen, setQuickOpen] = useState(false);
  const quickCount = Object.keys(quick).length;

  function toggleVibe(id: string) {
    if (id === "group") {
      router.push("/group/new");
      return;
    }
    setVibes((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    const base = text.trim();
    const parts: string[] = [];
    if (base) parts.push(base);
    if (from && !base.toLowerCase().includes(cityName(from).toLowerCase())) parts.push(`I'm flying from ${cityName(from)}.`);
    if (to && !base.toLowerCase().includes(cityName(to).toLowerCase())) parts.push(`I'd like to go to ${cityName(to)}.`);
    for (const id of vibes) {
      const v = VIBES.find((x) => x.id === id);
      if (v?.phrase) parts.push(v.phrase);
    }
    const prompt = parts.join(" ").trim();
    const preferences: Partial<TravellerPreferences> = { ...quick };
    if (from) preferences.departureCity = from;
    if (to) preferences.destination = to;
    onLeaving?.();
    const [trip] = await Promise.all([
      createTrip({ prompt: prompt || undefined, preferences, title: "New trip" }),
      new Promise((r) => setTimeout(r, reduce ? 0 : 650)),
    ]);
    router.push(`/trips/${trip.id}`);
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-border bg-white p-5 shadow-soft sm:p-6" aria-label="Plan a trip">
      {/* Step 1 */}
      <div className="flex items-start gap-3">
        <StepBadge n={1} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <Label htmlFor="trip-prompt" className="text-[15px] font-semibold">
            Describe your trip <span className="font-medium text-muted-foreground">(or don't worry about the details)</span>
          </Label>
          <Textarea
            id="trip-prompt"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder={PLACEHOLDER}
            rows={3}
            className="mt-2.5 min-h-[104px] rounded-2xl bg-muted/60 text-[15px] leading-snug"
          />
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div>
              <Label htmlFor="trip-from" className="sr-only">From</Label>
              <Select id="trip-from" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-full bg-white text-[13px]" aria-label="Flying from">
                <option value="">From · anywhere</option>
                {["JNB", "CPT", "DUR", "GRJ", "MQP"].map((c) => (
                  <option key={c} value={c}>
                    From · {cityName(c)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="trip-to" className="sr-only">To</Label>
              <Select id="trip-to" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-full bg-white text-[13px]" aria-label="Going to">
                <option value="">To · surprise me</option>
                {DESTINATIONS.map((d) => (
                  <option key={d.code} value={d.code}>
                    To · {d.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Step 2 */}
      <div className="mt-5 flex items-start gap-3">
        <StepBadge n={2} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">Select your vibe</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2" role="group" aria-label="Trip vibe">
            <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  aria-label="Quick preferences"
                  className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-white text-foreground transition hover:bg-muted cursor-pointer"
                >
                  <SlidersHorizontal className="size-4" />
                  {quickCount > 0 && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand-600 ring-2 ring-white" />}
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>Quick preferences</DialogTitle>
                <DialogDescription className="mt-1 text-sm text-muted-foreground">Set the basics now — you can fine-tune everything (and mark must-haves) in the planner.</DialogDescription>
                <QuickPrefs value={quick} onChange={setQuick} />
                <Button variant="brand" className="mt-6 w-full" size="lg" onClick={() => setQuickOpen(false)} type="button">
                  Save preferences
                </Button>
              </DialogContent>
            </Dialog>
            {VIBES.map((v) => (
              <Chip key={v.id} active={vibes.includes(v.id)} onClick={() => toggleVibe(v.id)} className="h-10 py-0">
                <v.icon className="size-3.5" />
                {v.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <motion.div whileTap={{ scale: 0.99 }} className="mt-6">
        <Button type="submit" variant="brand" size="xl" className="w-full text-[16px]" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          {busy ? "Opening your planner…" : "Plan my trip"}
          {!busy && <ArrowRight className="size-5" />}
        </Button>
      </motion.div>
      <p className="mt-3 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
        <StepBadge n={3} className="size-5 text-[11px]" />
        Then watch flights, stays and cars appear on the map
      </p>
    </form>
  );
}

function QuickPrefs({ value, onChange }: { value: Partial<TravellerPreferences>; onChange: (v: Partial<TravellerPreferences>) => void }) {
  const set = (patch: Partial<TravellerPreferences>) => onChange({ ...value, ...patch });
  const travellers = value.travellers ?? 1;
  return (
    <div className="mt-5 space-y-5">
      <div className="flex items-center justify-between">
        <Label>Travellers</Label>
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon-sm" aria-label="Fewer travellers" onClick={() => set({ travellers: Math.max(1, travellers - 1) })}>
            <Minus />
          </Button>
          <span className="w-6 text-center text-sm font-semibold tabular-nums">{travellers}</span>
          <Button type="button" variant="outline" size="icon-sm" aria-label="More travellers" onClick={() => set({ travellers: Math.min(12, travellers + 1) })}>
            <Plus />
          </Button>
        </div>
      </div>
      <div>
        <Label htmlFor="qp-budget">Total budget (ZAR)</Label>
        <Input
          id="qp-budget"
          inputMode="numeric"
          placeholder="e.g. 15000"
          className="mt-1.5"
          value={value.budgetZar ?? ""}
          onChange={(e) => {
            const n = Number(e.target.value.replace(/\D/g, ""));
            set({ budgetZar: n > 0 ? n : undefined });
          }}
        />
      </div>
      <div>
        <Label htmlFor="qp-stars">Hotel rating</Label>
        <Select id="qp-stars" className="mt-1.5" value={value.hotelStars ?? 0} onChange={(e) => set({ hotelStars: Number(e.target.value) })}>
          <option value={0}>Any</option>
          <option value={3}>3 stars and up</option>
          <option value={4}>4 stars and up</option>
          <option value={5}>5 stars</option>
        </Select>
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="qp-direct">Direct flights only</Label>
        <Switch id="qp-direct" checked={!!value.directOnly} onCheckedChange={(v) => set({ directOnly: v })} />
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="qp-bf">Breakfast included</Label>
        <Switch id="qp-bf" checked={!!value.breakfastIncluded} onCheckedChange={(v) => set({ breakfastIncluded: v })} />
      </div>
    </div>
  );
}
