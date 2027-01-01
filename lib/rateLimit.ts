// lib/rateLimit.ts
// Fixed-window rate limiter (default 20 requests per minute per key, usually the client IP).
//
// Two checks:
//   rateLimitAsync()  counts in Postgres (table "RateLimit"), so the limit holds across every serverless instance.
//                     Use it for logins, anything that sends email, and anything worth guessing at. If the database
//                     call fails it falls back to this process's memory rather than locking people out.
//   rateLimit()       counts in this process's memory only: a free speed bump for busy, harmless routes.
// Expired rows are removed by the daily alert sweep (pruneRateLimits, lib/alertSweep.ts).
import { createHash } from "crypto"

// 20 requests a minute in production. Locally every request has the same "unknown" IP,
// so dev gets a much higher ceiling to avoid one shared bucket blocking testing.
export const RATE_LIMIT = process.env.NODE_ENV === "production" ? 20 : 300 // requests
export const WINDOW_MS = 60 * 1000 // 1 minute

export interface RateLimitStore {
  /**
   * Count one hit for `key` in the current window and return the hit count so far
   * (including this one). The window starts on the first hit and lasts `windowMs`.
   */
  hit(key: string, windowMs: number): number | Promise<number>
  /** Forget the count for `key`. */
  clear?(key: string): void | Promise<void>
}

/** Default store: a Map in this process's memory. Resets on restart / per serverless instance. */
export class MemoryRateLimitStore implements RateLimitStore {
  private map = new Map<string, { count: number; start: number }>()

  hit(key: string, windowMs: number): number {
    const now = Date.now()
    const entry = this.map.get(key)
    if (!entry || now - entry.start > windowMs) {
      this.map.set(key, { count: 1, start: now })
      this.prune(now, windowMs)
      return 1
    }
    entry.count++
    return entry.count
  }

  clear(key: string) {
    this.map.delete(key)
  }

  // Keep memory bounded: drop expired windows once the map gets big.
  private prune(now: number, windowMs: number) {
    if (this.map.size < 10_000) return
    this.map.forEach((v, k) => {
      if (now - v.start > windowMs) this.map.delete(k)
    })
  }
}

// Keys hold emails and IP addresses, so only their hash is stored.
const stored = (key: string) => createHash("sha256").update(key).digest("base64url")

/** Shared store: one row per key. The upsert is a single atomic statement, so parallel requests can't share a count. */
export class PostgresRateLimitStore implements RateLimitStore {
  async hit(key: string, windowMs: number): Promise<number> {
    const { prisma } = await import("@/lib/prisma")
    const now = new Date()
    const expiresAt = new Date(now.getTime() + windowMs)
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" AS r ("key", "count", "expiresAt") VALUES (${stored(key)}, 1, ${expiresAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN r."expiresAt" <= ${now} THEN 1 ELSE r."count" + 1 END,
        "expiresAt" = CASE WHEN r."expiresAt" <= ${now} THEN EXCLUDED."expiresAt" ELSE r."expiresAt" END
      RETURNING r."count"`
    return Number(rows[0].count)
  }

  async clear(key: string): Promise<void> {
    const { prisma } = await import("@/lib/prisma")
    await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ${stored(key)}`
  }
}

/** Removes finished windows. Returns how many. Run daily by the alert sweep. */
export async function pruneRateLimits(now = new Date()): Promise<number> {
  const { prisma } = await import("@/lib/prisma")
  return prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "expiresAt" <= ${now}`
}

const memoryStore = new MemoryRateLimitStore()
let store: RateLimitStore = new PostgresRateLimitStore()

/** Swap the shared store (tests, or e.g. a Redis implementation). */
export function setRateLimitStore(next: RateLimitStore) {
  store = next
}

/** In-memory check, per server process: true if the request is allowed. */
export function rateLimit(ip: string, limit = RATE_LIMIT, windowMs = WINDOW_MS): boolean {
  return memoryStore.hit(ip, windowMs) <= limit
}

/** Shared check across all instances: true if the request is allowed. Falls back to memory if the store fails. */
export async function rateLimitAsync(ip: string, limit = RATE_LIMIT, windowMs = WINDOW_MS): Promise<boolean> {
  try {
    return (await store.hit(ip, windowMs)) <= limit
  } catch (err) {
    console.error("[rate-limit] shared store failed, using memory", (err as Error)?.message)
    return memoryStore.hit(ip, windowMs) <= limit
  }
}

/** Forgets a key's count, e.g. failed logins after a good one. Never throws. */
export async function clearRateLimit(key: string): Promise<void> {
  memoryStore.clear(key)
  try {
    await store.clear?.(key)
  } catch (err) {
    console.error("[rate-limit] clear failed", (err as Error)?.message)
  }
}

/** Wrong passwords for one email (app/api/auth/login). A password reset clears it. */
export const loginFailKey = (email: string) => `login-fail:${email.trim().toLowerCase()}`
