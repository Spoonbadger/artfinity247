// Old artist handles keep working after an admin renames one: /@old 308s to /@new.
// Artwork links already redirect on their own (the art slug finds the piece, then the page fixes the handle), and
// printed codes use short codes, so only the artist pages themselves need this. Each rename is an AdminAction row
// ("artist.handle_change", details { from, to }); the latest row for an old handle wins. Server only.
import { prisma } from "@/lib/prisma";

export const HANDLE_CHANGE_ACTION = "artist.handle_change";
/** Logged when an admin deletes an account for good; details { slug }. */
const ACCOUNT_DELETE_ACTION = "artist.delete";

/**
 * Which of these handles belonged to someone before: renamed away from, or on an account an admin deleted. They stay
 * retired, because the old artist's upload folder, printed codes and links still carry the name. `exceptArtistId` may
 * take their own old handle back. Lowercase in, lowercase out.
 */
export async function retiredHandles(handles: string[], exceptArtistId?: string): Promise<Set<string>> {
  if (!handles.length) return new Set();
  const rows = await prisma.$queryRaw<{ handle: string }[]>`
    SELECT DISTINCT lower(CASE WHEN action = ${HANDLE_CHANGE_ACTION} THEN details->>'from' ELSE details->>'slug' END) AS handle
    FROM "AdminAction"
    WHERE action IN (${HANDLE_CHANGE_ACTION}, ${ACCOUNT_DELETE_ACTION})
      AND lower(CASE WHEN action = ${HANDLE_CHANGE_ACTION} THEN details->>'from' ELSE details->>'slug' END) = ANY(${handles.map((h) => h.toLowerCase())}::text[])
      AND "targetId" IS DISTINCT FROM ${exceptArtistId ?? null}::text`;
  return new Set(rows.map((r) => r.handle));
}

/** The current handle of the artist who used to be @old, or null. Only call when no artist has @old now. */
export async function movedHandle(old: string): Promise<string | null> {
  const from = decodeURIComponent(old || "").replace(/^@/, "").toLowerCase();
  if (!from) return null;
  try {
    const row = await prisma.adminAction.findFirst({
      where: { action: HANDLE_CHANGE_ACTION, targetType: "artist", details: { path: ["from"], equals: from } },
      orderBy: { createdAt: "desc" },
      select: { targetId: true },
    });
    if (!row?.targetId) return null;
    const a = await prisma.artist.findUnique({ where: { id: row.targetId }, select: { slug: true } });
    return a && a.slug.toLowerCase() !== from ? a.slug : null;
  } catch {
    return null;
  }
}
