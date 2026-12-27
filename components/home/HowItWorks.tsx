import { ReactNode } from "react";
import Link from "next/link";
import { artImage } from "@/lib/artImage";
import { money } from "@/lib/earnings";
import { scanUrl } from "@/lib/qr/render";
import WallLabel from "./WallLabel";

function Step({ n, title, note, children }: { n: number; title: string; note: string; children: ReactNode }) {
  return (
    <li className="grid content-start gap-4">
      <div className="grid h-[220px] place-items-center overflow-hidden bg-wall" aria-hidden="true">{children}</div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <span className="t-card num text-ink-2" aria-hidden="true">{n}</span>
        <h3 className="t-card">{title}</h3>
        <p className="t-muted col-start-2 mt-0.5">{note}</p>
      </div>
    </li>
  );
}

/** Three steps, each shown with the real thing: the piece, its label, and what a sale pays. */
export default function HowItWorks({ art, perPrint, price }: { art: { imageUrl: string; title: string; slug: string; artist: { slug: string; name: string } }; perPrint: number; price: number }) {
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="t-feature">How artists sell here</h2>
          <Link href="/how-it-works" className="btn btn-ghost">How it works</Link>
        </div>
        <ol className="grid gap-10 md:grid-cols-3 md:gap-6">
          <Step n={1} title="Upload a photo" note="Set your prices. We print what sells.">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...artImage(art.imageUrl)} sizes="200px" alt="" className="max-h-[172px] max-w-[70%] object-contain shadow-[0_12px_22px_-10px_rgba(21,22,27,.45)]" loading="lazy" />
          </Step>
          <Step n={2} title="Hang the label" note="Next to the original, in a café, a show or your studio.">
            <WallLabel url={scanUrl(art.slug, art.artist.slug)} title={art.title} artist={art.artist.name} className="w-[128px]" />
          </Step>
          <Step n={3} title="Get paid" note="We print, pack and ship. You're paid monthly.">
            <dl className="num grid w-[min(260px,80%)] gap-2 bg-white px-4 py-3.5 text-[14px]">
              <div className="flex justify-between gap-4 text-ink-2"><dt className="truncate">{art.title}, Medium</dt><dd>{money(price)}</dd></div>
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2 font-semibold"><dt>You keep</dt><dd className="text-[22px] text-earned">{money(perPrint)}</dd></div>
            </dl>
          </Step>
        </ol>
      </div>
    </section>
  );
}
