// The real piece and real numbers behind the home hero and /how-it-works, so both pages tell the same story.
import { prisma } from "@/lib/prisma";
import { breakdown, type SizeKey } from "@/lib/earnings";
import { displayName, PUBLIC_ART } from "@/components/browse/data";
import { FEATURED_OK } from "@/lib/aiUse";

export type HeroArt = { slug: string; title: string; imageUrl: string; sensitive: string[]; artist: { name: string; slug: string } };

const select = {
  slug: true, title: true, imageUrl: true, sensitive: true,
  markupSmall: true, markupMedium: true, markupLarge: true, markupXl: true,
  artist: { select: { name: true, artist_name: true, slug: true } },
} as const;

// Featured: safe for work and made without AI (lib/aiUse.ts).
const live = { ...PUBLIC_ART, ...FEATURED_OK, status: "APPROVED" as const, sensitive: { isEmpty: true } };

async function getHeroArt() {
  // A different live, safe-for-work piece every hour. Picked on the server, so the first paint already has it
  // (no swap, no layout shift). Hourly, not per visit, so its room photo comes from the CDN for nearly everyone.
  const n = await prisma.artwork.count({ where: live });
  const thisHour = n ? await prisma.artwork.findFirst({ where: live, orderBy: { id: "asc" }, skip: Math.floor(Date.now() / 36e5) % n, select }) : null;
  // Fallback, as before: the best-selling safe piece, then the newest public one.
  return (
    thisHour ??
    (await prisma.artwork.findFirst({ where: live, orderBy: [{ OrderItem: { _count: "desc" } }, { createdAt: "asc" }], select })) ??
    (await prisma.artwork.findFirst({ where: { ...PUBLIC_ART, ...FEATURED_OK }, orderBy: { createdAt: "desc" }, select }))
  );
}

export async function getHeroData() {
  const hero = await getHeroArt();
  const markup: Record<SizeKey, number> = {
    small: hero?.markupSmall ?? (hero ? 0 : 1000),
    medium: hero?.markupMedium ?? (hero ? 0 : 1500),
    large: hero?.markupLarge ?? 0,
    xl: hero?.markupXl ?? 0,
  };
  const perPrint = breakdown("medium", markup.medium).artist;
  const price = breakdown("medium", markup.medium).price;
  const heroArt: HeroArt | null = hero
    ? { slug: hero.slug!, title: hero.title, imageUrl: hero.imageUrl, sensitive: hero.sensitive, artist: { name: displayName(hero.artist), slug: hero.artist.slug } }
    : null;
  return { heroArt, markup, perPrint, price };
}

/** Image URLs for the small frames in the background of the hero photo: newest pieces, one per artist before any repeats. */
export async function getWallArt(count: number, notSlug?: string): Promise<string[]> {
  const rows = await prisma.artwork.findMany({ where: live, orderBy: { createdAt: "desc" }, take: 60, select: { slug: true, imageUrl: true, artistId: true } });
  const pool = rows.filter((r) => r.slug !== notSlug);
  const seen = new Set<string>();
  const first = pool.filter((r) => !seen.has(String(r.artistId)) && seen.add(String(r.artistId)));
  const urls = [...first, ...pool.filter((r) => !first.includes(r))].map((r) => r.imageUrl);
  return urls.length ? Array.from({ length: count }, (_, i) => urls[i % urls.length]) : [];
}
