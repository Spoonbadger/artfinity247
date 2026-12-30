// The Studio menu: every link, its folder, and the "Your tools" pick. No "use client" here on purpose: Studio home is a
// server page and calls these, and a server page can't call functions exported from a client file (it crashed /studio
// for every artist who had answered the welcome question).
import { Coins, Palette, QrCode, UserRound, Users, LayoutTemplate, type LucideIcon } from "lucide-react";
import { PAINTING_SCANS } from "@/lib/features";
import { parseGoals, toolsFor } from "@/lib/studioGoals";

export type StudioNavItem = { href: string; label: string; dab: string };
export type StudioSection = { id: string; label: string; dab: string; icon: LucideIcon; items: StudioNavItem[] };

/** Always on top, outside the folders. */
export const STUDIO_HOME: StudioNavItem = { href: "/studio", label: "Home", dab: "var(--af-scan)" };

/** In the order an artist works: make a piece, print its code, get paid, then the page and the people. */
export const STUDIO_SECTIONS: StudioSection[] = [
  {
    id: "art", label: "Art", dab: "#e8743b", icon: Palette,
    items: [
      { href: "/studio/art", label: "My art", dab: "#e8743b" },
      { href: "/studio/collections", label: "Collections", dab: "#c98a5a" },
      { href: "/studio/rooms", label: "Rooms", dab: "#5bc0be" },
      ...(PAINTING_SCANS ? [{ href: "/studio/scanning", label: "Painting scans", dab: "var(--af-scan)" }] : []),
    ],
  },
  {
    id: "selling", label: "QR codes", dab: "#ffd43b", icon: QrCode,
    items: [
      { href: "/studio/print", label: "Print codes", dab: "#ff5a36" },
      { href: "/studio/codes", label: "My codes", dab: "var(--af-scan)" },
      { href: "/studio/qr", label: "Code designs", dab: "#ffd43b" },
      { href: "/studio/places", label: "Places", dab: "#0f7a55" },
      { href: "/studio/events", label: "Events", dab: "#7b2d8e" },
    ],
  },
  {
    id: "money", label: "Sales", dab: "#0f7a55", icon: Coins,
    items: [
      { href: "/studio/sales", label: "Orders", dab: "#0f7a55" },
      { href: "/studio/money", label: "Money", dab: "#0f7a55" },
      { href: "/studio/analytics", label: "Analytics", dab: "var(--af-scan)" },
      { href: "/studio/bulk", label: "Bulk prints", dab: "#ff5a36" },
    ],
  },
  {
    id: "page", label: "My page", dab: "#be778c", icon: LayoutTemplate,
    items: [
      { href: "/studio/page", label: "Profile", dab: "#15161b" },
      { href: "/studio/design", label: "Design", dab: "#f5b3c8" },
      { href: "/studio/links", label: "Links", dab: "#5bc0be" },
      { href: "/studio/developers", label: "Embed", dab: "#be778c" },
    ],
  },
  {
    id: "audience", label: "People", dab: "#f5b3c8", icon: Users,
    items: [
      { href: "/studio/share", label: "Share kit", dab: "#ff5a36" },
      { href: "/studio/followers", label: "Followers", dab: "#f5b3c8" }, // tabs: Followers | Newsletter
      { href: "/studio/customers", label: "Customers", dab: "#c98a5a" },
      { href: "/studio/reviews", label: "Reviews", dab: "#ffd43b" },
      { href: "/studio/emails", label: "Buyer emails", dab: "#be778c" },
      { href: "/studio/automations", label: "Automatic emails", dab: "#7b2d8e" },
    ],
  },
  {
    id: "account", label: "Account", dab: "#e3b23c", icon: UserRound,
    items: [
      { href: "/studio/page#account", label: "Settings", dab: "#15161b" },
      { href: "/studio/infinity", label: "Infinity plan", dab: "#e3b23c" },
      { href: "/studio/verify", label: "Verify", dab: "var(--af-scan)" },
      { href: "/studio/purchases", label: "My purchases", dab: "#c98a5a" },
      { href: "/help", label: "Help center", dab: "#be778c" },
    ],
  },
];

/** Flat list for anything that wants every Studio link (search, palettes, tests). */
export const STUDIO_NAV: StudioNavItem[] = [STUDIO_HOME, ...STUDIO_SECTIONS.flatMap((s) => s.items)];

/** Other words artists type for a page, for the Studio search. */
export const NAV_WORDS: Record<string, string> = {
  "/studio/page#account": "account password email phone sign in login name delete",
  "/studio/art": "price prices edit upload artwork pieces",
  "/studio/print": "label labels card sticker pdf download",
  "/studio/qr": "design colors discount deal",
  "/studio/money": "stripe payout payouts paid bank earnings balance tax",
  "/studio/sales": "sales shipping refund",
  "/studio/analytics": "stats visits views scans",
  "/studio/page": "bio photo picture about",
  "/studio/links": "instagram social website tiktok",
  "/studio/infinity": "plan upgrade subscription billing cancel",
  "/studio/followers": "newsletter",
  "/studio/developers": "website widget shopify wordpress api",
  "/studio/verify": "badge verified",
};

/** The "Your tools" links for an artist's welcome answer, in sidebar order. Empty when they skipped or haven't answered. */
export function yourTools(goals?: string[] | null): StudioNavItem[] {
  const hrefs = new Set(toolsFor(parseGoals(goals)));
  return STUDIO_NAV.filter((n) => hrefs.has(n.href));
}
