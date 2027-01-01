// Deleting a piece of art (the artist in Studio, or an admin). Server only.
//
// A piece nobody ordered is really deleted. A piece on any order is archived instead: status REJECTED with
// flaggedReason "deleted:<who>", the same way closing an account hides art (lib/account.ts). It's gone from the site, the
// Studio and the review queue, but the row stays, because balances, payouts, sales pages, medals and certificates all
// find the artist through OrderItem.artwork. Deleting the row used to empty that link and drop unpaid earnings.
// The database refuses it too now (OrderItem.artworkId is ON DELETE RESTRICT).
import type { Prisma, PrismaClient } from "@prisma/client";

export const DELETED_TAG = "deleted:";
export const isDeletedArt = (flaggedReason: string | null | undefined) => !!flaggedReason?.startsWith(DELETED_TAG);
export const DELETED_MESSAGE = "This piece was deleted. It's only kept for its past sales.";

/** Leaves archived pieces out of a list that shows every status. */
export const NOT_DELETED = {
  // The null case is spelled out: in SQL, NOT (null LIKE …) isn't true.
  OR: [{ flaggedReason: null }, { NOT: { flaggedReason: { startsWith: DELETED_TAG } } }],
} satisfies Prisma.ArtworkWhereInput;

export async function deleteArtwork(db: PrismaClient, id: string, by: "artist" | "admin"): Promise<"deleted" | "archived"> {
  return db.$transaction(async (tx) => {
    // Lock the piece, so an order can't be recorded for it between the count and the delete.
    await tx.$queryRaw`SELECT id FROM "Artwork" WHERE id = ${id} FOR UPDATE`;
    if (!(await tx.orderItem.count({ where: { artworkId: id } }))) {
      await tx.artwork.delete({ where: { id } });
      return "deleted" as const;
    }
    // What a real delete does to everything else that points at it: printed codes open the artist's page, reports
    // and reviews let go of it, and it leaves collections, wishlists, the print queue and walls.
    await tx.qrCode.updateMany({ where: { artworkId: id }, data: { artworkId: null } });
    await tx.codePrint.updateMany({ where: { artworkId: id }, data: { artworkId: null } });
    await tx.artReport.updateMany({ where: { artworkId: id }, data: { artworkId: null } });
    await tx.review.updateMany({ where: { artworkId: id }, data: { artworkId: null } });
    await tx.collectionItem.deleteMany({ where: { artworkId: id } });
    await tx.wishlistItem.deleteMany({ where: { artworkId: id } });
    await tx.printQueueItem.deleteMany({ where: { artworkId: id } });
    await tx.hanging.deleteMany({ where: { artworkId: id } });
    await tx.artwork.update({
      where: { id },
      // No fingerprint: uploading the picture again isn't a duplicate of a piece they deleted.
      data: { status: "REJECTED", flaggedReason: `${DELETED_TAG}${by}`, flaggedBy: "system", imageHash: null },
    });
    return "archived" as const;
  });
}
