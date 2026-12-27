import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { photoKind } from "./imageSniff.ts";

test("real photos pass, whatever sharp writes", async () => {
  const base = sharp({ create: { width: 8, height: 8, channels: 3, background: "#8b2a4b" } });
  for (const [format, kind] of [["jpeg", "jpg"], ["png", "png"], ["webp", "webp"], ["gif", "gif"], ["tiff", "tif"], ["avif", "avif"]]) {
    assert.equal(photoKind(await base.clone().toFormat(format).toBuffer()), kind, format);
  }
  assert.equal(photoKind(Buffer.from("\0\0\0\x18ftypheic\0\0\0\0", "latin1")), "heic");
});

test("anything else is refused, even named .jpg", () => {
  for (const s of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "<!doctype html><script>1</script>", "%PDF-1.7 aaaaaaaaaa", "PK\x03\x04aaaaaaaaaaaa", "MZ\x90\0aaaaaaaaaaaa", "#!/bin/sh\nrm -r x", ""]) {
    assert.equal(photoKind(Buffer.from(s, "latin1")), null, s.slice(0, 12));
  }
});
