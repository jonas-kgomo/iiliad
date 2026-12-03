"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Compass, Menu, X } from "lucide-react";
import { useTravello } from "@/lib/state/provider";
import { cn } from "@/lib/utils";
import { ModeBadge } from "./mode-badge";

const LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/trips", label: "My Trips" },
  { href: "/saved", label: "Saved" },
];

export function Logo({ onDark, className }: { onDark?: boolean; className?: string }) {
  return (
    <Link href="/" aria-label="Travello home" className={cn("group flex items-center gap-2", className)}>
      <span className={cn("flex size-8 items-center justify-center rounded-xl transition-transform group-hover:rotate-12", onDark ? "bg-white text-brand-700" : "bg-brand-600 text-white")}>
        <Compass className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className={cn("font-serif text-[22px] font-medium tracking-tight", onDark ? "text-white" : "text-foreground")}>Travello</span>
    </Link>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const { profile } = useTravello();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const overHero = pathname === "/" && !scrolled && !open;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const initials = (profile?.name ?? "G")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className={cn(
        "z-40 w-full transition-all duration-300",
        pathname === "/" ? "fixed inset-x-0 top-0" : "sticky top-0",
        overHero ? "bg-transparent" : "border-b border-border/70 bg-white/85 backdrop-blur-xl",
      )}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6" aria-label="Main">
        <Logo onDark={overHero} />
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.href + "/");
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                    overHero ? "text-white/90 hover:bg-white/15" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    active && (overHero ? "bg-white/20 text-white" : "bg-muted text-foreground"),
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2">
          <ModeBadge onDark={overHero} className="hidden sm:inline-flex" />
          <Link
            href="/profile"
            aria-label="Profile"
            className={cn(
              "flex size-9 items-center justify-center rounded-full text-[13px] font-semibold ring-2 transition",
              overHero ? "bg-white text-brand-700 ring-white/40" : "bg-brand-600 text-white ring-brand-100 hover:ring-brand-200",
            )}
          >
            {initials}
          </Link>
          <button
            type="button"
            className={cn("flex size-9 items-center justify-center rounded-full md:hidden cursor-pointer", overHero ? "text-white hover:bg-white/15" : "text-foreground hover:bg-muted")}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="border-t border-border bg-white px-4 pb-4 pt-2 md:hidden">
          <ul className="flex flex-col">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-xl px-3 py-3 text-base font-medium text-foreground hover:bg-muted">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/profile" className="block rounded-xl px-3 py-3 text-base font-medium text-foreground hover:bg-muted">
                Profile
              </Link>
            </li>
          </ul>
          <ModeBadge className="mt-2" />
        </div>
      )}
    </header>
  );
}
