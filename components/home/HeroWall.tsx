import Link from "next/link";
import { artImage } from "@/lib/artImage";
import { money, type SizeKey } from "@/lib/earnings";
import { scanUrl } from "@/lib/qr/render";
import { artPath, SITE_URL } from "@/lib/urls";
import { cardSVG, DEFAULT_DESIGN, fromPrice, renderCard, type ArtInfo } from "@/components/qr/card";
import { loadFonts } from "@/components/qr/text";
import { getWallArt, type HeroArt } from "./heroData";
import s from "./HeroWall.module.css";

/** Hangs in the frame until there is a live piece to show. */
const SAMPLE = { slug: "lemons", title: "Lemons", artist: "", imageUrl: "/photos/home/lemons-800.webp", markups: { small: 1500, medium: 1500, large: 1500, xl: 1500 } } satisfies ArtInfo;

/** The small frames on the far walls, measured from the wide photo (the phone one doesn't show them). */
const FRAMES = [
  { left: "5.719%", top: "20.071%", width: "9.335%", aspectRatio: 0.752, transform: "matrix(.9917,-.1289,0,1,0,0)" },
  { left: "17.719%", top: "27.297%", width: "6.003%", aspectRatio: 0.696, transform: "matrix(.9988,.0499,0,1,0,0)" },
  { left: "30.433%", top: "26.349%", width: "9.279%", aspectRatio: 0.76, transform: "matrix(.9976,.0698,0,1,0,0)" },
  { left: "46.62%", top: "25.443%", width: "6.251%", aspectRatio: 0.725, transform: "matrix(.9929,-.1191,0,1,0,0)" },
  { left: "56.373%", top: "21.468%", width: "7.416%", aspectRatio: 0.766, transform: "matrix(.9929,-.1191,0,1,0,0)" },
];

/**
 * The photo behind the home page headline. Any artist's piece hangs in the frame, and the label beside it is the one
 * the artist would print: their title, their price and a code that opens that piece.
 */
export default async function HeroWall({ art, markup }: { art: HeroArt | null; markup: Record<SizeKey, number> }) {
  const info: ArtInfo = art ? { slug: art.slug, title: art.title, artist: art.artist.name, imageUrl: art.imageUrl, markups: markup } : SAMPLE;
  const href = art ? artPath(art.artist.slug, art.slug) : "/art";
  const label = cardSVG(renderCard(DEFAULT_DESIGN, info, await loadFonts(), art ? scanUrl(art.slug, art.artist.slug) : `${SITE_URL}/art`, "hero"));
  const around = await getWallArt(FRAMES.length, art?.slug);
  const by = art ? `${info.title} by ${info.artist}` : info.title;
  return (
    <div className={s.wall}>
      <div className={s.stage}>
        {FRAMES.map((style, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} {...artImage(around[i] ?? SAMPLE.imageUrl, [200, 320, 480])} sizes="13vw" alt="" loading="lazy" decoding="async" className={s.far} style={style} />
        ))}
        <Link href={href} className={s.paper} aria-label={`${by}, prints from ${money(fromPrice(info))}`}>
          <span className={s.mat}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...artImage(info.imageUrl)} sizes="(min-width: 640px) 25vw, 45vw" alt="" fetchPriority="high" />
          </span>
        </Link>
        <Link href={href} className={s.label} tabIndex={-1} aria-hidden="true" dangerouslySetInnerHTML={{ __html: label }} />
        <picture>
          <source media="(min-width: 640px)" srcSet="/photos/home/wall-1600.webp 1600w, /photos/home/wall-2560.webp 2560w, /photos/home/wall-3830.webp 3830w" sizes="(min-width: 1024px) 135vw, 250vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/home/wall-tall-800.webp" srcSet="/photos/home/wall-tall-800.webp 800w, /photos/home/wall-tall-1300.webp 1300w" sizes="115vw" width={1300} height={2480} fetchPriority="high"
            alt="A gallery opening. A framed piece hangs on the white wall with a small Artfinity label and QR code by it." className={s.photo} />
        </picture>
      </div>
    </div>
  );
}
