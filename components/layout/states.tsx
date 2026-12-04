import Link from "next/link";
import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageContainer({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return <main className={cn("mx-auto w-full px-4 pb-24 pt-8 sm:px-6 sm:pt-12", narrow ? "max-w-3xl" : "max-w-7xl", className)}>{children}</main>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-1 text-xs font-medium uppercase tracking-wide text-brand-700">{eyebrow}</p>}
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{title}</h1>
        {description && <p className="mt-2 leading-snug text-muted-foreground">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: { href: string; label: string } | ReactNode }) {
  const isLink = action && typeof action === "object" && "href" in action && "label" in action;
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-input px-6 py-16 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-tint text-brand-700 [&_svg]:size-7">{icon}</span>
      <h2 className="font-serif text-2xl">{title}</h2>
      {description && <p className="mt-1.5 max-w-md leading-snug text-muted-foreground">{description}</p>}
      {action && (
        <div className="mt-6">
          {isLink ? (
            <Button asChild variant="brand">
              <Link href={(action as { href: string }).href}>{(action as { label: string }).label}</Link>
            </Button>
          ) : (
            (action as ReactNode)
          )}
        </div>
      )}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry }: { title?: string; message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-3xl border border-amber-200 bg-amber-50/60 px-6 py-14 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
        <TriangleAlert className="size-7" />
      </span>
      <h2 className="font-serif text-2xl">{title}</h2>
      {message && <p className="mt-1.5 max-w-md leading-snug text-muted-foreground">{message}</p>}
      <div className="mt-6 flex gap-2">
        {onRetry && (
          <Button variant="brand" onClick={onRetry}>
            Try again
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-64 rounded-3xl" />
      ))}
    </div>
  );
}
