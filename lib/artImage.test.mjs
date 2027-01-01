import test from "node:test";
import assert from "node:assert/strict";
import { artImage } from "./artImage.ts";
import { productJsonLd } from "./productJsonLd.ts";

const BASE = "https://res.cloudinary.com/demo/image/upload/";

test("Cloudinary art gets a width per screen, with or without the stored f_auto step", () => {
  for (const url of [`${BASE}v123/arts/maya/x.jpg`, `${BASE}f_auto,q_auto/v123/arts/maya/x.jpg`]) {
    const { src, srcSet } = artImage(url, [320, 480]);
    assert.equal(src, `${BASE}f_auto,q_auto,c_limit,w_800/v123/arts/maya/x.jpg`);
    assert.equal(srcSet, `${BASE}f_auto,q_auto,c_limit,w_320/v123/arts/maya/x.jpg 320w, ${BASE}f_auto,q_auto,c_limit,w_480/v123/arts/maya/x.jpg 480w`);
  }
});

test("local files and signed Cloudinary URLs (any change breaks the signature) are left alone", () => {
  for (const url of ["/uploads/arts/x.jpg", `${BASE}s--abc--/v1/x.jpg`]) assert.deepEqual(artImage(url), { src: url });
});

test("product data can't break out of its script tag, and only claims ratings that exist", () => {
  const p = { title: "</script><b>", artist: "Maya", url: "/@maya/art/x", imageUrl: "/x.jpg", prices: [3499, 7999], soldOut: false, reviews: { count: 0, average: 0 } };
  const html = productJsonLd(p);
  assert.ok(!html.includes("<"));
  const d = JSON.parse(html);
  assert.equal(d.offers.lowPrice, "34.99");
  assert.equal(d.offers.highPrice, "79.99");
  assert.equal(d.aggregateRating, undefined);
  assert.equal(JSON.parse(productJsonLd({ ...p, reviews: { count: 3, average: 4.67 } })).aggregateRating.ratingValue, "4.7");
});
