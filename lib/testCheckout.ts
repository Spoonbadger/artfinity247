// Test checkout (no Stripe keys) records "paid" orders without taking money. That's what we want
// on localhost, and a disaster on a production deploy that lost its keys, so it's off in
// production unless ALLOW_TEST_CHECKOUT=1 is set on purpose (e.g. a staging site). A Vercel production deploy
// (VERCEL_ENV=production) never allows it, whatever the switch says.
export function testCheckoutAllowed() {
  if (process.env.VERCEL_ENV === "production") return false;
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_CHECKOUT === "1";
}

export function checkoutUnavailable(where: string) {
  console.error(`🚨 [${where}] STRIPE_SECRET_KEY is missing in production and test checkout is off. Refusing to record unpaid orders. Set the Stripe keys.`);
  return new Response(JSON.stringify({ error: "Checkout is temporarily unavailable." }), { status: 503, headers: { "Content-Type": "application/json" } });
}
