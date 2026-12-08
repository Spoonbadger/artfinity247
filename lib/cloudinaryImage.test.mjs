// node --experimental-strip-types --test lib/cloudinaryImage.test.mjs
// Cloudinary images are resized by Cloudinary, not Vercel's optimizer (components/ui/image.tsx).
import test from "node:test";
import assert from "node:assert/strict";
import { cloudinaryLoader, cloudinaryUrl, isCloudinary, sizedSrc } from "./cloudinaryImage.ts";

const SRC = "https://res.cloudinary.com/demo/image/upload/v1733/artfinity/artists/ana/artworks/abc.jpg";

test("only public Cloudinary upload URLs count", () => {
  assert.equal(isCloudinary(SRC), true);
  assert.equal(isCloudinary("/uploads/arts/x.jpg"), false);
  assert.equal(isCloudinary("https://images.pexels.com/x.jpg"), false);
  assert.equal(isCloudinary("https://res.cloudinary.com/demo/image/authenticated/s--x--/v1/a.jpg"), false);
  assert.equal(isCloudinary({ src: "/a.png", width: 1, height: 1 }), false);
});

test("the resize goes right after /image/upload/, before the version", () => {
  assert.equal(
    cloudinaryUrl(SRC, 640),
    "https://res.cloudinary.com/demo/image/upload/c_limit,w_640,f_auto,q_auto/v1733/artfinity/artists/ana/artworks/abc.jpg",
  );
});

test("a saved f_auto,q_auto step is replaced, not chained", () => {
  const saved = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1790/artfinity/x.jpg";
  assert.equal(cloudinaryUrl(saved, 640), "https://res.cloudinary.com/demo/image/upload/c_limit,w_640,f_auto,q_auto/v1790/artfinity/x.jpg");
});

test("a set quality is kept; widths past the preview share one URL", () => {
  assert.match(cloudinaryLoader({ src: SRC, width: 384, quality: 60 }), /c_limit,w_384,f_auto,q_60\//);
  assert.equal(cloudinaryUrl(SRC, 2048), cloudinaryUrl(SRC, 3840));
  assert.match(cloudinaryUrl(SRC, 3840), /w_1600,/);
});

test("plain <img> sizes: Cloudinary, local through Next, others as they are", () => {
  assert.match(sizedSrc(SRC, 1920), /^https:\/\/res\.cloudinary\.com\/.*w_1600,/);
  assert.equal(sizedSrc("/uploads/a.jpg", 384), "/_next/image?url=%2Fuploads%2Fa.jpg&w=384&q=75");
  assert.equal(sizedSrc("https://example.com/a.jpg", 384), "https://example.com/a.jpg");
});
