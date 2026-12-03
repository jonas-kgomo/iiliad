"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatZar } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BudgetSummary, OptionKind, Trip } from "@/lib/wonderful/types";

const KIND_LABEL: Record<OptionKind, string> = { flight: "Flight", hotel: "Stay", car: "Car" };

export function BudgetBar({ trip, budget, onRemove }: { trip: Trip; budget: BudgetSummary; onRemove: (optionId: string) => void }) {
  const hasSelection = budget.lines.length > 0;
  const pct = budget.budgetZar ? Math.min(100, (budget.totalZar / budget.budgetZar) * 100) : 0;
  const near = !budget.overBudget && budget.budgetZar !== undefined && pct >= 85;
  const hasFlight = budget.lines.some((l) => l.kind === "flight");

  return (
    <div className="border-t border-border bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6" aria-label="Running budget">
      <AnimatePresence initial={false}>
        {budget.overBudget && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden" role="alert">
            <div className="mb-3 flex items-start gap-2.5 rounded-2xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <p>
                You're <b>{formatZar(Math.abs(budget.remainingZar ?? 0))}</b> over your {formatZar(budget.budgetZar)} budget. Try a cheaper hotel or ask Travello to “find cheaper options”.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[180px] flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Running total</p>
            {budget.budgetZar !== undefined && <p className="text-xs text-muted-foreground">of {formatZar(budget.budgetZar)}</p>}
          </div>
          <p className={cn("font-serif text-2xl tabular-nums leading-tight", budget.overBudget && "text-red-700")}>{formatZar(budget.totalZar)}</p>
          {budget.budgetZar !== undefined && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={budget.budgetZar} aria-valuenow={Math.min(budget.totalZar, budget.budgetZar)} aria-label="Budget used">
              <motion.div className={cn("h-full rounded-full", budget.overBudget ? "bg-red-500" : near ? "bg-amber-500" : "bg-brand-600")} initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 140, damping: 22 }} />
            </div>
          )}
          {budget.budgetZar !== undefined && hasSelection && !budget.overBudget && <p className="mt-1 text-xs text-muted-foreground">{formatZar(budget.remainingZar)} left</p>}
          {budget.budgetZar === undefined && <p className="mt-1 text-xs text-muted-foreground">Set a budget in preferences to track it.</p>}
        </div>
        <Button asChild={hasSelection} variant="brand" size="lg" disabled={!hasSelection} className="shrink-0">
          {hasSelection ? <Link href={`/trips/${trip.id}/review`}>Review &amp; book →</Link> : <span>Review &amp; book →</span>}
        </Button>
      </div>

      {hasSelection ? (
        <ul className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5" aria-label="Selected items">
          {budget.lines.map((l) => (
            <li key={l.optionId} className="flex shrink-0 items-center gap-1.5 rounded-full bg-tint py-1 pl-3 pr-1.5 text-xs">
              <span className="font-medium text-brand-800">{KIND_LABEL[l.kind]}</span>
              <span className="max-w-[9rem] truncate text-muted-foreground">{l.label.split(" · ")[1] ?? l.label}</span>
              <span className="font-semibold tabular-nums">{formatZar(l.amountZar)}</span>
              <button type="button" aria-label={`Remove ${l.label}`} onClick={() => onRemove(l.optionId)} className="flex size-5 items-center justify-center rounded-full text-muted-foreground transition hover:bg-white hover:text-foreground cursor-pointer">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2.5 text-xs text-muted-foreground">Pick a flight, stay or car — your total updates as you go.</p>
      )}
      {hasSelection && !hasFlight && <p className="mt-2 text-xs text-amber-700">No flight selected yet — totals only include what you've chosen.</p>}
    </div>
  );
}
