// WHAT THIS PROTECTS: the small rules that keep Artfinity from losing money or artists from losing theirs: prices
// below the base price, deleting a sold piece, unpaid Infinity renewals, bulk orders below cost, test checkout on the
// live site, and telling a buyer they're refunded when nobody refunded them. Run: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { markupFor, priceFor } from "../components/art/pricing.ts";
import { basePrices, framePrices, markupAllowed, markupProblem, MAX_MARKUP_CENTS } from "./artwork_price.ts";
import { deleteArtwork, isDeletedArt } from "./artworkDelete.ts";
import { proUntilFor } from "./billing.ts";
import { BILLING, addDays } from "./plans.ts";
import { BULK_HANDLING_FEE_CENTS, BULK_SIZES, BULK_TIERS_ON, bulkFloor, bulkQuote, bulkUnitCost, nextBulkTier } from "./bulk.ts";
import { paymentFeeCents } from "./revenue.ts";
import { refundBlocker } from "./reprintFormat.ts";
import { testCheckoutAllowed } from "./testCheckout.ts";

// ---- Prices ----
test("a markup is whole cents between $0 and the maximum", () => {
  assert.ok(markupAllowed(0) && markupAllowed(MAX_MARKUP_CENTS));
  for (const bad of [-1, MAX_MARKUP_CENTS + 1, 1.5, NaN]) assert.equal(markupAllowed(bad), false);
  assert.equal(markupProblem([0, 1500, 0, 0]), null);
  assert.equal(markupProblem([0, 0, 0, -29899]).code, "price_too_low");
  assert.equal(markupProblem([0, 0, 0, MAX_MARKUP_CENTS + 1]).code, "price_too_high");
});

test("a negative markup already in the database never sells below the base price", () => {
  const art = { markupXl: -29899 }; // once sold a framed XL for $1
  assert.equal(markupFor(art, "xl"), 0);
  assert.equal(priceFor(art, "xl", true).now, basePrices.xl + framePrices.xl);
});

// ---- Deleting art ----
function fakeArtDb(orderLines) {
  const calls = [];
  const model = (name) => new Proxy({}, { get: (_, op) => async (args) => { calls.push([`${name}.${op}`, args]); return op === "count" ? orderLines : {}; } });
  const db = new Proxy({}, { get: (_, k) => (k === "$transaction" ? (fn) => fn(db) : k === "$queryRaw" ? async () => [] : model(k)) });
  return { db, calls, ops: () => calls.map((c) => c[0]) };
}

test("deleting a piece with orders keeps its row, so unpaid earnings still find the artist", async () => {
  const f = fakeArtDb(2);
  assert.equal(await deleteArtwork(f.db, "art1", "artist"), "archived");
  assert.ok(!f.ops().includes("artwork.delete"));
  assert.ok(!f.ops().some((o) => o.startsWith("orderItem.") && o !== "orderItem.count"), "order lines aren't touched");
  const { data } = f.calls.find((c) => c[0] === "artwork.update")[1];
  assert.equal(data.status, "REJECTED"); // hidden everywhere public
  assert.ok(isDeletedArt(data.flaggedReason));
});

test("a piece nobody ordered is really deleted", async () => {
  const f = fakeArtDb(0);
  assert.equal(await deleteArtwork(f.db, "art1", "admin"), "deleted");
  assert.deepEqual(f.ops(), ["orderItem.count", "artwork.delete"]);
});

// ---- Infinity renewals ----
const unix = (d) => Math.floor(d.getTime() / 1000);
const NEXT = new Date("2027-02-01T00:00:00Z");
const sub = (o = {}) => ({ id: "sub_1", status: "active", customer: "cus_1", items: { data: [{ current_period_end: unix(NEXT) }] }, ...o });

test("a renewal adds time only once its invoice is paid", () => {
  assert.equal(proUntilFor(sub({ latest_invoice: { status: "draft" } })), undefined, "renewed, not charged yet");
  assert.equal(proUntilFor(sub({ latest_invoice: { status: "open" } })), undefined, "charge failed");
  assert.equal(proUntilFor(sub({ latest_invoice: "in_1" })), undefined, "unknown counts as unpaid");
  assert.equal(proUntilFor(sub({ status: "past_due", latest_invoice: { status: "open" } })), undefined);
  assert.deepEqual(proUntilFor(sub({ latest_invoice: { status: "paid" } })), addDays(NEXT, BILLING.graceDays));
  assert.equal(proUntilFor(sub({ cancel_at_period_end: true, latest_invoice: { status: "open" } })), undefined);
  assert.deepEqual(proUntilFor(sub({ cancel_at_period_end: true, latest_invoice: { status: "paid" } })), NEXT);
});

test("free months and test subscriptions don't need a paid invoice", () => {
  assert.deepEqual(proUntilFor(sub({ status: "trialing", latest_invoice: { status: "draft" } })), addDays(NEXT, BILLING.graceDays));
  assert.deepEqual(proUntilFor(sub()), addDays(NEXT, BILLING.graceDays));
});

// ---- Bulk ----
test("a bulk order always covers its prints and the card fee", () => {
  for (const size of BULK_SIZES) for (const framed of [false, true]) for (const quantity of [1, 5, 9, 10, 24, 25, 100, 200]) {
    const q = bulkQuote([{ size, framed, quantity }]);
    const left = q.total - paymentFeeCents(q.total) - bulkUnitCost(size, framed) * quantity;
    assert.ok(left >= 0, `${quantity} × ${size}${framed ? " framed" : ""} loses ${left}`);
    assert.ok(q.handling >= BULK_HANDLING_FEE_CENTS);
    assert.equal(q.total, q.production + q.handling);
    assert.equal(q.lines[0].lineTotal, q.lines[0].unitAfter * quantity);
  }
  assert.equal(bulkFloor(0), 0);
  assert.equal(bulkQuote([]).total, 0);
});

test("small bulk orders cost what they did, and no discount is advertised that nobody gets", () => {
  assert.equal(bulkQuote([{ size: "S", framed: false, quantity: 1 }]).total, bulkUnitCost("S", false) + BULK_HANDLING_FEE_CENTS);
  for (const t of BULK_TIERS_ON) assert.equal(bulkQuote([{ size: "S", framed: false, quantity: t.min }]).discountPct, t.pct);
  if (!BULK_TIERS_ON.length) assert.equal(nextBulkTier(3), null);
});

// ---- Refund instead of a reprint ----
test("a buyer is only told they're refunded once the refund is on record", () => {
  const paid = { kind: "retail", paymentStatus: "paid" };
  const lines = [{ id: "a", title: "Night Market" }, { id: "b", title: "Harbor" }];
  assert.match(refundBlocker(paid, lines, new Set(["a"])), /Harbor/);
  assert.equal(refundBlocker(paid, lines, new Set(["a", "b"])), null);
  assert.ok(refundBlocker({ kind: "bulk", paymentStatus: "paid" }, lines, new Set(["a", "b"])));
  assert.ok(refundBlocker({ kind: "reprint", paymentStatus: "no_charge" }, lines, new Set()));
});

// ---- Test checkout ----
test("test checkout can't be switched on for the live site", () => {
  const was = { ...process.env };
  try {
    Object.assign(process.env, { NODE_ENV: "production", ALLOW_TEST_CHECKOUT: "1", VERCEL_ENV: "production" });
    assert.equal(testCheckoutAllowed(), false);
    process.env.VERCEL_ENV = "preview";
    assert.equal(testCheckoutAllowed(), true);
    delete process.env.ALLOW_TEST_CHECKOUT;
    assert.equal(testCheckoutAllowed(), false);
  } finally {
    for (const k of ["NODE_ENV", "ALLOW_TEST_CHECKOUT", "VERCEL_ENV"]) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k];
  }
});
