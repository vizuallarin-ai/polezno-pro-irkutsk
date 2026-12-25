import type { Route } from "@/lib/data/routes";
import type { MapRoute } from "@/types/map";
import { isValidLat, isValidLng } from "@/lib/route-geometry/coordinates";

export function routeToMapRoute(route: Route): MapRoute {
  const showLine = route.geometry?.showRouteLine !== false && route.routeLine.length >= 2;
  return {
    id: route.id,
    slug: route.slug,
    title: route.title,
    category: route.mapCategory,
    type: route.type,
    price: route.price,
    duration: route.duration,
    distance: route.distance,
    description: route.description,
    cover: route.coverImage
      ? { url: route.coverImage, alt: route.title }
      : undefined,
    geoLine: showLine
      ? {
          type: "LineString",
          coordinates: route.routeLine,
        }
      : undefined,
    lineColor: route.geometry?.lineColor ?? undefined,
    geometrySource: route.geometry?.source,
    places: route.points.filter(p => isValidLat(p.coordinates.lat) && isValidLng(p.coordinates.lng) && (p.coordinates.lat !== 0 || p.coordinates.lng !== 0)).map((p) => ({
      id: p.id,
      title: p.title,
      coordinates: p.coordinates,
      category: route.title,
      isLocalGem: route.filters.includes("locals"),
      description: p.description,
    })),
  };
}
