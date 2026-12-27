import { DEMO_ROUTES, type Route } from "@/lib/data/routes";
import { attachR1PassportStamps } from "@/lib/route-passport-stamps";
import { PUBLISHED_STATUS_WHERE } from "@/lib/cms-filters";
import { allowDemoFallback } from "@/lib/demo-fallback";
import {
  commercialInputFromDoc,
  isPublicPublishedReady,
} from "@/lib/content-readiness";
import {
  payloadRouteToRoute,
  payloadRouteToRouteDocument,
  isPublishedRoute,
} from "@/lib/payload-route-adapter";
import { routeToMapRoute } from "@/lib/route-adapters";
import type { MapRoute } from "@/types/map";

export { routeToMapRoute } from "@/lib/route-adapters";

export function getAllDemoRoutes(): Route[] {
  return DEMO_ROUTES;
}

export function getDemoRouteBySlug(slug: string): Route | undefined {
  return DEMO_ROUTES.find((r) => r.slug === slug);
}

export function getSimilarRoutes(slug: string, limit = 3, pool?: Route[]): Route[] {
  const source = pool ?? getAllDemoRoutes();
  const current = source.find((r) => r.slug === slug) ?? getDemoRouteBySlug(slug);
  if (!current || !current.mapCategory) return [];
  return source
    .filter((r) => r.slug !== slug && r.mapCategory === current.mapCategory)
    .sort((a, b) => {
      const aScore =
        (a.mapCategory === current.mapCategory ? 2 : 0) +
        (a.type === current.type ? 1 : 0);
      const bScore =
        (b.mapCategory === current.mapCategory ? 2 : 0) +
        (b.type === current.type ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}

async function getPayloadSafe() {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    return await getPayloadClient();
  } catch {
    return null;
  }
}

async function cmsHasAnyRoutes(): Promise<boolean> {
  const payload = await getPayloadSafe();
  if (!payload) return false;
  try {
    const count = await payload.count({ collection: "routes" });
    return count.totalDocs > 0;
  } catch {
    return false;
  }
}

/** Gate raw anonymous CMS data, never a presentation DTO (which drops SEO image signals). */
export function isReadyRouteDoc(doc: object): boolean {
  const raw = doc as { cover?: unknown; seo?: { image?: unknown } | null };
  // Explicit relations are safe to use only after public media hydration.
  const readableMedia = (ref: unknown) =>
    ref == null || (typeof ref === "object" && "visibility" in ref && ref.visibility === "public");
  return (
    readableMedia(raw.cover) &&
    readableMedia(raw.seo?.image) &&
    isPublishedRoute(doc) &&
    isPublicPublishedReady(commercialInputFromDoc("route", doc))
  );
}

export function publicRouteFromRecord(raw: object | undefined): Route | null {
  return raw && isReadyRouteDoc(raw)
    ? payloadRouteToRoute(payloadRouteToRouteDocument(raw))
    : null;
}

async function fetchPublishedCmsRoutes(editorialOrder = false): Promise<Route[]> {
  const payload = await getPayloadSafe();
  if (!payload) return [];

  try {
    const result = await payload.find({
      collection: "routes",
      where: PUBLISHED_STATUS_WHERE,
      draft: false,
      overrideAccess: false,
      limit: 200,
      depth: 2,
      sort: editorialOrder ? ["_order", "title", "id"] : ["title", "id"],
    });

    return result.docs
      .map(publicRouteFromRecord)
      .filter((route): route is Route => route !== null);
  } catch {
    return [];
  }
}

/** CMS published-ready routes only. Demo fallback never in production public mode. */
export async function getRoutesForMap(editorialOrder = false): Promise<{
  routes: Route[];
  mapRoutes: MapRoute[];
  source: "cms" | "demo";
}> {
  const cmsRoutes = await fetchPublishedCmsRoutes(editorialOrder);

  if (cmsRoutes.length > 0) {
    const mapRoutes = cmsRoutes
      .map(routeToMapRoute)
      .filter((r) => r.geoLine?.coordinates?.length);
    return { routes: cmsRoutes, mapRoutes, source: "cms" };
  }

  const hasCmsData = await cmsHasAnyRoutes();
  if (hasCmsData || !allowDemoFallback()) {
    return { routes: [], mapRoutes: [], source: "cms" };
  }

  const demo = getAllDemoRoutes();
  return {
    routes: demo,
    mapRoutes: demo.map(routeToMapRoute),
    source: "demo",
  };
}

export async function getRoutePageData(slug: string): Promise<{
  route: Route | null;
  similar: Route[];
  source: "cms" | "demo" | null;
}> {
  const payload = await getPayloadSafe();

  if (payload) {
    const hasCmsData = await cmsHasAnyRoutes();

    if (hasCmsData) {
      try {
        const result = await payload.find({
          collection: "routes",
          where: { and: [PUBLISHED_STATUS_WHERE, { slug: { equals: slug } }] },
          draft: false,
          overrideAccess: false,
          limit: 1,
          depth: 2,
        });

        const route = publicRouteFromRecord(result.docs[0]);
        if (!route) {
          const published = await fetchPublishedCmsRoutes();
          return {
            route: null,
            similar: getSimilarRoutes(slug, 3, published),
            source: "cms",
          };
        }

        const published = await fetchPublishedCmsRoutes();
        let publicRoute=route;
        if(route.id==="2"&&route.slug==="sekrety-karla-marksa-chast-1") {
          try {
            const { getPublishedPassportData }=await import("@/lib/passport-public-data");
            const passport=await getPublishedPassportData();
            if(passport)publicRoute=attachR1PassportStamps(route,passport.partners);
          } catch { /* Catalogue failure never hides the public route or claims a stamp. */ }
        }
        return {
          route: publicRoute,
          similar: getSimilarRoutes(slug, 3, published),
          source: "cms",
        };
      } catch {
        return { route: null, similar: [], source: "cms" };
      }
    }
  }

  const demo = allowDemoFallback() ? getDemoRouteBySlug(slug) : undefined;
  if (demo) {
    return { route: demo, similar: getSimilarRoutes(slug), source: "demo" };
  }

  return { route: null, similar: getSimilarRoutes(slug), source: null };
}

/** Slugs для SSG: CMS published-ready only. */
export async function getPublishedRouteSlugs(): Promise<string[]> {
  const cmsRoutes = await fetchPublishedCmsRoutes();
  if (cmsRoutes.length > 0) {
    return cmsRoutes.map((r) => r.slug);
  }

  const hasCmsData = await cmsHasAnyRoutes();
  if (hasCmsData || !allowDemoFallback()) return [];

  return getAllDemoRoutes().map((r) => r.slug);
}
