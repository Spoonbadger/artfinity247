"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, FormAlert } from "@/components/auth/ui";
import { saved } from "@/lib/feedback";

type Setup = { key: string; qr: { size: number; path: string } };

/** Each admin's own two-step login: set up, new recovery codes, turn off. */
export default function TwoStepForm({ on, left }: { on: boolean; left: number }) {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [ask, setAsk] = useState<"new_codes" | "turn_off" | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/two-step", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return d;
      setError(d.error || "Something went wrong. Try again.");
    } catch {
      setError("Couldn't reach Artfinity. Check your connection.");
    } finally {
      setBusy(false);
      setCode("");
    }
    return null;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const action = setup ? "turn_on" : ask;
    const d = await post({ action, code });
    if (!d) return;
    setSetup(null);
    setAsk(null);
    if (d.codes) setCodes(d.codes);
    if (action === "turn_off") saved("Two-step login is off");
    router.refresh();
  }

  const codeField = <Field label="6-digit code" name="code" autoComplete="one-time-code" inputMode="numeric" maxLength={24} value={code} onChange={(e) => setCode(e.target.value)} className="max-w-[260px]" />;

  if (codes) {
    const text = codes.join("\n");
    return (
      <section className="af-panel grid gap-4 p-4 sm:p-5" aria-labelledby="codes-h">
        <div>
          <h3 id="codes-h" className="t-card">Save your recovery codes</h3>
          <p className="t-small">If you lose your phone, one of these lets you in. Each works once. You won&apos;t see them again.</p>
        </div>
        <ul className="num grid gap-x-6 gap-y-1.5 rounded-xl bg-wall p-4 font-mono text-[15px] sm:grid-cols-2">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-blue btn-sm" download="artfinity-recovery-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Artfinity admin recovery codes\nEach works once.\n\n${text}\n`)}`}>Download</a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(text).then(() => saved("Codes copied"), () => setError("Couldn't copy. Download them instead."))}>Copy</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCodes(null)}>I saved them</button>
        </div>
        <FormAlert>{error}</FormAlert>
      </section>
    );
  }

  if (setup) {
    return (
      <form onSubmit={submit} className="af-panel grid gap-5 p-4 sm:p-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
          <svg viewBox={`-4 -4 ${setup.qr.size + 8} ${setup.qr.size + 8}`} className="w-[200px] rounded-xl border border-line bg-white" shapeRendering="crispEdges" role="img" aria-label="QR code for your authenticator app">
            <path d={setup.qr.path} fill="#000" />
          </svg>
          <div className="grid content-start gap-2">
            <h3 className="t-card">1. Scan this with your authenticator app</h3>
            <p className="t-small">Google Authenticator, 1Password, Authy or your phone&apos;s own password app all work.</p>
            <p className="t-small">Can&apos;t scan? Type in this key:<br /><span className="select-all break-words font-mono text-[14px] text-ink">{setup.key}</span></p>
          </div>
        </div>
        <div className="grid gap-2">
          <h3 className="t-card">2. Enter the code it shows</h3>
          {codeField}
        </div>
        <FormAlert>{error}</FormAlert>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-blue btn-sm" disabled={busy || !code.trim()}>{busy ? "Checking…" : "Turn on"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSetup(null); setError(""); }}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <section className="af-panel grid gap-4 p-4 sm:p-5">
      <div>
        <h3 className="t-card">{on ? "It's on" : "It's off"}</h3>
        <p className="t-small">
          {on ? `You're asked for a code when you open the admin on a new device. ${left} recovery ${left === 1 ? "code" : "codes"} left.` : "Takes about a minute. You need an authenticator app on your phone."}
        </p>
      </div>
      {ask ? (
        <form onSubmit={submit} className="grid gap-3" noValidate>
          <p className="text-[15px]">{ask === "turn_off" ? "Enter a code to turn it off." : "Enter a code to get new recovery codes. The old ones stop working."}</p>
          {codeField}
          <FormAlert>{error}</FormAlert>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-blue btn-sm" disabled={busy || !code.trim()}>{busy ? "Checking…" : ask === "turn_off" ? "Turn off" : "Get new codes"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setAsk(null); setCode(""); setError(""); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <FormAlert>{error}</FormAlert>
          <div className="flex flex-wrap gap-2">
            {on ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsk("new_codes")}>New recovery codes</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsk("turn_off")}>Turn off</button>
              </>
            ) : (
              <button type="button" className="btn btn-blue btn-sm" disabled={busy} onClick={async () => { const d = await post({ action: "start" }); if (d) setSetup(d); }}>{busy ? "Starting…" : "Set it up"}</button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
