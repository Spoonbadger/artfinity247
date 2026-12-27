import { prisma } from "@/lib/prisma";
import { clearRateLimit, loginFailKey, rateLimitAsync } from "@/lib/rateLimit";
import { compare } from "bcryptjs";
import { signAuthToken } from "@/lib/auth";
import { NextResponse } from "next/server";
import { deviceCookie, isKnownDevice, recordDeviceSignal } from "@/lib/referrals";
export const runtime = "nodejs"

export const dynamic = "force-dynamic"

// One answer for an unknown email, a wrong password and an account with no password (made with Google, Apple, ...),
// so the form can't be used to find out who has a page. "Forgot password" emails the right next step in every case.
const BAD_LOGIN = "That email and password don't match. If you signed up with Google or another account, use its button instead."
// Compared against when there's no password to check, so those answers take as long as a wrong password.
const NO_PASSWORD_HASH = "$2b$10$ArmuabefBbMMlm0LYyJ7jOOWue5KD6r6GvRXNGKqy.8pBzui0g186"
// Wrong passwords per email, across every IP: 10 in 15 minutes.
const FAILS = 10
const FAIL_WINDOW_MS = 15 * 60_000

export async function POST(req: Request) {
  try {
    const rawIp = req.headers.get("x-forwarded-for");
    const ip = rawIp?.split(",")[0]?.trim() || "unknown";
    if (!(await rateLimitAsync(`login:${ip}`))) {
      return NextResponse.json({ error: "Too many tries. Wait a minute and try again.", code: "rate_limited" }, { status: 429 });
    }


    const { email, password, remember = false } = await req.json();
    const emailTrim = String(email || "").trim();

    if (!emailTrim || !password) {
      return NextResponse.json({ error: "Enter your email and password.", code: "missing_fields" }, { status: 400 });
    }

    // ⬇️ case-insensitive email lookup
    const artist = await prisma.artist.findFirst({
      where: { email: { equals: emailTrim, mode: "insensitive" } },
    });

    // Counted before the password is checked (parallel guesses can't slip past) and cleared by a good login. Someone else
    // using up the tries doesn't lock the owner out of a browser they've logged in with before: that has its own count.
    let failKey = loginFailKey(emailTrim);
    let allowed = await rateLimitAsync(failKey, FAILS, FAIL_WINDOW_MS);
    if (!allowed && artist && (await isKnownDevice(artist.id, req))) {
      failKey = `${failKey}:known-device`;
      allowed = await rateLimitAsync(failKey, FAILS, FAIL_WINDOW_MS);
    }
    if (!allowed) {
      return NextResponse.json({ error: "Too many tries with that email. Wait 15 minutes and try again.", code: "rate_limited" }, { status: 429 });
    }

    const isValid = await compare(String(password), artist?.password || NO_PASSWORD_HASH);
    if (!artist?.password || !isValid) {
      return NextResponse.json({ error: BAD_LOGIN, code: "bad_credentials" }, { status: 401 });
    }
    await clearRateLimit(failKey);

    if (artist.closedAt) {
      return NextResponse.json({ error: "This account is closed. Message us to reopen it.", code: "account_closed" }, { status: 403 });
    }

    // Paused by an admin: no logging in (social sign-in refuses the same way, lib/oauth/account.ts loginBlock).
    if (artist.suspendedAt) {
      return NextResponse.json({ error: "This account is paused. Message us and we'll sort it out.", code: "account_suspended" }, { status: 403 });
    }

    const jwtExpire = remember ? "30d" : "3h";
    // Carries sessionVersion, so a password change/reset or suspension signs this session out (lib/auth.ts).
    const token = await signAuthToken(artist, jwtExpire);

    const response = NextResponse.json({
      message: "Logged in",
      artist: {
        id: artist.id,
        name: artist.name,
        slug: artist.slug,
        email: artist.email,
        role: artist.role.toUpperCase(),
      },
    });

    // Hashed network + browser id, for the referral same-person check (lib/referrals.ts).
    response.cookies.set(deviceCookie(await recordDeviceSignal(artist.id, req, "login")));

    const cookieBase = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax" as const,
    };

    if (remember) {
      // Same lifetime as the 30-day JWT above; secure everywhere but localhost dev.
      response.cookies.set("auth-token", token, {
        ...cookieBase,
        maxAge: 60 * 60 * 24 * 30, // 30 days
      })
    } else {
      // session cookie (expires with browser session)
      response.cookies.set("auth-token", token, cookieBase);
    }

    return response;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong on our side. Try again in a minute.", code: "server_error" }, { status: 500 });
  }
}
