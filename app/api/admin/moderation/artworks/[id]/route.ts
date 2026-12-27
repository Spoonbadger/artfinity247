import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { adminRoleGuard } from "@/lib/adminRoles"
import { DELETED_MESSAGE, deleteArtwork, isDeletedArt } from "@/lib/artworkDelete";
import { isRejectCode, rejectTag } from "@/lib/rejectReasons";
import { announceArtworkLive, announceArtworkRejected, resolveArtworkAlerts } from "@/lib/artworkLive";
import { logAdminAction } from "@/lib/audit";
import { autoChecksFor } from "@/lib/moderation";
import { SPOT_OK_ACTION } from "@/lib/trust/artwork.server";

export const dynamic = "force-dynamic"
export const dynamicParams = true

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { admin, denied } = await adminRoleGuard("moderation");
    if (denied) return denied;
    const { id } = params;
    const body = await req.json();
    const action = body.action as "approve" | "reject" | "spot_ok";
    const reason = rejectTag(isRejectCode(body.reason) ? body.reason : "other"); // shown to the artist in plain words
    // Approving a piece the automatic image check labeled: "keep" its labels (the default), or "artist" = back to
    // the labels the artist chose (the check was wrong).
    const labels = body.labels === "artist" ? "artist" : "keep";

    if (!action || !["approve", "reject", "spot_ok"].includes(action)) {
      return new NextResponse("Invalid action", { status: 400 });
    }
    // Spot check (lib/trust): an admin looked at an auto-approved piece and it stays live. Nothing else changes.
    if (action === "spot_ok") {
      const art = await prisma.artwork.findUnique({ where: { id }, select: { title: true, artistId: true } });
      if (!art) return new NextResponse("Not found", { status: 404 });
      await logAdminAction(admin, SPOT_OK_ACTION, { type: "artwork", id }, `Spot check OK: “${art.title}”`, { artistId: art.artistId });
      return NextResponse.json({ ok: true });
    }

    const updateData =
      action === "approve"
        ? {
            status: "APPROVED" as const,
            flaggedReason: null,
            flaggedBy: null,
          }
        : {
            status: "REJECTED" as const,
            flaggedReason: reason,
            flaggedBy: admin.id,
          };

    const before = await prisma.artwork.findUnique({ where: { id }, select: { status: true, title: true, artistId: true, flaggedReason: true, sensitive: true } });
    if (!before) return new NextResponse("Not found", { status: 404 });
    if (isDeletedArt(before.flaggedReason)) return new NextResponse(DELETED_MESSAGE, { status: 409 });

    let sensitive: string[] | undefined;
    if (action === "approve" && labels === "artist") {
      const check = (await autoChecksFor([id])).get(id);
      if (check?.addedLabels.length) sensitive = before.sensitive.filter((l) => !check.addedLabels.includes(l) || check.artistLabels.includes(l));
    }

    const artwork = await prisma.artwork.update({
      where: { id },
      data: { ...updateData, ...(sensitive ? { sensitive } : {}) },
      select: {
        id: true,
        status: true,
        flaggedReason: true,
        flaggedBy: true,
      },
    });

    // Out of review: referral reward and the artist's "it's live" email.
    if (action === "approve" && before.status !== "APPROVED") await announceArtworkLive(artwork.id);
    if (action === "reject" && before.status !== "REJECTED") await announceArtworkRejected(artwork.id);
    await resolveArtworkAlerts([artwork.id]);
    await logAdminAction(admin, `artwork.${action}`, { type: "artwork", id }, `${action === "approve" ? "Approved" : "Rejected"} “${before.title}”`, {
      artistId: before.artistId, from: before.status, flaggedReason: before.flaggedReason, reason: action === "reject" ? updateData.flaggedReason : undefined,
      ...(sensitive ? { labelsBefore: before.sensitive, labelsAfter: sensitive } : {}),
    });

    return NextResponse.json(artwork, { status: 200 });
  } catch (err: any) {
    console.error("PATCH /api/admin/moderation/artworks/[id] error:", err);
    if (err?.status === 401 || err?.status === 403) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    return new NextResponse("Server error", { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    // Deleting for good (support can reject instead): admin or owner, the same level as a takedown.
    const { admin, denied } = await adminRoleGuard("takedown");
    if (denied) return denied;
    const { id } = params;
    const art = await prisma.artwork.findUnique({ where: { id }, select: { title: true, artistId: true, status: true } });

    if (!art) return new NextResponse("Not found", { status: 404 });

    // A piece with orders is archived, not deleted, so its sales and unpaid earnings stay (lib/artworkDelete.ts).
    // TODO: if you want to free Cloudinary storage,
    // you need to store public_id on Artwork and call cloudinary.uploader.destroy() here.
    const outcome = await deleteArtwork(prisma, id, "admin");

    await resolveArtworkAlerts([id]);
    await logAdminAction(admin, "artwork.delete", { type: "artwork", id }, `Deleted “${art.title}”${outcome === "archived" ? " (kept for its past sales)" : ""}`, { artistId: art.artistId, status: art.status });
    return new NextResponse(null, { status: 204 });
  } catch (err: any) {
    console.error("DELETE /api/admin/moderation/artworks/[id] error:", err);
    if (err?.status === 401 || err?.status === 403) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    return new NextResponse("Server error", { status: 500 });
  }
}