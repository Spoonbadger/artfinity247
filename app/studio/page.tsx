import Link from "next/link";
import Greeting from "@/components/studio/Greeting";
import NextSteps from "@/components/studio/NextSteps";
import SalesChart, { type DayPoint } from "@/components/studio/SalesChart";
import MedalProgress from "@/components/artist/MedalProgress";
import { getArtistTrust } from "@/lib/artistTrust";
import ProCard from "@/components/pro/ProCard";
import { getArtistPlan } from "@/components/pro/plan.server";
import { prisma } from "@/lib/prisma";
import { countArtistScans } from "@/lib/shortlinks";
import { countArtistViews } from "@/lib/pageviews";
import { getBalance } from "@/lib/balance";
import { dayUTC } from "@/components/money/format";
import { EmptyState } from "@/components/studio/EmptyState";
import { StudioPage } from "@/components/studio/StudioPage";
import { ChevronRight, Upload } from "lucide-react";
import { readScanSettings } from "@/lib/scanning.server";
import { staleLabels } from "@/lib/labelStatus";
import { pct } from "@/lib/plans";
import { artistSplitNow, requireArtist, firstName, getSales, getArtworks, dayKey, serverGreeting, timeAgo, SIZE_LABEL, STUDIO_TZ, usd } from "./_lib/data";
import { PAINTING_SCANS } from "@/lib/features";
import StudioWelcome from "@/components/studio/StudioWelcome";
import { STUDIO_SECTIONS, yourTools } from "@/components/studio/studioNavItems";
import { parseGoals } from "@/lib/studioGoals";

export const dynamic = "force-dynamic";
export const metadata = { title: "Studio" };

const DAY = 86400000;

/** One number in the stats strip: label, big value, one quiet line. The whole cell links somewhere. Cells share one box. */
function Stat({ href, label, value, note, tone }: { href: string; label: string; value: string; note: string; tone?: "earned" | "late" }) {
  return (
    <Link href={href} className="grid min-w-0 content-start gap-1 bg-white p-4 text-ink no-underline transition-colors hover:bg-wall/60 sm:p-5">
      <span className="t-small font-semibold">{label}</span>
      <b className={`num text-[26px] font-bold leading-tight tracking-[-0.01em] sm:text-[28px] ${tone === "earned" ? "text-earned" : "text-ink"}`}>{value}</b>
      <span className={`t-small truncate ${tone === "late" ? "font-semibold !text-coral" : ""}`}>{note}</span>
    </Link>
  );
}

/** "Today", "Yesterday", then "Mon, Nov 17", in the Studio's time zone. */
function dayHeading(d: Date, now: Date) {
  const k = dayKey(d);
  if (k === dayKey(now)) return "Today";
  if (k === dayKey(new Date(now.getTime() - DAY))) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: STUDIO_TZ });
}

const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export default async function StudioHome(props: { searchParams: Promise<{ setup?: string }> }) {
  const searchParams = await props.searchParams;
  const artist = await requireArtist("/studio");
  // First visit (or "Change" in the sidebar): one question that picks the tools in the sidebar.
  if (!artist.onboardedAt || searchParams.setup === "1") {
    return <StudioWelcome name={firstName(artist)} initial={parseGoals(artist.goals)} again={!!artist.onboardedAt} />;
  }
  const now = new Date();
  const since = new Date(now.getTime() - 30 * DAY);
  const [allSales, artworks, trust, ver, plan, balance, eventCount, codeCount] = await Promise.all([
    getSales(artist.id),
    getArtworks(artist.id),
    getArtistTrust(artist.id),
    prisma.artist.findUnique({ where: { id: artist.id }, select: { verification: true } }),
    getArtistPlan(artist.id),
    getBalance(artist.id, now),
    prisma.studioEvent.count({ where: { artistId: artist.id } }),
    prisma.qrCode.count({ where: { artistId: artist.id } }),
  ]);
  const sales = allSales.filter((s) => s.date >= since);
  // Printed labels that show an old price, discount or title (lib/labelStatus.ts).
  const stale = await staleLabels(artist.id).catch(() => []);
  const staleOnPrice = stale.filter((l) => l.diffs.includes("price") || l.diffs.includes("discount")).length;
  const labelAlerts = stale.length
    ? [{ label: `${stale.length} printed ${stale.length === 1 ? "label shows" : "labels show"} ${staleOnPrice ? "an old price" : "an old title"}`, href: "/studio/codes?show=stale", act: "See them" }]
    : [];
  const split = await artistSplitNow(artist.id);
  // Painting scans: suggest one when more than one piece can't print at the biggest size (lib/scanning.server.ts).
  const [scanOn, limitedCount, scanOpen] = await Promise.all([
    readScanSettings().then((s) => s.enabled).catch(() => false),
    prisma.artwork.count({ where: { artistId: artist.id, status: { not: "REJECTED" }, printableSizes: { isEmpty: false }, NOT: { printableSizes: { has: "xl" } } } }),
    prisma.scanBooking.count({ where: { artistId: artist.id, status: { in: ["requested", "confirmed", "paid", "scanning"] } } }),
  ]);
  const scanSuggestion = PAINTING_SCANS && limitedCount > 1 && !scanOpen
    ? { label: `${limitedCount} pieces can't print at XL yet`, note: scanOn ? "We scan the originals in NYC so every size prints sharp." : "Painting scans are coming soon. Join the waitlist.", href: "/studio/scanning", act: scanOn ? "Book a scan" : "Join" }
    : null;
  // Real scans of the artist's short link codes: last 30 days vs the 30 before.
  const [scans, scansBefore, viewsWeek] = await Promise.all([
    countArtistScans(artist.id, since, now),
    countArtistScans(artist.id, new Date(since.getTime() - 30 * DAY), since),
    countArtistViews(artist.id, new Date(now.getTime() - 7 * DAY), now),
  ]);
  const scanDelta = !scans && !scansBefore ? (codeCount ? "Hang your codes to start" : "Print a code to start") : !scansBefore ? "New this month" : `${scans >= scansBefore ? "+" : "−"}${Math.abs(Math.round(((scans - scansBefore) / scansBefore) * 100))}% on last month`;

  const prints = sales.reduce((n, s) => n + s.quantity, 0);
  const earned = sales.reduce((n, s) => n + s.shareCents, 0);

  const byPiece = new Map<string, { title: string; slug: string | null; imageUrl: string | null; prints: number; earned: number }>();
  for (const s of sales) {
    const k = s.slug || s.title;
    const p = byPiece.get(k) || { title: s.title, slug: s.slug, imageUrl: s.imageUrl, prints: 0, earned: 0 };
    p.prints += s.quantity;
    p.earned += s.shareCents;
    byPiece.set(k, p);
  }
  const top = Array.from(byPiece.values()).sort((a, b) => b.prints - a.prints || b.earned - a.earned);
  const best = top[0];

  const days: DayPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    days.push({ key: dayKey(d), label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: STUDIO_TZ }), prints: 0, earnedCents: 0 });
  }
  const dayIndex = new Map(days.map((d, i) => [d.key, i]));
  for (const s of sales) {
    const i = dayIndex.get(dayKey(s.date));
    if (i !== undefined) { days[i].prints += s.quantity; days[i].earnedCents += s.shareCents; }
  }

  const hasArt = artworks.length > 0;
  const hasSold = allSales.length > 0;
  const balanceCents = balance.pendingCents + balance.availableCents;
  const late = balance.lateMonths.length > 0;

  // Your tools: the sidebar's list from the welcome answer, each with one live fact so the pieces connect.
  const tools = yourTools(artist.goals);
  const wants = (href: string) => tools.some((t) => t.href === href);
  const [followerCount, placeCount] = await Promise.all([
    wants("/studio/followers") ? prisma.follower.count({ where: { artistId: artist.id, confirmedAt: { not: null }, unsubscribedAt: null } }) : 0,
    wants("/studio/places") ? prisma.place.count({ where: { artistId: artist.id, active: true } }) : 0,
  ]);
  const unpaid = balance.stripeStatus !== "ready"; // no payout date to promise yet
  const facts: Record<string, string> = {
    "/studio/art": plural(artworks.length, "piece"),
    "/studio/sales": `${plural(sales.length, "order")} in 30 days`,
    "/studio/money": late ? "Payout late" : unpaid ? "Connect Stripe" : `Payout ${dayUTC(balance.nextPayout.date)}`,
    "/studio/qr": plural(codeCount, "code"),
    "/studio/codes": `${plural(scans, "scan")} in 30 days`,
    "/studio/places": `${plural(placeCount, "place")} hanging now`,
    "/studio/events": plural(eventCount, "event"),
    "/studio/followers": plural(followerCount, "follower"),
    "/studio/page": `${plural(viewsWeek, "view")} this week`,
  };
  const iconFor = (href: string) => STUDIO_SECTIONS.find((sec) => sec.items.some((n) => n.href === href))?.icon;

  // Just sold: the latest six, grouped by day.
  const recent = allSales.slice(0, 6);
  const recentDays: { day: string; items: typeof recent }[] = [];
  for (const s of recent) {
    const day = dayHeading(s.date, now);
    const last = recentDays[recentDays.length - 1];
    if (last?.day === day) last.items.push(s);
    else recentDays.push({ day, items: [s] });
  }

  return (
    <StudioPage
      title={<><Greeting initial={serverGreeting(now)} />, {firstName(artist)}</>}
      // Before the first upload, the checklist's Upload step is the one main button.
      actions={hasArt && <Link href="/studio/art/new" className="btn btn-blue"><Upload className="h-4 w-4" aria-hidden="true" />Upload art</Link>}
    >

      {/* What to do next. Hides itself once everything is done. */}
      <NextSteps hasProfile={!!artist.profileImage && !!artist.bio?.trim()} hasArt={hasArt} hasSold={hasSold} stripe={balance.stripeStatus} hasEvent={eventCount > 0} slug={artist.slug} suggestion={scanSuggestion} alerts={labelAlerts} />
      {!hasArt && <p className="t-muted">After your first upload, your sales, scans and balance show up here.</p>}

      {/* How it's going: four numbers in one strip, each a link to the full story. */}
      {hasArt && (
        <section aria-labelledby="stats-h" className="grid gap-3">
          <h2 id="stats-h" className="eyebrow">Last 30 days</h2>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-edge bg-edge lg:grid-cols-4">
            <Stat href="/studio/sales" label="You earned" value={usd(earned)} note={sales.length ? plural(sales.length, "order") : `Your ${pct(split)} of each sale's profit`} tone="earned" />
            <Stat href="/studio/sales" label="Prints sold" value={prints.toLocaleString("en-US")} note={best ? `Best: ${best.title}` : "None yet"} />
            <Stat href="/studio/codes" label="Scans" value={scans.toLocaleString("en-US")} note={scanDelta} />
            <Stat href="/studio/money" label="Balance" value={usd(balanceCents)} note={late ? "Payout late. See Money" : unpaid ? "Connect Stripe to get paid" : `Next payout ${dayUTC(balance.nextPayout.date)}`} tone={late ? "late" : undefined} />
          </div>
        </section>
      )}

      {hasArt && (hasSold ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className="af-card grid content-start gap-3 p-4 sm:p-5" aria-labelledby="chart-h">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="chart-h" className="t-card">Prints sold, by day</h2>
              <Link href="/studio/analytics" className="t-small -my-3 inline-flex min-h-[44px] items-center font-semibold hover:text-ink">
                {viewsWeek ? `${viewsWeek.toLocaleString("en-US")} page views this week` : "Analytics"}
              </Link>
            </div>
            {prints > 0 ? (
              <SalesChart days={days} />
            ) : (
              <EmptyState compact dab="#e8743b" title="No sales in the last 30 days" body="Hang a code somewhere new. Cafés and markets work well." action={{ label: "Print a code", href: "/studio/print" }} help={{ label: "Where to hang codes", href: "/help/getting-started/hanging-codes" }} />
            )}
          </section>

          <section className="af-card grid content-start gap-3 p-4 sm:p-5" aria-labelledby="recent-h">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="recent-h" className="t-card">Just sold</h2>
              <Link href="/studio/sales" className="-my-3 inline-flex min-h-[44px] items-center text-[14px] font-bold text-scan">All sales</Link>
            </div>
            <div className="grid gap-4">
              {recentDays.map((g) => (
                <div key={g.day} className="grid gap-2.5">
                  <h3 className="eyebrow">{g.day}</h3>
                  <ul className="grid gap-2.5">
                    {g.items.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 text-[15px]">
                        {s.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" />
                        ) : (
                          <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded-md bg-wall" />
                        )}
                        <div className="min-w-0 flex-1">
                          <b className="block truncate">{s.title}</b>
                          <span className="t-small block truncate">{SIZE_LABEL[s.size]}{s.quantity > 1 ? ` ×${s.quantity}` : ""}{g.day === "Today" ? ` · ${timeAgo(s.date, now)}` : ""}</span>
                        </div>
                        <em className="num not-italic font-bold text-earned">+{usd(s.shareCents)}</em>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <EmptyState
          dab="#0f7a55"
          title="No sales yet"
          body="Hang a code beside each painting. Every sale shows up here with what you earned."
          action={{ label: "Print a code", href: "/studio/print" }}
          help={{ label: "Where to hang codes", href: "/help/getting-started/hanging-codes" }}
        />
      ))}

      {/* Your tools: the same list as the sidebar, with where each one stands. Name on the left, fact on the right. */}
      {tools.length > 0 && (
        <section aria-labelledby="tools-h" className="grid gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="tools-h" className="eyebrow">Your tools</h2>
            <Link href="/studio?setup=1" className="t-small -my-3 inline-flex min-h-[44px] items-center font-semibold hover:text-ink">Change</Link>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-2xl border border-edge bg-edge sm:grid-cols-2">
            {tools.map((t) => {
              const Icon = iconFor(t.href);
              return (
                <li key={t.href} className="bg-white">
                  <Link href={t.href} className="flex min-h-[56px] items-center gap-3 px-4 py-3 text-[15px] text-ink no-underline transition-colors hover:bg-wall/60">
                    {Icon && <Icon className="h-[18px] w-[18px] shrink-0 text-ink-2" strokeWidth={2.25} aria-hidden="true" />}
                    <b className="min-w-0 flex-1 truncate">{t.label}</b>
                    {facts[t.href] && <span className="t-small num shrink-0">{facts[t.href]}</span>}
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
            {/* an odd count leaves a white cell, not a gray hole */}
            {tools.length % 2 === 1 && <li aria-hidden="true" className="hidden bg-white sm:block" />}
          </ul>
        </section>
      )}

      {hasArt && (
        <div className="grid gap-4 lg:grid-cols-2">
          {top.length > 0 && (
            <section className="af-card grid content-start gap-3 p-4 sm:p-5" aria-labelledby="top-h">
              <div className="flex items-baseline justify-between gap-2">
                <h2 id="top-h" className="t-card">Top pieces</h2>
                <Link href="/studio/art" className="-my-3 inline-flex min-h-[44px] items-center text-[14px] font-bold text-scan">My art</Link>
              </div>
              <ol className="grid gap-2.5">
                {top.slice(0, 4).map((p, i) => (
                  <li key={p.slug || p.title} className="flex items-center gap-3 text-[15px]">
                    <span className="t-small num w-4 font-bold">{i + 1}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.imageUrl && <img src={p.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-md object-cover" />}
                    <div className="min-w-0 flex-1">
                      <b className="block truncate">{p.title}</b>
                      <span className="t-small num block">{p.prints} sold</span>
                    </div>
                    {/* quiet on purpose: green is for new money (Just sold) and the earnings number */}
                    <span className="num font-bold">{usd(p.earned)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <MedalProgress trust={trust} verification={ver?.verification ?? "NONE"} />
        </div>
      )}

      {hasArt && <ProCard active={plan.active} proUntil={plan.proUntil} />}
    </StudioPage>
  );
}
