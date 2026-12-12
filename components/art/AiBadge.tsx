import { Sparkles } from "lucide-react";
import { aiLabel } from "@/lib/aiUse";
import { cn } from "@/lib/utils";

/**
 * "AI-assisted" / "AI-generated" chip. Quiet on purpose (gray, small, one icon): easy to spot, not a warning.
 * Renders nothing for "No AI". On cards it always sits in the image's bottom-right corner (AI_CORNER) so people can
 * scan a grid for it; the edition and best-seller chips take the top-left and the heart the top-right.
 */
export default function AiBadge({ aiUse, compact = false, className }: { aiUse?: string | null; compact?: boolean; className?: string }) {
  const label = aiLabel(aiUse);
  if (!label) return null;
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full border border-edge bg-white/95 font-semibold leading-none text-ink-2",
        compact ? "px-2 py-1 text-[12px]" : "px-2.5 py-1.5 text-[13.5px]",
        className,
      )}
    >
      <Sparkles className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Where the badge goes on every artwork card. */
export const AI_CORNER = "pointer-events-none absolute bottom-2 right-2";
