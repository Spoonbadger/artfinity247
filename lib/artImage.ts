// Art images at the size they're shown. Cloudinary resizes on the fly; local files (no Cloudinary) are served as they are.
const UPLOAD = /\/upload\/(?:f_auto,q_auto\/)?(?=v\d+\/)/;

/** src and srcSet for an <img>. Pass `sizes` on the element too, or the browser assumes full width. */
export function artImage(url: string, widths: number[] = [320, 480, 800, 1200]): { src: string; srcSet?: string } {
  if (!url.includes("res.cloudinary.com") || !UPLOAD.test(url)) return { src: url };
  const at = (w: number) => url.replace(UPLOAD, `/upload/f_auto,q_auto,c_limit,w_${w}/`);
  return { src: at(800), srcSet: widths.map((w) => `${at(w)} ${w}w`).join(", ") };
}
