import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Brushed } from "@/components/af/Brush";
import SplitBar from "@/components/home/SplitBar";
import ClaimHandle from "@/components/home/ClaimHandle";
import WallLabel from "@/components/home/WallLabel";
import { CARD_ROOMS, HERO_ROOM, roomPhoto } from "@/lib/scenes/roomPhotos";
import { getHeroData } from "@/components/home/heroData";
import { SIZE_IN } from "@/components/art/pricing";
import { breakdown, money, SIZE_NAME, type SizeKey } from "@/lib/earnings";
import { PRINT_BUSINESS_DAYS, SHIP_BUSINESS_DAYS } from "@/lib/delivery";
import { HELP_DAYS_AFTER_DELIVERY } from "@/lib/reprintFormat";
import { FREE_SPLIT, PRO, REFERRALS, pct, proPrice, proYearlyPrice } from "@/lib/plans";
import { scanUrl } from "@/lib/qr/render";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  alternates: { canonical: "/how-it-works" },
  title: "How it works",
  description: `Hang a code by your painting. Anyone who scans can buy a print, made to order and shipped free in the US. You keep ${pct(FREE_SPLIT)} of the profit.`,
};

const SIZES: SizeKey[] = ["small", "medium", "large", "xl"];
const daysLow = PRINT_BUSINESS_DAYS.min + SHIP_BUSINESS_DAYS.min;
const daysHigh = PRINT_BUSINESS_DAYS.max + SHIP_BUSINESS_DAYS.max;

const FAQ: [string, string][] = [
  ["Does it cost anything to sell?", `No. Free has no monthly fee. Artfinity only earns when you sell, from its share of each print's profit.`],
  ["Who sets the price?", "You do. Every print has a base price that covers printing and shipping, and you add what you like on top."],
  ["When do I get paid?", "We send each month's earnings by the 5th of the next month, through Stripe. Your bank usually has it about 2 business days later."],
  ["What if a print arrives damaged?", `The buyer sends a photo within ${HELP_DAYS_AFTER_DELIVERY} days of delivery and we sort it out with them. If we reprint, Artfinity pays, not you.`],
  ["Can buyers return a print?", "Not for a change of mind or the wrong size. Every print is made to order."],
  [`How do I get ${PRO.name} free?`, `Share your link. Each artist who joins, gets a piece live and prints a code or makes a sale gives you ${REFERRALS.rewardMonths} months of ${PRO.name}.`],
];

/** `live` visuals have controls people can use (the size picker), so they stay in the accessibility tree. */
function Step({ n, title, children, visual, flip = false, live = false }: { n: number; title: string; children: React.ReactNode; visual: React.ReactNode; flip?: boolean; live?: boolean }) {
  return (
    <li id={`step-${n}`} className="grid scroll-mt-24 items-center gap-6 md:grid-cols-[1fr_1.15fr] md:gap-14">
      <div className={cn("grid content-start gap-3 max-md:order-2", flip && "md:order-2")}>
        <span className="t-card num text-ink-2">Step {n}</span>
        <h2 className="t-feature">{title}</h2>
        <div className="grid max-w-[46ch] gap-3 text-[17px] leading-relaxed text-ink-2">{children}</div>
      </div>
      <div className={cn("grid min-h-[300px] place-items-center overflow-hidden bg-wall", flip && "md:order-1")} aria-hidden={live ? undefined : true}>{visual}</div>
    </li>
  );
}

/** A room photo with the piece hung in it, or the piece alone when this build has no room photos. */
function RoomShot({ photo, art }: { photo: string; art: { slug: string; imageUrl: string } }) {
  const room = roomPhoto(photo, art.slug);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={room?.src ?? art.imageUrl} srcSet={room?.srcSet} sizes="(min-width: 768px) 640px, 100vw" alt="" className="block aspect-[5/4] w-full object-cover" loading="lazy" decoding="async" />;
}

export default async function HowItWorksPage() {
  const { heroArt, markup } = await getHeroData();
  const qr = heroArt ? scanUrl(heroArt.slug, heroArt.artist.slug) : "https://theartfinity.com";

  return (
    <>
      <section className="mx-auto max-w-[1240px] px-4 pb-10 pt-10 sm:px-6 md:pb-14 md:pt-16">
        <h1 className="display text-[56px] sm:text-[80px] lg:text-[92px]">
          From paint to <Brushed color="var(--af-sticker)"><span className="text-scan">print.</span></Brushed>
        </h1>
        <p className="mt-5 max-w-[40ch] text-[19px] leading-snug text-ink-2 sm:text-[21px]">Put a code by your painting. Here&apos;s what happens when someone scans it.</p>
      </section>

      {/* the four steps */}
      <section aria-label="The steps">
        <ol className="mx-auto grid max-w-[1240px] gap-16 px-4 pb-16 sm:px-6 md:gap-20 md:pb-24">
          <Step
            n={1}
            title="Hang your code"
            visual={
              heroArt && (
                <div className="relative w-full">
                  <RoomShot photo={HERO_ROOM} art={heroArt} />
                  <WallLabel url={qr} title={heroArt.title} artist={heroArt.artist.name} className="absolute right-[9%] top-[18%] w-[26%] sm:w-[22%]" />
                </div>
              )
            }
          >
            <p>Scan your painting in high res, upload it and set your prices. Artfinity makes a code for it.</p>
            <p>Print the code and put it up next to the piece: in a café, a gallery, a pop-up, your own hallway.</p>
          </Step>

          <Step
            n={2}
            flip
            title="Someone scans"
            visual={
              <div className="my-8 w-[240px] rounded-[30px] border-[7px] border-ink bg-white p-3 shadow-[0_22px_40px_-14px_rgba(21,22,27,.5)]">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
                {heroArt && (
                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={heroArt.imageUrl} alt="" className="h-14 w-11 shrink-0 object-cover shadow" loading="lazy" />
                    <span className="min-w-0 leading-tight">
                      <b className="block truncate text-[14px]">{heroArt.title}</b>
                      <span className="block truncate text-[12px] text-ink-2">{heroArt.artist.name}</span>
                    </span>
                  </div>
                )}
                <ul className="mt-3 grid gap-1.5">
                  {SIZES.map((s) => (
                    <li key={s} className={cn("flex items-center justify-between rounded-lg border-[1.5px] px-2.5 py-1.5 text-[12.5px]", s === "medium" ? "border-ink bg-ink text-white" : "border-line")}>
                      <span><b>{SIZE_NAME[s]}</b> <span className={s === "medium" ? "text-white/75" : "text-ink-2"}>{SIZE_IN[s][0]} × {SIZE_IN[s][1]} in</span></span>
                      <b className="num">{money(breakdown(s, markup[s]).price)}</b>
                    </li>
                  ))}
                </ul>
                <span className="mt-3 block rounded-full bg-scan py-2 text-center text-[13px] font-bold text-white">Buy this print</span>
              </div>
            }
          >
            <p>They pick a size and pay on their phone. No app, no account.</p>
            <p>Four sizes, from {SIZE_IN.small[0]} × {SIZE_IN.small[1]} up to {SIZE_IN.xl[0]} × {SIZE_IN.xl[1]} inches, framed or not. You set the price; the base covers printing and shipping.</p>
          </Step>

          <Step
            n={3}
            title="We print and ship"
            visual={
              heroArt && <div className="w-full"><RoomShot photo={CARD_ROOMS[0]} art={heroArt} /></div>
            }
          >
            <p>Every print is made to order and shipped free in the US. Most arrive in {daysLow} to {daysHigh} business days.</p>
            <dl className="num grid max-w-[340px] divide-y divide-line border-y border-line text-[15px]">
              <div className="flex justify-between gap-4 py-2"><dt>Printing</dt><dd>{PRINT_BUSINESS_DAYS.min} to {PRINT_BUSINESS_DAYS.max} business days</dd></div>
              <div className="flex justify-between gap-4 py-2"><dt>Shipping</dt><dd>{SHIP_BUSINESS_DAYS.min} to {SHIP_BUSINESS_DAYS.max} business days</dd></div>
            </dl>
            <p>If one arrives damaged, we sort it out with the buyer.</p>
          </Step>

          <Step n={4} flip live title="You get paid" visual={<div className="w-full max-w-[520px] p-4 sm:p-8"><SplitBar markupCents={markup.medium} /></div>}>
            <p>You keep {pct(FREE_SPLIT)} of the profit on every print: what&apos;s left after printing, shipping and the card fee.</p>
            <p>We send it to your bank through Stripe by the 5th of the next month.</p>
          </Step>
        </ol>
      </section>

      {/* Infinity, briefly */}
      <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6 md:pb-24">
        <div className="grid gap-5 rounded-2xl bg-ink p-6 text-white sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="grid gap-2">
            <h2 className="t-feature !text-white">Keep {pct(PRO.split)} with {PRO.name}</h2>
            <p className="text-[17px] text-white/75">{proPrice()} a month, or {proYearlyPrice()} a year. It also makes the reels for you.</p>
          </div>
          <Link href="/pricing" className="btn btn-sticker btn-lg">See pricing</Link>
        </div>
      </section>

      {/* for people buying */}
      <section aria-labelledby="buy-h" className="border-y border-line bg-wall">
        <div className="mx-auto grid max-w-[1240px] gap-6 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:py-20">
          <div className="grid gap-2">
            <h2 id="buy-h" className="t-feature">Just here for art?</h2>
            <p className="max-w-[52ch] text-[17px] text-ink-2">Scan a code when you see one beside a painting, or browse from home. Every print is made for you and ships free in the US.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/art" className="btn btn-blue btn-lg">Browse art</Link>
            <Link href="/artists" className="btn btn-ghost btn-lg bg-white">Artists</Link>
            <Link href="/scenes" className="btn btn-ghost btn-lg bg-white">Neighborhoods</Link>
          </div>
        </div>
      </section>

      {/* questions */}
      <section aria-labelledby="faq-h" className="mx-auto grid max-w-[880px] gap-6 px-4 py-14 sm:px-6 md:py-20">
        <h2 id="faq-h" className="t-feature">Questions</h2>
        <div className="grid divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-1">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 t-card [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="t-body pb-4 text-ink-2">{a}</p>
            </details>
          ))}
        </div>
        <Link href="/help" className="inline-flex items-center gap-1 text-[15px] font-semibold text-ink underline-offset-2 hover:underline">
          More in the help center <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {/* start */}
      <section aria-labelledby="start-h" className="border-t border-line">
        <div className="mx-auto grid max-w-[640px] justify-items-center gap-5 px-4 py-16 text-center sm:px-6 md:py-24">
          <h2 id="start-h" className="t-feature">Claim your name</h2>
          <ClaimHandle className="w-full text-left" />
        </div>
      </section>
    </>
  );
}
