-- Studio welcome: "What do you want to do here?" The answer shapes the Studio sidebar (lib/studioGoals.ts).
-- Existing artists start with no answer, so they see the question once on their next visit to Studio home.

-- AlterTable
ALTER TABLE "Artist" ADD COLUMN     "goals" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "onboardedAt" TIMESTAMP(3);
