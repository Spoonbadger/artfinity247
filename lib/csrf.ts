// Cross-site write check for /api (used by middleware.ts; pure, so it runs on the edge and in tests).
// Login cookies are SameSite=Lax, which already stops most cross-site writes; this closes the rest (CSRF).

// Routes other sites and services are meant to call: Stripe, Prodigi, carrier and print-lab webhooks, crons, the
// public read-only API, oEmbed, and sign-in callbacks (Apple posts its answer from appleid.apple.com).
// Everything else under /api only takes writes from our own pages.
const CROSS_SITE_OK = /^\/api\/(webhook|cron|public|embed|shipping|printer|auth\/oauth)(\/|$)/;

/**
 * True when a request to /api should be refused: a write whose Origin header names another site (or "null").
 * No Origin header (servers, curl, crons) is let through, and so are reads.
 */
export function refuseCrossSite(r: { method: string; pathname: string; origin: string | null; host: string | null }): boolean {
  if (!r.pathname.startsWith("/api/") || CROSS_SITE_OK.test(r.pathname)) return false;
  if (r.method === "GET" || r.method === "HEAD" || r.method === "OPTIONS") return false;
  if (!r.origin) return false;
  try {
    return new URL(r.origin).host !== r.host;
  } catch {
    return true;
  }
}
