import type { Route } from "@/lib/data/routes";
import { projectR1Point } from "./r1-static-preview";

export type RouteAtlasPresentation = "r1" | "bounded" | "scheme";
type RouteAtlasInput = Pick<Route, "slug" | "points" | "pointsCount" | "isSelfGuided" | "atlasSourceComplete">;

/** Reuse the existing licensed R1 extent only for a complete public native
 * route. Do not silently drop a stop, fit new geography into the old extract,
 * or infer a relationship to a seal from proximity. */
export function routeAtlasPresentation(route: RouteAtlasInput): RouteAtlasPresentation {
  if (route.slug === "sekrety-karla-marksa-chast-1") return "r1";
  if (route.atlasSourceComplete !== true || route.isSelfGuided !== true || !Array.isArray(route.points) ||
      route.points.length < 1 || route.points.length > 12 ||
      route.pointsCount !== route.points.length) return "scheme";

  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const point of route.points) {
    // The adapter uses point-N when the native row has no ID. That fallback
    // is suitable for list display, not a stable interactive map identity.
    if (!point || typeof point.id !== "string" || !point.id.trim() || point.id !== point.id.trim() ||
        /^point-\d+$/.test(point.id) || ids.has(point.id) ||
        !Number.isSafeInteger(point.order) || point.order < 1 || orders.has(point.order) ||
        !projectR1Point(point)) return "scheme";
    ids.add(point.id);
    orders.add(point.order);
  }
  return "bounded";
}

export const hasRouteAtlasExplorer = (route: RouteAtlasInput): boolean =>
  routeAtlasPresentation(route) !== "scheme";

export const BOUNDED_ATLAS_NOTICE = "На карте отмечены остановки, без линии пешеходного маршрута.";
export const UNAVAILABLE_STREET_MAP_NOTICE = "Подробная карта улиц для этого маршрута пока недоступна.";