import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { adminRoleOrRedirect } from "../../_components/gate";
import { PageHead } from "../../_components/ui";
import TwoStepForm from "./TwoStepForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Two-step login" };

export default async function SignInSettingsPage() {
  const admin = await adminRoleOrRedirect("/admin/settings/sign-in");
  const me = await prisma.artist.findUnique({ where: { id: admin.id }, select: { totpEnabledAt: true, totpRecovery: true } });
  return (
    <div className="grid max-w-[760px] gap-5">
      <PageHead level={2} title="Two-step login" sub="A code from your phone as well as your password, so a stolen password can't open the admin." />
      <TwoStepForm on={!!me?.totpEnabledAt} left={me?.totpRecovery.length ?? 0} />
    </div>
  );
}
