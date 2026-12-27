// The public read API (app/api/public/v1) described as OpenAPI 3.1, for Postman, client generators and AI tools.
// lib/openapi.test.mjs checks that every route is here. Change a serializer in components/devtools/publicApi.ts and
// change it here too.
type Schema = Record<string, unknown>;

const str = { type: "string" };
const int = { type: "integer" };
const bool = { type: "boolean" };
const date = { type: "string", format: "date-time" };
const day = { type: "string", format: "date" };
const uri = { type: "string", format: "uri" };
const ref = (n: string) => ({ $ref: `#/components/schemas/${n}` });
const list = (items: Schema) => ({ type: "array", items });
const maybe = (s: Schema): Schema => ("$ref" in s ? { anyOf: [s, { type: "null" }] } : { ...s, type: [s.type, "null"] });
/** Every field listed is always sent. */
const obj = (properties: Record<string, Schema>): Schema => ({ type: "object", required: Object.keys(properties), properties });

const image = { url: uri, alt: str };
const artwork = {
  slug: str, title: str, url: uri, image: obj(image),
  sensitive: { ...list(str), description: "Labels such as Nudity. Blur these pieces until the viewer asks." },
  fromPrice: ref("Money"), edition: maybe(ref("Edition")),
  artist: ref("ArtistRef"), createdAt: date,
};
const collection = { slug: str, title: str, description: str, artworkCount: int, cover: obj({ ...image, sensitive: list(str) }) };
const rating = { rating: maybe({ type: "number" }), reviewCount: int };

const schemas: Record<string, Schema> = {
  Money: obj({ cents: int, display: { type: "string", examples: ["$44.99"] }, currency: { const: "USD" } }),
  Edition: obj({ size: int, sold: int, remaining: int, soldOut: bool }),
  ArtistRef: obj({ handle: str, name: str, url: uri }),
  Artwork: obj(artwork),
  ArtworkDetail: obj({
    ...artwork, ...rating, description: str, buyUrl: uri,
    sizes: list(obj({
      size: { enum: ["small", "medium", "large", "xl"] }, label: str, inches: str, price: ref("Money"), framedPrice: maybe(ref("Money")),
      available: { type: "boolean", description: "false when the file isn't sharp enough to print at this size." },
    })),
  }),
  Artist: obj({
    handle: str, name: str, bio: str, avatar: maybe(uri),
    location: obj({ city: maybe(str), region: maybe(str), country: maybe(str) }),
    verified: bool, medal: maybe(obj({ tier: str, label: str, color: str })),
    printsSold: maybe(int), artworkCount: int, memberSince: date, url: uri, linksUrl: uri,
    links: list(obj({ kind: str, label: maybe(str), url: str })),
    api: obj({ artworks: uri, collections: uri, events: uri }), ...rating,
  }),
  CollectionSummary: obj({ ...collection, artworks: uri }),
  Collection: obj({ ...collection, url: uri, artist: ref("ArtistRef") }),
  Event: obj({ name: str, venue: maybe(str), start: day, end: day, onNow: bool }),
  Error: obj({ error: obj({ code: { enum: ["not_found", "bad_request", "rate_limited", "method_not_allowed", "server_error"] }, message: str }) }),
};

const nextCursor = { ...maybe(str), description: "Pass it back as cursor for the next page. null on the last page." };
const q = (name: string, description: string, schema: Schema = str) => ({ name, in: "query", description, schema });
const path = (name: string, description: string) => ({ name, in: "path", required: true, description, schema: str });
const LIMIT = q("limit", "How many to return.", { type: "integer", minimum: 1, maximum: 50, default: 12 });
const CURSOR = q("cursor", "nextCursor from the last page.");
const HANDLE = path("handle", "The artist's handle, like mayaokafor.");

function get(operationId: string, summary: string, parameters: unknown[], body: Record<string, Schema>) {
  const error = (description: string) => ({ description, content: { "application/json": { schema: ref("Error") } } });
  return {
    get: {
      operationId, summary, parameters,
      responses: {
        "200": { description: "OK", content: { "application/json": { schema: obj(body) } } },
        ...(parameters.length ? { "400": error("A parameter isn't valid."), "404": error("Not found.") } : {}),
        "429": error("Over the limit. Wait for Retry-After."),
      },
    },
  };
}

export function openApi(base: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Artfinity public API", version: "1",
      description: "Read approved art, artists, collections and events. No key needed, any origin. 60 requests a minute per IP. Link every piece back to its page and credit the artist.",
      termsOfService: `${base}/developers#terms`,
    },
    servers: [{ url: `${base}/api/public/v1` }],
    paths: {
      "/artworks": get("searchArtworks", "Search every artist's approved pieces", [
        q("q", "Words in the title, description or artist name."), q("artist", "An artist handle."), q("city", "A city slug, like brooklyn or austin-tx."),
        q("edition", "Only limited or only open editions.", { enum: ["limited", "open"] }),
        q("sensitive", "exclude drops labelled pieces.", { enum: ["include", "exclude"], default: "include" }),
        q("sort", "Order.", { enum: ["newest", "oldest"], default: "newest" }), LIMIT, CURSOR,
      ], { artworks: list(ref("Artwork")), nextCursor }),
      "/artworks/{slug}": get("getArtwork", "One piece, with every size and price", [path("slug", "The piece's slug.")], { artwork: ref("ArtworkDetail") }),
      "/artists/{handle}": get("getArtist", "An artist's public profile", [HANDLE], { artist: ref("Artist") }),
      "/artists/{handle}/artworks": get("listArtistArtworks", "An artist's pieces, newest first", [HANDLE, LIMIT, CURSOR, q("collection", "A collection slug.")], { artworks: list(ref("Artwork")), nextCursor }),
      "/artists/{handle}/collections": get("listCollections", "An artist's collections", [HANDLE], { collections: list(ref("CollectionSummary")) }),
      "/artists/{handle}/collections/{slug}": get("getCollection", "One collection and its pieces", [HANDLE, path("slug", "The collection's slug."), LIMIT, CURSOR], { collection: ref("Collection"), artworks: list(ref("Artwork")), nextCursor }),
      "/artists/{handle}/events": get("listEvents", "Current and upcoming shows, soonest first", [HANDLE], { events: list(ref("Event")) }),
    },
    components: { schemas },
  };
}
