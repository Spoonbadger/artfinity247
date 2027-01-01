"use client";

// Studio welcome: one question the first time an artist opens Studio home (and again from "Change" in the sidebar).
// The answer picks the "Your tools" list at the top of the sidebar (lib/studioGoals.ts). Skip keeps the full sidebar.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Images, LayoutTemplate, QrCode, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GOALS, type GoalId } from "@/lib/studioGoals";
import { errorText, failed } from "@/lib/feedback";

const ICONS: Record<GoalId, LucideIcon> = { sell: Images, codes: QrCode, grow: Users, page: LayoutTemplate };

export default function StudioWelcome({ name, initial = [], again = false }: { name: string; initial?: GoalId[]; again?: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<GoalId[]>(initial);
  const [busy, setBusy] = useState<"save" | "skip" | null>(null);

  async function send(goals: GoalId[], kind: "save" | "skip") {
    setBusy(kind);
    try {
      const res = await fetch("/api/studio/goals", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ goals }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || "That didn't save.");
      // Back to plain /studio (drops ?setup=1); the layout re-renders the sidebar with the new tools.
      router.replace("/studio");
      router.refresh();
    } catch (e) {
      failed("That didn't save", { description: errorText(e), retry: () => send(goals, kind) });
      setBusy(null);
    }
  }

  const toggle = (id: GoalId) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  return (
    <div className="mx-auto grid w-full max-w-[560px] gap-6 px-4 pb-16 pt-10 sm:pt-16">
      <div className="grid gap-1.5">
        <h1 className="t-page">{again ? "What do you want to do here?" : <>Hi {name}. What do you want to do here?</>}</h1>
        <p className="t-muted">Pick all that fit. You can change it later.</p>
      </div>

      <fieldset className="grid gap-2.5">
        <legend className="sr-only">What do you want to do here?</legend>
        {GOALS.map((g) => {
          const on = picked.includes(g.id);
          const Icon = ICONS[g.id];
          return (
            <label
              key={g.id}
              className={cn(
                "flex min-h-[60px] cursor-pointer items-center gap-3.5 rounded-2xl border px-4 py-3 text-[16px] font-semibold transition-colors",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-scan",
                // Quiet until chosen; chosen gets the garnet edge, tint and a filled check.
                on ? "border-[1.5px] border-scan bg-scan-soft" : "border-edge bg-white hover:border-edge-strong"
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(g.id)} />
              <Icon className={cn("h-5 w-5 shrink-0", on ? "text-scan" : "text-ink-2")} aria-hidden="true" />
              <span className="flex-1">{g.label}</span>
              <span
                aria-hidden="true"
                className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md border-[1.5px]", on ? "border-scan bg-scan text-white" : "border-edge-strong bg-white")}
              >
                {on && <Check className="h-4 w-4" strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="grid gap-2">
        <button type="button" className="btn btn-blue btn-lg" disabled={!picked.length || !!busy} onClick={() => send(picked, "save")}>
          {busy === "save" ? "Saving…" : again ? "Save" : "Set up my Studio"}
        </button>
        <button type="button" className="btn btn-ghost btn-lg" disabled={!!busy} onClick={() => send([], "skip")}>
          {again ? "Show me every tool" : "Skip"}
        </button>
      </div>
    </div>
  );
}
