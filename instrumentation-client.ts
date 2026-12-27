// Sentry in the browser. Next runs this file before the page starts. Sentry is about half of the JavaScript every page
// would share, so it loads on its own once the page is interactive, and only when NEXT_PUBLIC_SENTRY_DSN is set.
// Errors before that are kept and sent once it's ready. No session replay: it could record personal data.
import { dataCollection, scrubBreadcrumb, scrubEvent, tracesRate } from "@/lib/sentryScrub";

type SentryModule = typeof import("@sentry/nextjs");
let sentry: SentryModule | null = null;

if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const early: unknown[] = [];
  const keep = (e: ErrorEvent | PromiseRejectionEvent) => {
    if (early.length < 10) early.push("reason" in e ? e.reason : e.error ?? e.message);
  };
  window.addEventListener("error", keep);
  window.addEventListener("unhandledrejection", keep);

  const load = async () => {
    try {
      const S = await import("@sentry/nextjs");
      S.init({
        dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
        tracesSampleRate: tracesRate(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE, 0.02),
        dataCollection: dataCollection(),
        beforeSend: (event) => scrubEvent(event),
        beforeBreadcrumb: (b) => scrubBreadcrumb(b),
      });
      sentry = S;
      for (const e of early) S.captureException(e);
    } catch { /* blocked by an ad blocker: the page works without it */ }
    window.removeEventListener("error", keep);
    window.removeEventListener("unhandledrejection", keep);
  };
  if (document.readyState === "complete") void load();
  else window.addEventListener("load", () => void load(), { once: true });
}

export const onRouterTransitionStart: SentryModule["captureRouterTransitionStart"] = (href, type) => sentry?.captureRouterTransitionStart(href, type);
