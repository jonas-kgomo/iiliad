import type { BudgetSummary, FlightOption, Trip, TripSnapshot, TravelOption } from "@/lib/wonderful/types";

type BudgetSource = Pick<TripSnapshot, "preferences" | "flights" | "hotels" | "cars" | "selection">;

export function allOptions(trip: Pick<BudgetSource, "flights" | "hotels" | "cars">): TravelOption[] {
  return [...(trip.flights?.options ?? []), ...(trip.hotels?.options ?? []), ...(trip.cars?.options ?? [])];
}

export function selectedOptions(trip: BudgetSource): TravelOption[] {
  const ids = new Set(trip.selection.optionIds);
  return allOptions(trip).filter((o) => ids.has(o.id));
}

export function optionLabel(o: TravelOption): string {
  switch (o.kind) {
    case "flight":
      return `${o.direction === "outbound" ? "Outbound" : "Return"} · ${o.airline} ${o.flightNumber}`;
    case "hotel":
      return `${o.name} · ${o.nights} night${o.nights === 1 ? "" : "s"}`;
    case "car":
      return `${o.model} · ${o.days} day${o.days === 1 ? "" : "s"}`;
  }
}

/**
 * Budget totals sum API-provided prices only — nothing is invented client-side.
 */
export function computeBudget(trip: BudgetSource | Trip): BudgetSummary {
  const sel = selectedOptions(trip);
  const lines = sel.map((o) => ({
    optionId: o.id,
    kind: o.kind,
    label: optionLabel(o),
    amountZar: o.totalPriceZar,
  }));
  const totalZar = lines.reduce((sum, l) => sum + l.amountZar, 0);
  const budgetZar = trip.preferences.budgetZar;
  return {
    totalZar,
    budgetZar,
    remainingZar: budgetZar !== undefined ? budgetZar - totalZar : undefined,
    overBudget: budgetZar !== undefined && totalZar > budgetZar,
    lines,
  };
}

export function selectedFlight(trip: BudgetSource, direction: FlightOption["direction"]) {
  return selectedOptions(trip).find((o): o is FlightOption => o.kind === "flight" && o.direction === direction);
}

/** Apply a selection toggle: one outbound, one return, one hotel, one car at a time. */
export function toggleSelection(trip: BudgetSource, option: TravelOption): string[] {
  const current = new Set(trip.selection.optionIds);
  if (current.has(option.id)) {
    current.delete(option.id);
    return Array.from(current);
  }
  // remove any other selected option of the same slot
  for (const other of selectedOptions(trip)) {
    const sameSlot =
      other.kind === option.kind &&
      (option.kind !== "flight" || (other as FlightOption).direction === option.direction);
    if (sameSlot) current.delete(other.id);
  }
  current.add(option.id);
  return Array.from(current);
}

/** Make sure a proposed selection has at most one option per slot. */
export function normaliseSelection(trip: Pick<BudgetSource, "flights" | "hotels" | "cars">, ids: string[]): string[] {
  const byId = new Map(allOptions(trip).map((o) => [o.id, o]));
  const slots = new Map<string, string>();
  for (const id of ids) {
    const o = byId.get(id);
    if (!o) continue;
    const slot = o.kind === "flight" ? `flight:${o.direction}` : o.kind;
    slots.set(slot, id);
  }
  return Array.from(slots.values());
}
