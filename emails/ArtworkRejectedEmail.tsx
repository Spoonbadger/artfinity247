import * as React from "react";
import { SITE_URL } from "@/lib/urls";
import { CTA, EmailLayout, H1, P } from "./_layout";

export default function ArtworkRejectedEmail({ artistName, title, reason, fix, editUrl }: { artistName: string; title: string; reason: string; fix: string; editUrl: string }) {
  return (
    <EmailLayout preview={`${title} isn't on your page. Here's why.`} footer="You're getting this because we looked at a piece on your Artfinity page.">
      <H1>We couldn&apos;t put up {title}</H1>
      <P>Hi {artistName},</P>
      <P>{reason}</P>
      <P>{fix}</P>
      <CTA href={editUrl || `${SITE_URL}/studio/art`}>Open the piece</CTA>
    </EmailLayout>
  );
}
