"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { failed, problemFrom, saved } from "@/lib/feedback";

/** Emails that send or start by themselves. Saved on the server (app/api/studio/automations), on every plan. */
export type ServerAutomations = { newsletter: boolean; digest: boolean };

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative inline-flex h-11 w-[62px] shrink-0 items-center rounded-full p-1 transition disabled:cursor-not-allowed disabled:opacity-50",
        on ? "bg-scan" : "bg-line",
      )}
    >
      <span className={cn("block h-[30px] w-[30px] rounded-full bg-white shadow transition-transform", on ? "translate-x-[24px]" : "translate-x-0")} />
    </button>
  );
}

export default function AutomationsPanel({ server: initialServer }: { server: ServerAutomations }) {
  const [server, setServer] = useState<ServerAutomations>(initialServer);
  const [saving, setSaving] = useState<keyof ServerAutomations | null>(null);

  async function saveServer(key: keyof ServerAutomations, v: boolean) {
    const prev = server;
    setServer({ ...server, [key]: v });
    setSaving(key);
    const retry = () => saveServer(key, v);
    try {
      const res = await fetch("/api/studio/automations", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: v }) });
      if (!res.ok) {
        setServer(prev);
        const p = await problemFrom(res, "Couldn't save that switch.");
        failed(p.message, { fix: p.fix, retry: p.fix ? undefined : retry });
        return;
      }
      setServer(await res.json());
      if (key === "newsletter") saved(v ? "Newsletter drafts on" : "Newsletter drafts off", { description: v ? "Your next upload starts a draft. Nothing goes out until you press Send." : "Uploads won't start a draft." });
      else saved(v ? "Weekly digest on" : "Weekly digest off", { description: v ? "See you Monday morning." : "No more Monday email." });
    } catch {
      setServer(prev);
      failed("You seem to be offline", { description: "That switch didn't save. Check your connection and try again.", retry });
    } finally {
      setSaving(null);
    }
  }

  const row = (name: string, note: string, control: React.ReactNode, extra?: React.ReactNode) => (
    <li className="flex items-center gap-3 py-3">
      <span className="grid min-w-0 flex-1">
        <span className="text-[16px] font-semibold">{name}</span>
        <span className="t-small">{note}</span>
        {extra}
      </span>
      {control}
    </li>
  );

  return (
    <ul className="af-panel grid divide-y divide-line px-4 py-1 sm:px-5">
        {/* After an upload, a draft with the new pieces (lib/newsletterAuto.ts). */}
        {row("Draft a newsletter when I upload", "We email you a draft. Nothing goes out until you press Send.",
          <Switch on={server.newsletter} disabled={saving === "newsletter"} label="Draft a newsletter when I upload new work" onChange={(v) => saveServer("newsletter", v)} />,
          <Link href="/studio/newsletter?from=new" className="mt-1 inline-flex min-h-[40px] w-fit items-center text-[13.5px] font-semibold text-scan md:min-h-0">Draft one now →</Link>)}
        {row("Weekly digest", "Monday morning: scans, views, sales and one tip.",
          <Switch on={server.digest} disabled={saving === "digest"} label="Weekly digest email" onChange={(v) => saveServer("digest", v)} />)}
      </ul>
  );
}
