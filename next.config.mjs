// Which scripts may run: ours, plus Google Drive's and Dropbox's file pickers (components/studio/cloudImport.tsx).
// A script injected from any other address is refused. Next's own inline scripts need 'unsafe-inline'; dev needs eval.
const appOrigin = (() => { try { return new URL(process.env.NEXT_PUBLIC_APP_URL).origin; } catch { return ""; } })();
const CSP = [
  ["script-src 'self' 'unsafe-inline'", process.env.NODE_ENV === "production" ? "" : "'unsafe-eval'", appOrigin, "https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.dropbox.com", process.env.VERCEL_ENV === "preview" ? "https://vercel.live" : ""].filter(Boolean).join(" "),
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // photo scenes: the render route reads the photos and the catalog from disk, so ship them with it
  outputFileTracingIncludes: {
    "/api/scenes/render": ["./scenes/photos/**/*", "./data/scenes.json"],
    "/api/admin/scenes/photo": ["./scenes/photos/**/*", "./scenes/fixtures/**/*", "./data/scenes.json"],
    // The local image check (lib/moderation/local.ts) reads the NSFWJS model from disk (about 2.7 MB).
    "/api/artworks/upload": ["./data/models/nsfwjs/**/*"],
    "/api/artworks/update/[slug]": ["./data/models/nsfwjs/**/*"],
  },
  // nsfwjs ships its models again as base64 JS (about 38 MB) and a browser bundle: we load ours from data/models.
  // Never needed at runtime: dev-only tools (local Postgres is ~300 MB per platform, Playwright), scripts, tests,
  // seeds and git. A backstop so no function goes over Vercel's 250 MB limit (see lib/projectRoot.ts).
  outputFileTracingExcludes: {
    "*": [
      "**/nsfwjs/dist/models/**",
      "**/nsfwjs/dist/browser/**",
      "**/@embedded-postgres/**",
      "**/embedded-postgres/**",
      "**/playwright/**",
      "**/playwright-core/**",
      "**/@axe-core/**",
      "**/@img/sharp-libvips-dev*/**",
      "./.git/**",
      "./scripts/**",
      "./storage/**",
      "./.cache/**",
      "./prisma/seed*",
      "./**/*.test.mjs",
    ],
  },
  // TensorFlow.js and NSFWJS stay plain Node packages on the server (loaded on the first local check), never bundled.
  serverExternalPackages: ["@tensorflow/tfjs", "nsfwjs"],
  // Next 15 streams <title> and og: tags into the body except for a short list of crawlers, which leaves out Pinterest
  // and Telegram (no link preview). This keeps them in <head> for everyone, as on Next 14.
  htmlLimitedBots: /.*/,
  images: {
    // Cloudinary images are resized by Cloudinary (components/ui/image.tsx), so only local files use Vercel's
    // optimizer, whose cache reads the free plan caps. Kept so an Image that skips the wrapper still works.
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
    // Browsers keep optimized images 30 days instead of 60 seconds, so return visits don't ask again.
    minimumCacheTTL: 2592000,
  },
  // TDMRep (W3C): reserve text-and-data-mining rights on every page and image.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "tdm-reservation", value: "1" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
      // No other site may frame our pages (clickjacking on /admin, /studio, checkout). /embed/* is made to be framed.
      {
        source: "/((?!embed/).*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: `${CSP}; frame-ancestors 'self'` },
        ],
      },
      // Service worker (public/sw.js): always revalidate, so a VERSION bump reaches people quickly.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }] },
    ];
  },
  async redirects() {
    return [
      // Addresses people type.
      { source: "/about", destination: "/about-us", permanent: true },
      { source: "/sell", destination: "/sell-with-us", permanent: true },
      { source: "/returns", destination: "/return-policy", permanent: true },
      { source: "/track", destination: "/collector", permanent: false },
      // Venmo payouts were removed (Nov 2026): old help links go to the Stripe payout article.
      { source: "/help/account/change-venmo", destination: "/help/account/change-payout-bank", permanent: true },
      // The print queue became Print codes (Nov 2026).
      { source: "/help/qr-codes/print-queue", destination: "/help/qr-codes/print-codes", permanent: true },
    ];
  },
  async rewrites() {
    return [
      // Artist pages live at theartfinity.com/@handle
      // Painting (buy page): theartfinity.com/@handle/art/<slug>. Old /art/<slug> links 308 here.
      { source: "/@:handle/art/:art", destination: "/artists/:handle/art/:art" },
      // Link-in-bio page: theartfinity.com/@handle/links
      { source: "/@:handle/links", destination: "/artists/:handle/links" },
      { source: "/@:handle/collections", destination: "/artists/:handle/collections" },
      { source: "/@:handle/collections/:collection", destination: "/artists/:handle/collections/:collection" },
      { source: "/@:handle", destination: "/artists/:handle" },
    ];
  },
};

// Sentry (error alerts, DEPLOY.md → Sentry). Only wraps the config when a DSN is set, so local dev and a build
// with no Sentry env are exactly the config above. Source maps are uploaded only when SENTRY_AUTH_TOKEN is set too.
const sentryDsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

async function withSentry(config) {
  if (!sentryDsn) return config;
  const { withSentryConfig } = await import("@sentry/nextjs/config");
  const upload = !!process.env.SENTRY_AUTH_TOKEN;
  return withSentryConfig(
    config,
    {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      telemetry: false,
      sourcemaps: { disable: !upload, deleteSourcemapsAfterUpload: true },
      release: { create: upload },
      widenClientFileUpload: upload,
      bundleSizeOptimizations: { excludeDebugStatements: true },
    },
  );
}

export default await withSentry(nextConfig);
