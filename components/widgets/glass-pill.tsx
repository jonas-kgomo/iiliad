import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface GlassPillProps extends React.HTMLAttributes<HTMLElement> {
  href?: string;
  icon?: React.ReactNode;
}

/** Frosted-glass emerald pill — the one gradient in the system. */
export function GlassPill({ className, children, icon, href, ...props }: GlassPillProps) {
  const cls = cn(
    "glass-pill inline-flex h-12 items-center gap-2 rounded-full px-7 text-[15px] font-semibold tracking-tight text-white transition-all hover:brightness-110 active:scale-[0.98]",
    className,
  );
  const content = (
    <>
      {icon}
      {children}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} {...(props as object)}>
        {content}
      </Link>
    );
  return (
    <span className={cls} {...props}>
      {content}
    </span>
  );
}
