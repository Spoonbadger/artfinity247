import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import { artistPath } from "@/lib/urls";

/** Shown to a scanner while a piece is still in review. The piece itself (title, photo) stays private until then. */
export default function PieceComing({ artist }: { artist: { name: string; slug: string } }) {
  return (
    <>
      <SiteHeader inPage />
      <section className="mx-auto grid max-w-[560px] justify-items-center gap-5 px-4 py-16 text-center sm:py-24">
        <h1 className="t-page">Prints open soon</h1>
        <p className="text-[17px] text-ink-2">{artist.name} just added this piece and we&apos;re checking it, usually within a day. The code works, so scan it again tomorrow.</p>
        <Link href={artistPath(artist.slug)} className="btn btn-blue">See {artist.name}&apos;s page</Link>
        <Link href="/art" className="text-[15px] font-semibold text-ink underline underline-offset-4">Shop other prints</Link>
      </section>
    </>
  );
}
