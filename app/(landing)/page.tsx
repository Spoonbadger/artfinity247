import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { basePrices } from "@/lib/artwork_price";
import { Brushed } from "@/components/af/Brush";
import { HungArt } from "@/components/browse/ArtCard";
import ClaimHandle from "@/components/home/ClaimHandle";
import CodeNote from "@/components/qr/CodeNote";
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
  const [artists, popular, cities] = await Promise.all([getArtists({ take: 4, pieces: 1, featured: true }), getPopular(), getCityCards()]);

  return (
    <>
      {searchParams?.code === "unknown" && <CodeNote kind="unknown" />}
      {/* HERO: one still photo behind it all (public/photos/home/README.md). The words sit over the crowd, the art hangs clear of it. */}
      <section className="relative isolate overflow-hidden bg-[#2a1118] text-white">
        <picture>
          <source media="(min-width: 640px)" srcSet="/photos/home/wall-1600.webp 1600w, /photos/home/wall-2560.webp 2560w, /photos/home/wall-3830.webp 3830w" sizes="(min-width: 1024px) 135vw, 250vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/home/wall-tall-800.webp" srcSet="/photos/home/wall-tall-800.webp 800w, /photos/home/wall-tall-1300.webp 1300w" sizes="115vw" width={1300} height={2289} fetchPriority="high"
            alt="A framed painting of lemons on the white wall of a busy gallery opening. Beside it hangs a small Artfinity label with a QR code and the price of a print."
            className="absolute inset-0 -z-10 h-full w-full object-cover object-[70%_0%] sm:object-[100%_40%]" />
        </picture>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(42_17_24/.97)_30%,rgb(42_17_24/.8)_44%,transparent_62%)] sm:bg-[linear-gradient(0deg,rgb(42_17_24/.95)_24%,rgb(42_17_24/.72)_36%,transparent_50%)] lg:bg-[linear-gradient(90deg,rgb(42_17_24/.78),rgb(42_17_24/.68)_32%,rgb(42_17_24/.3)_50%,transparent_68%)]" aria-hidden="true" />
        <div className="mx-auto flex min-h-[max(700px,min(820px,calc(100svh-64px)))] max-w-[1240px] items-end px-4 pb-10 sm:px-6 lg:min-h-[clamp(560px,min(calc(100svh-140px),53.5vw),860px)] lg:items-center lg:py-12">
          <div className="w-full lg:w-[46%]">
            <h1 className="display text-[clamp(44px,13.3vw,52px)] text-white sm:text-[76px] lg:text-[clamp(56px,6vw,86px)]">
              Take every painting to <Brushed color="var(--af-sticker)">infinity.</Brushed>
            </h1>
            <p className="mb-5 mt-4 max-w-[34ch] text-[18px] leading-snug text-white/90 sm:text-[21px]">Hang a QR code by your art. People scan it, buy a print, and you get paid.</p>
            <ClaimHandle dark cta="Claim it free" />
            <p className="mt-4 text-[15px] text-white/85">
              Here to buy? <Link href="/art" className="font-semibold text-white underline underline-offset-2">Shop prints</Link>
            </p>
          </div>
        </div>
      </section>

      {/* HOW: right after the promise, before the shop */}
      <HowItWorks />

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
      <section className="relative isolate overflow-hidden bg-ink text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/photos/home/studio-2000.webp" srcSet="/photos/home/studio-800.webp 800w, /photos/home/studio-2000.webp 2000w" sizes="100vw" width={2000} height={1333} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover object-[62%_50%] lg:object-[50%_60%]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/75 to-ink/10 lg:bg-gradient-to-r lg:from-ink lg:via-ink/80 lg:to-transparent" aria-hidden="true" />
        <div className="mx-auto grid max-w-[1240px] gap-6 px-4 pb-12 pt-[260px] sm:px-6 lg:py-32">
          <h2 className="t-page max-w-[12ch] text-white">Claim your page. It&apos;s free.</h2>
          <ClaimHandle dark />
        </div>
      </section>
    </>
  );
}
