"use client";

import Image from "next/image";
import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Car, Hotel, Hourglass, Map as MapIcon, Plane, PlaneLanding, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StepBadge } from "@/components/ui/chip";
import { Skeleton } from "@/components/ui/skeleton";
import { cityName } from "@/lib/destinations";
import { formatDate, formatDateRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BudgetSummary, CarOption, FlightOption, HotelOption, SearchResult, TravelOption, Trip } from "@/lib/wonderful/types";
import { BudgetBar } from "./budget-bar";
import { CarCard, FlightCard, HotelCard } from "./cards";
import { ItineraryMap } from "./map-lazy";

type SectionKey = "outbound" | "return" | "hotel" | "car";

interface Props {
  trip: Trip;
  budget: BudgetSummary;
  busy: boolean;
  mode?: "mock" | "live";
  onSelect: (o: TravelOption) => void;
  onRemove: (optionId: string) => void;
  onSend: (text: string) => void;
}

function Section({
  n,
  title,
  icon,
  meta,
  action,
  children,
  filters,
}: {
  n: number;
  title: string;
  icon: ReactNode;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
  filters?: string[];
}) {
  return (
    <section aria-labelledby={`sec-${n}`} className="scroll-mt-4">
      <header className="mb-3 flex items-center gap-3">
        <StepBadge n={n} />
        <div className="min-w-0 flex-1">
          <h2 id={`sec-${n}`} className="flex items-center gap-2 font-serif text-xl leading-tight">
            {title}
            <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
          </h2>
          {meta && <p className="truncate text-[13px] text-muted-foreground">{meta}</p>}
        </div>
        {action}
      </header>
      {filters && filters.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5 pl-10">
          {filters.map((f) => (
            <span key={f} className="rounded-full bg-tint px-2.5 py-1 text-xs font-medium text-brand-800">
              {f}
            </span>
          ))}
        </div>
      )}
      <div className="sm:pl-10">{children}</div>
    </section>
  );
}

function ResultSkeleton({ rows = 3, tall }: { rows?: number; tall?: boolean }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Searching">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={cn("w-full rounded-3xl", tall ? "h-32" : "h-24")} />
      ))}
    </div>
  );
}

function Empty({ children, icon }: { children: ReactNode; icon: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-dashed border-input px-4 py-5 text-sm text-muted-foreground">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted [&_svg]:size-4">{icon}</span>
      <div>{children}</div>
    </div>
  );
}

/** "Next" / "Change" pills in the section header. */
function Pill({ children, onClick, tone = "outline" }: { children: ReactNode; onClick: () => void; tone?: "outline" | "brand" }) {
  return (
    <Button type="button" size="sm" variant={tone === "brand" ? "brand" : "outline"} className="rounded-full" onClick={onClick}>
      {children}
    </Button>
  );
}

export function ItineraryPanel({ trip, budget, busy, mode, onSelect, onRemove, onSend }: Props) {
  const p = trip.preferences;
  const selected = useMemo(() => new Set(trip.selection.optionIds), [trip.selection.optionIds]);
  const outbound = trip.flights?.options.filter((f) => f.direction === "outbound") ?? [];
  const ret = trip.flights?.options.filter((f) => f.direction === "return") ?? [];
  const hotels = trip.hotels?.options ?? [];
  const cars = trip.cars?.options ?? [];

  const has: Record<SectionKey, boolean> = {
    outbound: outbound.some((o) => selected.has(o.id)),
    return: ret.some((o) => selected.has(o.id)),
    hotel: hotels.some((o) => selected.has(o.id)),
    car: cars.some((o) => selected.has(o.id)),
  };
  const available: Record<SectionKey, boolean> = { outbound: outbound.length > 0, return: ret.length > 0, hotel: hotels.length > 0, car: cars.length > 0 };
  const order: SectionKey[] = ["outbound", "return", "hotel", "car"];
  const firstOpen = order.find((k) => available[k] && !has[k]);

  const [expanded, setExpanded] = useState<Partial<Record<SectionKey, boolean>>>({});
  const isOpen = (k: SectionKey) => expanded[k] ?? (k === firstOpen || !has[k]);

  function pick(key: SectionKey, o: TravelOption) {
    setExpanded((e) => ({ ...e, [key]: true }));
    onSelect(o);
  }

  function next(from: SectionKey) {
    const idx = order.indexOf(from);
    const target = order.slice(idx + 1).find((k) => available[k]);
    setExpanded((e) => ({ ...e, [from]: false, ...(target ? { [target]: true } : {}) }));
    if (target) requestAnimationFrame(() => document.getElementById(`sec-${order.indexOf(target) + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const searching = busy && (trip.stage === "flights" || trip.stage === "hotels" || trip.stage === "cars" || trip.stage === "discovery");
  const noResultsYet = !trip.flights && !trip.hotels && !trip.cars;
  const dest = p.destination ? cityName(p.destination) : undefined;

  function renderList<T extends TravelOption>(key: SectionKey, list: T[], render: (o: T) => ReactNode) {
    const open = isOpen(key);
    const sel = list.filter((o) => selected.has(o.id));
    const shown = open ? list : sel;
    return (
      <div className="space-y-3">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((o) => (
            <motion.div key={o.id} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25 }}>
              {render(o)}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    );
  }

  function actionFor(key: SectionKey): ReactNode {
    if (!available[key]) return null;
    if (has[key] && isOpen(key)) return <Pill tone="brand" onClick={() => next(key)}>Next</Pill>;
    if (has[key]) return <Pill onClick={() => setExpanded((e) => ({ ...e, [key]: true }))}>Change</Pill>;
    return null;
  }

  const live = mode === "live";

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {/* trip header */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Your trip</p>
            <h2 className="font-serif text-3xl leading-tight">{dest ? `${dest}` : "Where to?"}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[p.departureCity ? `From ${cityName(p.departureCity)}` : null, p.startDate ? formatDateRange(p.startDate, p.endDate) : null, `${p.travellers} ${p.travellers === 1 ? "traveller" : "travellers"}`].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        {/* live mode, no structured data yet */}
        {live && trip.awaitingStructured && noResultsYet && (
          <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50/60 p-5 text-sm text-amber-900" role="status">
            <div className="mb-1.5 flex items-center gap-2 font-medium">
              <Hourglass className="size-4" /> Waiting for structured results
            </div>
            The Travello agent replied in the chat, but didn't return structured flights, stays or cars. Nothing is shown here until the agent provides real data — we never invent prices in live mode.
          </div>
        )}

        {/* overview map */}
        <div className="mb-8 h-56 sm:h-64">
          <ItineraryMap trip={trip} className="size-full border border-border" />
        </div>

        <div className="space-y-9">
          {/* 1 outbound */}
          <Section n={1} title="Outbound flight" icon={<Plane />} meta={p.departureCity && p.destination ? `${cityName(p.departureCity)} → ${cityName(p.destination)}${p.startDate ? ` · ${formatDate(p.startDate, { weekday: "short" })}` : ""}` : undefined} action={actionFor("outbound")} filters={trip.flights?.appliedFilters}>
            {available.outbound ? (
              renderList<FlightOption>("outbound", outbound, (o) => <FlightCard option={o} selected={selected.has(o.id)} onSelect={() => pick("outbound", o)} travellers={p.travellers} />)
            ) : searching ? (
              <ResultSkeleton />
            ) : (
              <Empty icon={<Plane />}>Share where you're flying from, where to and when — flight options will appear here.</Empty>
            )}
          </Section>

          {/* 2 return */}
          <Section n={2} title="Return flight" icon={<PlaneLanding />} meta={p.departureCity && p.destination ? `${cityName(p.destination)} → ${cityName(p.departureCity)}${p.endDate ? ` · ${formatDate(p.endDate, { weekday: "short" })}` : ""}` : undefined} action={actionFor("return")}>
            {available.return ? (
              renderList<FlightOption>("return", ret, (o) => <FlightCard option={o} selected={selected.has(o.id)} onSelect={() => pick("return", o)} travellers={p.travellers} />)
            ) : searching ? (
              <ResultSkeleton rows={2} />
            ) : (
              <Empty icon={<PlaneLanding />}>Return options show up once you've set your travel dates.</Empty>
            )}
          </Section>

          {/* 3 stays */}
          <Section n={3} title="Where to stay" icon={<Hotel />} meta={dest ? `${dest}${p.hotelStars ? ` · ${p.hotelStars}★ and up` : ""}` : undefined} action={actionFor("hotel")} filters={trip.hotels?.appliedFilters}>
            {available.hotel ? (
              renderList<HotelOption>("hotel", hotels, (o) => <HotelCard option={o} selected={selected.has(o.id)} onSelect={() => pick("hotel", o)} />)
            ) : searching ? (
              <ResultSkeleton tall />
            ) : (
              <Empty icon={<Hotel />}>Stays appear once your flights are sorted — or ask “show me hotels”.</Empty>
            )}
          </Section>

          {/* 4 cars */}
          <Section n={4} title="Getting around" icon={<Car />} meta={p.wantsCar ? (p.carTransmission !== "any" ? `${p.carTransmission} transmission` : "Rental cars") : "No car requested"} action={actionFor("car")} filters={trip.cars?.appliedFilters}>
            {available.car ? (
              renderList<CarOption>("car", cars, (o) => <CarCard option={o} selected={selected.has(o.id)} onSelect={() => pick("car", o)} />)
            ) : searching && p.wantsCar ? (
              <ResultSkeleton rows={2} />
            ) : !p.wantsCar ? (
              <Empty icon={<Car />}>
                <span className="block">Not planning to drive? Great — nothing to add.</span>
                <button type="button" className="mt-1 font-medium text-brand-700 underline-offset-2 hover:underline cursor-pointer" onClick={() => onSend("Add a rental car")}>
                  Add a rental car
                </button>
              </Empty>
            ) : (
              <Empty icon={<Car />}>Rental cars show up after you've chosen a stay.</Empty>
            )}
          </Section>

          {/* 5 itinerary */}
          <Section n={5} title="Day by day" icon={<CalendarDays />} meta={trip.itinerary.length ? `${trip.itinerary.length} days` : undefined}>
            {trip.itinerary.length === 0 ? (
              <Empty icon={<MapIcon />}>
                Once your flights and stay are chosen, Travello drafts a day-by-day plan with places on the map.
                {has.hotel && (
                  <button type="button" className="mt-1.5 flex items-center gap-1 font-medium text-brand-700 underline-offset-2 hover:underline cursor-pointer" onClick={() => onSend("Plan my days")}>
                    <Sparkles className="size-3.5" /> Plan my days
                  </button>
                )}
              </Empty>
            ) : (
              <ol className="relative space-y-6 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-border">
                {trip.itinerary.map((d) => (
                  <li key={d.day} className="relative pl-10">
                    <span className="absolute left-0 top-0 flex size-7 items-center justify-center rounded-full border-2 border-brand-600 bg-white text-xs font-semibold text-brand-700">{d.day}</span>
                    <h3 className="font-semibold leading-7">
                      {d.title}
                      {d.date && <span className="ml-2 text-[13px] font-normal text-muted-foreground">{formatDate(d.date, { weekday: "short" })}</span>}
                    </h3>
                    <ul className="mt-2 space-y-2.5">
                      {d.items.map((it) => (
                        <li key={it.id} className="flex gap-3 rounded-2xl border border-border p-2.5">
                          {it.image && <Image src={it.image} alt="" width={64} height={64} className="size-16 shrink-0 rounded-xl object-cover" />}
                          <div className="min-w-0">
                            <p className="text-[13px] text-muted-foreground">{[it.time, it.placeName].filter(Boolean).join(" · ")}</p>
                            <p className="text-[15px] font-medium leading-snug">{it.title}</p>
                            <p className="text-[13px] leading-snug text-muted-foreground">{it.description}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
      <BudgetBar trip={trip} budget={budget} onRemove={onRemove} />
    </div>
  );
}
