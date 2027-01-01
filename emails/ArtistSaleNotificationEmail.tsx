import * as React from "react";
import { Column, Row, Section } from "@react-email/components";
import { SITE_URL } from "@/lib/urls";
import { C, CTA, EmailLayout, H1, P } from "./_layout";

type Item = {
  title: string;
  size: string;
  quantity: number;
  lineTotal: number;
  /** The artist's share of this line, in cents. */
  earnedCents: number;
}

export default function ArtistSaleNotificationEmail({
  artistName,
  items,
  earnedCents,
  scannedAt,
  payoutsReady,
}: {
  artistName: string;
  items: Item[];
  /** The artist's share across every line, in cents. */
  earnedCents: number;
  /** Where the code that led to the sale is shown, when one code did. */
  scannedAt?: string | null;
  /** False until the artist has finished Stripe setup: the email then leads with that. */
  payoutsReady: boolean;
}) {
  const fmt = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const cell = { padding: "12px 16px", verticalAlign: "top" as const };

  return (
    <EmailLayout preview={`You earned ${fmt(earnedCents)} from ${items.length === 1 ? items[0].title : `${items.length} prints`}.`} footer="You're getting this because you sell prints on Artfinity.">
      <H1>You made a sale</H1>
      <P>Hi {artistName},</P>
      <P>
        Someone just ordered {items.length === 1 ? "a print" : "prints"} of your work{scannedAt ? <> from your code at <b>{scannedAt}</b></> : null}. You earned <b>{fmt(earnedCents)}</b>.
      </P>

      <Section style={{ margin: "0 0 24px", border: `1px solid ${C.line}`, borderRadius: 8 }}>
        {items.map((item, i) => (
          <Row key={i} style={{ borderTop: i ? `1px solid ${C.line}` : "none" }}>
            <Column style={cell}>
              <div style={{ fontSize: 15, fontWeight: 600, color: C.ink }}>{item.title}</div>
              <div style={{ fontSize: 13, color: C.ink2, marginTop: 2 }}>
                {item.size}{item.quantity > 1 ? ` · × ${item.quantity}` : ""}
              </div>
            </Column>
            <Column style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: C.ink }}>+{fmt(item.earnedCents)}</div>
              <div style={{ fontSize: 13, color: C.ink2, marginTop: 2 }}>sold for {fmt(item.lineTotal)}</div>
            </Column>
          </Row>
        ))}
        {items.length > 1 ? (
          <Row style={{ borderTop: `1px solid ${C.line}` }}>
            <Column style={{ ...cell, fontSize: 15, fontWeight: 700, color: C.ink }}>You earned</Column>
            <Column style={{ ...cell, textAlign: "right", fontSize: 15, fontWeight: 700, color: C.ink }}>+{fmt(earnedCents)}</Column>
          </Row>
        ) : null}
      </Section>

      {payoutsReady ? (
        <>
          <P>It&apos;ll be included in your next monthly payout.</P>
          <CTA href={`${SITE_URL}/studio/sales`} secondary last>See your sales</CTA>
        </>
      ) : (
        <>
          <P>Tell us where to send it. Your earnings wait for you until payouts are set up.</P>
          <CTA href={`${SITE_URL}/studio/money`}>Set up payouts</CTA>
          <CTA href={`${SITE_URL}/studio/sales`} secondary last>See your sales</CTA>
        </>
      )}
    </EmailLayout>
  );
}
