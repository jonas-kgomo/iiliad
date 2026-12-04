"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { PhotoTile } from "@/components/widgets/photo-tile";
import { IMAGES } from "@/lib/destinations";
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

export function Hero() {
  const [leaving, setLeaving] = useState(false);
  const reduce = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden bg-tint/35">
      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-6 sm:pb-24 sm:pt-32">
        <motion.div
          animate={leaving ? { opacity: 0, y: -24, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="relative z-10 mx-auto max-w-xl text-center"
        >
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
            className="mx-auto mt-4 max-w-md text-base text-muted-foreground sm:text-lg"
          >
            Plan a trip through South Africa in your own words.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25 }} className="mt-8 sm:mt-10">
            <PlannerForm onLeaving={() => setLeaving(true)} />
            <p className="mt-4 text-sm text-muted-foreground">
              Powered by <span className="font-semibold text-brand-800">Wonderful Assistant</span>
            </p>
          </motion.div>

          <Link href="/explore" className="mt-8 inline-flex items-center gap-1.5 text-sm text-brand-700 underline-offset-4 hover:underline">
            Or explore South Africa first <ArrowRight className="size-4" />
          </Link>
        </motion.div>

        {/* Decorative photos leave the planner clear and centered. */}
        <motion.div animate={leaving ? { opacity: 0 } : { opacity: 1 }} transition={{ duration: 0.4 }} className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <Float className="absolute left-6 top-36 xl:left-12" delay={0.1}>
            <PhotoTile image={IMAGES.krugerElephant} size={128} rotate={-6} sizes="128px" caption="Kruger" />
          </Float>
          <Float className="absolute right-6 top-40 xl:right-16" delay={0.2} amplitude={8} duration={9}>
            <PhotoTile image={IMAGES.durban} size={120} rotate={6} sizes="120px" caption="Durban" />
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
