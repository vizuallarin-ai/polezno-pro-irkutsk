import { cache } from "react";
import type { Payload } from "payload";
import { assertCompleteCatalogPage, MAX_CATALOG_PER_KIND } from "@/lib/traveler/guest";
import { getPayloadClient } from "@/lib/payload";
import { upcomingEventsWhere, PUBLISHED_STATUS_WHERE, ARTICLE_PUBLISHED_WHERE, PHOTO_PUBLISHED_WHERE } from "@/lib/cms-filters";
import { isCmsDocPublicReady } from "@/lib/content-readiness";
import type { Place } from "@/payload-types";
import { isReadyRouteDoc } from "@/lib/routes";
import { projectSelectedPlaces, sourceKey,type PublicPlace } from "@/lib/route-place-source";

const id = (v: number | { id: number } | null | undefined) => typeof v === "number" ? v : v?.id;

// Places have no publication status. Only the owner's home selection is public.
export async function readPublicPlaceSelection(payload:Payload,requireComplete = false) {
  const settings = await payload.findGlobal({ slug: "site-settings", depth: 0, select: { homeContent: true } });
  const selected = settings.homeContent?.sections?.places ?? [];
  const selectedIds = selected.map(id);
  if(requireComplete && selectedIds.some(n=>typeof n!=="number"||!Number.isSafeInteger(n)||n<=0))throw Error("invalid selection");
  const ids = [...new Set(selectedIds)].filter((n): n is number => n != null);
  if(requireComplete && ids.length>MAX_CATALOG_PER_KIND)throw Error("public directory too large");
  if (!ids.length) return [];
  const response = await payload.find({ collection: "places", depth: 1, where: { id: { in: ids } }, limit: ids.length });
  const { docs } = response;
  if(requireComplete){
    assertCompleteCatalogPage(docs.length,response.totalDocs,response.hasNextPage,ids.length);
    const actual=docs.map(p=>p.id);if(new Set(actual).size!==actual.length||actual.some(n=>!ids.includes(n)))throw Error("invalid place directory");
  }
  const byId = new Map(docs.map(p => [p.id, p]));
  // Native completeness is checked before editorial filtering; never expose raw hydrated media.
  const places = ids.map(n => byId.get(n)).filter((p): p is Place => !!p);
  const routeIds = [...new Set(places.flatMap(p => {
    const source = sourceKey(p);
    return source ? [source.routeId] : [];
  }))];
  if (!routeIds.length) return projectSelectedPlaces(places, []);
  const sources = await payload.find({
    collection: "routes", depth: 1, draft: false, overrideAccess: false, limit: routeIds.length,
    where: { and: [PUBLISHED_STATUS_WHERE, { type: { equals: "free" } }, { id: { in: routeIds } }] },
    // Payload forceSelect merges its routePoints.published whitelist over boolean
    // true. Explicit nested fields are required for an exact public source body.
    select: { title: true, slug: true, status: true, type: true, description: true, cover: true, coverUrl: true, seo: true,
      routePoints: { id: true, title: true, lat: true, lng: true, published: true, description: true,
        descriptionVerbatim: true, whatToNotice: true, editorialNote: true, editorialNoteSource: true } },
  });
  assertCompleteCatalogPage(sources.docs.length, sources.totalDocs, sources.hasNextPage, routeIds.length);
  return projectSelectedPlaces(places, sources.docs);
}
async function loadPublicPlaces(requireComplete=false){
  if (!process.env.DATABASE_URL) { if (requireComplete) throw Error("catalog unavailable"); return []; }
  return readPublicPlaceSelection(await getPayloadClient(),requireComplete);
}
export const publicPlaces = cache(()=>loadPublicPlaces());
/** Guest only: incomplete native reads must fail, not look like deletion. */
export const completePublicPlaces = cache(()=>loadPublicPlaces(true));

export async function readDiscoveryForPlaces(places:PublicPlace[], strict=false) {
  if (!places.length) return [];
  const payload = await getPayloadClient();
  const media = places.flatMap(p => p.photos?.map(f => id(f.image)) ?? []).filter(Boolean);
  const anonymous=strict?{overrideAccess:false,draft:false}:{};
  const [stories, images, editions, routes] = await Promise.all([
    payload.find({ collection: "articles", depth: 0, draft: false, limit: 100,...anonymous,
      where: { and: [ARTICLE_PUBLISHED_WHERE, { or: [
        { relatedPlaces: { in: places.map(p => p.id) } },
        ...(media.length ? [{ coverImage: { in: media } }] : []),
      ] }] },
      select: { slug: true, title: true, subtitle: true, relatedPlaces: true, coverImage: true, status: true, _status: true, relatedRoute: true, relatedExcursion: true } }),
    media.length ? payload.find({ collection: "photos", depth: 0, limit: media.length,...anonymous,
      where: { and: [PHOTO_PUBLISHED_WHERE, { permissionConfirmed: { equals: true } }, { image: { in: media } }] },
      select: { image: true, title: true, slug: true, authorName: true, sourceUrl: true, licenseText: true } }) : { docs: [] },
    payload.find({ collection: "passport-pages", depth: 0, limit: 3,...(strict?{draft:false,overrideAccess:true}:{}), where: { status: { equals: "published" } }, select: { key: true, places: true } }),
    payload.find({ collection: "routes", depth: strict?1:0, draft: false, limit: 100, where: PUBLISHED_STATUS_WHERE,...anonymous,
      select: { title: true, slug: true, routePoints: strict?{title:true,lat:true,lng:true,published:true}:true, status: true, description: true,...(strict?{cover:true,coverUrl:true,seo:true}: {}) } }),
  ]);
  const articles = stories.docs.filter(a => isCmsDocPublicReady("article", a));
  const excursionIds = articles.map(a => id(a.relatedExcursion)).filter(Boolean);
  const tours = excursionIds.length ? (await payload.find({ collection: "excursions", depth: 0,...anonymous,
    where: { and: [{ status: { equals: "published" } }, { id: { in: excursionIds } }] }, limit: excursionIds.length
  })).docs.filter(e => isCmsDocPublicReady("excursion", e)) : [];
  return places.map(place => {
    const matches = (a: typeof articles[number]) => a.relatedPlaces?.some(p => id(p) === place.id);
    // A shared cover is a fallback only for articles without editorial place links.
    const linked = [...articles.filter(matches), ...articles.filter(a => !a.relatedPlaces?.length &&
      place.photos?.some(f => id(f.image) === id(a.coverImage)))];
    const photos = images.docs.filter(photo => place.photos?.some(f => id(f.image) === id(photo.image)));
    const walks = routes.docs.filter(r => (strict?isReadyRouteDoc(r):isCmsDocPublicReady("route", r)) && (
      linked.some(a => id(a.relatedRoute) === r.id) || r.routePoints?.some(point =>
        (!strict||point.published===true) && point.title === place.title && Math.abs(point.lat - place.coordinates.lat) < 0.001 &&
        Math.abs(point.lng - place.coordinates.lng) < 0.001)));
    const excursions = tours.filter(e => linked.some(a => id(a.relatedExcursion) === e.id));
    const versions = editions.docs.length === 3 ? editions.docs.filter(e =>
      e.key !== "project" && e.places?.some(p => id(p) === place.id)).map(e => e.key) : [];
    return { place, photos, articles: linked, walks, excursions, versions };
  });
}
export const discovery=cache(async()=>readDiscoveryForPlaces(await publicPlaces()));

// A shared street address alone does not identify a venue.
export function sameVenue(title: string, venue: string) {
  const normalize = (s: string) => s.trim().replace(/\s+/g, " ").replace(/ [—–] /g, " - ").toLowerCase();
  return !!title.trim() && normalize(title) === normalize(venue);
}

export async function eventsAtPlace(place: Pick<Place, "title">,strict=false) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "events", depth: 0, where: upcomingEventsWhere(), sort: "startDate", limit: 100,...(strict?{overrideAccess:false,draft:false}:{}),
  });
  return result.docs.filter(event => sameVenue(place.title, event.venue) &&
    isCmsDocPublicReady("event", event)).slice(0, 2);
}
