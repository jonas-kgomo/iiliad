"use client";

import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Compass } from "lucide-react";
import { GlassPill } from "@/components/widgets/glass-pill";
import { PhotoTile } from "@/components/widgets/photo-tile";
import { PlaceCard } from "@/components/widgets/place-card";
import { IMAGES } from "@/lib/destinations";
import { PlannerForm } from "./planner-form";

function Float({ children, delay = 0, amplitude = 8, duration = 7, className }: { children: React.ReactNode; delay?: number; amplitude?: number; duration?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.35 + delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div animate={reduce ? undefined : { y: [0, -amplitude, 0] }} transition={{ duration, repeat: Infinity, ease: "easeInOut", delay }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const [leaving, setLeaving] = useState(false);
  const reduce = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden bg-charcoal">
      <Image src={IMAGES.hero} alt="Aerial view of Table Mountain and Table Bay, Cape Town" fill priority sizes="100vw" className="object-cover object-[50%_40%]" />
      <div className="absolute inset-0 bg-black/25" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/35 to-transparent" aria-hidden />

      <div className="relative mx-auto grid min-h-[100svh] max-w-7xl items-center gap-10 px-4 pb-16 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-6 lg:pt-24">
        <motion.div animate={leaving ? { opacity: 0, y: -24, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: "easeInOut" }} className="max-w-[640px]">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur"
          >
            <Compass className="size-3.5" /> AI travel concierge · South Africa
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05 }}
            className="font-serif text-[clamp(3.25rem,8vw,6rem)] font-normal leading-[0.98] text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.25)]"
          >
            Where to next?
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="mt-4 max-w-md text-lg text-white/90 sm:text-xl [text-shadow:0_1px_12px_rgba(0,0,0,0.3)]"
          >
            Your personal AI travel concierge.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25 }} className="mt-8">
            <PlannerForm onLeaving={() => setLeaving(true)} />
          </motion.div>
        </motion.div>

        {/* Widget collage — overlapping place cards, polaroid tiles and a glass pill */}
        <motion.div animate={leaving ? { opacity: 0, x: 40 } : { opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="relative hidden h-[600px] lg:block" aria-hidden>
          <Float className="absolute right-6 top-2 z-10" delay={0.1} amplitude={10} duration={8}>
            <PhotoTile image={IMAGES.krugerElephant} size={178} rotate={4} sizes="200px" caption="Kruger" />
          </Float>
          <Float className="absolute left-0 top-[132px] z-20" delay={0.3} amplitude={7}>
            <PlaceCard image={IMAGES.tableMountain} name="Table Mountain" meta="Cape Town · 2h 05m from JNB" className="w-[330px]" />
          </Float>
          <Float className="absolute right-0 top-[272px] z-30" delay={0.5} amplitude={9} duration={9}>
            <PlaceCard image={IMAGES.knysna} name="Knysna Heads" meta="Garden Route · 1h 45m from JNB" className="w-[340px]" />
          </Float>
          <Float className="absolute left-10 top-[346px] z-10" delay={0.7} amplitude={11} duration={10}>
            <PhotoTile image={IMAGES.stadium} size={150} rotate={-6} sizes="180px" caption="Durban" />
          </Float>
          <Float className="absolute right-12 top-[470px] z-30" delay={0.9} amplitude={6}>
            <GlassPill href="/explore" icon={<Compass className="size-[18px]" />} aria-hidden={false}>
              Explore South Africa
            </GlassPill>
          </Float>
        </motion.div>
      </div>

      <AnimatePresence>
        {leaving && !reduce && (
          <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-50 bg-white"
            initial={{ clipPath: "circle(0% at 30% 62%)" }}
            animate={{ clipPath: "circle(150% at 30% 62%)" }}
            transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1], delay: 0.1 }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
