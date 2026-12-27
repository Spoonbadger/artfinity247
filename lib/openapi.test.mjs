import test from "node:test";
import assert from "node:assert/strict";
import { globSync } from "node:fs";
import { openApi } from "./openapi.ts";

const doc = openApi("https://example.com");

test("every public API route is in the spec, and nothing else", () => {
  const root = new URL("../app/api/public/v1/", import.meta.url).pathname;
  const routes = globSync("**/route.ts", { cwd: root })
    .map((f) => "/" + f.replace(/\/?route\.ts$/, "").replace(/\[(\w+)\]/g, "{$1}"))
    .filter((p) => p !== "/" && p !== "/openapi.json" && !p.includes("[..."));
  assert.ok(routes.length >= 7);
  assert.deepEqual(Object.keys(doc.paths).sort(), routes.sort());
});

test("every schema a path points to exists", () => {
  for (const [, name] of JSON.stringify(doc).matchAll(/#\/components\/schemas\/(\w+)/g)) assert.ok(doc.components.schemas[name], name);
});
