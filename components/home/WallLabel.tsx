import QRCode from "@/components/af/QRCode";
import { cn } from "@/lib/utils";

/**
 * The card that hangs beside a painting: a code that works, the title and the artist. Everything inside is sized from
 * the card's own width (cqw), so it reads the same on a phone photo and on a desktop one.
 */
export default function WallLabel({ url, title, artist, className }: { url: string; title: string; artist: string; className?: string }) {
  return (
    <div className={cn("bg-white text-ink shadow-[0_1px_1px_rgba(21,22,27,.18),0_10px_18px_-8px_rgba(21,22,27,.4)] [container-type:inline-size]", className)}>
      <div className="p-[9cqw]">
        <QRCode value={url} quiet={0} dots="rounded" eyes="frame" eyeColor="#8b2a4b" label={`QR code to buy a print of ${title}`} />
        <b className="mt-[8cqw] block text-[max(11px,10.5cqw)] leading-[1.15] line-clamp-2">{title}</b>
        <span className="mt-[2cqw] block truncate text-[max(11px,9.5cqw)] leading-tight text-ink-2">{artist}</span>
      </div>
    </div>
  );
}
