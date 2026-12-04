import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, Plane } from "lucide-react";
import { PlanTripButton } from "@/components/explore/plan-trip-button";
import { SaveButton } from "@/components/home/destination-card";
import { Badge } from "@/components/ui/badge";
import { DESTINATIONS, getDestination } from "@/lib/destinations";

export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = getDestination((await params).slug);
  return d ? { title: d.name, description: d.description, openGraph: { images: [d.image] } } : { title: "Destination not found" };
}

export default async function DestinationPage({ params }: { params: Promise<{ slug: string }> }) {
  const d = getDestination((await params).slug);
  if (!d) notFound();
  const others = DESTINATIONS.filter((x) => x.slug !== d.slug).slice(0, 3);

  return (
    <main className="pb-24">
      <section className="relative h-[56vh] min-h-[380px] w-full overflow-hidden bg-muted">
        <Image src={d.image} alt={d.imageAlt} fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/20" aria-hidden />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-between px-4 pb-10 pt-6 sm:px-6">
          <Link href="/explore" className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-sm font-medium backdrop-blur transition hover:bg-white">
            <ArrowLeft className="size-4" /> All destinations
          </Link>
          <div className="flex items-end justify-between gap-4">
            <div className="text-white">
              <p className="text-xs font-medium uppercase tracking-wider text-white/80">{d.region}</p>
              <h1 className="mt-1 font-serif text-5xl leading-none sm:text-7xl">{d.name}</h1>
              <p className="mt-3 max-w-xl text-lg leading-snug text-white/90">{d.tagline}</p>
            </div>
            <SaveButton slug={d.slug} name={d.name} className="size-12 shrink-0" />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-12 px-4 pt-12 sm:px-6 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <p className="text-lg leading-snug">{d.description}</p>

          <h2 className="mb-5 mt-12 font-serif text-3xl">Don't miss</h2>
          <ul className="grid gap-5 sm:grid-cols-3">
            {d.highlights.map((h) => (
              <li key={h.title} className="overflow-hidden rounded-3xl border border-border">
                <div className="relative aspect-[4/3] bg-muted">
                  <Image src={h.image} alt={h.title} fill sizes="(min-width: 640px) 25vw, 100vw" className="object-cover" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">{h.title}</h3>
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">{h.blurb}</p>
                </div>
              </li>
            ))}
          </ul>

          {d.gallery.length > 0 && (
            <>
              <h2 className="mb-5 mt-12 font-serif text-3xl">Gallery</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {d.gallery.map((src, i) => (
                  <div key={src} className={`relative overflow-hidden rounded-2xl bg-muted ${i === 0 ? "col-span-2 row-span-2 aspect-square sm:aspect-auto" : "aspect-[4/3]"}`}>
                    <Image src={src} alt={`${d.name} photo ${i + 1}`} fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-border p-6 shadow-soft">
            <h2 className="font-serif text-2xl">At a glance</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Plane className="size-4 text-brand-700" />
                <dt className="sr-only">Flight time</dt>
                <dd>{d.fromJnb}</dd>
              </div>
              <div className="flex items-center gap-3">
                <CalendarDays className="size-4 text-brand-700" />
                <dt className="sr-only">Best time to go</dt>
                <dd>Best time: {d.bestTime}</dd>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="size-4 text-brand-700" />
                <dt className="sr-only">Region</dt>
                <dd>{d.region}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {d.interests.map((i) => (
                <Badge key={i} variant="brand" className="capitalize">
                  {i}
                </Badge>
              ))}
            </div>
            <div className="mt-6">
              <PlanTripButton code={d.code} name={d.name} className="w-full" />
            </div>
          </div>
        </aside>
      </div>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <h2 className="mb-5 font-serif text-3xl">Also worth the flight</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/explore/${o.slug}`} className="group relative block aspect-[4/3] overflow-hidden rounded-3xl bg-muted">
                <Image src={o.image} alt="" fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" aria-hidden />
                <span className="absolute bottom-4 left-5 font-serif text-2xl text-white">{o.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
