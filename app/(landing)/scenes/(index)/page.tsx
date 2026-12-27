import type { Metadata } from "next";
import Link from "next/link";
import PageHead, { EmptyCanvas } from "@/components/browse/PageHead";
import { getArt, getCities } from "@/components/browse/data";
import { CARD_ROOMS, roomPhoto } from "@/lib/scenes/roomPhotos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/scenes" }, title: "Art by neighborhood and city", description: "Prints by independent artists, sorted by neighborhood and city." };

export default async function ScenesPage() {
  const cities = await getCities();
  const withArt = await Promise.all(cities.map(async (c) => ({ ...c, art: (await getArt({ city: c.slug, perPage: 12, featured: true })).art.find((a) => !a.sensitive.length) })));

  return (
    <div className="pb-20">
      <PageHead title="Neighborhoods" sub="By neighborhood and city. See what artists near you are painting." stroke="var(--af-scan)" />
      <section className="mx-auto mt-2 max-w-[1240px] px-4 sm:px-6" aria-label="Neighborhoods">
        {withArt.length ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
            {withArt.map((c, i) => {
              const room = c.art ? roomPhoto(CARD_ROOMS[i % CARD_ROOMS.length], c.art.slug) : null;
              return (
              <Link key={c.slug} href={`/scenes/${c.slug}`} className="group grid content-start gap-3 text-ink no-underline">
                <div className="aspect-[5/4] overflow-hidden bg-wall">
                  {c.art && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room?.src ?? c.art.imageUrl} srcSet={room?.srcSet} sizes="(min-width: 1024px) 390px, (min-width: 640px) 46vw, 92vw" alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="t-section truncate group-hover:text-scan">{c.name}</h2>
                  <span className="t-small num shrink-0">{c.pieces} {c.pieces === 1 ? "piece" : "pieces"} · {c.artists} {c.artists === 1 ? "artist" : "artists"}</span>
                </div>
              </Link>
              );
            })}
          </div>
        ) : (
          <EmptyCanvas title="No neighborhoods yet">
            <Link href="/register" className="btn btn-blue">Be the first in your neighborhood</Link>
          </EmptyCanvas>
        )}
      </section>
    </div>
  );
}
