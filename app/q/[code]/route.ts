// GET /q/<CODE> (any case; /Q/<CODE> is rewritten here by middleware.ts).
// Printed QR codes hold only this short link, so the artist can change what's behind it after printing.
//   unknown code       → 302 /art?code=unknown
//   ended or inactive  → 302 /@handle?expired=1
//   live               → record the scan (in the background), 302 /@handle/art/<slug>?c=<CODE> or /@handle?c=<CODE>
//   piece in review    → 302 /@handle?c=<CODE>&soon=1 (scan counted; the page offers Follow)
//   at a Place that has ended (closed, or past its last day; lib/placeRules.ts), its afterEnd choice:
//     art   → the painting as usual (the art page leaves out "You scanned this at …")
//     page  → /@handle?c=<CODE> (scan counted)
//     pause → /@handle?expired=1, like a paused code
import { NextRequest, NextResponse } from "next/server";
import { artistPath, artPath } from "@/lib/urls";
import { CODE_COOKIE, codeRoute, newVisitorId, recordScanLater, resolveCode, scanContext, validVisitorId, VISITOR_COOKIE } from "@/lib/shortlinks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function go(req: NextRequest, path: string) {
  const res = NextResponse.redirect(new URL(path, req.nextUrl.origin), 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}

export async function GET(req: NextRequest, props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  const qr = await resolveCode(params.code).catch((e) => { console.error("[q] lookup failed", e); return null; });
  // A closed or suspended account's codes go nowhere (its page is offline).
  if (!qr || qr.artist.closedAt || qr.artist.suspendedAt) return go(req, "/art?code=unknown");

  const handle = qr.artist.slug;
  const route = codeRoute(qr);
  if (route === "ended" || route === "pause") return go(req, `${artistPath(handle)}?expired=1`);

  const art = route !== "page" && qr.artwork && qr.artwork.status === "APPROVED" && qr.artwork.slug ? qr.artwork : null;
  // Straight to the artist-handle URL (no second hop through /art/<slug>).
  // A piece still in review can't be shown yet: the artist's page says so and offers Follow, instead of looking like a wrong turn.
  const soon = !art && route !== "page" && qr.artwork?.status === "PENDING";
  const res = go(req, art ? `${artPath(handle, art.slug!)}?c=${qr.code}` : `${artistPath(handle)}?c=${qr.code}${soon ? "&soon=1" : ""}`);

  // Remember the code for a week so a sale a few clicks later is still credited to it.
  res.cookies.set(CODE_COOKIE, qr.code, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 60 * 60 * 24 * 7 });

  const ctx = scanContext(req.headers);
  if (!ctx.bot) {
    let vid = validVisitorId(req.cookies.get(VISITOR_COOKIE)?.value);
    if (!vid) {
      vid = newVisitorId();
      // First-party, random, no personal data: only used to count unique visitors.
      res.cookies.set(VISITOR_COOKIE, vid, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 60 * 60 * 24 * 365 });
    }
    recordScanLater({ qrCodeId: qr.id, device: ctx.device, city: ctx.city, region: ctx.region, country: ctx.country, visitorId: vid });
  }
  return res;
}

// Link checkers send HEAD: answer the same redirect, count nothing.
export async function HEAD(req: NextRequest, props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  const qr = await resolveCode(params.code).catch(() => null);
  if (!qr || qr.artist.closedAt || qr.artist.suspendedAt) return go(req, "/art?code=unknown");
  const handle = qr.artist.slug;
  const route = codeRoute(qr);
  if (route === "ended" || route === "pause") return go(req, `${artistPath(handle)}?expired=1`);
  return go(req, route !== "page" && qr.artwork?.slug ? `${artPath(handle, qr.artwork.slug)}?c=${qr.code}` : `${artistPath(handle)}?c=${qr.code}`);
}
