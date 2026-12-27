// GET   /api/admin/artworks/:id : one artwork for the admin edit form.
// PATCH /api/admin/artworks/:id { title?, description?, markupSmall?, markupMedium?, markupLarge?, markupXl?, status?, sensitive? }
// Admin-only edit of any artist's artwork. Markups are in cents on top of the base print price.
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { adminRoleGuard } from "@/lib/adminRoles";
import { parseSensitive } from "@/components/studio/sensitive";
import { logAdminAction } from "@/lib/audit";
import { rejectTag } from "@/lib/rejectReasons";
import { announceArtworkRejected } from "@/lib/artworkLive";
import { markupAllowed } from "@/lib/artwork_price";
import { DELETED_MESSAGE, isDeletedArt } from "@/lib/artworkDelete";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
const MARKUPS = ["markupSmall", "markupMedium", "markupLarge", "markupXl"] as const;

const SELECT = {
  id: true, title: true, slug: true, description: true, imageUrl: true, status: true, sensitive: true,
  markupSmall: true, markupMedium: true, markupLarge: true, markupXl: true, flaggedReason: true, artistId: true,
  artist: { select: { slug: true, artist_name: true, name: true } },
} as const;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { denied } = await adminRoleGuard("view");
  if (denied) return denied;
  const artwork = await prisma.artwork.findUnique({ where: { id: params.id }, select: SELECT });
  if (!artwork) return fail("Not found", 404);
  return NextResponse.json({ artwork });
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // Title, description, status and labels are moderation (support may). Prices change what the buyer pays and the
  // artist earns, so markups also need "money" (admin or owner).
  const { admin, denied } = await adminRoleGuard("moderation");
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Nothing to save.");
  if (MARKUPS.some((k) => body[k] !== undefined)) {
    const money = await adminRoleGuard("money");
    if (money.denied) return money.denied;
  }

  const data: Prisma.ArtworkUpdateInput = {};

  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title) return fail("Title can't be empty.");
    if (title.length > 120) return fail("Keep the title under 120 characters.");
    data.title = title;
  }
  if (body.description !== undefined) {
    const description = String(body.description).trim();
    if (description.length > 2000) return fail("Keep the description under 2,000 characters.");
    data.description = description;
  }
  for (const k of MARKUPS) {
    if (body[k] === undefined) continue;
    const v = Number(body[k]);
    if (!markupAllowed(v)) return fail("Markups must be whole cents between $0 and $10,000.");
    data[k] = v;
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return fail("Unknown status.");
    data.status = body.status;
    if (body.status === "APPROVED") {
      data.flaggedReason = null;
      data.flaggedBy = null;
    } else if (body.status === "REJECTED") {
      data.flaggedBy = admin.id;
      data.flaggedReason = rejectTag("other");
    }
  }
  if (body.sensitive !== undefined) data.sensitive = parseSensitive(body.sensitive);

  if (!Object.keys(data).length) return fail("Nothing to save.");

  let wasRejected = false;
  if (data.status) {
    const was = await prisma.artwork.findUnique({ where: { id: params.id }, select: { flaggedReason: true, status: true } });
    wasRejected = was?.status === "REJECTED";
    if (isDeletedArt(was?.flaggedReason)) return fail(DELETED_MESSAGE, 409);
  }

  try {
    const artwork = await prisma.artwork.update({ where: { id: params.id }, data, select: SELECT });
    if (data.status === "REJECTED" && !wasRejected) await announceArtworkRejected(params.id);
    const fields = Object.keys(data).filter((k) => k !== "flaggedReason" && k !== "flaggedBy");
    await logAdminAction(admin, "artwork.edit", { type: "artwork", id: params.id }, `Edited “${artwork.title}”: ${fields.join(", ")}${data.status ? ` (status ${String(data.status)})` : ""}`, { artistId: artwork.artistId, fields, status: data.status ?? undefined });
    return NextResponse.json({ artwork });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return fail("Not found", 404);
    console.error("ADMIN_ARTWORK_EDIT_FAIL", e);
    return fail("Could not save. Try again.", 500);
  }
}
