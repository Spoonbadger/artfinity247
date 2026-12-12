// Next.js instrumentation: starts Sentry on the server and edge runtimes, only when a DSN is set (DEPLOY.md → Sentry).
import * as Sentry from "@sentry/nextjs";

export async function register() {
  // Sessions and every signed link (print files, reviews, certificates, order help) are signed with JWT_SECRET. Several
  // helpers fall back to an empty or dev key when it's missing, which would make those links forgeable, so on a
  // Vercel deployment the server refuses to start without a real one. Local dev and CI builds are left alone.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.VERCEL_ENV && (process.env.JWT_SECRET || "").length < 16) {
    throw new Error("JWT_SECRET is missing or shorter than 16 characters. Set it in the Vercel project's environment variables.");
  }
  if (!process.env.SENTRY_DSN && !process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

// Server errors in routes and server components (Next 15+ calls this; harmless on 14).
export const onRequestError = Sentry.captureRequestError;
