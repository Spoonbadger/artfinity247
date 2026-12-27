import Link from "next/link";
import { artImage } from "@/lib/artImage";
import { money } from "@/lib/earnings";
import { artPath } from "@/lib/urls";
import { cn } from "@/lib/utils";

export type WallPrint = { slug: string; handle: string; title: string; imageUrl: string; artist: string; priceFrom: number };

/** Real pieces hung in rows at their own shapes, all standing on one line, with their labels underneath. */
export default function PrintWall({ art }: { art: WallPrint[] }) {
  return (
    <ul className="art-grid grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
      {art.map((a, i) => (
        <li key={a.slug} className={cn("grid min-w-0", i >= 6 && "hidden lg:grid")}>
          <Link href={artPath(a.handle, a.slug)} className="art-tile group grid min-w-0 content-end gap-3 text-ink no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...artImage(a.imageUrl)} sizes="(min-width: 1024px) 290px, 46vw" alt="" className="max-h-[380px] w-full bg-wall object-contain object-bottom" loading="lazy" decoding="async" />
            <span className="grid min-w-0 gap-0.5">
              <b className="truncate text-[15px] font-semibold leading-snug group-hover:text-scan">{a.title}</b>
              <span className="grid min-w-0 gap-x-2 text-[13.5px] text-ink-2 sm:flex sm:justify-between">
                <span className="truncate">{a.artist}</span>
                <span className="num shrink-0">from <span className="font-semibold text-ink">{money(a.priceFrom)}</span></span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
