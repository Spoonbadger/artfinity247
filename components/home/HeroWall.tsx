import Link from "next/link";
import SensitiveImage from "@/components/site/SensitiveImage";
import { scanUrl } from "@/lib/qr/render";
import { HERO_ROOM, roomPhoto } from "@/lib/scenes/roomPhotos";
import { artistPath, artPath } from "@/lib/urls";
import { money } from "@/lib/earnings";
import WallLabel from "./WallLabel";

export type HeroArt = { slug: string; title: string; imageUrl: string; sensitive: string[]; artist: { name: string; slug: string } };

/**
 * The hero: one real piece hung in a real room, with its label on the wall beside it. That picture is the whole idea.
 * Nothing moves. The code scans, so a phone pointed at the screen lands on the buy page.
 */
export default function HeroWall({ art, perPrint, price }: { art: HeroArt; perPrint: number; price: number }) {
  const first = art.artist.name.split(" ")[0];
  const href = artPath(art.artist.slug, art.slug);
  const url = scanUrl(art.slug, art.artist.slug);
  const room = roomPhoto(HERO_ROOM, art.slug);

  return (
    <figure className="w-full">
      {room ? (
        <div className="relative">
          <Link href={href} className="block overflow-hidden bg-[#b9c5c6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={room.src} srcSet={room.srcSet} sizes="(min-width: 1240px) 640px, (min-width: 1024px) 54vw, 100vw" width={1200} height={960} alt={`${art.title} by ${art.artist.name}, framed on a living room wall`} className="block aspect-[5/4] w-full object-cover" fetchPriority="high" />
          </Link>
          <WallLabel url={url} title={art.title} artist={art.artist.name} className="absolute right-[9%] top-[18%] w-[26%] sm:w-[22%]" />
        </div>
      ) : (
        // No room photos in this build: the piece on its own, with its label beside it.
        <div className="flex items-end gap-[5%]">
          <Link href={href} aria-label={`${art.title} by ${art.artist.name}`} className="block min-w-0 flex-1 border-[5px] border-ink bg-white p-[4%]">
            <div className="aspect-[4/5] overflow-hidden">
              <SensitiveImage labels={art.sensitive} light>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art.imageUrl} alt="" className="h-full w-full object-cover" fetchPriority="high" />
              </SensitiveImage>
            </div>
          </Link>
          <WallLabel url={url} title={art.title} artist={art.artist.name} className="w-[25%] shrink-0" />
        </div>
      )}
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[15px] text-ink-2">
        <span>
          <Link href={href} className="font-semibold text-ink no-underline hover:underline">{art.title}</Link> by{" "}
          <Link href={artistPath(art.artist.slug)} className="text-ink no-underline hover:underline">{art.artist.name}</Link>
        </span>
        <span>Medium print {money(price)}. {first} keeps <b className="num text-earned">{money(perPrint)}</b>.</span>
      </figcaption>
    </figure>
  );
}
