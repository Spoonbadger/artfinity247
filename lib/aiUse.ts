// AI use on an artwork (Artwork.aiUse), as the artist answered "Was AI used to make this artwork?" on upload.
// NONE shows nothing. ASSISTED and GENERATED get a quiet badge (components/art/AiBadge.tsx) on cards and the buy page,
// never appear in featured spots (FEATURED_OK), and GENERATED stays out of browse and search unless the visitor turns
// on "Show AI art" (a session cookie, AI_ART_COOKIE). Client-safe: no server imports.
import type { Prisma } from "@prisma/client";

export const AI_USES = ["NONE", "ASSISTED", "GENERATED"] as const;
export type AiUse = (typeof AI_USES)[number];

export const AI_QUESTION = "Was AI used to make this artwork?";

/** The three answers on the upload form, each with its one-line description. */
export const AI_OPTIONS: { value: AiUse; label: string; hint: string }[] = [
  { value: "NONE", label: "No AI", hint: "I made it myself, start to finish." },
  { value: "ASSISTED", label: "AI-assisted", hint: "AI helped with editing, cleanup or reference." },
  { value: "GENERATED", label: "AI-generated", hint: "Made mainly from a prompt." },
];

/** Badge text; null = no badge. */
export const aiLabel = (v?: string | null): string | null => (v === "ASSISTED" ? "AI-assisted" : v === "GENERATED" ? "AI-generated" : null);

/** The one plain line next to the badge on the buy page. */
export const aiExplainer = (v?: string | null): string | null =>
  v === "ASSISTED" ? "The artist used AI for editing, cleanup or reference." : v === "GENERATED" ? "The artist made this mainly from an AI prompt." : null;

export const parseAiUse = (v: unknown): AiUse | null => (AI_USES as readonly string[]).includes(String(v)) ? (String(v) as AiUse) : null;

/** Featured spots (home page, showcases, social promotion) only take pieces made without AI. */
export const FEATURED_OK = { aiUse: "NONE" } satisfies Prisma.ArtworkWhereInput;

/** Browse and search with "Show AI art" off: AI-generated pieces stay out, AI-assisted ones still show. */
export const HIDE_GENERATED = { aiUse: { not: "GENERATED" } } satisfies Prisma.ArtworkWhereInput;

/** "Show AI art" lasts for the visitor's session: a cookie with no expiry, "1" = on. */
export const AI_ART_COOKIE = "af_ai_art";
