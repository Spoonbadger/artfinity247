// The cookie that says "this browser entered a two-step code". Checked on every admin request (lib/auth.ts).
// Signed with JWT_SECRET like the session, but it has no `id` claim, so it can never be used as an auth-token.
// It stops working when the admin's sessions are signed out (sessionVersion) or two-step login is turned off or redone.
import { SignJWT, jwtVerify } from "jose";

export const TWO_STEP_COOKIE = "admin-check";
export const twoStepCookieBase = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

const PURPOSE = "admin-two-step";
const TRUST_SECONDS = 60 * 60 * 24 * 30;
const DAY_SECONDS = 60 * 60 * 12;
const secret = () => new TextEncoder().encode(process.env.JWT_SECRET!);

type Who = { id: string; sessionVersion: number; totpEnabledAt: Date };

/** Name, value and options for res.cookies.set(). `trust`: 30 days, otherwise 12 hours or until the browser closes. */
export async function twoStepCookie(a: Who, trust: boolean) {
  const seconds = trust ? TRUST_SECONDS : DAY_SECONDS;
  const value = await new SignJWT({ purpose: PURPOSE, admin: a.id, sv: a.sessionVersion, on: a.totpEnabledAt.getTime() })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(secret());
  return [TWO_STEP_COOKIE, value, trust ? { ...twoStepCookieBase, maxAge: seconds } : twoStepCookieBase] as const;
}

export async function twoStepPassed(value: string | undefined | null, a: Who): Promise<boolean> {
  if (!value) return false;
  try {
    const { payload: p } = await jwtVerify(value, secret(), { algorithms: ["HS256"] });
    return p.purpose === PURPOSE && p.admin === a.id && p.sv === a.sessionVersion && p.on === a.totpEnabledAt.getTime();
  } catch {
    return false;
  }
}
