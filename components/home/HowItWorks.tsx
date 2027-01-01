import { ReactNode } from "react";
import Link from "next/link";
import { breakdown, money, type SizeKey } from "@/lib/earnings";
import { artImage } from "@/lib/artImage";
import { cn } from "@/lib/utils";
import type { HeroArt } from "./heroData";
import { pieceInfo, pieceLabel } from "./pieces";
import s from "./HowItWorks.module.css";

/** A real photo filling the step's picture (public/photos/home/README.md). It lies over the live piece. */
function Photo({ name, alt }: { name: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/photos/home/${name}-1100.webp`} srcSet={`/photos/home/${name}-600.webp 600w, /photos/home/${name}-1100.webp 1100w`} sizes="(min-width: 1240px) 400px, (min-width: 768px) 33vw, 100vw" width={1100} height={1375} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
}

function Step({ n, title, note, children }: { n: number; title: string; note: string; children: ReactNode }) {
  return (
    <li className="grid content-start gap-4">
      <div className="relative aspect-[4/5] overflow-hidden bg-wall">{children}</div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <span className="t-card num text-ink-2" aria-hidden="true">{n}</span>
        <h3 className="t-card">{title}</h3>
        <p className="t-muted col-start-2 mt-0.5">{note}</p>
      </div>
    </li>
  );
}

/** What an artist does, in order: scan and upload, hang the code, get paid. One piece all the way through, the hero's. */
export default async function HowItWorks({ art, markup }: { art: HeroArt | null; markup: Record<SizeKey, number> }) {
  const info = pieceInfo(art, markup);
  const img = { ...artImage(info.imageUrl), loading: "lazy" as const, decoding: "async" as const };
  const { price, artist } = breakdown("medium", info.markups.medium);
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="t-feature">How artists sell here</h2>
          <Link href="/how-it-works" className="btn btn-ghost">How it works</Link>
        </div>
        <ol className="grid gap-10 md:grid-cols-3 md:gap-6">
          <Step n={1} title="Scan your art" note="Make a high-res scan, upload it and set your prices.">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...img} alt="" sizes="150px" className={cn(s.under, s.cover)} style={{ left: "78.34%", top: "58.64%", width: "28%", aspectRatio: 1.166, transform: "matrix(.9816,.1909,-.5413,.8408,0,0)" }} />
            <Photo name="scan" alt="An artist's hands at a scanner, with a piece of art on it" />
          </Step>
          <Step n={2} title="Hang the QR code" note="We make a code for each piece. Put it next to your art, in a café, a show or your studio.">
            <span className={cn(s.under, s.mat)} style={{ left: "24.04%", top: "43.9%", width: "48.68%", aspectRatio: 0.79, transform: "matrix(.9998,.0181,-.0174,.9998,0,0)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...img} alt="" sizes="(min-width: 768px) 200px, 50vw" />
            </span>
            <span className={cn(s.under, s.label)} aria-hidden="true" style={{ left: "71.75%", top: "47.75%", width: "34.5%", aspectRatio: 1.827, transform: "matrix(.9978,-.0662,.0738,.9973,0,0)" }}
              dangerouslySetInnerHTML={{ __html: await pieceLabel(art, markup, "step") }} />
            <Photo name="hang" alt="A hand putting up an Artfinity label with a QR code beside a framed piece" />
          </Step>
          <Step n={3} title="Get paid" note="Someone scans it and buys a print. We make it and ship it, and you're paid monthly.">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...img} alt="" sizes="100px" className={cn(s.under, s.cover)} style={{ left: "81.6%", top: "14.21%", width: "16.46%", aspectRatio: 0.744, transform: "matrix(.9679,.2514,0,1,0,0)" }} />
            <Photo name="paid" alt="The artist at a desk with a laptop, the framed piece on the wall" />
            <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_12px_28px_-8px_rgba(21,22,27,.55)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...img} alt="" sizes="60px" className="h-[68px] w-14 shrink-0 object-contain" />
              <p className="num min-w-0 text-[14px] leading-snug text-ink-2">
                {artist > 0 ? <>Print sold for {money(price)}<b className="block text-[24px] leading-tight text-earned">You keep {money(artist)}</b></> : <b className="block text-[20px] leading-tight text-earned">You sold a print</b>}
              </p>
            </div>
          </Step>
        </ol>
      </div>
    </section>
  );
}
