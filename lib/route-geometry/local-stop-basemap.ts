import { R1_STATIC_VIEW } from "./r1-static-preview";
import { viewportPoint, type StopCoordinate, type StopViewport } from "./stop-picker";

export const LOCAL_STOP_MAP_CENTER: StopCoordinate = {
  lat: (R1_STATIC_VIEW.north + R1_STATIC_VIEW.south) / 2,
  lng: (R1_STATIC_VIEW.west + R1_STATIC_VIEW.east) / 2,
};
export type LocalStopMapRect = { left: number; top: number; width: number; height: number };

/** Only the existing licensed R1 extent. Project its exact geographic corners
 * into the same Mercator pixels as stop markers. Over this small area the
 * equirectangular raster's vertical approximation is <0.05px at z18, not a
 * city-wide basemap or a source for new street geometry. */
export function localStopMapRect(viewport: StopViewport): LocalStopMapRect | null {
  const { north, south, west, east } = R1_STATIC_VIEW;
  const nw = viewportPoint({ lat: north, lng: west }, viewport);
  const se = viewportPoint({ lat: south, lng: east }, viewport);
  const width = se.x - nw.x, height = se.y - nw.y;
  if (![nw.x, nw.y, width, height].every(Number.isFinite) || width <= 0 || height <= 0 ||
      nw.x >= viewport.width || nw.y >= viewport.height || se.x <= 0 || se.y <= 0) return null;
  return { left: nw.x, top: nw.y, width, height };
}
export function localStopMapContains(rect: LocalStopMapRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height;
}
