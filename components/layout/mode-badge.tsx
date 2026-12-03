"use client";

import { useTravello } from "@/lib/state/provider";
import { cn } from "@/lib/utils";

/** Small, unobtrusive "Mock mode / Live" indicator. */
export function ModeBadge({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { status, forceMock } = useTravello();
  if (!status) return null;
  let label = "Mock mode";
  let dot = "bg-amber-400";
  let title = status.message;
  if (status.mode === "live" && forceMock) {
    label = "Live → mock fallback";
    title = "Live mode is selected but this browser is using the mock agent (dev fallback).";
  } else if (status.mode === "live") {
    if (status.configured) {
      label = "Live";
      dot = "bg-emerald-400";
    } else {
      label = "Live · setup needed";
      dot = "bg-red-400";
    }
  }
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
        onDark ? "bg-white/15 text-white backdrop-blur" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  );
}
