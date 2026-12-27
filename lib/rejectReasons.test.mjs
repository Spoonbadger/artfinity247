import test from "node:test";
import assert from "node:assert/strict";
import { REJECT_REASONS, isAdminReject, rejectReason, rejectTag } from "./rejectReasons.ts";

test("every reason survives the round trip to the artist's words", () => {
  for (const r of REJECT_REASONS) {
    assert.equal(rejectReason(rejectTag(r.code)).artist, r.artist);
    assert.ok(isAdminReject(rejectTag(r.code)));
  }
});

test("internal codes never reach the artist", () => {
  for (const raw of ["rejected_by_admin", "auto_moderation:gore", "Report: spam", null]) {
    assert.doesNotMatch(rejectReason(raw).artist, /rejected|auto_|Report/);
  }
});
