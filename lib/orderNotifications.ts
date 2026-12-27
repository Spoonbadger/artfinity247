// lib/orderNotifications.ts (server-side)
// Sends the three emails for a newly paid order: admin "new sale", one per
// artist "your artwork sold", and the buyer receipt. Safe to call repeatedly
// (Stripe retries webhooks): each email kind is claimed atomically through its
// timestamp on Order, so a retry or a concurrent delivery never resends it.
import { ADMIN_TO } from "@/lib/adminNotify";
import { prisma } from "@/lib/prisma"
import { resend } from "@/lib/resend"
import { sendReceiptEmail } from "@/lib/email"
import { sendArtistReceipt } from "@/lib/artistEmails.server"
import NewSaleNotificationEmail from "@/emails/NewSaleNotificationEmail"
import ArtistSaleNotificationEmail from "@/emails/ArtistSaleNotificationEmail"
import { calcItemProfitCents } from "@/lib/revenue"
import { connectStatus } from "@/lib/stripeConnect"
import { toSize } from "@/lib/shortlinks"

const FROM = "Artfinity <notifications@theartfinity.com>"

// Resend allows 2 requests/second; 600 ms between sends stays under it.
const SEND_GAP_MS = 600
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Field = "adminNotificationSentAt" | "artistNotificationsSentAt"

/** Atomically set `field` if it is still null. Returns true if this call won the claim. */
async function claim(orderId: string, field: Field) {
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, [field]: null },
    data: { [field]: new Date() },
  })
  return count === 1
}

/** Undo a claim so a later retry can try again (used when the send failed). */
async function release(orderId: string, field: Field) {
  await prisma.order.update({ where: { id: orderId }, data: { [field]: null } })
}

export type NotifyResult = { admin: "sent" | "skipped" | "failed"; artists: "sent" | "skipped" | "failed"; artistEmails: number; receipt: string }

export async function sendOrderNotifications(orderId: string, opts: { gapMs?: number } = {}): Promise<NotifyResult> {
  const gap = opts.gapMs ?? SEND_GAP_MS
  const result: NotifyResult = { admin: "skipped", artists: "skipped", artistEmails: 0, receipt: "skipped" }
  let sentSomething = false

  // 1) Admin "new sale" email
  if (await claim(orderId, "adminNotificationSentAt")) {
    try {
      const order = await prisma.order.findUniqueOrThrow({
        where: { id: orderId },
        select: {
          id: true,
          email: true,
          amountTotal: true,
          items: { select: { title: true, size: true, quantity: true, unitPrice: true } },
        },
      })
      const { error } = await resend.emails.send({
        from: FROM,
        to: ADMIN_TO,
        subject: `New Sale – $${((order.amountTotal ?? 0) / 100).toFixed(2)}`,
        react: NewSaleNotificationEmail({
          orderId: order.id,
          buyerEmail: order.email,
          totalCents: order.amountTotal ?? 0,
          items: order.items.map((i) => ({
            title: i.title ?? "",
            size: i.size ?? "",
            quantity: i.quantity ?? 1,
            unitPrice: i.unitPrice ?? 0,
          })),
        }),
      })
      if (error) throw error
      result.admin = "sent"
      sentSomething = true
    } catch (err) {
      console.error("Admin sale email failed", err)
      result.admin = "failed"
      await release(orderId, "adminNotificationSentAt").catch(() => {})
    }
  }

  // Bulk orders are an artist buying their own prints at cost: no "your artwork sold" email,
  // and the receipt is Artfinity's, not the artist's own customer template.
  const isBulk = (await prisma.order.findUnique({ where: { id: orderId }, select: { kind: true } }))?.kind === "bulk"

  // 2) One "your artwork sold" email per artist
  if (isBulk) {
    if (await claim(orderId, "artistNotificationsSentAt")) result.artists = "skipped"
  } else if (await claim(orderId, "artistNotificationsSentAt")) {
    const soldItems = await prisma.orderItem.findMany({
      where: { orderId },
      select: {
        title: true,
        size: true,
        quantity: true,
        lineTotal: true,
        unitPrice: true,
        frameChosen: true,
        artistSplit: true,
        order: { select: { createdAt: true } },
        qrCodeId: true,
        artwork: { select: { artist: { select: { id: true, email: true, artist_name: true, stripeAccountId: true, stripePayoutsEnabled: true } } } },
      },
    })

    // Where each line's code is shown, for "from your code at …" (OrderItem keeps the code's id only).
    const codeIds = Array.from(new Set(soldItems.map((i) => i.qrCodeId).filter(Boolean) as string[]))
    const codes = codeIds.length ? await prisma.qrCode.findMany({ where: { id: { in: codeIds } }, select: { id: true, venue: true, label: true } }) : []
    const placeOf = new Map(codes.map((c) => [c.id, c.venue?.trim() || c.label?.trim() || ""]))

    // Group by artist (multi-artist orders get one email each)
    const byArtist = new Map<
      string,
      {
        artist: { id: string; email: string; artist_name: string | null; stripeAccountId: string | null; stripePayoutsEnabled: boolean }
        items: { title: string; size: string; quantity: number; lineTotal: number; earnedCents: number }[]
        /** Where the codes that led to this sale are shown (the code's venue, else the artist's own label for it). */
        places: Set<string>
      }
    >()
    for (const item of soldItems) {
      const artist = item.artwork?.artist
      if (!artist) continue
      const entry = byArtist.get(artist.id) ?? { artist, items: [], places: new Set<string>() }
      const quantity = item.quantity ?? 1
      const lineTotal = item.lineTotal ?? (item.unitPrice ?? 0) * quantity
      const size = toSize(item.size)
      // The same sum the Studio shows (lib/balance.ts), so the email and the Sales page agree.
      const earnedCents = Math.max(0, calcItemProfitCents({ lineTotal, size, frameChosen: item.frameChosen, quantity, orderDate: item.order.createdAt, artistSplit: item.artistSplit }).artistShare)
      entry.items.push({ title: item.title ?? "", size: item.size ?? "", quantity, lineTotal, earnedCents })
      const place = item.qrCodeId ? placeOf.get(item.qrCodeId) : ""
      if (place) entry.places.add(place)
      byArtist.set(artist.id, entry)
    }

    let failures = 0
    for (const { artist, items, places } of Array.from(byArtist.values())) {
      if (sentSomething) await sleep(gap)
      try {
        const { error } = await resend.emails.send({
          from: FROM,
          to: artist.email,
          subject: "Your artwork sold on Artfinity",
          react: ArtistSaleNotificationEmail({
            artistName: artist.artist_name ?? "Artist",
            items,
            earnedCents: items.reduce((sum, i) => sum + i.earnedCents, 0),
            scannedAt: places.size === 1 ? Array.from(places)[0] : null,
            payoutsReady: connectStatus(artist) === "ready",
          }),
        })
        if (error) throw error
        result.artistEmails++
        sentSomething = true
      } catch (err) {
        failures++
        console.error("Artist sale email failed", { artistId: artist.id, err })
      }
    }

    if (failures > 0 && result.artistEmails === 0) {
      // Nothing went out: let a retry try again.
      result.artists = "failed"
      await release(orderId, "artistNotificationsSentAt").catch(() => {})
    } else {
      // Keep the timestamp even on a partial failure so artists who already got
      // their email aren't emailed again; failures are logged above.
      result.artists = failures > 0 ? "failed" : "sent"
    }
  }

  // 3) Buyer receipt (its own block; idempotent inside the helper via receiptSentAt)
  try {
    if (sentSomething) await sleep(gap)
    // The artist's own receipt wording when they wrote one (single-artist orders); otherwise Artfinity's.
    const mine = isBulk ? "none" : await sendArtistReceipt(orderId)
    const r: any = mine === "none" ? await sendReceiptEmail(orderId) : mine === "already" ? { alreadySent: true } : {}
    result.receipt = r?.alreadySent ? "already-sent" : r?.skipped ? "skipped" : "sent"
  } catch (e) {
    console.error("Receipt email failed (non-blocking):", e)
    result.receipt = "failed"
  }

  return result
}
