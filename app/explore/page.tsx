import type { Metadata } from "next";
import { ExploreGrid } from "@/components/explore/explore-grid";
import { PageContainer, PageHeader } from "@/components/layout/states";

export const metadata: Metadata = { title: "Explore South Africa" };

export default function ExplorePage() {
  return (
    <PageContainer>
      <PageHeader eyebrow="Explore" title="Where would you like to go?" description="Five very different corners of South Africa. Save the ones you love and let Travello plan the rest." />
      <ExploreGrid />
    </PageContainer>
  );
}
