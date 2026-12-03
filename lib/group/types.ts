import type { TravelInterest } from "@/lib/wonderful/types";

export type AccommodationPref = {
  /** minimum stars (0 = any) */
  minStars: number;
  breakfast: boolean;
};

/**
 * One participant's submission. `budgetZar` is PRIVATE financial data:
 *  - in Supabase it lives in `traveller_budgets` (owner-only RLS) and only aggregates are exposed
 *    through `trip_budget_feasibility()`;
 *  - in local demo mode it is stored here but NEVER rendered for anyone but its owner — all UI reads
 *    go through `aggregateGroup()` which only returns counts.
 */
export interface Participant {
  id: string;
  name: string;
  isYou: boolean;
  joinedAt: string;
  submitted: boolean;
  departureCity: string;
  availableDates: string[];
  budgetZar?: number;
  /** destination codes the participant would like (ranked by order) */
  destinationVotes: string[];
  accommodation: AccommodationPref;
  activities: (TravelInterest | string)[];
  constraints: {
    /** hard: destinations this person will not go to */
    excludedDestinations: string[];
    directFlightsOnly: boolean;
    /** hard: minimum consecutive days they can travel */
    minTripDays?: number;
  };
}

export interface GroupTrip {
  code: string;
  name: string;
  ownerId: string;
  createdAt: string;
  /** Heatmap start (ISO). Window is 60 days. */
  windowStart: string;
  tripDays: number;
  /** destinations being considered */
  destinationOptions: string[];
  participants: Participant[];
  /** Trip created from the winning recommendation */
  tripId?: string;
}

/** What the UI is allowed to know about collective budgets. */
export interface BudgetFeasibility {
  respondents: number;
  /** how many participants' (private) budgets cover this option */
  fitCount: number;
  label: "Fits everyone's budget" | "Stretches one person's budget" | "Stretches a few budgets" | "Awaiting budgets";
}

export interface DateWindow {
  start: string;
  end: string;
  /** people available for the whole window */
  everyone: number;
  total: number;
}

export interface Recommendation {
  destination: string;
  score: number; // 0..100
  satisfaction: number; // mean 0..1
  constraintsSatisfied: boolean;
  blockedBy?: string; // non-identifying reason
  budget: BudgetFeasibility;
  reasons: string[];
  window?: DateWindow;
}
