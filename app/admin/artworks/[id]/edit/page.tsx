import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { artistPath, artPath } from "@/lib/urls";
import { adminOrRedirect } from "../../../_components/gate";
import { PageHead } from "../../../_components/ui";
import ArtworkEditForm from "../../../_components/ArtworkEditForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit artwork" };

export default async function AdminEditArtwork(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await adminOrRedirect(`/admin/artworks/${params.id}/edit`);
  const a = await prisma.artwork.findUnique({
    where: { id: params.id },
    select: {
      id: true, title: true, slug: true, description: true, imageUrl: true, status: true, sensitive: true,
      markupSmall: true, markupMedium: true, markupLarge: true, markupXl: true,
      artist: { select: { slug: true, artist_name: true, name: true } },
    },
  });
  if (!a) notFound();

  return (
    <div className="grid gap-5">
      <PageHead
        back={{ href: "/admin/artworks", label: "Artworks" }}
        title={a.title}
        sub={<>
          By <Link href={artistPath(a.artist.slug)} className="font-semibold text-ink hover:text-scan">{a.artist.artist_name || a.artist.name}</Link>
          {a.slug && a.status === "APPROVED" && <> · <Link href={artPath(a.artist.slug, a.slug)} className="font-semibold text-scan">View live</Link></>}
          {" · "}<a href={`/api/admin/originals/${a.id}`} className="font-semibold text-scan">Original</a>
        </>}
      />
      <ArtworkEditForm
        artwork={{
          id: a.id,
          title: a.title,
          description: a.description,
          imageUrl: a.imageUrl,
          status: a.status,
          sensitive: a.sensitive ?? [],
          markupSmall: a.markupSmall ?? 0,
          markupMedium: a.markupMedium ?? 0,
          markupLarge: a.markupLarge ?? 0,
          markupXl: a.markupXl ?? 0,
        }}
      />
    </div>
  );
}
