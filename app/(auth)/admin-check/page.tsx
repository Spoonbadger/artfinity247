import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUserFromCookie } from "@/lib/auth";
import { safeNext } from "@/components/auth/next";
import AdminCheckForm from "@/components/auth/AdminCheckForm";

export const metadata: Metadata = { title: "Two-step login", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where the admin's door sends someone with two-step login on, until this browser has entered a code. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const raw = (await searchParams).next;
  const next = safeNext(typeof raw === "string" ? raw : null) || "/admin";
  const user = await getUserFromCookie();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!user.twoStepPending) redirect(next);
  return (
    <div className="pt-4 sm:pt-10">
      <AdminCheckForm next={next} />
    </div>
  );
}
