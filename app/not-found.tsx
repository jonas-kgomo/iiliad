import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Compass className="size-7" />
      </span>
      <h1 className="font-serif text-4xl">Off the map</h1>
      <p className="mt-3 leading-snug text-muted-foreground">We couldn't find that page. Let's get you back to somewhere beautiful.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild variant="brand" size="lg">
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/explore">Explore</Link>
        </Button>
      </div>
    </main>
  );
}
