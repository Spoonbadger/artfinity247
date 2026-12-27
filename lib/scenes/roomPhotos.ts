// Room photos for public pages: one fixed room, with a real piece hung in it at true size.
import manifest from "@/data/scenes-client.json";
import { photoScenesOn, photoSrc } from "./client";
import type { ClientManifest, FrameKey, PrintSizeKey } from "./types";

const M = manifest as unknown as ClientManifest;

export type RoomPhoto = { src: string; srcSet: string };

/** The plain daylight view of one photo (scenes/photos/<id>.jpg), or null when that photo isn't in the catalog. */
function sceneNumber(photoId: string): number | null {
  if (!photoScenesOn) return null;
  const photo = M.photos.findIndex((p) => p.id === photoId);
  if (photo < 0) return null;
  const n = M.p.findIndex((p, i) => p === photo && M.g[i] === "n");
  return n < 0 ? null : n;
}

export function roomPhoto(photoId: string, slug: string, size: PrintSizeKey = "xl", frame: FrameKey = "black"): RoomPhoto | null {
  const n = sceneNumber(photoId);
  if (n === null) return null;
  return {
    src: photoSrc(n, slug, size, frame, 1200),
    srcSet: [480, 800, 1200, 1600].map((w) => `${photoSrc(n, slug, size, frame, w)} ${w}w`).join(", "),
  };
}

/** A pale blue wall with the print on the left and bare wall on the right, where the home page hangs the label. */
export const HERO_ROOM = "pixabay-2882718";
/** Rooms where the print is easy to see at card size, for lists of places. */
export const CARD_ROOMS = ["pixabay-8539153", "pixabay-8846368", "pixabay-6830014", "pixabay-2650994"];
