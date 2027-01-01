/** Sends a browser error to Sentry. Loads Sentry only when it's switched on, so pages don't carry it otherwise. */
export function reportClientError(error: unknown) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  import("@sentry/nextjs").then((S) => S.captureException(error)).catch(() => {});
}
