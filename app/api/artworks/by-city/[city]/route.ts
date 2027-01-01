import { NextResponse } from 'next/server'
import { prisma } from "@/lib/prisma";
import { pageParams } from "@/lib/publicArtwork";
import { ArtworkStatus } from '@prisma/client';

export const dynamic = "force-dynamic"
export const dynamicParams = true

export async function GET(
  req: Request,
  props: { params: Promise<{ city: string }> 
}
) {
  const params = await props.params;
  const citySlug = (params.city || '').toLowerCase()
  const url = new URL(req.url)
  const { limit, skip } = pageParams(url.searchParams)

  const where = {
    status: ArtworkStatus.APPROVED,
    artist: { is: { citySlug: citySlug, closedAt: null, suspendedAt: null } } 
  }

  const total = await prisma.artwork.count({ where })
  const rows = await prisma.artwork.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip,
    take: limit,
    include: { artist: { select: { name: true, slug: true, city: true } } },
  })

  const artworks = rows.map(a => ({
    id: a.id, 
    slug: a.slug!, 
    title: a.title, 
    imageUrl: a.imageUrl,
    markupSmall: a.markupSmall, 
    markupMedium: a.markupMedium, 
    markupLarge: a.markupLarge, 
    markupXl: a.markupXl,
    artist: { 
      name: a.artist.name, 
      slug: a.artist.slug, 
      city: a.artist.city 
    }
  }))
  return NextResponse.json({ citySlug, total, artworks })
}