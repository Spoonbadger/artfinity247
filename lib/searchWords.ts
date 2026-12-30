/**
 * A search box's words, each of which has to match: "East River by Maya" → ["East", "River", "Maya"]. Drops loose
 * punctuation and the "by" between a title and an artist (unless that's all there is). Six words at most.
 */
export function searchWords(q: string | null | undefined): string[] {
  const all = String(q || "").split(/[\s,·|"“”]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
  const words = all.filter((w) => w.toLowerCase() !== "by");
  return (words.length ? words : all).slice(0, 6);
}
