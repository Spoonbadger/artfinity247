import { NextRequest } from 'next/server'
import { Stripe } from 'stripe'
import { prisma } from "@/lib/prisma"
import { sendOrderNotifications } from "@/lib/orderNotifications"
import { sendWorkOrder } from "@/lib/printer"
import { artistIdsForOrder, followFromCheckout } from "@/lib/followers"
import { onOrderPaid } from "@/lib/collector"
import { markRewardUsed } from "@/lib/collectorRewards"
import { reportError } from "@/lib/monitor"
import { markScanPaid } from "@/lib/scanning.server"
import { markCodeOrderPaid } from "@/lib/codePrints"
import { checkoutEventAction, shippingFrom } from "@/lib/checkoutSession"
import { allLineItems, recordCheckoutOrder, type BulkOrder } from "@/lib/checkoutOrder"
import { alertKey, raiseAlert } from "@/lib/alerts"

export const dynamic = "force-dynamic"
export const runtime = 'nodejs'

// Created lazily so the route can load (and reject bad requests) without Stripe keys, e.g. locally.
let stripeClient: Stripe | null = null
function getStripe() {
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2025-08-27.basil',
    })
  }
  return stripeClient
}


export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const sig = req.headers.get('stripe-signature')
  if (!sig || !process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return new Response('Webhook error: missing signature or Stripe configuration', { status: 400 })
  }
  const stripe = getStripe()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    )

  } catch (err) {
    console.error('Webhook error:', err)
    // A wrong STRIPE_WEBHOOK_SECRET after a deploy looks like this: worth a warning, not an alert.
    await reportError(err, { area: "webhook", name: "stripe-signature", level: "warning" })
    return new Response(`Webhook error: ${(err as Error).message}`, { status: 400 })
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded' || event.type === 'checkout.session.async_payment_failed') {
    console.log("EVENT TYPE:", event.type)

    const session = event.data.object as Stripe.Checkout.Session

    // Paid later (a bank debit): completed comes first, still unpaid. Wait for async_payment_succeeded (lib/checkoutSession.ts).
    const action = checkoutEventAction(event.type, session.payment_status)
    if (action !== "fulfil") {
      console.log("[webhook] checkout not paid", session.id, action)
      return new Response(null, { status: 200 })
    }

    // Infinity subscriptions are not print orders: /api/webhook/billing handles them (lib/billing.ts).
    if (session.mode === 'subscription') return new Response(null, { status: 200 })

    // Painting scan bookings (/studio/scanning) are not print orders either: mark the booking paid (lib/scanning.server.ts).
    if (session.metadata?.kind === "scan") {
      if (session.payment_status === "paid" && session.metadata.scanBookingId) await markScanPaid(session.metadata.scanBookingId, session.id)
      return new Response(null, { status: 200 })
    }

    // Printed QR codes mailed to the artist (lib/codePrints.ts) are not print orders either: mark that order paid.
    if (session.metadata?.kind === "code_print" && session.metadata?.codePrintOrderId) {
      if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
        try {
          await markCodeOrderPaid(session.metadata.codePrintOrderId)
        } catch (err) {
          console.error("Code print order webhook failed", err)
          await reportError(err, { area: "webhook", name: "code-print-order" })
          return new Response("Code print order failed", { status: 500 })
        }
      }
      return new Response(null, { status: 200 })
    }

    const buyerEmail = (
      session.metadata?.buyerEmail ||
      session.customer_details?.email ||
      (typeof session.customer_email === "string" ? session.customer_email : "") ||
      ""
    ).trim().toLowerCase()

    // Bulk orders (an artist buying their own prints at cost, from /studio/bulk) carry their kind
    // and the artist's shipping address in metadata.
    const isBulk = session.metadata?.kind === "bulk" && !!session.metadata?.bulkArtistId
    const bulk: BulkOrder | null = isBulk
      ? { kind: "bulk", bulkArtistId: session.metadata!.bulkArtistId, shippingName: session.metadata?.shipName || null, shippingAddress: session.metadata?.shipAddress || null }
      : null

    try {
      const shipping = shippingFrom(session)
      // 1) Order, once per session, and 2) its items, once per order (lib/checkoutOrder.ts): retries add nothing.
      const order = await recordCheckoutOrder(prisma, session, {
        buyerEmail,
        bulk,
        listLineItems: () => allLineItems(stripe, session.id),
      })

      // Buyer ticked "Email me when … posts new work": a confirmed follow per artist (upsert, retry-safe).
      if (!isBulk && session.metadata?.follow === "1" && session.payment_status === "paid") {
        await followFromCheckout(buyerEmail, await artistIdsForOrder(order.id), shipping.name)
          .catch((e) => console.error("checkout follow failed", order.id, e))
      }

      // Collector accounts (optional): a redeemed reward is used up, the collection is "seen", and a new reward may be emailed.
      if (!isBulk && session.payment_status === "paid") {
        const rewardN = Number(session.metadata?.rewardN || 0)
        if (rewardN > 0 && buyerEmail) await markRewardUsed(buyerEmail, rewardN, order.id).catch((e) => console.error("reward not marked used", order.id, e))
        await onOrderPaid(order.id)
      }

      // 3) Emails: admin, each artist, buyer receipt. Each kind is sent at most
      //    once per order (tracked by adminNotificationSentAt /
      //    artistNotificationsSentAt / receiptSentAt), so Stripe retries are safe.
      if (order.adminNotificationSentAt && order.artistNotificationsSentAt && order.receiptSentAt) {
        console.log("Order already processed:", order.id)
      } else {
        const sent = await sendOrderNotifications(order.id)
        console.log("Order notifications", order.id, sent)
      }

      // 4) Work order to the print lab (lib/printer.ts). Sent once per order; never throws, so a lab
      //    problem never fails the webhook. Failures show in /admin/orders with a Retry button. An order holding an
      //    oversold edition was marked held above, so it's skipped here until an admin sends it.
      if (session.payment_status === "paid") {
        const wo = await sendWorkOrder(order.id)
        if (wo.status === "failed") console.error("Work order not sent", order.id, wo.error)
      }
    } catch (err) {
      console.error('❌ Error persisting order:', err)
      await reportError(err, { area: "webhook", name: "stripe-checkout", extra: { eventId: event.id, sessionId: session.id }, adminAlert: true })
      return new Response('Order processing failed', { status: 500 })
    }
  }

  // Refunds and chargebacks start in Stripe (the dashboard, or the buyer's bank), so the app only hears about them
  // here. Recording a refund stays an admin's call (lib/refunds.ts decides what happens to the artist's share);
  // this makes sure someone is told before the next payout run. The endpoint must be subscribed to these events.
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    try {
      const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`
      const obj = event.data.object as Stripe.Charge | Stripe.Dispute
      const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id
      const sessions = pi ? await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 }) : null
      const sessionId = sessions?.data[0]?.id
      const order = sessionId ? await prisma.order.findUnique({ where: { stripeSessionId: sessionId }, select: { id: true } }) : null
      const what = order ? `order ${order.id.slice(-6).toUpperCase()}` : "a payment that isn't a print order"
      const link = order ? `/admin/orders/${order.id}` : "/admin/alerts"
      if (event.type === "charge.dispute.created") {
        const d = event.data.object
        await raiseAlert({ kind: "chargeback", key: alertKey.chargeback(d.id), title: `Chargeback of ${usd(d.amount)} on ${what}. Answer it in Stripe, and record the refund if it's lost.`, link, severity: "urgent" })
      } else {
        const c = event.data.object
        await raiseAlert({ kind: "stripe_refund", key: alertKey.stripeRefund(c.id), title: `${usd(c.amount_refunded)} refunded in Stripe on ${what}. Record it on the order so the artist's share follows.`, link })
      }
    } catch (err) {
      console.error("Refund/dispute webhook failed", err)
      await reportError(err, { area: "webhook", name: "stripe-refund", extra: { eventId: event.id }, adminAlert: true })
      return new Response("Refund processing failed", { status: 500 })
    }
  }

  return new Response(null, { status: 200 })
}
