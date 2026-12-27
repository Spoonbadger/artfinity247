"use client";

import { FormEvent, useState } from "react";
import { AuthCard, Field, FormAlert, Spinner } from "./ui";

export default function AdminCheckForm({ next }: { next: string }) {
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [trust, setTrust] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim()) return setError(recovery ? "Enter a recovery code." : "Enter the 6-digit code.");
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/two-step", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", code, trust }) });
      if (r.ok) return window.location.assign(next); // a full load, so nothing cached from before the check is shown
      setError((await r.json().catch(() => null))?.error || "Something went wrong. Try again.");
      setCode("");
    } catch {
      setError("Couldn't reach Artfinity. Check your connection.");
    }
    setBusy(false);
  }

  return (
    <AuthCard className="mx-auto w-full max-w-[460px]">
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <div>
          <h1 className="t-page">One more step</h1>
          <p className="mt-2 text-ink-2">{recovery ? "Enter one of the recovery codes you saved. Each one works once." : "Enter the 6-digit code from your authenticator app."}</p>
        </div>
        <FormAlert>{error}</FormAlert>
        <Field
          key={recovery ? "r" : "a"}
          label={recovery ? "Recovery code" : "Code"}
          name="code"
          autoComplete="one-time-code"
          inputMode={recovery ? "text" : "numeric"}
          autoCapitalize={recovery ? "characters" : undefined}
          maxLength={recovery ? 24 : 7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
        />
        <label className="flex cursor-pointer select-none items-center gap-2 text-[14.5px] font-semibold">
          <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} className="h-[18px] w-[18px] accent-[var(--af-scan)]" />
          Don&apos;t ask on this device for 30 days
        </label>
        <button type="submit" className="btn btn-blue btn-lg w-full" disabled={busy}>
          {busy && <Spinner />}
          {busy ? "Checking" : "Continue"}
        </button>
        <button type="button" onClick={() => { setRecovery(!recovery); setCode(""); setError(""); }} className="min-h-[44px] text-[15px] font-semibold text-ink-2 underline underline-offset-4 hover:text-scan">
          {recovery ? "Use the app instead" : "Lost your phone? Use a recovery code"}
        </button>
      </form>
    </AuthCard>
  );
}
