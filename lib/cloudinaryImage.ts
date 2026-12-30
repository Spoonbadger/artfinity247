// Cloudinary resizes our public previews on its own CDN, so those images skip Vercel's image optimizer
// (/_next/image), whose cache reads the free plan caps. Local /public images still go through Vercel.
// Used by components/ui/image.tsx and the hand-sized URLs in ArtGallery and ScanView.

// Public previews are at most this long on their long edge (lib/storage.ts PREVIEW_EDGE): wider asks get the
// same file, so they share one URL and one cached copy.
const MAX_EDGE = 1600;
const UPLOAD = "/image/upload/";

/** A public Cloudinary delivery URL we can add a resize to. */
export const isCloudinary = (src: unknown): boolean =>
  typeof src === "string" && src.startsWith("https://res.cloudinary.com/") && src.includes(UPLOAD);

/** The same image from Cloudinary at `width` (never upscaled), in the best format the browser takes. */
export function cloudinaryUrl(src: string, width: number, quality?: number): string {
  const w = Math.max(1, Math.min(Math.round(width), MAX_EDGE));
  const q = quality ? `q_${quality}` : "q_auto";
  const at = src.indexOf(UPLOAD) + UPLOAD.length;
  // Some saved URLs already carry f_auto,q_auto: ours replaces it rather than chaining a second step.
  const rest = src.slice(at).replace(/^f_auto,q_auto\//, "");
  return `${src.slice(0, at)}c_limit,w_${w},f_auto,${q}/${rest}`;
}

/** next/image loader for Cloudinary sources. */
export const cloudinaryLoader = ({ src, width, quality }: { src: string; width: number; quality?: number }) =>
  cloudinaryUrl(src, width, quality);

/** A resized URL for a plain <img>: Cloudinary resizes its own, local files go through Vercel, others stay as they are. */
export function sizedSrc(src: string, width: number): string {
  if (isCloudinary(src)) return cloudinaryUrl(src, width);
  if (src.startsWith("/")) return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
  return src;
}
