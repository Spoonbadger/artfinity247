import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import { previewImage, sharePreview } from "@/lib/og";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { movedHandle } from "@/lib/handleRedirects";
import { artistPath, oembedAlternate } from "@/lib/urls";
import SiteHeader from "@/components/site/SiteHeader";
import { getUserFromCookie } from "@/lib/auth";
import { bannerColor, getArtistPage, resolveBanner, venuesFor } from "@/components/artist/data";
import { paint, parseTheme } from "@/components/artist/theme";
import TrustBlock from "@/components/artist/TrustBlock";
import Medal from "@/components/af/Medal";
import VerifiedBadge from "@/components/af/VerifiedBadge";
import ArtistBanner from "@/components/artist/ArtistBanner";
import CodeNote from "@/components/qr/CodeNote";
import ArtistAvatar from "@/components/artist/ArtistAvatar";
import ArtistActions from "@/components/artist/ArtistActions";
import ArtistSocials from "@/components/links/ArtistSocials";
import { getArtistSocials } from "@/components/links/data";
import ArtistTabs from "@/components/artist/ArtistTabs";
import CollectionsTab from "@/components/collections/CollectionsTab";
import { getPublicCollections } from "@/components/collections/data";
import { WorkLayout } from "@/components/artist/WorkGrid";
import { getReviews } from "@/lib/reviews";
import ReviewStars from "@/components/reviews/ReviewStars";
import ArtistReviews from "@/components/artist/ArtistReviews";
import { activeFollowerCount } from "@/lib/followers";
import ViewBeacon from "@/components/analytics/ViewBeacon";
import { UrlSort } from "@/components/browse/UrlSort";
import type { ArtistWork } from "@/components/artist/data";

const WORK_SORTS = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];
function sortWorks(works: ArtistWork[], sort: string | string[] | undefined) {
  const by: Record<string, (a: ArtistWork, b: ArtistWork) => number> = {
    popular: (a, b) => b.sold - a.sold,
    "price-asc": (a, b) => a.fromCents - b.fromCents,
    "price-desc": (a, b) => b.fromCents - a.fromCents,
  };
  const fn = typeof sort === "string" ? by[sort] : undefined;
  return fn ? [...works].sort(fn) : works; // stable, so ties stay newest first
}

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

const SITE = process.env.NEXT_PUBLIC_APP_URL || "https://theartfinity.com";

function firstSentence(text: string) {
  const m = text.match(/^[^.!?]+[.!?]?/);
  return (m ? m[0] : text).replace(/[.!?]$/, "").trim();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const a = await getArtistPage(params.slug);
  if (!a) return { title: "Artist not found" };
  const description = a.bio ? firstSentence(a.bio) : `Prints by ${a.name}${a.city ? `, ${a.city}` : ""}.`;
  // The banner piece (never a sensitive one), else their photo, else the Artfinity card.
  const image = previewImage(
    a.banner && { url: a.banner.imageUrl, alt: `${a.banner.title}, by ${a.name}`, sensitive: a.banner.sensitive },
    { url: a.avatar, alt: a.name },
  );
  return {
    metadataBase: new URL(SITE),
    title: a.name,
    description,
    alternates: { canonical: `/@${a.slug}`, types: oembedAlternate(`/@${a.slug}`) },
    ...sharePreview({ type: "profile", title: `${a.name} on Artfinity`, description, url: `/@${a.slug}`, image }),
  };
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <b className="t-card num truncate">{value}</b>
      <span className="t-small">{label}</span>
    </div>
  );
}

/** Studio's live preview passes an unsaved theme as ?theme=<json>. Only the artist themself sees it applied. */
function previewTheme(raw: string | string[] | undefined) {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try { return JSON.parse(raw) as unknown; } catch { return null; }
}

export default async function ArtistPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const artist = await getArtistPage(params.slug);
  if (!artist) {
    // Renamed by an admin: the old handle keeps working.
    const moved = await movedHandle(params.slug);
    if (moved) permanentRedirect(artistPath(moved));
    notFound();
  }
  const socials = await getArtistSocials(artist.id);
  const collections = await getPublicCollections(artist.slug);
  const { summary: rating, reviews } = await getReviews({ artistId: artist.id });

  const me = await getUserFromCookie();
  const isOwner = !!me?.slug && me.slug.toLowerCase() === artist.slug.toLowerCase();
  const inReview = isOwner && !artist.works.length ? await prisma.artwork.count({ where: { artistId: artist.id, status: "PENDING" } }) : 0;
  const preview = isOwner ? previewTheme(searchParams?.theme) : null;
  const theme = preview ? parseTheme(preview, artist.works.map((w) => w.id)) : artist.theme;
  const banner = preview ? resolveBanner(artist.works, theme) : artist.banner;
  const accent = paint(theme.accent);
  const trust = { ...artist.trust, medal: theme.showStats ? artist.trust.earned : null };
  const venues = await venuesFor(artist.id);
  const followers = await activeFollowerCount(artist.id);
  const tagline = artist.bio ? firstSentence(artist.bio) : "";
  const [cityShort, stateShort] = artist.city.split(",").map((s) => s.trim());
  const since = artist.memberSince.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const about = (
    <div className="grid max-w-[620px] gap-6">
      {artist.bio ? (
        <p className="t-body text-[17px] leading-[1.7]">{artist.bio}</p>
      ) : (
        <p className="t-muted">{isOwner ? "Add a line about your work in Edit page." : "No bio yet."}</p>
      )}
      <dl className="grid grid-cols-2 gap-4 border-t border-line pt-5 text-[15px] sm:max-w-[420px]">
        {artist.city && (
          <div>
            <dt className="eyebrow">Based in</dt>
            <dd className="mt-1 font-semibold text-ink">{artist.city}</dd>
          </div>
        )}
        <div>
          <dt className="eyebrow">Member since</dt>
          <dd className="mt-1 font-semibold text-ink">{since}</dd>
        </div>
      </dl>
    </div>
  );

  // Longer names step down in size so they stay on one or two lines (phone px, larger screens px)
  const nameLen = artist.name.length;
  const nameSize: [number, number] = nameLen <= 14 ? [44, 64] : nameLen <= 20 ? [40, 56] : nameLen <= 28 ? [34, 48] : [30, 40];

  return (
    <>
      <SiteHeader inPage />
      <ViewBeacon artistId={artist.id} />
    <div className="bg-white pb-16 sm:pb-24" style={{ ["--accent" as string]: accent.color, ["--accent-ink" as string]: accent.ink, ["--accent-soft" as string]: accent.soft }}>
      {searchParams?.expired === "1" && <CodeNote kind="expired" name={artist.name} />}
      {searchParams?.soon === "1" && searchParams?.expired !== "1" && <CodeNote kind="soon" name={artist.firstName} handle={artist.slug} />}
      {theme.banner.kind === "upload" ? (
        <ArtistBanner src={theme.banner.url} alt="" position={{ x: theme.banner.x, y: theme.banner.y }} />
      ) : (
        <ArtistBanner src={banner?.imageUrl ?? null} alt={banner ? `${banner.title}, by ${artist.name}` : ""} color={bannerColor(theme)} />
      )}

      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {/* Head: avatar overlapping the banner, name, actions */}
        <header className="relative -mt-12 flex flex-wrap items-end gap-x-6 gap-y-4 sm:-mt-16 sm:items-start">
          {/* Avatar with the sales medal pinned to its bottom-right */}
          <div className="relative shrink-0">
            <ArtistAvatar src={artist.avatar} name={artist.name} className="h-24 w-24 sm:h-36 sm:w-36" />
            {trust.medal && (
              <span className="absolute -bottom-1 -right-1 grid place-items-center rounded-full bg-white p-1 shadow-[0_4px_12px_-4px_rgba(21,22,27,.35)] sm:bottom-0 sm:right-0">
                <Medal tier={trust.medal} size={30} />
              </span>
            )}
          </div>
          {/* Desktop: name left, actions right, the actions centered on the name's first line, so a long name,
              more links or no reviews never move them. The name starts at a fixed height beside the avatar and
              longer names grow downward. Phones and tablets stack: name, stars, actions. */}
          <div
            className="grid min-w-0 flex-1 basis-[260px] content-start gap-y-3 sm:pt-[calc(132px-var(--name-sm)*0.92)] lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-8 lg:gap-y-2"
            style={{ ["--name" as string]: `${nameSize[0]}px`, ["--name-sm" as string]: `${nameSize[1]}px` }}
          >
            <h1 className="display min-w-0 text-[length:var(--name)] [text-wrap:balance] sm:text-[length:var(--name-sm)]">
              <span className="[overflow-wrap:break-word]">{artist.name}</span>
              {trust.verified && <VerifiedBadge size={30} verifiedAt={trust.verifiedAt} className="relative -top-1 ml-2.5 align-middle" />}
            </h1>
            {/* Follow first on phones; up to three socials (not at 1024–1279, to leave the name room) and Links, which lists them all */}
            <div className="flex flex-wrap items-center gap-3 lg:col-start-2 lg:row-start-1 lg:mt-[calc((var(--name-sm)*0.92-2.75rem)/2)] lg:flex-nowrap lg:self-start">
              <ArtistActions slug={artist.slug} firstName={artist.firstName} className="max-sm:order-first" />
              <ArtistSocials links={socials} max={3} className="lg:flex-nowrap lg:max-xl:hidden" />
              <Link href={`/@${artist.slug}/links`} className="btn btn-ghost btn-sm h-11 px-5">Links</Link>
            </div>
            <ReviewStars average={rating.average} count={rating.count} href="#reviews" className="w-fit max-lg:row-start-2 max-lg:-mt-1" />
          </div>
        </header>

        <div className="mt-8 grid gap-10 sm:mt-10 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-12">
          {/* Left column. On phones it drops below the work, so the art is on the first screen. */}
          <aside className="grid content-start gap-7 max-lg:order-last">
            <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-7 gap-y-4">
              <Stat value={artist.works.length} label={artist.works.length === 1 ? "work" : "works"} />
              {theme.showStats && artist.sales > 0 ? <Stat value={artist.sales} label={artist.sales === 1 ? "print sold" : "prints sold"} /> : null}
              {cityShort ? <Stat value={cityShort} label={stateShort || "city"} /> : null}
            </div>
            {/* Follower count, quietly, once it's worth showing */}
            {theme.showStats && followers >= 10 && (
              <p className="t-small -mt-3"><b className="num font-semibold text-ink">{followers.toLocaleString("en-US")}</b> followers</p>
            )}

            <TrustBlock trust={trust} />

            {artist.bio && <p className="t-muted">{artist.bio}</p>}

            <p className="t-small">Every print you buy supports {artist.firstName || artist.name}.</p>

            {venues.length > 0 && (
              <section aria-labelledby="in-person" className="grid gap-2.5">
                <h2 id="in-person" className="t-card">
                  See it in person
                </h2>
                <ul className="box-inset grid gap-0 px-3.5 py-1.5">
                  {venues.map((v, i) => (
                    <li key={i} className="grid gap-0.5 border-b border-dashed border-line py-2 text-[14px] last:border-0">
                      <span className="text-ink">{v.name}</span>
                      <span className="t-small font-semibold">{v.when}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {isOwner && (
              <section aria-label="Your page" className="relative grid gap-3 rounded-2xl border border-edge bg-white p-4">
                <span className="sticker-badge absolute -top-3 left-4 text-[12px]">Your page</span>
                <p className="t-small pt-1">Only you see this.</p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/studio/page" className="btn btn-sm">Edit page</Link>
                  <Link href="/studio/design" className="btn btn-ghost btn-sm">Design</Link>
                  {!artist.trust.verified && <Link href="/studio/verify" className="btn btn-ghost btn-sm">Get verified</Link>}
                </div>
              </section>
            )}
          </aside>

          {/* Work / About */}
          <div className="min-w-0">
            <ArtistTabs
              tabs={[
                {
                  id: "work", label: "Work", count: artist.works.length,
                  panel: (
                    <>
                      {artist.works.length > 3 && (
                        <div className="mb-4 flex justify-end">
                          <UrlSort storageKey="artist.work" options={WORK_SORTS} fallback="newest" />
                        </div>
                      )}
                      <WorkLayout works={sortWorks(artist.works, searchParams?.sort)} layout={theme.layout} pinned={theme.pinned} isOwner={isOwner} inReview={inReview} />
                    </>
                  ),
                },
                ...(collections.length ? [{ id: "collections", label: "Collections", count: collections.length, panel: <CollectionsTab artistSlug={artist.slug} collections={collections} /> }] : []),
                ...(rating.count ? [{
                  id: "reviews", label: "Reviews", count: rating.count,
                  panel: <ArtistReviews reviews={reviews} average={rating.average} count={rating.count} artistName={artist.firstName || artist.name} />,
                }] : []),
                { id: "about", label: "About", panel: about },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
