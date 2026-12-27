// What a file really is, from its first bytes. The name and the type the browser sends can say anything. Only photo
// formats pass: no SVG (it can carry scripts), PDF, HTML, zip or programs dressed up as a .jpg.
export type PhotoKind = "jpg" | "png" | "webp" | "gif" | "tif" | "heic" | "avif" | "bmp";

export function photoKind(b: Uint8Array): PhotoKind | null {
  if (b.length < 12) return null;
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && text(1, 8) === "PNG\r\n\x1a\n") return "png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  if (/^GIF8[79]a$/.test(text(0, 6))) return "gif";
  const tiff = text(0, 4);
  if (["II*\0", "MM\0*", "II+\0", "MM\0+"].includes(tiff)) return "tif";
  if (text(4, 8) === "ftyp") {
    const brand = text(8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
    if (/^(hei[cmsx]|hev[cmsx]|mif1|msf1)$/.test(brand)) return "heic";
  }
  if (text(0, 2) === "BM") return "bmp";
  return null;
}
