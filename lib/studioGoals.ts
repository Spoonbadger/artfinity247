// The Studio welcome question, "What do you want to do here?", and the tools each answer puts at the top of the
// Studio sidebar. Shared by the welcome screen, the sidebar, Studio home and /api/studio/goals.

export const GOALS = [
  { id: "sell", label: "Sell prints of my work" },
  { id: "codes", label: "Hang codes beside my paintings" },
  { id: "grow", label: "Grow followers and a mailing list" },
  { id: "page", label: "Just a page for my art" },
] as const;

export type GoalId = (typeof GOALS)[number]["id"];

const IDS = new Set<string>(GOALS.map((g) => g.id));

/** Known goal ids only, each once, in GOALS order. */
export function parseGoals(v: unknown): GoalId[] {
  if (!Array.isArray(v)) return [];
  const picked = new Set(v.filter((x): x is string => typeof x === "string" && IDS.has(x)));
  return GOALS.map((g) => g.id).filter((id) => picked.has(id));
}

/** Studio links for each goal, most useful first. Hrefs match components/studio/studioNavItems.ts. */
export const GOAL_TOOLS: Record<GoalId, string[]> = {
  sell: ["/studio/print", "/studio/sales", "/studio/money", "/studio/share", "/studio/collections"],
  codes: ["/studio/print", "/studio/codes", "/studio/places", "/studio/qr", "/studio/events"],
  grow: ["/studio/followers", "/studio/share", "/studio/customers", "/studio/automations"],
  page: ["/studio/page", "/studio/design", "/studio/links"],
};

export const MAX_TOOLS = 8;

/**
 * The "Your tools" hrefs for these goals: My art always, then the top tools of each goal taken in turns (so picking
 * everything still gives a short list), and Money whenever they sell. Order is left to the caller (the sidebar order).
 */
export function toolsFor(goals: GoalId[]): string[] {
  if (!goals.length) return [];
  const list = ["/studio/art"];
  const queues = goals.map((g) => [...GOAL_TOOLS[g]]);
  while (list.length < MAX_TOOLS && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && !list.includes(next) && list.length < MAX_TOOLS) list.push(next);
    }
  }
  const sells = goals.includes("sell") || goals.includes("codes");
  if (sells && !list.includes("/studio/money")) {
    if (list.length >= MAX_TOOLS) list[MAX_TOOLS - 1] = "/studio/money";
    else list.push("/studio/money");
  }
  return list;
}
