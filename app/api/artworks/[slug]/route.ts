import { NextRequest, NextResponse } from 'next/server'
import { prisma } from "@/lib/prisma";
import { activeUserGuard, getUserFromCookie } from '@/lib/auth'
import { deleteArtwork, isDeletedArt } from '@/lib/artworkDelete'

export const dynamic = "force-dynamic"
export const dynamicParams = true

export async function GET(req: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;

  try {
    const artwork = await prisma.artwork.findUnique({
      where: { slug: params.slug },
      select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          imageUrl: true,
          markupSmall: true,
          markupMedium: true,
          markupLarge: true,
          markupXl: true,
          artistId: true,
          status: true,
          sensitive: true,
          artist: {
            select: {
              id: true,
              slug: true,
              name: true,
              artist_name: true,
            },
          },
        },
      })


    if (!artwork) {
      return new NextResponse('Artwork not found', { status: 404 })
    }

    // Pending/rejected work is only visible to its artist and admins.
    if (artwork.status !== 'APPROVED') {
      const user = await getUserFromCookie()
      const canSee = !!user && (user.id === artwork.artistId || user.role === 'ADMIN')
      if (!canSee) return new NextResponse('Artwork not found', { status: 404 })
      return NextResponse.json(artwork, { headers: { 'Cache-Control': 'private, no-store' } })
    }

    return NextResponse.json(artwork)
  } catch (err) {
    console.error('GET artwork failed', err)
    return new NextResponse('Server error', { status: 500 })
  }
}


export async function DELETE(req: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const { user, denied } = await activeUserGuard("Log in to keep going."); // signed in, not paused or closed
  if (denied) return denied;

  try {

    const idOrSlug = params.slug;

    // crude cuid-ish check; adjust if you use UUIDs
    const looksLikeId = /^c[0-9a-z]+$/i.test(idOrSlug) && idOrSlug.length >= 12;

    // resolve the artwork by id or slug
    const artwork = await prisma.artwork.findUnique({
      where: looksLikeId ? { id: idOrSlug } : { slug: idOrSlug },
      select: { id: true, artistId: true, flaggedReason: true },
    });

    if (!artwork || isDeletedArt(artwork.flaggedReason)) return NextResponse.json({ error: "We couldn't find that piece. It may already be deleted.", code: "art_not_found" }, { status: 404 });

    if (String(artwork.artistId) !== String(user.id)) {
      return NextResponse.json({ error: "Only the artist can delete this piece.", code: "not_your_art" }, { status: 403 });
    }

    // A piece with orders is archived, not deleted, so its sales and unpaid earnings stay (lib/artworkDelete.ts).
    await deleteArtwork(prisma, artwork.id, "artist");

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    if (String((err as { code?: unknown })?.code ?? "").startsWith("ERR_JW")) return NextResponse.json({ error: "Your login ran out. Log in again to keep going.", code: "not_logged_in" }, { status: 401 });
    console.error("Delete failed:", err);
    return NextResponse.json({ error: "Couldn't delete it just now. Try again in a moment.", code: "server_error" }, { status: 500 });
  }
}

