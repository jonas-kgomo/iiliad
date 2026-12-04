"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Compass } from "lucide-react";
import { PhotoTile } from "@/components/widgets/photo-tile";
import { PlaceCard } from "@/components/widgets/place-card";
import { DESTINATIONS, IMAGES } from "@/lib/destinations";
import { cn } from "@/lib/utils";
import { PlannerForm } from "./planner-form";

function Float({ children, delay = 0, amplitude = 6, duration = 8, className }: { children: React.ReactNode; delay?: number; amplitude?: number; duration?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.3 + delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div animate={reduce ? undefined : { y: [0, -amplitude, 0] }} transition={{ duration, repeat: Infinity, ease: "easeInOut", delay }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

const THUMB_TILT = ["-rotate-6", "rotate-3", "-rotate-2", "rotate-6", "-rotate-3"];

export function Hero() {
  const [leaving, setLeaving] = useState(false);
  const reduce = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden bg-tint/60">
      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-28 sm:px-6 sm:pb-20">
        <motion.div
          animate={leaving ? { opacity: 0, y: -24, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="relative z-10 mx-auto max-w-[620px] text-center"
        >
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3.5 py-1.5 text-[13px] font-medium text-brand-700"
          >
            <Compass className="size-3.5" /> AI travel concierge · South Africa
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05 }}
            className="font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[0.98] text-foreground"
          >
            Where to next?
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="mx-auto mt-4 max-w-md text-lg text-muted-foreground sm:text-xl"
          >
            Your personal AI travel concierge.
          </motion.p>

          {/* Small screens: the destination photos become a compact row of thumbnails. */}
          <motion.ul
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-6 flex items-center justify-center lg:hidden"
            aria-label="Destinations"
          >
            {DESTINATIONS.map((d, i) => (
              <li key={d.slug} className={cn("-ml-2 first:ml-0", THUMB_TILT[i % THUMB_TILT.length])}>
                <Link
                  href={`/explore/${d.slug}`}
                  aria-label={`Explore ${d.name}`}
                  className="relative block size-14 overflow-hidden rounded-2xl bg-muted shadow-soft ring-[3px] ring-white transition-transform hover:-translate-y-0.5 sm:size-16"
                >
                  <Image src={d.image} alt="" fill sizes="64px" className="object-cover" />
                </Link>
              </li>
            ))}
          </motion.ul>

          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25 }} className="mt-8 text-left">
            <PlannerForm onLeaving={() => setLeaving(true)} />
          </motion.div>

          <Link href="/explore" className="mt-6 inline-flex items-center gap-1.5 text-sm text-brand-700 underline-offset-4 hover:underline">
            Or explore South Africa first <ArrowRight className="size-4" />
          </Link>
        </motion.div>

        {/* Large screens: small photo tiles and place cards in the margins, as accents only. */}
        <motion.div animate={leaving ? { opacity: 0 } : { opacity: 1 }} transition={{ duration: 0.4 }} className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <Float className="absolute left-6 top-36 xl:left-12" delay={0.1}>
            <PhotoTile image={IMAGES.krugerElephant} size={128} rotate={-6} sizes="128px" caption="Kruger" />
          </Float>
          <Float className="absolute left-[168px] top-[272px] hidden xl:block" delay={0.5} amplitude={8} duration={10}>
            <PhotoTile image={IMAGES.lagoon} size={104} rotate={5} sizes="104px" />
          </Float>
          <Float className="absolute left-6 top-[430px] hidden xl:block" delay={0.3} duration={9}>
            <PlaceCard image={IMAGES.tableMountain} name="Table Mountain" meta="Cape Town · 2h 05m flight" size="sm" className="w-[264px] shadow-soft" />
          </Float>

          <Float className="absolute right-6 top-40 xl:right-16" delay={0.2} amplitude={8} duration={9}>
            <PhotoTile image={IMAGES.durban} size={120} rotate={6} sizes="120px" caption="Durban" />
          </Float>
          <Float className="absolute right-6 top-[340px] hidden w-[264px] xl:block" delay={0.4} duration={10}>
            <div className="relative h-[168px]">
              <PlaceCard image={IMAGES.bokaap} name="Bo-Kaap" meta="Cape Town · 2h 05m flight" size="sm" className="absolute inset-x-0 top-0 -rotate-3 shadow-soft" />
              <PlaceCard image={IMAGES.durbanGolden} name="Golden Mile" meta="Durban · 1h 15m flight" size="sm" className="absolute inset-x-0 top-[50px] rotate-2 shadow-soft" />
              <PlaceCard image={IMAGES.knysna} name="Knysna Heads" meta="Garden Route · 1h 45m flight" size="sm" className="absolute inset-x-0 top-[100px] -rotate-1 shadow-soft" />
            </div>
          </Float>
        </motion.div>
      </div>

      <AnimatePresence>
        {leaving && !reduce && (
          <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-50 bg-white"
            initial={{ clipPath: "circle(0% at 50% 62%)" }}
            animate={{ clipPath: "circle(150% at 50% 62%)" }}
            transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1], delay: 0.1 }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
