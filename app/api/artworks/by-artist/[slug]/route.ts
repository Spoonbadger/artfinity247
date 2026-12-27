import { NextRequest, NextResponse} from 'next/server'
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic"
export const dynamicParams = true

export async function GET(req: NextRequest, props: { params: Promise<{ slug: string }> }) {
    const params = await props.params;
    const { slug } = params

    const artist = await prisma.artist.findUnique({
        where: { slug },
        select: { id: true, closedAt: true, suspendedAt: true },
    })

    const { searchParams } = new URL(req.url)
    const page = parseInt(req.nextUrl.searchParams.get('page') || '1')
    const limit = parseInt(req.nextUrl.searchParams.get('limit') || '12')
    const skip = (page -1) * limit

    if (!artist || artist.closedAt || artist.suspendedAt) return new NextResponse('Artist not found', { status: 404 })

    const [artworks, total] = await Promise.all([
        prisma.artwork.findMany({
            where: { artistId: artist.id, status: "APPROVED" },
            orderBy: { createdAt: 'desc'},
            skip,
            take: limit,
        }),
        prisma.artwork.count({ where: { artistId: artist.id }})
    ])

    return NextResponse.json({ artworks, total })
}