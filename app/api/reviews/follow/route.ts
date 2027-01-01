// POST /api/reviews/follow  { orderId, t }
// After leaving a review, one tap follows the artist(s) of that order. The signed link came from the email we sent to
// the buyer's own address, so it's a confirmed follow with no second email, the same as the checkout tick (lib/followers.ts).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimitAsync } from "@/lib/rateLimit";
import { verifyReview } from "@/lib/reviews";
import { artistIdsForOrder, followFromCheckout } from "@/lib/followers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const input = await req.json().catch(() => null);
  const orderId = typeof input?.orderId === "string" ? input.orderId : "";
  if (!verifyReview(orderId, input?.t)) return bad("This link isn't valid. Use the button in your email.", 403);
  if (!(await rateLimitAsync(`review-follow:${orderId}`, 10, 10 * 60_000))) return bad("That's a lot of tries. Try again in a few minutes.", 429);

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, email: true, paymentStatus: true, kind: true, shippingName: true } });
  if (!order || order.paymentStatus !== "paid" || order.kind === "bulk" || !order.email) return bad("We couldn't find that order.", 404);
  const n = await followFromCheckout(order.email, await artistIdsForOrder(order.id), order.shippingName);
  if (!n) return bad("Something went wrong. Try again.");
  return NextResponse.json({ following: true });
}
