import type { Metadata } from "next";
import { TripWorkspace } from "@/components/planner/workspace";

export const metadata: Metadata = { title: "Plan your trip" };

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TripWorkspace tripId={id} />;
}
