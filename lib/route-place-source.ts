import type { Place } from "@/payload-types";
import { publicPlacePhotos } from "@/lib/public-place-media";
import { isReadyRouteDoc } from "@/lib/routes";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import { isDemoPublicMarker } from "@/lib/content-readiness";

type SourceKey = { sourceRouteId?: unknown; sourceRoutePointId?: unknown; sourceRouteSupplemental?: unknown };
type SourcePoint = {
  id?: unknown; title?: unknown; lat?: unknown; lng?: unknown; published?: unknown;
  description?: unknown; descriptionVerbatim?: unknown; whatToNotice?: unknown;
  editorialNote?: unknown; editorialNoteSource?: unknown;
};
export type SourceRoute = {
  id: number; slug: string; title: string; status?: string; type?: string;
  routePoints?: SourcePoint[] | null;
};
export type PublicPlace = Omit<Place, "sourceRouteId" | "sourceRoutePointId" | "sourceRouteSupplemental" | "photos"> & {
  photos: ReturnType<typeof publicPlacePhotos>;
  sourceRoute?: { slug: string; title: string };
  descriptionVerbatim?: true;
  sourceStory?: string;
  sourceWhatToNotice?: string;
  editorialNote?: string;
  editorialNoteSource?: string;
};
const positiveId = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const pointId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 128 && v.trim() === v;
export function sourceKey(row: SourceKey) {
  return positiveId(row.sourceRouteId) && pointId(row.sourceRoutePointId)
    ? { routeId: row.sourceRouteId, pointId: row.sourceRoutePointId } : null;
}
export function hasPlaceSource(row: SourceKey) {
  return row.sourceRouteId != null || row.sourceRoutePointId != null;
}
const finiteCoordinate = (v: unknown, limit: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= limit;

/** No copy of the author body: each selected place resolves its approved native source.
 * An explicitly supplemental reference never replaces the independent place;
 * invalid or inaccessible referenced content is omitted from all public surfaces. */
export function projectSelectedPlaces(
  places: (Place & SourceKey)[],
  routes: SourceRoute[],
): PublicPlace[] {
  const keys = new Map<string, number>();
  for (const p of places) {
    const source = sourceKey(p);
    if (!source) continue;
    const key = JSON.stringify(source);
    keys.set(key, (keys.get(key) ?? 0) + 1);
  }
  return places.flatMap<PublicPlace>(row => {
    const { sourceRouteId, sourceRoutePointId, sourceRouteSupplemental, ...place } = row;
    const photos = publicPlacePhotos(place.photos);
    if (!place.slug || !place.title) return [];
    const independent = (place.address || place.description || photos.length) ? [{ ...place, photos }] : [];
    const supplemental = sourceRouteSupplemental === true;
    const unavailable = supplemental ? independent : [];
    if (!hasPlaceSource({ sourceRouteId, sourceRoutePointId })) return independent;
    const source = sourceKey({ sourceRouteId, sourceRoutePointId });
    if (!source || keys.get(JSON.stringify(source)) !== 1) return unavailable;
    const matching = routes.filter(r => r.id === source.routeId);
    if (matching.length !== 1) return unavailable;
    const route = matching[0];
    if (route.type !== "free" || route.status !== "published" || !isReadyRouteDoc(route)) return unavailable;
    const points = Array.isArray(route.routePoints) ? route.routePoints.filter(p => p?.id === source.pointId) : [];
    if (points.length !== 1) return unavailable;
    const p = points[0];
    if (p.published !== true || p.descriptionVerbatim !== true ||
      typeof p.title !== "string" || !p.title.trim() || isDemoPublicMarker(p.title) ||
      typeof p.description !== "string" || !p.description.trim() ||
      !finiteCoordinate(p.lat, 90) || !finiteCoordinate(p.lng, 180)) return unavailable;
    if (supplemental && (typeof place.description !== "string" || !place.description.trim() ||
      place.title !== p.title || !finiteCoordinate(place.coordinates?.lat, 90) ||
      !finiteCoordinate(place.coordinates?.lng, 180))) return independent;
    const editorialNote = typeof p.editorialNote === "string" && p.editorialNote.trim() ? p.editorialNote : undefined;
    return [{
      ...place, photos,
      ...(supplemental ? { sourceStory: p.description } : { title: p.title, coordinates: { lat: p.lat, lng: p.lng },
        description: p.description, descriptionVerbatim: true as const }),
      sourceRoute: { slug: route.slug, title: route.title },
      sourceWhatToNotice: typeof p.whatToNotice === "string" && p.whatToNotice.trim() ? p.whatToNotice : undefined,
      editorialNote,
      editorialNoteSource: editorialNote && typeof p.editorialNoteSource === "string" ? normalizePublicHttpsUrl(p.editorialNoteSource) : undefined,
    }];
  });
}
