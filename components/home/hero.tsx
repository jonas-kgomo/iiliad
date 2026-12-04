"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PlannerForm } from "./planner-form";

function CoastPhoto() {
  return (
    <figure className="relative mx-auto aspect-[1.65] w-full max-w-[23rem] overflow-hidden rounded-[1.75rem] bg-brand-100 squircle lg:aspect-[1.12] lg:max-w-[21rem]">
      <Image
        src="/images/capetown-camps.jpg"
        alt="Turquoise water and white sand on the Cape Town coast"
        fill
        sizes="(max-width: 432px) calc(100vw - 40px), (max-width: 1023px) 368px, 336px"
        className="object-cover"
      />
      <figcaption className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4">
        <Link
          href="/explore/cape-town"
          className="group inline-flex max-w-full items-center gap-3 rounded-xl bg-white py-1.5 pl-1.5 pr-3.5 text-left shadow-soft squircle focus-visible:outline-white"
        >
          <Image
            src="/images/capetown-hero.jpg"
            alt=""
            width={48}
            height={44}
            className="h-10 w-12 shrink-0 rounded-lg object-cover squircle"
          />
          <span>
            <span className="block text-sm font-semibold">Cape Town</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Western Cape</span>
          </span>
          <ArrowUpRight aria-hidden="true" className="ml-1 size-4 shrink-0 text-brand-700 transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </figcaption>
    </figure>
  );
}

export function Hero() {
  const [leaving, setLeaving] = useState(false);
  const reduce = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden bg-tint/45">
      <div className="mx-auto max-w-[67rem] px-5 pb-12 pt-24 sm:px-6 sm:pb-16 sm:pt-28 lg:pb-24 lg:pt-32">
        <motion.div
          animate={leaving && !reduce ? { opacity: 0, y: -16 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
          className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12"
        >
          <div className="mx-auto w-full max-w-xl lg:mx-0">
            <h1 className="font-serif text-[clamp(2.65rem,6.4vw,4.75rem)] leading-none">
              Where to next?
            </h1>
            <p className="mt-3 max-w-md text-base leading-snug text-muted-foreground sm:text-lg">
              Plan a trip through South Africa in your own words.
            </p>
            <div className="mt-6 sm:mt-8 [&>form]:squircle [&_textarea]:squircle [&_button[type=submit]]:rounded-xl [&_button[type=submit]]:squircle">
              <PlannerForm onLeaving={() => setLeaving(true)} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
              <p className="text-muted-foreground">
                Powered by <span className="font-semibold text-brand-800">Wonderful Assistant</span>
              </p>
              <Link href="/explore" className="inline-flex items-center gap-1.5 py-1 text-brand-700 underline-offset-4 hover:underline">
                Explore South Africa <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
          <CoastPhoto />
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
