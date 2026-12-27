// Security rules that are easy to break by accident: ?next= redirects, photo-edit signatures, rate limits, public fields.
// Run: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-secret";
const at = (f) => new URL(f, import.meta.url).href;
const { cleanNext } = await import(at("./oauth/flow" + ".ts"));
const { signEdit, signPrintable, verifyEdit } = await import(at("./printSign" + ".ts"));
const { parseStored } = await import(at("./imageEdits" + ".ts"));
const rl = await import(at("./rateLimit" + ".ts"));
const { PUBLIC_ARTWORK, pageParams } = await import(at("./publicArtwork" + ".ts"));

test("next: only same-site paths survive", () => {
  for (const ok of ["/collector", "/@maya/art/river-1a2b", "/studio/qr?art=x#top"]) assert.equal(cleanNext(ok), ok);
  for (const bad of ["/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "//evil.com", "/\\evil.com", "/a\\..\\evil", "\\\\evil.com", "/\u0000/evil.com", "/\u001f/evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "", null, undefined])
    assert.equal(cleanNext(bad), null, JSON.stringify(bad));
});

test("photo edits: the signature covers the result and the source", () => {
  const sig = signEdit("/uploads/maya/b.jpg", "/uploads/maya/a.jpg");
  assert.equal(verifyEdit("/uploads/maya/b.jpg", "/uploads/maya/a.jpg", sig), true);
  assert.equal(verifyEdit("/uploads/maya/other.jpg", "/uploads/maya/a.jpg", sig), false);
  assert.equal(verifyEdit("/uploads/maya/b.jpg", "/uploads/maya/other.jpg", sig), false);
  assert.equal(verifyEdit("/uploads/maya/a.jpg", "/uploads/maya/b.jpg", sig), false);
  for (const none of [undefined, null, "", signPrintable("/uploads/maya/b.jpg", ["small"])]) assert.equal(verifyEdit("/uploads/maya/b.jpg", "/uploads/maya/a.jpg", none), false);
});

test("photo edits: the signature is kept with the stored edits", () => {
  const e = { rotate: 90, corners: null, aspect: null, angle: 0, crop: null, v: 1, source: "/uploads/maya/a.jpg", sourceW: 10, sourceH: 10 };
  assert.equal(parseStored({ ...e, sig: "abc" }).sig, "abc");
  assert.equal("sig" in parseStored(e), false);
});

test("rate limit: counts in the shared store, and falls back to memory when it fails", async () => {
  rl.setRateLimitStore(new rl.MemoryRateLimitStore());
  assert.equal(await rl.rateLimitAsync("k", 2, 60_000), true);
  assert.equal(await rl.rateLimitAsync("k", 2, 60_000), true);
  assert.equal(await rl.rateLimitAsync("k", 2, 60_000), false);
  await rl.clearRateLimit("k");
  assert.equal(await rl.rateLimitAsync("k", 2, 60_000), true);

  const log = console.error;
  console.error = () => {};
  try {
    rl.setRateLimitStore({ hit: async () => { throw new Error("db down"); } });
    assert.equal(await rl.rateLimitAsync("down", 1, 60_000), true);
    assert.equal(await rl.rateLimitAsync("down", 1, 60_000), false);
  } finally {
    console.error = log;
  }
});

test("rate limit: one login key per email, however it's typed", () => {
  assert.equal(rl.loginFailKey(" Maya@Example.com "), rl.loginFailKey("maya@example.com"));
});

test("public art lists: no private fields, page size capped", () => {
  for (const k of ["imageHash", "imageEdits", "flaggedReason", "flaggedBy", "ownershipConfirmedAt"]) assert.equal(k in PUBLIC_ARTWORK, false, k);
  const p = (q) => pageParams(new URLSearchParams(q));
  assert.deepEqual(p("limit=100000"), { page: 1, limit: 100, skip: 0 });
  assert.deepEqual(p("page=3&limit=10"), { page: 3, limit: 10, skip: 20 });
  assert.deepEqual(p("page=abc&limit=-5"), { page: 1, limit: 1, skip: 0 });
});
