// POST /api/admin/two-step  Each admin's own two-step login (lib/twoStep.ts). Changes are emailed to them and logged.
//   { action: "check", code, trust }   the code asked for at the admin's door
//   { action: "start" }                a new QR code and key
//   { action: "turn_on", code }        returns the recovery codes, once
//   { action: "new_codes", code }      replaces the recovery codes
//   { action: "turn_off", code }
import { NextRequest, NextResponse } from "next/server";
import { activeUserGuard } from "@/lib/auth";
import { adminRoleGuard, type AdminUser } from "@/lib/adminRoles";
import { logAdminAction } from "@/lib/audit";
import { emailHtml } from "@/lib/artistEmails";
import { prisma } from "@/lib/prisma";
import { qrMatrix } from "@/lib/qr/render";
import { resend } from "@/lib/resend";
import { base32, otpauthUrl } from "@/lib/totp";
import { TwoStepError, checkCode, newCodes, startSetup, turnOff, turnOn } from "@/lib/twoStep";
import { TWO_STEP_COOKIE, twoStepCookie, twoStepCookieBase } from "@/lib/twoStepCookie";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function tell(admin: { email?: string }, what: string) {
  if (!admin.email) return;
  const text = `Hi,\n\n${what}\n\nIf this wasn't you, change your password right away and tell another owner.\n\nArtfinity`;
  try {
    await resend.emails.send({ from: "Artfinity <notifications@theartfinity.com>", to: admin.email, subject: "Your Artfinity admin login changed", text, html: emailHtml(text, "Artfinity admin team") });
  } catch (e) {
    console.error("TWO_STEP_NOTICE_FAIL", e);
  }
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (b.action === "check") {
      const { user, denied } = await activeUserGuard();
      if (denied) return denied;
      const ok = await checkCode(user.id, b.code);
      if (ok.recovery) await tell({ email: user.email }, "Someone logged in to the admin with one of your recovery codes. It can't be used again.");
      const res = NextResponse.json({ ok: true });
      res.cookies.set(...(await twoStepCookie(ok, b.trust === true)));
      return res;
    }

    const { admin, denied } = await adminRoleGuard();
    if (denied) return denied;
    const me = { type: "artist" as const, id: admin.id };
    const log = (a: AdminUser, action: string, summary: string) => logAdminAction(a, action, me, summary);
    switch (b.action) {
      case "start": {
        const secret = await startSetup(admin.id);
        const m = qrMatrix(otpauthUrl(secret, admin.email || "admin"));
        const path = m.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
        return NextResponse.json({ key: base32(secret).match(/.{4}/g)!.join(" "), qr: { size: m.length, path } });
      }
      case "turn_on": {
        const { codes, totpEnabledAt } = await turnOn(admin.id, b.code);
        await log(admin, "account.two_step_on", `${admin.email} turned on two-step login`);
        await tell(admin, "Two-step login is now on for your Artfinity admin account.");
        const row = await prisma.artist.findUniqueOrThrow({ where: { id: admin.id }, select: { sessionVersion: true } });
        const res = NextResponse.json({ ok: true, codes });
        res.cookies.set(...(await twoStepCookie({ id: admin.id, sessionVersion: row.sessionVersion, totpEnabledAt }, false)));
        return res;
      }
      case "new_codes": {
        const codes = await newCodes(admin.id, b.code);
        await log(admin, "account.two_step_codes", `${admin.email} made new recovery codes`);
        await tell(admin, "You have new recovery codes for your Artfinity admin account. The old ones no longer work.");
        return NextResponse.json({ ok: true, codes });
      }
      case "turn_off": {
        await turnOff(admin.id, b.code);
        await log(admin, "account.two_step_off", `${admin.email} turned off two-step login`);
        await tell(admin, "Two-step login is now off for your Artfinity admin account.");
        const res = NextResponse.json({ ok: true });
        res.cookies.set(TWO_STEP_COOKIE, "", { ...twoStepCookieBase, maxAge: 0 });
        return res;
      }
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof TwoStepError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("TWO_STEP_FAIL", e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
