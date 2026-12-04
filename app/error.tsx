"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
        <TriangleAlert className="size-7" />
      </span>
      <h1 className="font-serif text-4xl">Something went wrong</h1>
      <p className="mt-3 leading-snug text-muted-foreground">An unexpected error interrupted this page. Your trips are safe — they're saved on your device.</p>
      <Button onClick={reset} variant="brand" size="lg" className="mt-8">
        Try again
      </Button>
    </main>
  );
}
