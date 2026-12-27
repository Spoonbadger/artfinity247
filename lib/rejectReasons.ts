// Why an admin turned a piece down. Saved on Artwork.flaggedReason as "rejected:<code>" and shown to the artist in
// plain words (Studio and email). Safe on server and client.
export const REJECT_REASONS = [
  { code: "photo", label: "The photo is too blurry, dark or small", artist: "The photo is too blurry, dark or small to print well.", fix: "Take it again in daylight, straight on. Put the new photo on the piece and we'll look again." },
  { code: "crop", label: "The photo shows more than the art", artist: "The photo shows the wall, frame or background around your piece.", fix: "Open the piece, press Edit photo and crop to the art. We'll look again once you save." },
  { code: "rights", label: "It may not be theirs to sell", artist: "It looks like it uses work, a character or a logo that belongs to someone else.", fix: "If you made it or have permission, reply and tell us." },
  { code: "content", label: "It breaks the content rules", artist: "It doesn't fit our content rules.", fix: "Our terms say what we can't print. Reply if you think we got it wrong." },
  { code: "not_art", label: "It isn't a piece of art", artist: "It doesn't look like a finished piece of art.", fix: "Put a photo of a finished piece on it and we'll look again." },
  { code: "other", label: "Something else", artist: "It isn't a fit for Artfinity right now.", fix: "Reply and we'll tell you more." },
] as const;

export type RejectCode = (typeof REJECT_REASONS)[number]["code"];
export const isRejectCode = (v: unknown): v is RejectCode => REJECT_REASONS.some((r) => r.code === v);

const PREFIX = "rejected:";
export const rejectTag = (code: RejectCode) => `${PREFIX}${code}`;
/** An admin's own decision (new tag or the older "rejected_by_admin"), not an automatic hold or a report. */
export const isAdminReject = (flagged: string | null | undefined) => flagged === "rejected_by_admin" || !!flagged?.startsWith(PREFIX);

/** Turned down for the photo itself: a new or re-cropped photo sends the piece back to review. */
export const fixableByPhoto = (flagged: string | null | undefined) => ["photo", "crop", "not_art"].some((c) => flagged === `${PREFIX}${c}`);

/** What the artist reads. Internal codes (holds, reports, old rejections) never show; they get the general line. */
export function rejectReason(flagged: string | null | undefined) {
  const code = flagged?.startsWith(PREFIX) ? flagged.slice(PREFIX.length) : "other";
  return REJECT_REASONS.find((r) => r.code === code) ?? REJECT_REASONS[REJECT_REASONS.length - 1];
}
