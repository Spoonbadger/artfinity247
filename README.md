# Artfinity

Artists upload a piece, print a QR code and hang it beside the original. People scan it and buy a print. We take the
payment, have the print made and shipped, and pay the artist their share.

## Run it

You need Node 22, pnpm and Docker (for Postgres). No keys needed: without them checkout runs in test mode, emails print
to the terminal and uploads are saved locally.

```bash
pnpm install
docker compose up -d
pnpm setup:local   # .env, tables and demo data
pnpm dev
```

Demo logins and pages to try are in [LOCAL_DEV.md](LOCAL_DEV.md).

## Before you push

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm build
```

CI runs the same, plus a check for packages with critical security holes.

## Where things are

| Folder | What's in it |
|---|---|
| `app/(landing)` | The public site: home, art, artists, help |
| `app/(checkout)` | Checkout and thank-you |
| `app/studio` | What artists use |
| `app/admin` | What the team uses |
| `app/api` | Every route. `public/v1` is the open API, `webhook` is Stripe and the print lab, `cron` is scheduled jobs |
| `app/embed` | Galleries and buy buttons shown on other sites |
| `lib` | Prices, orders, payouts, uploads and their tests (`*.test.mjs`) |
| `components` | Shared interface pieces |
| `prisma` | Database tables, migrations and demo data |
| `emails` | Email templates |

## Rules worth knowing

- **Prices come from the server.** `lib/artwork_price.ts` and `lib/revenue.ts` decide what a print costs and who gets what. Never trust a price from the browser.
- **Webhooks can arrive twice or together.** Anything that records money must be safe to run again (`lib/checkoutOrder.ts`).
- **Server pages can't call functions from a `"use client"` file.** Types and components are fine; put shared functions in a plain file.
- **`params`, `searchParams`, `cookies()` and `headers()` need `await`.**
- **Uploads are checked by their first bytes** (`lib/imageSniff.ts`), and the public only ever sees a re-made JPEG.
- **Use `rateLimitAsync`** for logins, emails and anything worth guessing at. `rateLimit` counts per server only.
- **Page design rules** are in [PAGE_RULES.md](PAGE_RULES.md).

## Public API and embeds

No key needed. Docs are at `/developers`, the OpenAPI file at `/api/public/v1/openapi.json`.

## Setup guides

[Deploy](DEPLOY.md) · [Sign-in](AUTH_SETUP.md) · [Infinity billing](BILLING_SETUP.md) · [Google Drive and Dropbox](IMPORT_SETUP.md) · [Image checks](MODERATION_SETUP.md) · [Social posts](SOCIAL_SETUP.md)

## Security

Found a hole? Tell us through <https://theartfinity.com/contact>, not in a public issue.
