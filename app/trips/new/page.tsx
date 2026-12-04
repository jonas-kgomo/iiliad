"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIliad } from "@/lib/state/provider";

/** Creates an empty trip using the traveller's saved preferences and drops them into the planner. */
export default function NewTripPage() {
  const { ready, createTrip } = useIliad();
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    createTrip({})
      .then((t) => router.replace(`/trips/${t.id}`))
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't start a new trip."));
  }, [ready, createTrip, router]);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      {error ? (
        <>
          <TriangleAlert className="size-8 text-amber-600" />
          <p className="max-w-sm leading-snug text-muted-foreground">{error}</p>
          <Button variant="brand" onClick={() => location.reload()}>
            Try again
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="size-7 animate-spin text-brand-600" />
          <p className="text-sm text-muted-foreground">Starting a new trip…</p>
        </>
      )}
    </div>
  );
}
