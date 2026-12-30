import { ReactNode } from "react";
import Link from "next/link";
import { breakdown, money } from "@/lib/earnings";

/** A real photo filling the step's picture (public/photos/home/README.md). */
function Photo({ name, alt }: { name: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/photos/home/${name}-1100.webp`} srcSet={`/photos/home/${name}-600.webp 600w, /photos/home/${name}-1100.webp 1100w`} sizes="(min-width: 1240px) 400px, (min-width: 768px) 33vw, 100vw" width={1100} height={1375} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
}

function Step({ n, title, note, children }: { n: number; title: string; note: string; children: ReactNode }) {
  return (
    <li className="grid content-start gap-4">
      <div className="relative aspect-[4/5] overflow-hidden bg-wall [container-type:inline-size]">{children}</div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <span className="t-card num text-ink-2" aria-hidden="true">{n}</span>
        <h3 className="t-card">{title}</h3>
        <p className="t-muted col-start-2 mt-0.5">{note}</p>
      </div>
    </li>
  );
}

/** Three steps, one artist and one piece: photographed, on the wall with its label, then sold. */
export default function HowItWorks() {
  // The same example as the earnings calculator below: a Medium print with a $15 markup.
  const { price, artist } = breakdown("medium", 1500);
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="t-feature">How artists sell here</h2>
          <Link href="/how-it-works" className="btn btn-ghost">How it works</Link>
        </div>
        <ol className="grid gap-10 md:grid-cols-3 md:gap-6">
          <Step n={1} title="Take a photo" note="Snap your art with your phone, upload it and set your prices.">
            <Photo name="snap" alt="Hands holding a phone, taking a photo of yellow and black art on a wall" />
          </Step>
          <Step n={2} title="Hang the QR code" note="Put the label next to your art, in a café, a show or your studio.">
            <Photo name="hang" alt="An artist putting up a painting of lemons, with an Artfinity QR label beside it" />
          </Step>
          <Step n={3} title="Get paid" note="Someone buys a print. We make it and ship it, and you're paid monthly.">
            <Photo name="paid" alt="The artist on a stool in front of a wall of their art" />
            <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_12px_28px_-8px_rgba(21,22,27,.55)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/photos/home/lemons-200.webp" width={200} height={286} alt="" loading="lazy" className="h-[68px] w-12 shrink-0 object-cover" />
              <p className="num min-w-0 text-[14px] leading-snug text-ink-2">
                Print sold for {money(price)}
                <b className="block text-[24px] leading-tight text-earned">You keep {money(artist)}</b>
              </p>
            </div>
          </Step>
        </ol>
      </div>
    </section>
  );
}
