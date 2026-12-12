import test from "node:test";
import assert from "node:assert/strict";
import { refuseCrossSite } from "./csrf.ts";

const host = "www.theartfinity.com";
const post = (pathname, origin) => refuseCrossSite({ method: "POST", pathname, origin, host });

test("writes from our own pages pass", () => {
  assert.equal(post("/api/follow", "https://www.theartfinity.com"), false);
  assert.equal(refuseCrossSite({ method: "DELETE", pathname: "/api/studio/art/1", origin: "http://localhost:3000", host: "localhost:3000" }), false);
});

test("writes from another site are refused", () => {
  assert.equal(post("/api/follow", "https://evil.example"), true);
  assert.equal(post("/api/auth/login", "https://theartfinity.com.evil.example"), true);
  // the bare domain is a different host from www: the site redirects to www, so a page there never posts
  assert.equal(post("/api/follow", "https://theartfinity.com"), true);
});

test("an opaque or broken Origin is refused", () => {
  assert.equal(post("/api/follow", "null"), true);
  assert.equal(post("/api/follow", "not a url"), true);
});

test("no Origin header (servers, crons, curl) passes", () => {
  assert.equal(post("/api/follow", null), false);
});

test("reads pass from anywhere", () => {
  assert.equal(refuseCrossSite({ method: "GET", pathname: "/api/health", origin: "https://evil.example", host }), false);
});

test("routes made for other services pass", () => {
  for (const p of ["/api/webhook", "/api/webhook/billing", "/api/webhook/prodigi", "/api/cron/payouts", "/api/public/v1/artists", "/api/embed", "/api/shipping/webhook", "/api/printer/tracking", "/api/auth/oauth/apple/callback"]) {
    assert.equal(post(p, "https://appleid.apple.com"), false, p);
  }
  // a look-alike prefix is not exempt
  assert.equal(post("/api/webhooks-fake", "https://evil.example"), true);
});

test("pages outside /api are not this check's business", () => {
  assert.equal(post("/studio", "https://evil.example"), false);
});
