import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { ArtGrid } from "@/components/browse/ArtCard";
import { Avatar } from "@/components/browse/ArtistCard";
import PageHead, { EmptyCanvas, Pager } from "@/components/browse/PageHead";
import { ART_SORTS, artSort, getArt, getArtists, getCities } from "@/components/browse/data";
import { UrlSort } from "@/components/browse/UrlSort";
import SearchTypeahead from "@/components/forms/SearchTypeahead";
import AiArtToggle from "@/components/browse/AiArtToggle";
import { showAiArt } from "@/lib/aiUse.server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search" };

export default async function SearchPage(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const searchParams = await props.searchParams;
  const q = (searchParams.q || "").trim().slice(0, 80);
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const sort = artSort(searchParams.sort);
  const showAi = await showAiArt();
  const [{ art, total, pages }, artists, cities] = q
    ? await Promise.all([getArt({ q, page, sort, showAi }), page === 1 ? getArtists({ q, pieces: 0, take: 12 }) : Promise.resolve([]), getCities()])
    : [{ art: [], total: 0, pages: 1 }, [], await getCities()];
  // Newest prints: on the empty search page, and under a search that found nothing.
  const popular = q && (art.length || page > 1) ? [] : (await getArt({ perPage: 8, showAi })).art;
  const matchCities = q ? cities.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())) : [];

  return (
    <div className="pb-20">
      <PageHead
        title={q ? <>“{q.length > 22 ? q.slice(0, 22) + "…" : q}”</> : "Find art"}
        sub={q ? <><span className="num">{total}</span> {total === 1 ? "piece" : "pieces"}{artists.length > 0 && <>, <span className="num">{artists.length}</span> {artists.length === 1 ? "artist" : "artists"}</>}.</> : "Search titles, artists and neighborhoods."}
      />
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <form action="/search" method="get" role="search" className="max-w-xl">
          <div className="relative flex items-center gap-2 rounded-full border-2 border-ink bg-white p-[5px] pl-4 focus-within:border-scan focus-within:shadow-[0_0_0_4px_rgb(var(--af-scan-rgb)/0.22)]">
            <Search className="h-5 w-5 shrink-0 text-ink-2" aria-hidden="true" />
            <SearchTypeahead key={q} defaultValue={q} autoFocus={!q} label="Search" placeholder="Sunsets, Brooklyn, Maya…" inputClassName="w-full min-w-0 border-0 bg-transparent py-2 text-[17px] outline-none placeholder:text-ink-2" />
            <button type="submit" className="btn btn-blue shrink-0">Search</button>
          </div>
        </form>

        {(artists.length > 0 || matchCities.length > 0) && (
          <section className="mt-10" aria-label="Artists and neighborhoods">
            <h2 className="t-section mb-4">Artists</h2>
            <ul className="flex flex-wrap gap-2.5">
              {artists.map((a) => (
                <li key={a.slug}>
                  <Link href={`/@${a.slug}`} className="flex items-center gap-2.5 rounded-full border-[1.5px] border-line bg-white py-1 pl-1 pr-4 text-ink no-underline hover:border-ink">
                    <Avatar src={a.avatar} name={a.name} className="h-9 w-9 ring-0" />
                    <span className="grid leading-tight"><b className="text-[15px]">{a.name}</b><span className="t-small">{a.city}</span></span>
                  </Link>
                </li>
              ))}
              {matchCities.map((c) => (
                <li key={c.slug}>
                  <Link href={`/scenes/${c.slug}`} className="flex h-full items-center gap-2 rounded-full border-[1.5px] border-ink bg-sticker px-4 py-2 text-[15px] font-bold text-ink no-underline">
                    Art from {c.name} <span className="num text-[13px] font-semibold">{c.pieces}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {q && (
          <section className="mt-12" aria-label="Artworks">
            {art.length ? (
              <>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="t-section">Art</h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <AiArtToggle on={showAi} variant="inline" />
                    {total > 1 && <UrlSort storageKey="search.art" options={ART_SORTS} fallback="newest" />}
                  </div>
                </div>
                <ArtGrid art={art} />
                <Pager page={page} pages={pages} href={(p) => `/search?q=${encodeURIComponent(q)}${sort !== "newest" ? `&sort=${sort}` : ""}${p > 1 ? `&page=${p}` : ""}`} />
              </>
            ) : (
              <EmptyCanvas title="Nothing matches that">
                <p className="t-muted">Try fewer words, or browse everything.</p>
                {!showAi && <AiArtToggle on={false} variant="inline" />}
                <Link href="/art" className="btn btn-ghost">Browse all art</Link>
              </EmptyCanvas>
            )}
          </section>
        )}

        {popular.length > 0 && (
          <section className="mt-12" aria-labelledby="popular-h">
            <h2 id="popular-h" className="t-section mb-4">Newest prints</h2>
            <ArtGrid art={popular} />
          </section>
        )}
      </div>
    </div>
  );
}
