import type { Row } from "./catalog";

// Only fields inspected by the site's shared readiness check can enter this projection.
const topLevel = [
  "cover",
  "coverImage",
  "postcardImage",
  "photo",
  "avatar",
  "image",
  "animationPosterImage",
] as const;
const record = (v: unknown): Row | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : undefined;
const id = (v: unknown): number | undefined => {
  const x = record(v)?.id ?? v;
  return typeof x === "number" && Number.isSafeInteger(x) && x > 0
    ? x
    : undefined;
};
type Media = {
  id: number;
  visibility: "public";
  alt?: string;
  filename?: string;
  url?: string;
};
export function publicMediaSignal(raw: unknown): Media | undefined {
  const r = record(raw),
    key = id(raw);
  if (!r || !key || r.visibility !== "public") return;
  const text = (x: unknown) => (typeof x === "string" ? x : undefined);
  return {
    id: key,
    visibility: "public",
    alt: text(r.alt),
    filename: text(r.filename),
    url: text(r.url),
  };
}
function refs(r: Row): unknown[] {
  return [
    ...topLevel.map((k) => r[k]),
    record(r.seo)?.image,
    ...(Array.isArray(r.gallery) ? r.gallery.map((g) => record(g)?.image) : []),
  ].filter((x) => x != null);
}
export function readinessMediaIds(r: Row): number[] {
  return refs(r).flatMap((ref) => {
    const k = id(ref);
    return k ? [k] : [];
  });
}
// Explicit but inaccessible/invalid media must not silently erase the signal used by public detail pages.
export function withPublicMedia(
  r: Row,
  media: ReadonlyMap<number, Media>,
): Row | undefined {
  const lookup = (ref: unknown) => media.get(id(ref) ?? -1);
  if (refs(r).some((ref) => !lookup(ref))) return;
  const row = { ...r };
  for (const k of topLevel) if (k in row) row[k] = lookup(row[k]);
  if ("seo" in row) row.seo = { image: lookup(record(row.seo)?.image) };
  if (Array.isArray(row.gallery))
    row.gallery = row.gallery.map((g) => ({ image: lookup(record(g)?.image) }));
  return row;
}
