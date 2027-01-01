// Two-step login for the admin team: turning it on and off, and checking a code. Server only.
// The code is asked for at the admin's door (app/admin/_components/gate.ts), not on the login form, so it covers every
// way in: password, Google and co., and a password reset. lib/auth.ts treats the admin as a regular user until then.
import { prisma } from "@/lib/prisma";
import { rateLimitAsync } from "@/lib/rateLimit";
import { cleanCode, hashRecovery, matchStep, newRecoveryCodes, newSecret, seal, unseal } from "@/lib/totp";

export class TwoStepError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/** Everything cleared. Also used by the team page's reset (lib/adminTeam.ts). */
export const TWO_STEP_OFF = { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpRecovery: [] as string[] };
const WRONG = "That code didn't work. Wait for a new one and try again.";

async function countTry(id: string) {
  if (!(await rateLimitAsync(`two-step:${id}`, 8, 15 * 60_000))) throw new TwoStepError("Too many tries. Wait 15 minutes and try again.", 429);
}

/** Uses up an app code: true once per 30-second step, even when two requests race. */
async function spendAppCode(id: string, sealed: string | null, code: string) {
  const secret = unseal(sealed);
  const step = secret && matchStep(secret, code);
  if (!step) return false;
  const { count } = await prisma.artist.updateMany({
    where: { id, totpSecret: sealed, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  return count === 1;
}

async function spendRecoveryCode(id: string, code: string) {
  const h = hashRecovery(code);
  return (await prisma.$executeRaw`UPDATE "Artist" SET "totpRecovery" = array_remove("totpRecovery", ${h}) WHERE id = ${id} AND ${h} = ANY("totpRecovery")`) === 1;
}

/** Makes a fresh secret. Nothing changes at login until turnOn() sees a code from it. */
export async function startSetup(id: string) {
  const secret = newSecret();
  const { count } = await prisma.artist.updateMany({ where: { id, totpEnabledAt: null }, data: { ...TWO_STEP_OFF, totpSecret: seal(secret) } });
  if (!count) throw new TwoStepError("Two-step login is already on.", 409);
  return secret;
}

/** Turns it on with the first code from the app. Returns the recovery codes, shown once. */
export async function turnOn(id: string, rawCode: unknown) {
  await countTry(id);
  const a = await prisma.artist.findUnique({ where: { id }, select: { totpSecret: true, totpEnabledAt: true } });
  if (!a?.totpSecret || a.totpEnabledAt) throw new TwoStepError("Start again from the top.", 409);
  if (!(await spendAppCode(id, a.totpSecret, cleanCode(rawCode)))) throw new TwoStepError(WRONG);
  const codes = newRecoveryCodes();
  const totpEnabledAt = new Date();
  const { count } = await prisma.artist.updateMany({
    where: { id, totpSecret: a.totpSecret, totpEnabledAt: null },
    data: { totpEnabledAt, totpRecovery: codes.map(hashRecovery) },
  });
  if (!count) throw new TwoStepError("Start again from the top.", 409);
  return { codes, totpEnabledAt };
}

/** Checks an app code or a recovery code (which is then used up). Throws when it's wrong. */
export async function checkCode(id: string, rawCode: unknown) {
  await countTry(id);
  const a = await prisma.artist.findUnique({ where: { id }, select: { totpSecret: true, totpEnabledAt: true, sessionVersion: true } });
  if (!a?.totpEnabledAt) throw new TwoStepError("Two-step login is off.", 409);
  const code = cleanCode(rawCode);
  const recovery = code.length === 16;
  if (!(recovery ? await spendRecoveryCode(id, code) : await spendAppCode(id, a.totpSecret, code))) throw new TwoStepError(recovery ? "That recovery code didn't work. Each one works once." : WRONG);
  return { id, sessionVersion: a.sessionVersion, totpEnabledAt: a.totpEnabledAt, recovery };
}

export async function newCodes(id: string, rawCode: unknown) {
  await checkCode(id, rawCode);
  const codes = newRecoveryCodes();
  await prisma.artist.update({ where: { id }, data: { totpRecovery: codes.map(hashRecovery) } });
  return codes;
}

export async function turnOff(id: string, rawCode: unknown) {
  await checkCode(id, rawCode);
  await prisma.artist.update({ where: { id }, data: TWO_STEP_OFF });
}
