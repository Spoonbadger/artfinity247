"use client";
// "Show AI art": off by default, so browse and search leave out AI-generated pieces (AI-assisted ones still show,
// with their badge). The choice lasts for the visitor's session: a cookie with no expiry that the server reads
// (lib/aiUse.server.ts), so results come back filtered on the first paint.
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { AI_ART_COOKIE } from "@/lib/aiUse";
import { cn } from "@/lib/utils";

export function setAiArtCookie(on: boolean) {
  document.cookie = on ? `${AI_ART_COOKIE}=1; path=/; samesite=lax` : `${AI_ART_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** `row`: a full-width line in a filter panel. `inline`: a compact switch beside a sort menu. */
export default function AiArtToggle({ on, variant = "row", onChange }: { on: boolean; variant?: "row" | "inline"; onChange?: (on: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const flip = () => {
    setAiArtCookie(!on);
    onChange?.(!on);
    startTransition(() => router.refresh());
  };
  const knob = (
    <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-ink" : "bg-line")} aria-hidden="true">
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
    </span>
  );
  if (variant === "inline") {
    return (
      <button type="button" role="switch" aria-checked={on} onClick={flip} disabled={pending} className="inline-flex min-h-[40px] items-center gap-2 text-[14px] font-semibold text-ink">
        {pending ? <Loader2 className="h-4 w-4 animate-spin text-ink-2" aria-hidden="true" /> : <Sparkles className="h-4 w-4 text-ink-2" aria-hidden="true" />}
        Show AI art
        {knob}
      </button>
    );
  }
  return (
    <button type="button" role="switch" aria-checked={on} onClick={flip} disabled={pending} aria-describedby="ai-art-hint" className="flex min-h-[44px] items-center justify-between gap-3 text-left">
      <span className="grid gap-0.5">
        <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
          {pending ? <Loader2 className="h-5 w-5 animate-spin text-ink-2" aria-hidden="true" /> : <Sparkles className="h-5 w-5 text-ink-2" aria-hidden="true" />}
          Show AI art
        </span>
        <span id="ai-art-hint" className="t-small pl-7">Adds AI-generated pieces. AI-assisted ones always show.</span>
      </span>
      {knob}
    </button>
  );
}
