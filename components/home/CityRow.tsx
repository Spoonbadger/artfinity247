import Link from "next/link";
import { CARD_ROOMS, roomPhoto } from "@/lib/scenes/roomPhotos";

export type CityCard = { slug: string; name: string; pieces: number; art: { slug: string; title: string; imageUrl: string }[] };

/** The biggest few places, each shown as a room with a print from there on the wall. */
export default function CityRow({ cities }: { cities: CityCard[] }) {
  if (!cities.length) return null;
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 lg:gap-6 [scrollbar-width:none]">
      {cities.map((c, i) => {
        const art = c.art[0];
        const room = art ? roomPhoto(CARD_ROOMS[i % CARD_ROOMS.length], art.slug) : null;
        return (
          <li key={c.slug} className="w-[72%] shrink-0 snap-start sm:w-auto">
            <Link href={`/scenes/${c.slug}`} className="group grid gap-3 text-ink no-underline">
              <span className="block aspect-[5/4] overflow-hidden bg-wall">
                {art && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={room?.src ?? art.imageUrl} srcSet={room?.srcSet} sizes="(min-width: 1024px) 290px, (min-width: 640px) 46vw, 72vw" alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                )}
              </span>
              <span className="flex items-baseline justify-between gap-3">
                <b className="t-section truncate group-hover:text-scan">{c.name}</b>
                <span className="t-small num shrink-0">{c.pieces} {c.pieces === 1 ? "piece" : "pieces"}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
