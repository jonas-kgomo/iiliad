import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface PlaceCardProps {
  image: string;
  alt?: string;
  name: string;
  meta?: string;
  className?: string;
  href?: string;
  trailing?: React.ReactNode;
  size?: "sm" | "md";
  as?: "div" | "button";
}

/**
 * Wide white rounded "place card": small rounded photo thumbnail, bold name, light grey meta.
 * (Widget language from the design reference.)
 */
export function PlaceCard({ image, alt = "", name, meta, className, href, trailing, size = "md" }: PlaceCardProps) {
  const body = (
    <>
      <div className={cn("relative shrink-0 overflow-hidden rounded-2xl", size === "md" ? "size-14" : "size-11")}>
        <Image src={image} alt={alt} fill sizes="64px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1 pr-1">
        <p className={cn("truncate font-semibold leading-tight text-foreground", size === "md" ? "text-[17px]" : "text-sm")}>{name}</p>
        {meta && <p className={cn("truncate text-muted-foreground", size === "md" ? "mt-0.5 text-sm" : "mt-0.5 text-xs")}>{meta}</p>}
      </div>
      {trailing}
    </>
  );
  const cls = cn(
    "flex items-center gap-3.5 rounded-3xl bg-white p-2.5 pr-5 shadow-float ring-1 ring-black/[0.03]",
    href && "transition-transform hover:-translate-y-0.5",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  return <div className={cls}>{body}</div>;
}
