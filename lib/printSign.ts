// Signs the print sizes POST /api/uploads measured, so the artwork routes can trust them without re-measuring, and
// that POST /api/uploads/edit really made an image from a given source photo (an edit skips review, a new photo doesn't).
// Server-only: uses the signing secret.
import crypto from "crypto";
import type { PrintSize } from "@/components/art/pricing";

const SECRET = process.env.JWT_SECRET || "";

export function signPrintable(url: string, printable: PrintSize[]): string {
  return crypto.createHmac("sha256", SECRET).update(`print|${url}|${printable.join(",")}`).digest("base64url").slice(0, 16);
}

export function verifyPrintable(url: string, printable: PrintSize[], sig: unknown): boolean {
  if (!SECRET || typeof sig !== "string" || sig.length !== 16) return false;
  const want = Buffer.from(signPrintable(url, printable));
  const got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

/** `url` is the result our photo editor made from `source`. */
export function signEdit(url: string, source: string): string {
  return crypto.createHmac("sha256", SECRET).update(`edit|${JSON.stringify([url, source])}`).digest("base64url").slice(0, 22);
}

export function verifyEdit(url: string, source: string, sig: unknown): boolean {
  if (!SECRET || typeof sig !== "string") return false;
  const want = Buffer.from(signEdit(url, source));
  const got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
