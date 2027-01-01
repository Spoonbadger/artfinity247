// PUT /api/studio/goals { goals: string[] }: the Studio welcome answer (lib/studioGoals.ts).
// An empty list is a skip. Either way the welcome is done, so it stops showing on Studio home.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeUserGuard } from "@/lib/auth";
import { parseGoals } from "@/lib/studioGoals";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  const { user, denied } = await activeUserGuard();
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { goals?: unknown } | null;
  if (!body || !Array.isArray(body.goals)) {
    return NextResponse.json({ error: "Send a list of goals.", code: "invalid_input" }, { status: 400 });
  }
  const goals = parseGoals(body.goals);
  await prisma.artist.update({ where: { id: user.id }, data: { goals, onboardedAt: new Date() } });
  return NextResponse.json({ goals });
}
