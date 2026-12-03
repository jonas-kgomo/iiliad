"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

export const ItineraryMap = dynamic(() => import("./itinerary-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full min-h-[240px] rounded-3xl" />,
});
