// What the public artwork listings (/api/artworks, /api/artworks/by-artist, by-city) send for each piece. An explicit
// list, so a new private column (fingerprints, moderation flags, edit sources) never goes public by accident.
import type { Prisma } from "@prisma/client";

export const PUBLIC_ARTWORK = {
  id: true, title: true, slug: true, description: true, imageUrl: true,
  markupSmall: true, markupMedium: true, markupLarge: true, markupXl: true,
  artistId: true, createdAt: true, status: true, sensitive: true, editionSize: true,
  roomScenes: true, printableSizes: true, aiUse: true,
} as const satisfies Prisma.ArtworkSelect;

export const MAX_PAGE_SIZE = 100;

/** ?page= and ?limit= as whole numbers in range; anything else falls back. */
export function pageParams(q: URLSearchParams, max = MAX_PAGE_SIZE): { page: number; limit: number; skip: number } {
  const int = (v: string | null, fallback: number) => { const n = parseInt(v || "", 10); return Number.isFinite(n) ? n : fallback; };
  const page = Math.min(Math.max(int(q.get("page"), 1), 1), 1_000_000);
  const limit = Math.min(Math.max(int(q.get("limit"), 12), 1), max);
  return { page, limit, skip: (page - 1) * limit };
}
