import test from "node:test";
import assert from "node:assert/strict";
process.env.JWT_SECRET = "test-secret";
const t = await import("./totp.ts");
const c = await import("./twoStepCookie.ts");

const RFC = Buffer.from("12345678901234567890");

test("codes match the RFC 6238 examples", () => {
  for (const [sec, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]]) {
    assert.equal(t.codeAt(RFC, t.stepAt(sec * 1000)), code);
  }
  assert.equal(t.base32(RFC), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
});

test("a code works one step either side, no further", () => {
  const now = 1_700_000_000_000, s = t.stepAt(now);
  for (const d of [-1, 0, 1]) assert.equal(t.matchStep(RFC, t.codeAt(RFC, s + d), now), s + d);
  for (const d of [-2, 2]) assert.equal(t.matchStep(RFC, t.codeAt(RFC, s + d), now), null);
  for (const bad of ["", "12345", "1234567", "abcdef"]) assert.equal(t.matchStep(RFC, bad, now), null);
});

test("the stored secret is unreadable with another key or after tampering", () => {
  const sealed = t.seal(RFC);
  assert.deepEqual(t.unseal(sealed), RFC);
  const b = Buffer.from(sealed, "base64"); b[b.length - 1] ^= 1;
  assert.equal(t.unseal(b.toString("base64")), null);
  process.env.JWT_SECRET = "other";
  assert.equal(t.unseal(sealed), null);
  process.env.JWT_SECRET = "test-secret";
});

test("recovery codes: ten, unique, typed any way", () => {
  const codes = t.newRecoveryCodes();
  assert.equal(new Set(codes).size, 10);
  assert.match(codes[0], /^([A-Z2-7]{4}-){3}[A-Z2-7]{4}$/);
  assert.equal(t.hashRecovery(codes[0]), t.hashRecovery(codes[0].toLowerCase().replaceAll("-", " ")));
});

test("the passed-the-check cookie is tied to the admin, their sessions and this setup", async () => {
  const a = { id: "a1", sessionVersion: 2, totpEnabledAt: new Date(1000) };
  const [, value] = await c.twoStepCookie(a, true);
  assert.equal(await c.twoStepPassed(value, a), true);
  assert.equal(await c.twoStepPassed(value, { ...a, id: "a2" }), false);
  assert.equal(await c.twoStepPassed(value, { ...a, sessionVersion: 3 }), false);
  assert.equal(await c.twoStepPassed(value, { ...a, totpEnabledAt: new Date(2000) }), false);
  assert.equal(await c.twoStepPassed(undefined, a), false);
  // Never usable as a session: lib/auth.ts needs an `id`.
  assert.equal(JSON.parse(Buffer.from(value.split(".")[1], "base64url")).id, undefined);
});
