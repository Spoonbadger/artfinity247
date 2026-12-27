import { NextRequest, NextResponse } from 'next/server'
import { prisma } from "@/lib/prisma";
import { PUBLIC_ARTWORK, pageParams } from "@/lib/publicArtwork";

export const dynamic = "force-dynamic"

// Public listings only ever show approved work (pending/rejected stay private).
const PUBLIC = { status: "APPROVED" as const, artist: { closedAt: null, suspendedAt: null } }

const COLUMNS = Object.keys(PUBLIC_ARTWORK).map((c) => `a."${c}"`).join(", ")

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const { limit, skip } = pageParams(searchParams, 48);
    const sort = searchParams.get("sort") || "newest";

    let artworks, total

    if (sort === "random") {
      // raw SQL for random ordering
      artworks = await prisma.$queryRawUnsafe<any[]>(`
        SELECT ${COLUMNS}, ar."name" as "artistName", ar."slug" as "artistSlug"
        FROM "Artwork" a
        LEFT JOIN "Artist" ar ON a."artistId" = ar."id"
        WHERE a."status" = 'APPROVED' AND ar."closedAt" IS NULL AND ar."suspendedAt" IS NULL
        ORDER BY RANDOM()
        LIMIT ${limit} OFFSET ${skip}
      `)
      artworks = artworks.map((a: any) => ({
        ...a,
        artist: {
          name: a.artistName,
          slug: a.artistSlug,
        },
      }))

      total = await prisma.artwork.count({ where: PUBLIC })
    } else {
      let orderBy: any = { createdAt: "desc" } // default newest
      if (sort === "oldest") orderBy = { createdAt: "asc" };
      // Most prints sold first, newest breaking ties (same rule as the browse pages, components/browse/data.ts).
      if (sort === "popular") orderBy = [{ OrderItem: { _count: "desc" } }, { createdAt: "desc" }];

      [artworks, total] = await Promise.all([
        prisma.artwork.findMany({
          skip,
          where: PUBLIC,
          take: limit,
          orderBy,
          select: { ...PUBLIC_ARTWORK, artist: { select: { name: true, slug: true } } },
        }),
        prisma.artwork.count({ where: PUBLIC }),
      ]);
    }

    return NextResponse.json({ artworks, total }, { status: 200 });
  } catch (err) {
    console.error("api Error fetching all arts: ", err);
    return new NextResponse('Server Error', { status: 500 });
  }
}