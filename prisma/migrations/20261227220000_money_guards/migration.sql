-- Money guards.
--   * A markup is what an artist adds on top of the base price, so it can't be negative. The edit form used to accept
--     negative ones; those become 0 (the base price) before the checks go on.
--   * A piece on an order can't be deleted any more: that emptied OrderItem.artworkId, which is how unpaid earnings
--     find their artist. The app archives sold pieces instead (lib/artworkDelete.ts).

UPDATE "Artwork" SET
  "markupSmall"  = GREATEST("markupSmall", 0),
  "markupMedium" = GREATEST("markupMedium", 0),
  "markupLarge"  = GREATEST("markupLarge", 0),
  "markupXl"     = GREATEST("markupXl", 0)
WHERE "markupSmall" < 0 OR "markupMedium" < 0 OR "markupLarge" < 0 OR "markupXl" < 0;

-- AddCheck (Prisma's schema can't show these)
ALTER TABLE "Artwork"
  ADD CONSTRAINT "Artwork_markupSmall_check"  CHECK ("markupSmall" >= 0),
  ADD CONSTRAINT "Artwork_markupMedium_check" CHECK ("markupMedium" >= 0),
  ADD CONSTRAINT "Artwork_markupLarge_check"  CHECK ("markupLarge" >= 0),
  ADD CONSTRAINT "Artwork_markupXl_check"     CHECK ("markupXl" >= 0);

-- AlterForeignKey: ON DELETE SET NULL -> RESTRICT
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_artworkId_fkey";
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_artworkId_fkey" FOREIGN KEY ("artworkId") REFERENCES "Artwork"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
