import Image from "next/image";
import { cn } from "@/lib/utils";

interface PhotoTileProps {
  image: string;
  alt?: string;
  className?: string;
  /** size of the square in px (outer, including border) */
  size?: number;
  rotate?: number;
  caption?: string;
  sizes?: string;
}

/** Small square photo with a thick white rounded border — polaroid / sticker feel. */
export function PhotoTile({ image, alt = "", className, size = 120, rotate = 0, caption, sizes = "200px" }: PhotoTileProps) {
  return (
    <div
      className={cn("relative rounded-[28px] bg-white p-[5px] shadow-float", className)}
      style={{ width: size, height: size, transform: rotate ? `rotate(${rotate}deg)` : undefined }}
    >
      <div className="relative size-full overflow-hidden rounded-[23px]">
        <Image src={image} alt={alt} fill sizes={sizes} className="object-cover" />
        {caption && (
          <span className="absolute inset-x-2 bottom-2 truncate rounded-full bg-black/35 px-2.5 py-1 text-center text-[11px] font-medium text-white backdrop-blur-sm">{caption}</span>
        )}
      </div>
    </div>
  );
}
