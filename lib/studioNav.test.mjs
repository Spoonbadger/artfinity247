// Studio home is a server page that calls these. A "use client" file turns them into references, and calling one
// crashes the page with "is not a function" for every artist who answered the welcome question.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GOAL_TOOLS } from "./studioGoals.ts";

const root = new URL("..", import.meta.url);
const src = readFileSync(new URL("components/studio/studioNavItems.ts", root), "utf8");

test("the menu data is importable from a server page", () => {
  assert.doesNotMatch(src, /^\s*["']use client["']/m);
  const page = readFileSync(new URL("app/studio/page.tsx", root), "utf8");
  assert.match(page, /import \{[^}]*yourTools[^}]*\} from "@\/components\/studio\/studioNavItems"/);
});

test("every tool a goal points to is in the menu", () => {
  for (const href of Object.values(GOAL_TOOLS).flat()) assert.ok(src.includes(`href: "${href}"`), href);
});
