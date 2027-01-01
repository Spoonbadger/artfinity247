// schema.org Product for a piece's page, so search results can show its price, stock and real ratings.
import { SITE_URL } from "@/lib/urls";

type Input = { title: string; artist: string; url: string; imageUrl: string; prices: number[]; soldOut: boolean; reviews: { count: number; average: number } };

const abs = (u: string) => new URL(u, SITE_URL).href;
const dollars = (cents: number) => (cents / 100).toFixed(2);

export function productJsonLd({ title, artist, url, imageUrl, prices, soldOut, reviews }: Input): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${title} by ${artist}, art print`,
    image: abs(imageUrl),
    url: abs(url),
    brand: { "@type": "Brand", name: artist },
    ...(prices.length && {
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "USD",
        lowPrice: dollars(Math.min(...prices)),
        highPrice: dollars(Math.max(...prices)),
        offerCount: prices.length,
        availability: `https://schema.org/${soldOut ? "SoldOut" : "InStock"}`,
        url: abs(url),
      },
    }),
    ...(reviews.count > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.average.toFixed(1), reviewCount: reviews.count } }),
  };
  // A title is artist-written: "<" must not be able to close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
