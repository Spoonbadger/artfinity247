import type { Metadata } from "next";
import { StudioPage } from "@/components/studio/StudioPage";
import AutomationsPanel from "@/components/pro/AutomationsPanel";
import { requireArtist } from "../_lib/data";
import { autoNewsletterOn } from "@/lib/newsletterAuto";
import { getPref } from "@/lib/artistPrefs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Automatic emails" };

export default async function AutomationsPage() {
  const artist = await requireArtist("/studio/automations");
  const [autoNewsletter, digest] = await Promise.all([
    autoNewsletterOn(artist.id),
    getPref<{ off?: boolean }>(artist.id, "digest"),
  ]);

  return (
    <StudioPage title="Automatic emails">
      <AutomationsPanel server={{ newsletter: autoNewsletter, digest: digest.off !== true }} />
    </StudioPage>
  );
}
