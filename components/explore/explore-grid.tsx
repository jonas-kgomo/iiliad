"use client";

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { DestinationCard } from "@/components/home/destination-card";
import { EmptyState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DESTINATIONS } from "@/lib/destinations";

export function ExploreGrid() {
  const interests = useMemo(() => Array.from(new Set(DESTINATIONS.flatMap((d) => d.interests))).sort(), []);
  const [active, setActive] = useState<string | null>(null);
  const list = active ? DESTINATIONS.filter((d) => d.interests.includes(active)) : DESTINATIONS;

  return (
    <>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter destinations by interest">
        <Chip active={active === null} onClick={() => setActive(null)}>
          All
        </Chip>
        {interests.map((i) => (
          <Chip key={i} active={active === i} onClick={() => setActive(active === i ? null : i)} className="capitalize">
            {i}
          </Chip>
        ))}
      </div>
      {list.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((d, i) => (
            <DestinationCard key={d.slug} destination={d} index={i} className="h-[380px]" />
          ))}
        </div>
      ) : (
        <EmptyState icon={<SearchX />} title="Nothing matches that yet" description="Try a different interest." action={<Button variant="outline" onClick={() => setActive(null)}>Clear filter</Button>} />
      )}
    </>
  );
}
