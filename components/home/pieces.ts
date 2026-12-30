// What the home page photos show through their openings: a live piece and the label the artist would print for it.
import { SITE_URL } from "@/lib/urls";
import { scanUrl } from "@/lib/qr/render";
import type { SizeKey } from "@/lib/earnings";
import { cardSVG, DEFAULT_DESIGN, renderCard, type ArtInfo } from "@/components/qr/card";
import { loadFonts } from "@/components/qr/text";
import type { HeroArt } from "./heroData";

/** Shown until there is a live piece. */
const SAMPLE = { slug: "lemons", title: "Lemons", artist: "", imageUrl: "/photos/home/lemons-800.webp", markups: { small: 1500, medium: 1500, large: 1500, xl: 1500 } } satisfies ArtInfo;

export const pieceInfo = (art: HeroArt | null, markup: Record<SizeKey, number>): ArtInfo =>
  art ? { slug: art.slug, title: art.title, artist: art.artist.name, imageUrl: art.imageUrl, markups: markup } : SAMPLE;

/** The piece's own wall label as an SVG: title, artist, price and a code that opens it. `uid` keeps ids unique on the page. */
export async function pieceLabel(art: HeroArt | null, markup: Record<SizeKey, number>, uid: string) {
  return cardSVG(renderCard(DEFAULT_DESIGN, pieceInfo(art, markup), await loadFonts(), art ? scanUrl(art.slug, art.artist.slug) : `${SITE_URL}/art`, uid));
}
