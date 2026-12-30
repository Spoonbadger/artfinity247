// Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 seconds), the kind every authenticator app makes,
// plus recovery codes and the encryption for the stored secret. No database here; lib/twoStep.ts has that.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buf: Uint8Array): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  return bits ? out + B32[(value << (5 - bits)) & 31] : out;
}

export const newSecret = () => randomBytes(20);
export const stepAt = (ms = Date.now()) => Math.floor(ms / 30_000);

export function codeAt(secret: Uint8Array, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", secret).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** The time step a code belongs to (now, or one step either side for a slow clock), or null. */
export function matchStep(secret: Uint8Array, code: string, ms = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = stepAt(ms);
  for (const s of [now, now - 1, now + 1]) {
    if (timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(code))) return s;
  }
  return null;
}

export const otpauthUrl = (secret: Uint8Array, email: string) =>
  `otpauth://totp/${encodeURIComponent(`Artfinity:${email}`)}?secret=${base32(secret)}&issuer=Artfinity`;

/** Ten one-time codes like K7QF-2MXA-9TBD-C4RE (80 random bits each, so a plain hash is enough to store). */
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => base32(randomBytes(10)).match(/.{4}/g)!.join("-"));

/** Letters and digits only, upper case: how a typed code is compared. */
export const cleanCode = (raw: unknown) => String(raw ?? "").slice(0, 60).toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashRecovery = (code: string) => createHash("sha256").update(`af-recovery:${cleanCode(code)}`).digest("hex");

const key = () => Buffer.from(hkdfSync("sha256", process.env.JWT_SECRET!, "", "artfinity-admin-totp", 32));

export function seal(secret: Uint8Array): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(secret), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

/** The secret, or null when it can't be read (JWT_SECRET changed, or the value was tampered with). */
export function unseal(stored: string | null | undefined): Buffer | null {
  if (!stored) return null;
  try {
    const b = Buffer.from(stored, "base64");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]);
  } catch {
    return null;
  }
}
