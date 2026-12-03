"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Armchair, Briefcase, Check, Coffee, Fuel, Plane, ShieldCheck, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cityName } from "@/lib/destinations";
import { formatDuration, formatTime, formatZar, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CarOption, FlightOption, HotelOption } from "@/lib/wonderful/types";

function SelectMark({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border transition-all",
        selected ? "border-brand-600 bg-brand-600 text-white" : "border-input bg-white text-transparent",
      )}
      aria-hidden
    >
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}

const cardBase =
  "group relative w-full cursor-pointer rounded-3xl border bg-white p-4 text-left transition-all duration-200 hover:shadow-soft focus-visible:outline-2";

function cardState(selected: boolean) {
  return selected ? "border-brand-600 bg-brand-50/50 ring-1 ring-brand-600 shadow-soft" : "border-border hover:border-brand-200";
}

// ── Flight ───────────────────────────────────────────────────────────────
export function FlightCard({ option, selected, onSelect, travellers }: { option: FlightOption; selected: boolean; onSelect: () => void; travellers: number }) {
  const initials = option.airline
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <motion.button
      layout
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${option.airline} ${option.flightNumber}, departs ${formatTime(option.departTime)}, ${formatZar(option.totalPriceZar)}${selected ? ", selected" : ""}`}
      className={cn(cardBase, cardState(selected))}
      whileTap={{ scale: 0.995 }}
    >
      <div className="flex items-center gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-tint text-[13px] font-bold text-brand-700">{initials}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[17px] font-semibold tabular-nums">
            {formatTime(option.departTime)}
            <span className="flex items-center gap-1 text-muted-foreground">
              <span className="h-px w-5 bg-input" />
              <Plane className="size-3.5 rotate-90" />
              <span className="h-px w-5 bg-input" />
            </span>
            {formatTime(option.arriveTime)}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
            {option.airline} · {option.flightNumber} · {option.from}→{option.to} · {formatDuration(option.durationMin)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <p className="text-[17px] font-semibold tabular-nums">{formatZar(option.totalPriceZar)}</p>
            <p className="text-xs text-muted-foreground">{travellers > 1 ? `${formatZar(option.pricePerPersonZar)} pp` : "per person"}</p>
          </div>
          <SelectMark selected={selected} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant={option.stops === 0 ? "brand" : "default"}>{option.stops === 0 ? "Direct" : `1 stop${option.stopLocation ? ` · ${option.stopLocation}` : ""}`}</Badge>
        <Badge variant="outline">{formatDate(option.departTime, { weekday: "short" })}</Badge>
        <Badge variant="outline">
          <Briefcase className="size-3" /> {option.baggage}
        </Badge>
        {option.sample && <Badge variant="outline">Sample</Badge>}
      </div>
    </motion.button>
  );
}

// ── Hotel (place-card style: thumbnail + name + meta) ────────────────────
export function HotelCard({ option, selected, onSelect }: { option: HotelOption; selected: boolean; onSelect: () => void }) {
  return (
    <motion.button
      layout
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${option.name}, ${option.stars} stars, ${formatZar(option.totalPriceZar)} total${selected ? ", selected" : ""}`}
      className={cn(cardBase, "p-3", cardState(selected))}
      whileTap={{ scale: 0.995 }}
    >
      <div className="flex gap-3.5">
        <div className="relative size-[88px] shrink-0 overflow-hidden rounded-2xl sm:size-24">
          <Image src={option.image} alt={`${option.area}, ${cityName(option.destination)}`} fill sizes="96px" className="object-cover" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold leading-tight">{option.name}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <span className="flex items-center text-amber-500">
                  {Array.from({ length: option.stars }).map((_, i) => (
                    <Star key={i} className="size-3 fill-current" />
                  ))}
                </span>
                {option.area}
              </p>
            </div>
            <SelectMark selected={selected} />
          </div>
          <p className="mt-1.5 line-clamp-1 text-[13px] text-muted-foreground">{option.blurb}</p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="solid">{option.rating.toFixed(1)}</Badge>
              {option.breakfastIncluded && (
                <Badge variant="brand">
                  <Coffee className="size-3" /> Breakfast
                </Badge>
              )}
              {option.freeCancellation && (
                <Badge variant="default">
                  <ShieldCheck className="size-3" /> Free cancel
                </Badge>
              )}
            </div>
            <div className="text-right">
              <p className="text-base font-semibold tabular-nums leading-none">{formatZar(option.totalPriceZar)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatZar(option.pricePerNightZar)}/night · {option.nights} {option.nights === 1 ? "night" : "nights"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.button>
  );
}

// ── Car ──────────────────────────────────────────────────────────────────
export function CarCard({ option, selected, onSelect }: { option: CarOption; selected: boolean; onSelect: () => void }) {
  return (
    <motion.button
      layout
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${option.model}, ${option.transmission}, ${formatZar(option.totalPriceZar)} total${selected ? ", selected" : ""}`}
      className={cn(cardBase, "p-3", cardState(selected))}
      whileTap={{ scale: 0.995 }}
    >
      <div className="flex gap-3.5">
        <div className="relative size-[76px] shrink-0 overflow-hidden rounded-2xl sm:size-20">
          <Image src={option.image} alt="" fill sizes="80px" className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold leading-tight">{option.model}</p>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {option.supplier} · {option.category}
              </p>
            </div>
            <SelectMark selected={selected} />
          </div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={option.transmission === "automatic" ? "brand" : "default"}>
                <Fuel className="size-3" /> {option.transmission === "automatic" ? "Automatic" : "Manual"}
              </Badge>
              <Badge variant="default">
                <Users className="size-3" /> {option.seats}
              </Badge>
              <Badge variant="default">
                <Armchair className="size-3" /> {option.bags} bags
              </Badge>
              {option.unlimitedKm && <Badge variant="outline">Unlimited km</Badge>}
            </div>
            <div className="text-right">
              <p className="text-base font-semibold tabular-nums leading-none">{formatZar(option.totalPriceZar)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatZar(option.pricePerDayZar)}/day · {option.days} {option.days === 1 ? "day" : "days"}
              </p>
            </div>
          </div>
          <p className="mt-1.5 truncate text-xs text-muted-foreground">Pick-up: {option.pickupName}</p>
        </div>
      </div>
    </motion.button>
  );
}
