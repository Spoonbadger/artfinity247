-- Artists say whether AI was used to make a piece: NONE, ASSISTED (editing, cleanup, reference) or GENERATED (made
-- mainly from a prompt). Every existing piece counts as NONE.

-- CreateEnum
CREATE TYPE "AiUse" AS ENUM ('NONE', 'ASSISTED', 'GENERATED');

-- AlterTable
ALTER TABLE "Artwork" ADD COLUMN     "aiUse" "AiUse" NOT NULL DEFAULT 'NONE';
