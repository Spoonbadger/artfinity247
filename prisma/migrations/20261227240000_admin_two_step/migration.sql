-- Two-step login for the admin team (lib/twoStep.ts). Off until an admin turns it on for themself.
ALTER TABLE "Artist"
  ADD COLUMN "totpSecret"    TEXT,
  ADD COLUMN "totpEnabledAt" TIMESTAMP(3),
  ADD COLUMN "totpLastStep"  INTEGER,
  ADD COLUMN "totpRecovery"  TEXT[] DEFAULT ARRAY[]::TEXT[];
