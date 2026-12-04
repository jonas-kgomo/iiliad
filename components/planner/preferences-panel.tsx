"use client";

import { useState, type MouseEventHandler } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cityName } from "@/lib/destinations";
import { formatDateRange, formatZar } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PreferenceKey, TravellerPreferences } from "@/lib/wonderful/types";

export function PreferencesPanel({ onApply, busy }: { onApply: (notes: string) => void; busy: boolean }) {
  const [notes, setNotes] = useState("");

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const text = notes.trim();
        if (text && !busy) onApply(text);
      }}
    >
      <div>
        <Label htmlFor="preference-notes">What would you like to change?</Label>
        <Textarea
          id="preference-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Direct flights are a must. We’d prefer breakfast included and a budget under R30,000."
          rows={4}
          className="mt-2 text-[15px] leading-snug"
        />
      </div>
      <Button type="submit" variant="brand" className="h-11" disabled={busy || !notes.trim()}>
        Apply preferences
      </Button>
    </form>
  );
}

/** Compact summary of the current preferences, with must-haves marked. */
export function PreferenceSummary({ prefs, onOpen }: { prefs: TravellerPreferences; onOpen: MouseEventHandler<HTMLButtonElement> }) {
  const items: { k: PreferenceKey; text: string }[] = [];
  if (prefs.departureCity || prefs.destination) items.push({ k: "destination", text: `${prefs.departureCity ? cityName(prefs.departureCity) : "?"} → ${prefs.destination ? cityName(prefs.destination) : "?"}` });
  if (prefs.startDate) items.push({ k: "dates", text: formatDateRange(prefs.startDate, prefs.endDate) });
  items.push({ k: "travellers", text: `${prefs.travellers} ${prefs.travellers === 1 ? "traveller" : "travellers"}` });
  if (prefs.budgetZar) items.push({ k: "budgetZar", text: formatZar(prefs.budgetZar) });
  if (prefs.directOnly) items.push({ k: "directOnly", text: "Direct" });
  if (prefs.hotelStars) items.push({ k: "hotelStars", text: `${prefs.hotelStars}★+` });
  if (prefs.breakfastIncluded) items.push({ k: "breakfastIncluded", text: "Breakfast" });
  if (prefs.carTransmission !== "any") items.push({ k: "carTransmission", text: prefs.carTransmission });
  if (prefs.departureTime !== "any") items.push({ k: "departureTime", text: prefs.departureTime });
  return (
    <button type="button" onClick={onOpen} className="group flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-left" aria-label="Edit traveller preferences" aria-haspopup="dialog">
      {items.map((it) => {
        const must = !!prefs.mandatory[it.k] || (it.k === "destination" && !!prefs.mandatory.departureCity);
        return (
          <span key={it.k} className={cn("inline-flex items-center gap-1 py-0.5 text-xs capitalize group-hover:underline", must ? "font-medium text-brand-800" : "text-muted-foreground")}>
            {must && <Lock aria-hidden className="size-2.5" />}
            {it.text}
          </span>
        );
      })}
    </button>
  );
}
