import Link from "next/link";
import { ArrowRight, Plane, Sparkles, Users, Wallet } from "lucide-react";
import { DestinationCard } from "@/components/home/destination-card";
import { Hero } from "@/components/home/hero";
import { SiteFooter } from "@/components/layout/site-footer";
import { StepBadge } from "@/components/ui/chip";
import { Button } from "@/components/ui/button";
import { DESTINATIONS } from "@/lib/destinations";

const SPANS = ["lg:col-span-3 lg:h-[440px]", "lg:col-span-3 lg:h-[440px]", "lg:col-span-2 lg:h-[380px]", "lg:col-span-2 lg:h-[380px]", "lg:col-span-2 lg:h-[380px]"];

export default function HomePage() {
  return (
    <main>
      <Hero />

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6" aria-labelledby="destinations-heading">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-brand-600">Curated for you</p>
            <h2 id="destinations-heading" className="mt-2 font-serif text-4xl sm:text-5xl">
              Five places worth the flight
            </h2>
            <p className="mt-3 max-w-xl leading-snug text-muted-foreground">From the Atlantic seaboard to the Big Five at dawn — start with a destination, or just tell Iliad what you're after.</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/explore">
              See all destinations <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {DESTINATIONS.map((d, i) => (
            <DestinationCard key={d.slug} destination={d} index={i} className={`h-[340px] ${SPANS[i]}`} />
          ))}
        </div>
      </section>

      <section className="bg-tint">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="text-sm font-medium text-brand-600">How Iliad works</p>
            <h2 className="mt-2 font-serif text-4xl sm:text-5xl">One conversation, one trip</h2>
            <p className="mt-4 max-w-md leading-snug text-muted-foreground">No tabs, no comparison spreadsheets. Describe the trip you'd like — Iliad does the searching, you stay in control of what's booked.</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3 lg:gap-5">
            {[
              { icon: Sparkles, title: "Describe it", body: "Tell us where, when and who. Natural language is fine." },
              { icon: Plane, title: "Compare live", body: "Flights, stays and cars appear as you chat. Tap to select, refine to taste." },
              { icon: Wallet, title: "Approve & pay", body: "Review every line item, then confirm. Nothing is charged until you say so." },
            ].map((s, i) => (
              <li key={s.title} className="rounded-3xl bg-white p-6 shadow-soft">
                <div className="flex items-center justify-between">
                  <StepBadge n={i + 1} />
                  <s.icon className="size-5 text-brand-600" />
                </div>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand-700 px-8 py-14 text-white sm:px-14">
          <div className="relative z-10 max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Users className="size-3.5" /> Group travel
            </span>
            <h2 className="mt-4 font-serif text-4xl sm:text-5xl">Travelling with friends?</h2>
            <p className="mt-4 leading-snug text-white/80">
              Share one link. Everyone adds their own dates, destination wishes and must-haves. Iliad finds the dates that work and recommends trips that satisfy the whole group — and individual budgets always stay private.
            </p>
            <Button asChild size="lg" className="mt-8 bg-white text-charcoal hover:bg-brand-50">
              <Link href="/group/new">
                Start a group trip <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/60" aria-hidden />
          <div className="pointer-events-none absolute -bottom-32 right-24 size-72 rounded-full bg-brand-800/60" aria-hidden />
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
