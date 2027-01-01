// Passes the request path to Studio server components (layouts can't see it),
// so the login redirect can send people back where they were: /login?next=/studio/qr?art=...
// Also: printed QR codes hold upper-case links (HTTPS://THEARTFINITY.COM/Q/K7P2, smaller codes),
// and routes are case-sensitive, so /Q/<code> is rewritten to the short-link route at /q/<code>.
import { NextRequest, NextResponse } from "next/server";

import { refuseCrossSite } from "@/lib/csrf";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api/")) {
    // Writes to /api from another site's page are refused (lib/csrf.ts lists the routes made for other services).
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    if (refuseCrossSite({ method: req.method, pathname, origin: req.headers.get("origin"), host })) return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
    return NextResponse.next();
  }
  if (pathname.startsWith("/Q/")) {
    const url = req.nextUrl.clone();
    url.pathname = "/q/" + pathname.slice(3);
    return NextResponse.rewrite(url);
  }
  const headers = new Headers(req.headers);
  headers.set("x-af-path", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// /admin too: the admin layout reads x-af-path to let /admin/invite/<token> render for people who aren't admins yet,
// so the header must always come from here, never from the request.
export const config = { matcher: ["/studio", "/studio/:path*", "/Q/:path*", "/admin", "/admin/:path*", "/api/:path*"] };
