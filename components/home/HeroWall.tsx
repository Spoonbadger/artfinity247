import Link from "next/link";
import QRCode from "@/components/af/QRCode";
import SensitiveImage from "@/components/site/SensitiveImage";
import { scanUrl } from "@/lib/qr/render";
import { artistPath, artPath } from "@/lib/urls";
import { money } from "@/lib/earnings";

export type HeroArt = { slug: string; title: string; imageUrl: string; sensitive: string[]; artist: { name: string; slug: string } };

/**
 * The hero: one real piece, framed, with its real code card beside it, like a painting and its wall label.
 * Nothing moves. The code scans, so a phone pointed at the screen lands on the buy page.
 */
export default function HeroWall({ art, perPrint, price }: { art: HeroArt; perPrint: number; price: number }) {
  const first = art.artist.name.split(" ")[0];
  const href = artPath(art.artist.slug, art.slug);

  return (
    <figure className="mx-auto w-full max-w-[560px]">
      <div className="flex items-end gap-[5%]">
        <Link href={href} aria-label={`${art.title} by ${art.artist.name}`} className="block min-w-0 flex-1 border-[5px] border-ink bg-white p-[4%] shadow-[0_22px_40px_-14px_rgba(21,22,27,.45)]">
          <div className="aspect-[4/5] overflow-hidden">
            <SensitiveImage labels={art.sensitive} light>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={art.imageUrl} alt="" className="h-full w-full object-cover" fetchPriority="high" />
            </SensitiveImage>
          </div>
        </Link>
        <div className="w-[23%] shrink-0 rounded-[4px] border border-line bg-white p-[2%]">
          <QRCode value={scanUrl(art.slug, art.artist.slug)} dots="rounded" eyes="frame" eyeColor="#8b2a4b" />
          <b className="mt-1.5 block text-[13px] leading-tight text-ink">Scan to buy a print</b>
        </div>
      </div>
      <figcaption className="mt-5 text-[15px] text-ink-2">
        <Link href={href} className="font-semibold text-ink no-underline hover:underline">{art.title}</Link> by{" "}
        <Link href={artistPath(art.artist.slug)} className="text-ink no-underline hover:underline">{art.artist.name}</Link>
        <span className="block">
          Medium print {money(price)}. {first} keeps <b className="num text-earned">{money(perPrint)}</b>.
        </span>
      </figcaption>
    </figure>
  );
}
