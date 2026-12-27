import test from "node:test";
import assert from "node:assert/strict";
import { searchWords } from "./searchWords.ts";
import { addBusinessDays, isMailHoliday } from "./delivery.ts";

test("search words: what a print label says", () => {
  assert.deepEqual(searchWords("“East River” by Maya Okafor"), ["East", "River", "Maya", "Okafor"]);
  assert.deepEqual(searchWords("  O'Keeffe, N.Y. "), ["O'Keeffe", "N.Y"]);
  assert.deepEqual(searchWords("by"), ["by"]);
  assert.deepEqual(searchWords(undefined), []);
});

test("mail holidays", () => {
  const d = (s) => new Date(`${s}T00:00:00Z`);
  for (const s of ["2027-01-01", "2027-01-18", "2027-02-15", "2027-05-31", "2027-07-05", "2027-09-06", "2027-10-11", "2027-11-11", "2027-11-25", "2026-12-25"]) assert.equal(isMailHoliday(d(s)), true, s);
  for (const s of ["2027-01-04", "2027-05-24", "2027-07-06", "2027-11-18", "2027-12-27"]) assert.equal(isMailHoliday(d(s)), false, s);
  assert.equal(addBusinessDays(d("2026-12-31"), 1).toISOString().slice(0, 10), "2027-01-04");
});
