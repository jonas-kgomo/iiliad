import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "bg-muted text-foreground",
      brand: "bg-brand-50 text-brand-700",
      solid: "bg-brand-600 text-white",
      outline: "border border-border text-muted-foreground",
      warn: "bg-amber-50 text-amber-800",
      danger: "bg-red-50 text-red-700",
      dark: "bg-charcoal text-white",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
