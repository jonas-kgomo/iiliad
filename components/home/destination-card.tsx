"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { motion } from "framer-motion";
import type { Destination } from "@/lib/destinations";
import { useIliad } from "@/lib/state/provider";
import { cn } from "@/lib/utils";

export function SaveButton({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const { saved, toggleSaved } = useIliad();
  const on = saved.includes(slug);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from saved` : `Save ${name}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void toggleSaved(slug);
      }}
      className={cn(
        "relative z-20 flex size-10 items-center justify-center rounded-full bg-white/90 text-foreground shadow-sm backdrop-blur transition hover:scale-105 active:scale-95 cursor-pointer",
        className,
      )}
    >
      <Heart className={cn("size-[18px] transition-colors", on ? "fill-rose-500 text-rose-500" : "text-charcoal")} />
    </button>
  );
}

export function DestinationCard({ destination: d, className, index = 0, priority }: { destination: Destination; className?: string; index?: number; priority?: boolean }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay: index * 0.07, ease: [0.22, 1, 0.36, 1] }}
      className={cn("group relative isolate overflow-hidden rounded-3xl bg-muted squircle", className)}
    >
      <Image
        src={d.image}
        alt={d.imageAlt}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
      />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/55 via-black/15 to-transparent" aria-hidden />
      <Link href={`/explore/${d.slug}`} className="absolute inset-0 z-10" aria-label={`Explore ${d.name}`} />
      <SaveButton slug={d.slug} name={d.name} className="absolute right-4 top-4 rounded-xl squircle" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-white/75">{d.region}</p>
          <h3 className="mt-1 font-serif text-3xl leading-tight text-white sm:text-[32px]">{d.name}</h3>
          <p className="mt-1 line-clamp-1 text-sm text-white/85">{d.tagline}</p>
          <p className="mt-2 inline-flex rounded-md bg-white/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur squircle">{d.fromJnb}</p>
        </div>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-charcoal squircle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
          <ArrowUpRight className="size-5" />
        </span>
      </div>
    </motion.article>
  );
}
