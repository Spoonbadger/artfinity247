import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { basePrices } from "@/lib/artwork_price";
import { Brushed } from "@/components/af/Brush";
import { HungArt } from "@/components/browse/ArtCard";
import ClaimHandle from "@/components/home/ClaimHandle";
import CodeNote from "@/components/qr/CodeNote";
import HeroWall from "@/components/home/HeroWall";
import { getHeroData } from "@/components/home/heroData";
import PrintWall from "@/components/home/PrintWall";
import CityRow from "@/components/home/CityRow";
import HowItWorks from "@/components/home/HowItWorks";
import EarningsCalculator from "@/components/home/EarningsCalculator";
import { getArtists, getCities, displayName, PUBLIC_ART } from "@/components/browse/data";
import { FEATURED_OK } from "@/lib/aiUse";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Artfinity · Sell prints of your art with a QR code" }, alternates: { canonical: "/" } };

// Safe for work and made without AI: the home page is a featured spot (lib/aiUse.ts).
const SAFE = { ...PUBLIC_ART, ...FEATURED_OK, sensitive: { isEmpty: true } };

/** Most-sold approved, safe-for-work pieces for the grid under the hero. */
async function getPopular() {
  const rows = await prisma.artwork.findMany({
    where: SAFE,
    orderBy: [{ OrderItem: { _count: "desc" } }, { createdAt: "desc" }],
    take: 8,
    select: { slug: true, title: true, imageUrl: true, markupSmall: true, artist: { select: { slug: true, name: true, artist_name: true } } },
  });
  return rows.map((a) => ({ slug: a.slug!, handle: a.artist.slug, title: a.title, imageUrl: a.imageUrl, artist: displayName(a.artist), priceFrom: basePrices.small + (a.markupSmall ?? 0) }));
}

/** The biggest few places (NYC neighborhoods, cities elsewhere), each with a real piece. */
async function getCityCards() {
  const cities = (await getCities()).slice(0, 4);
  return Promise.all(
    cities.map(async (c) => ({
      slug: c.slug, name: c.name, pieces: c.pieces,
      art: (await prisma.artwork.findMany({ where: { ...SAFE, artist: { citySlug: c.slug } }, orderBy: { createdAt: "desc" }, take: 1, select: { slug: true, title: true, imageUrl: true } })).map((a) => ({ ...a, slug: a.slug! })),
    })),
  );
}

export default async function Home(props: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const searchParams = await props.searchParams;
  const [{ heroArt, perPrint, price }, artists, popular, cities] = await Promise.all([getHeroData(), getArtists({ take: 4, pieces: 1, featured: true }), getPopular(), getCityCards()]);

  return (
    <>
      {searchParams?.code === "unknown" && <CodeNote kind="unknown" />}
      {/* HERO: what it is, the sign-up for artists, and the way in for buyers */}
      <section className="mx-auto grid max-w-[1240px] items-center gap-8 px-4 pb-12 pt-6 sm:px-6 md:pt-8 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:pb-16">
        <div className="min-w-0">
          <h1 className="display text-[54px] sm:text-[84px] lg:text-[88px]">
            Take every painting to <Brushed color="var(--af-sticker)"><span className="text-scan">infinity.</span></Brushed>
          </h1>
          <p className="mt-5 max-w-[34ch] text-[18px] leading-snug text-ink-2 sm:text-[20px]">Hang a QR code by your art. People scan it and buy a print.</p>
          <ClaimHandle className="mt-6" cta="Claim it free" />
          <p className="mt-4 text-[15px] text-ink-2">
            Here to buy? <Link href="/art" className="font-semibold text-ink underline underline-offset-2 hover:text-scan">Shop prints</Link>
          </p>
        </div>
        {heroArt && <HeroWall art={heroArt} perPrint={perPrint} price={price} />}
      </section>

      {/* PRINTS: most sold first */}
      {popular.length > 0 && (
        <section className="border-t border-line" aria-labelledby="popular-h">
          <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="popular-h" className="t-feature">Popular prints</h2>
              <Link href="/art" className="btn btn-ghost">Browse all prints</Link>
            </div>
            <PrintWall art={popular} />
          </div>
        </section>
      )}

      {/* PLACES */}
      {cities.length > 0 && (
        <section className="bg-wall" aria-labelledby="cities-h">
          <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="cities-h" className="t-feature">Art from your neighborhood</h2>
              <Link href="/scenes" className="btn btn-ghost">See all</Link>
            </div>
            <CityRow cities={cities} />
          </div>
        </section>
      )}

      {heroArt && <HowItWorks art={heroArt} perPrint={perPrint} price={price} />}

      {/* EARNINGS */}
      <section className="border-y border-line bg-wall">
        <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
          <h2 className="t-feature mb-8">What you&apos;d earn</h2>
          <EarningsCalculator />
        </div>
      </section>

      {/* ARTISTS */}
      {artists.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="t-feature">Artists selling now</h2>
            <Link href="/artists" className="btn btn-ghost">See all artists</Link>
          </div>
          <div className="art-grid grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">
            {artists.map((a) => {
              const art = a.art[0];
              return (
                <Link key={a.slug} href={`/@${a.slug}`} className="group grid min-w-0 content-start gap-3 text-ink no-underline">
                  <div className="aspect-[4/5] overflow-hidden bg-wall">
                    {art && <HungArt src={art.imageUrl} alt={art.title} sensitive={art.sensitive} />}
                  </div>
                  <div className="flex min-w-0 items-center gap-2.5">
                    {a.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.avatar} alt="" data-keep-color className="h-9 w-9 shrink-0 rounded-full object-cover" loading="lazy" />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-[15px] font-bold text-white">{a.name[0]}</span>
                    )}
                    <div className="min-w-0">
                      <b className="block truncate text-[15px] group-hover:text-scan">{a.name}</b>
                      <span className="t-small block truncate">{a.city}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1240px] items-center gap-8 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.1fr_1fr]">
          <h2 className="t-page text-white">Claim your page. It&apos;s free.</h2>
          <ClaimHandle dark className="lg:justify-self-end" />
        </div>
      </section>
    </>
  );
}
