"use client";

import { Lock, Minus, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cityName, LOCATIONS } from "@/lib/destinations";
import { formatDateRange, formatZar, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TRAVEL_INTERESTS, type PreferenceKey, type TravellerPreferences } from "@/lib/wonderful/types";

interface Props {
  prefs: TravellerPreferences;
  onChange: (patch: Partial<TravellerPreferences>) => void;
  onApply?: () => void;
  busy?: boolean;
}

/** Per-field "Must have / Nice to have" control. */
export function MustToggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div role="group" aria-label={`${label} importance`} className="inline-flex shrink-0 rounded-full bg-muted p-0.5 text-[11px] font-medium">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onChange(true)}
        className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 transition-all cursor-pointer", on ? "bg-brand-600 text-white shadow-sm" : "text-muted-foreground hover:text-foreground")}
      >
        <Lock className="size-2.5" /> Must have
      </button>
      <button
        type="button"
        aria-pressed={!on}
        onClick={() => onChange(false)}
        className={cn("rounded-full px-2.5 py-1 transition-all cursor-pointer", !on ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
      >
        Nice to have
      </button>
    </div>
  );
}

function Field({ label, k, prefs, onChange, children, hint }: { label: string; k: PreferenceKey; prefs: TravellerPreferences; onChange: Props["onChange"]; children: React.ReactNode; hint?: string }) {
  const must = !!prefs.mandatory[k];
  return (
    <div className={cn("rounded-2xl border p-3.5 transition-colors", must ? "border-brand-600/60 bg-brand-50/50" : "border-dashed border-input bg-white")}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <Label className="text-[13px]">{label}</Label>
        <MustToggle on={must} label={label} onChange={(v) => onChange({ mandatory: { [k]: v } })} />
      </div>
      {children}
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn("rounded-full px-2 py-1.5 text-[13px] font-medium transition-all cursor-pointer", value === o.v ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PreferencesPanel({ prefs, onChange, onApply, busy }: Props) {
  const today = todayISO();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl bg-muted/70 px-3.5 py-2.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-brand-600" /> <b className="font-medium text-foreground">Must have</b> — results must satisfy it
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border border-dashed border-muted-foreground" /> <b className="font-medium text-foreground">Nice to have</b> — ranked higher, never filtered out
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Departing from" k="departureCity" prefs={prefs} onChange={onChange}>
          <Select value={prefs.departureCity ?? ""} onChange={(e) => onChange({ departureCity: e.target.value || undefined })} aria-label="Departure city">
            <option value="">Not set</option>
            {LOCATIONS.map((l) => (
              <option key={l.code} value={l.code}>
                {cityName(l.code)} ({l.code})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Destination" k="destination" prefs={prefs} onChange={onChange}>
          <Select value={prefs.destination ?? ""} onChange={(e) => onChange({ destination: e.target.value || undefined })} aria-label="Destination">
            <option value="">Not set</option>
            {LOCATIONS.filter((l) => l.code !== "PLZ").map((l) => (
              <option key={l.code} value={l.code}>
                {cityName(l.code)} ({l.code})
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Travel dates" k="dates" prefs={prefs} onChange={onChange} hint={prefs.startDate ? formatDateRange(prefs.startDate, prefs.endDate) : "Pick dates, or switch on flexible dates."}>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" aria-label="Start date" min={today} value={prefs.startDate ?? ""} onChange={(e) => onChange({ startDate: e.target.value || undefined, endDate: prefs.endDate && e.target.value && prefs.endDate < e.target.value ? e.target.value : prefs.endDate })} />
          <Input type="date" aria-label="End date" min={prefs.startDate ?? today} value={prefs.endDate ?? ""} onChange={(e) => onChange({ endDate: e.target.value || undefined })} />
        </div>
        <label className="mt-3 flex items-center justify-between gap-3 text-[13px]">
          <span>Flexible dates (±3 days)</span>
          <Switch checked={prefs.flexibleDates} onCheckedChange={(v) => onChange({ flexibleDates: v })} aria-label="Flexible dates" />
        </label>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Travellers" k="travellers" prefs={prefs} onChange={onChange}>
          <div className="flex items-center justify-between rounded-2xl border border-input bg-white px-2 py-1">
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Fewer travellers" onClick={() => onChange({ travellers: Math.max(1, prefs.travellers - 1) })}>
              <Minus />
            </Button>
            <span className="text-sm font-semibold tabular-nums">{prefs.travellers}</span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="More travellers" onClick={() => onChange({ travellers: Math.min(12, prefs.travellers + 1) })}>
              <Plus />
            </Button>
          </div>
        </Field>
        <Field label="Total budget (ZAR)" k="budgetZar" prefs={prefs} onChange={onChange} hint={prefs.budgetZar ? formatZar(prefs.budgetZar) : "No budget set"}>
          <Input
            inputMode="numeric"
            aria-label="Total budget in rand"
            placeholder="e.g. 15000"
            value={prefs.budgetZar ?? ""}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ""));
              onChange({ budgetZar: n > 0 ? n : undefined });
            }}
          />
        </Field>
      </div>

      <Field label="Preferred departure time" k="departureTime" prefs={prefs} onChange={onChange}>
        <Segmented
          label="Departure time"
          value={prefs.departureTime}
          onChange={(v) => onChange({ departureTime: v })}
          options={[
            { v: "any", label: "Any" },
            { v: "morning", label: "Morning" },
            { v: "afternoon", label: "Afternoon" },
            { v: "evening", label: "Evening" },
          ]}
        />
      </Field>

      <Field label="Direct flights only" k="directOnly" prefs={prefs} onChange={onChange}>
        <label className="flex items-center justify-between text-[13px]">
          <span className="text-muted-foreground">Skip itineraries with connections</span>
          <Switch checked={prefs.directOnly} onCheckedChange={(v) => onChange({ directOnly: v })} aria-label="Direct flights only" />
        </label>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Hotel star rating" k="hotelStars" prefs={prefs} onChange={onChange}>
          <Select value={prefs.hotelStars} onChange={(e) => onChange({ hotelStars: Number(e.target.value) })} aria-label="Minimum hotel stars">
            <option value={0}>Any rating</option>
            <option value={3}>3 stars and up</option>
            <option value={4}>4 stars and up</option>
            <option value={5}>5 stars</option>
          </Select>
        </Field>
        <Field label="Breakfast included" k="breakfastIncluded" prefs={prefs} onChange={onChange}>
          <label className="flex h-11 items-center justify-between text-[13px]">
            <span className="text-muted-foreground">Rooms with breakfast</span>
            <Switch checked={prefs.breakfastIncluded} onCheckedChange={(v) => onChange({ breakfastIncluded: v })} aria-label="Breakfast included" />
          </label>
        </Field>
      </div>

      <Field label="Rental car" k="carTransmission" prefs={prefs} onChange={onChange}>
        <label className="mb-3 flex items-center justify-between text-[13px]">
          <span>I need a rental car</span>
          <Switch checked={prefs.wantsCar} onCheckedChange={(v) => onChange({ wantsCar: v })} aria-label="Need a rental car" />
        </label>
        <Segmented
          label="Transmission"
          value={prefs.carTransmission}
          onChange={(v) => onChange({ carTransmission: v })}
          options={[
            { v: "any", label: "Any" },
            { v: "automatic", label: "Automatic" },
            { v: "manual", label: "Manual" },
          ]}
        />
      </Field>

      <Field label="Travel interests" k="interests" prefs={prefs} onChange={onChange}>
        <div className="flex flex-wrap gap-1.5">
          {TRAVEL_INTERESTS.map((i) => {
            const on = prefs.interests.includes(i);
            return (
              <Chip key={i} active={on} tone="brand" className="px-3 py-1.5 text-[13px] capitalize" onClick={() => onChange({ interests: on ? prefs.interests.filter((x) => x !== i) : [...prefs.interests, i] })}>
                {i}
              </Chip>
            );
          })}
        </div>
      </Field>

      {onApply && (
        <div className="sticky bottom-0 -mx-1 bg-gradient-to-t from-white via-white to-white/0 px-1 pb-1 pt-4">
          <Button type="button" variant="brand" size="lg" className="w-full" onClick={onApply} disabled={busy}>
            <Sparkles /> Update my options
          </Button>
          <p className="mt-2 text-center text-xs text-muted-foreground">Saved automatically and reused for your next trips.</p>
        </div>
      )}
    </div>
  );
}

/** Compact one-line summary of the current preferences, must-haves highlighted. */
export function PreferenceSummary({ prefs, onOpen }: { prefs: TravellerPreferences; onOpen: () => void }) {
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
    <button type="button" onClick={onOpen} className="group flex w-full flex-wrap items-center gap-1.5 text-left cursor-pointer" aria-label="Edit traveller preferences">
      {items.map((it) => {
        const must = !!prefs.mandatory[it.k] || (it.k === "destination" && !!prefs.mandatory.departureCity);
        return (
          <span key={it.text} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium capitalize", must ? "bg-brand-600 text-white" : "border border-dashed border-input bg-white text-muted-foreground")}>
            {must && <Lock className="size-2.5" />}
            {it.text}
          </span>
        );
      })}
      <span className="rounded-full px-2 py-1 text-xs font-medium text-brand-700 underline-offset-2 group-hover:underline">Edit</span>
    </button>
  );
}
