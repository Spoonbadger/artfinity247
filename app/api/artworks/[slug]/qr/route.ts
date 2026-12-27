// GET → Print codes with this piece ticked. Older "artwork is live" emails and bookmarks link here; it used to send a
// full sheet of identical gallery labels. Print codes asks for a login, then prints one card (or any number) instead.
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  return NextResponse.redirect(new URL(`/studio/print?pieces=${encodeURIComponent(params.slug || "")}`, req.url), 307);
}
