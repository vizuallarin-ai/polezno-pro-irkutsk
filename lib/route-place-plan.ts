import { createHash } from "node:crypto";

type Point = { id: string; title: string; lat: number; lng: number; description: string; descriptionVerbatim?: boolean; published?: boolean; order?: number };
type Place = { id: number; title: string; slug: string; coordinates: { lat: number; lng: number }; description?: string | null; sourceRouteId?: number | null; sourceRoutePointId?: string | null; sourceRouteSupplemental?: boolean | null };
export type CatalogSnapshot = {
  route: { id: number; slug: string; status: string; type: string; routePoints: Point[] };
  places: Place[];
  /** A snapshot of the exact native ordered public selection, not a slug search. */
  selection: number[];
};
export type CatalogIntent = {
  routeId: number;
  routeSlug: string;
  hide: { id: number; title: string; slug: string };
  /** All nine reviewed native IDs and body hashes, no computed/guessed match. */
  points: { id: string; bodyHash: string; title: string; lat: number; lng: number; slug: string; existingId?: number; preserveExisting?: { bodyHash: string; lat: number; lng: number } }[];
};
type Ref = { sourceRouteId: number; sourceRoutePointId: string; sourceRouteSupplemental?: true };
type Create = Ref & { title: string; slug: string; coordinates: { lat: number; lng: number } };
type SelectionRef = number | { createSlug: string };
const canon = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(canon);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).sort(([a],[b]) => a.localeCompare(b)).map(([k,x]) => [k, canon(x)]));
};
export const snapshotDigest = (v: unknown) => createHash("sha256").update(JSON.stringify(canon(v))).digest("hex");
export const bodyHash = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
const check = (v: unknown, why: string) => { if (!v) throw Error(why); };
const sameIdentity = (p: Place, q: Point) => p.title === q.title && p.coordinates?.lat === q.lat && p.coordinates?.lng === q.lng;
const norm = (v: string) => v.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru");
const pos = (v: number) => Number.isSafeInteger(v) && v > 0;
const slug = (v: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(v);

/** Local plan only; a live transaction must independently re-read and CAS the full
 * native snapshot inside the approved lock/backup window, not execute this by itself. */
export function planRoutePlaces(snapshot: CatalogSnapshot, intent: CatalogIntent) {
  const { route, places, selection } = snapshot;
  check(pos(route.id) && route.id === intent.routeId && route.slug === intent.routeSlug &&
    route.status === "published" && route.type === "free", "source route mismatch");
  check(intent.points.length === 9 && route.routePoints.length === 9, "exact nine point set required");
  check(new Set(places.map(p => p.id)).size === places.length &&
    new Set(places.map(p => p.slug)).size === places.length && places.every(p => pos(p.id)), "ambiguous places snapshot");
  check(new Set(selection).size === selection.length && selection.every(id => places.some(p => p.id === id)), "invalid public selection");
  const hide = places.find(p => p.id === intent.hide.id);
  check(hide && hide.title === intent.hide.title && hide.slug === intent.hide.slug, "exact embankment mismatch");
  check(new Set(intent.points.map(p => p.id)).size === 9 &&
    new Set(intent.points.map(p => p.slug)).size === 9, "duplicate intent");
  check(new Set(route.routePoints.map(p => p.id)).size === 9, "duplicate source point");
  const creates: Create[] = [];
  const updates: { id: number; data: Ref }[] = [];
  const append: SelectionRef[] = [];
  const linked = new Set<number>();
  for (const spec of intent.points) {
    const point = route.routePoints.find(p => p.id === spec.id);
    check(point && point.published === true && point.descriptionVerbatim === true &&
      point.title === spec.title && point.lat === spec.lat && point.lng === spec.lng &&
      typeof point.description === "string" && point.description.trim() && bodyHash(point.description) === spec.bodyHash &&
      Number.isFinite(point.lat) && Math.abs(point.lat) <= 90 && Number.isFinite(point.lng) && Math.abs(point.lng) <= 180 &&
      slug(spec.slug), "source point drift or unapproved body");
    const q = point!;
    const preserve = spec.preserveExisting;
    check(!preserve || (pos(spec.existingId ?? 0) && typeof preserve.bodyHash === "string" && /^[a-f0-9]{64}$/u.test(preserve.bodyHash) &&
      Number.isFinite(preserve.lat) && Math.abs(preserve.lat) <= 90 && Number.isFinite(preserve.lng) && Math.abs(preserve.lng) <= 180), "explicit supplemental identity required");
    const matches = places.filter(p => p.sourceRouteId === route.id && p.sourceRoutePointId === q.id);
    check(matches.length <= 1, "duplicate source references");
    const existing = spec.existingId == null ? matches[0] : places.find(p => p.id === spec.existingId);
    check(spec.existingId == null || existing, "approved existing place missing");
    // A collision is not a match. A curator must explicitly select an existing native ID.
    check(!places.some(p => p.id !== existing?.id && (p.slug === spec.slug ||
      norm(p.title) === norm(q.title) || (p.coordinates?.lat === q.lat && p.coordinates?.lng === q.lng))), "ambiguous place collision");
    const ref: Ref = { sourceRouteId: route.id, sourceRoutePointId: q.id, ...(preserve ? { sourceRouteSupplemental: true as const } : {}) };
    if (existing) {
      check(existing.id !== hide!.id && !linked.has(existing.id) && existing.slug === spec.slug &&
        (preserve ? existing.title === q.title && existing.coordinates?.lat === preserve.lat && existing.coordinates?.lng === preserve.lng : sameIdentity(existing,q)), "existing identity mismatch");
      const sameSource = existing.sourceRouteId === route.id && existing.sourceRoutePointId === q.id;
      check(sameSource || (existing.sourceRouteId == null && existing.sourceRoutePointId == null), "source conflict");
      if (preserve) {
        check(selection.includes(existing.id) && typeof existing.description === "string" && existing.description.trim() &&
          bodyHash(existing.description) === preserve.bodyHash, "approved independent body or selection drift");
        check(sameSource ? existing.sourceRouteSupplemental === true : existing.sourceRouteSupplemental !== true, "supplemental mode conflict");
      } else {
        check(existing.sourceRouteSupplemental !== true, "explicit supplemental identity required");
        check(sameSource || !existing.description?.trim() || existing.description === q.description, "independent editorial body conflict");
      }
      check(!matches.length || matches[0].id === existing.id, "source already belongs to another place");
      if (!sameSource) updates.push({ id: existing.id, data: ref });
      linked.add(existing.id);
      if (!selection.includes(existing.id)) append.push(existing.id);
    } else {
      creates.push({ title: q.title, slug: spec.slug, coordinates: { lat: q.lat, lng: q.lng }, ...ref });
      append.push({ createSlug: spec.slug });
    }
  }
  const nextSelection: SelectionRef[] = [...selection.filter(id => id !== hide!.id), ...append];
  return { expectedSnapshot: snapshotDigest(snapshot), creates, updates, nextSelection,
    selectionChanged: snapshotDigest(selection) !== snapshotDigest(nextSelection) };
}
export function assertRoutePlacePlanFresh(current: CatalogSnapshot, plan: ReturnType<typeof planRoutePlaces>) {
  check(snapshotDigest(current) === plan.expectedSnapshot, "stale catalog snapshot");
}
