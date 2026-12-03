"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "dark" | "brand" | "light";
}

/** Rounded "vibe" chip — black/white in the reference, charcoal/white here. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(({ className, active, tone = "dark", children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={active}
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.97] cursor-pointer",
      active
        ? tone === "brand"
          ? "border-brand-600 bg-brand-600 text-white"
          : "border-charcoal bg-charcoal text-white"
        : "border-border bg-white text-foreground hover:border-charcoal/40 hover:bg-muted",
      className,
    )}
    {...props}
  >
    {children}
  </button>
));
Chip.displayName = "Chip";

/** Numbered step badge (solid circle) from the TravelGPT-style reference. */
export function StepBadge({ n, className, tone = "dark" }: { n: number; className?: string; tone?: "dark" | "brand" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white",
        tone === "brand" ? "bg-brand-600" : "bg-charcoal",
        className,
      )}
    >
      {n}
    </span>
  );
}
