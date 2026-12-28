import type { Route } from "@/lib/data/routes";
import { hasRouteAtlasExplorer } from "./route-atlas-presentation";

/** This is public interface guidance, not the route author's content. */
export const SELF_GUIDED_PASSAGE_TITLE = "Самостоятельно";
export const SELF_GUIDED_PASSAGE_TEXT = "Следуйте по остановкам в своём темпе - без группы и фиксированного времени.";

export function r1PassagePlacement(route: Pick<Route,
  "slug" | "points" | "pointsCount" | "atlasSourceComplete" | "isSelfGuided" | "isGuidedAvailable" | "isCorporateAvailable"
>) {
  // Match the existing explorer's native fallback boundary. When there is no
  // usable explorer, retain the legacy standalone format card and its action.
  const integrated = hasRouteAtlasExplorer(route)
    && route.isSelfGuided !== false
    && route.points.length > 0
    && new Set(route.points.map(point => point.id)).size === route.points.length;
  const hasOtherFormats = route.isGuidedAvailable !== false || Boolean(route.isCorporateAvailable);
  return {
    integrated,
    showIntegratedHeading: integrated && !hasOtherFormats,
    showSeparateSection: !integrated || hasOtherFormats,
  };
}
