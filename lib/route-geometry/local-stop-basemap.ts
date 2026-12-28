import { R1_STATIC_VIEW } from "./r1-static-preview";
import { validStopCoordinate, viewportPoint, type StopCoordinate, type StopViewport } from "./stop-picker";

export const LOCAL_STOP_MAP_CENTER: StopCoordinate = {
  lat: (R1_STATIC_VIEW.north + R1_STATIC_VIEW.south) / 2,
  lng: (R1_STATIC_VIEW.west + R1_STATIC_VIEW.east) / 2,
};
export type LocalStopMapRect = { left: number; top: number; width: number; height: number };

/** Only the existing licensed R1 extent. The Mercator viewport places its
 * geographic corners; within that rectangle the loaded raster, markers and
 * pointer share its exact equirectangular projection. No city-wide basemap. */
export function localStopMapRect(viewport: StopViewport): LocalStopMapRect | null {
  const { north, south, west, east } = R1_STATIC_VIEW;
  const nw = viewportPoint({ lat: north, lng: west }, viewport);
  const se = viewportPoint({ lat: south, lng: east }, viewport);
  const width = se.x - nw.x, height = se.y - nw.y;
  if (![nw.x, nw.y, width, height].every(Number.isFinite) || width <= 0 || height <= 0 ||
      nw.x >= viewport.width || nw.y >= viewport.height || se.x <= 0 || se.y <= 0) return null;
  return { left: nw.x, top: nw.y, width, height };
}
function validRect(rect: LocalStopMapRect): boolean {
  return [rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) &&
    rect.width > 0 && rect.height > 0;
}

export function localStopMapContains(rect: LocalStopMapRect, x: number, y: number): boolean {
  return validRect(rect) && Number.isFinite(x) && Number.isFinite(y) &&
    x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height;
}

export function isLocalStopMapCoordinate(point: StopCoordinate): boolean {
  const { west, east, north, south } = R1_STATIC_VIEW;
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
    point.lat >= south && point.lat <= north && point.lng >= west && point.lng <= east;
}

/** Project geographic anchors into the actual raster rectangle, not its Mercator
 * approximation. Outside the fixed extent callers may display a schematic. */
export function localStopMapPoint(point: StopCoordinate, rect: LocalStopMapRect): { x: number; y: number } | null {
  if (!validRect(rect) || !isLocalStopMapCoordinate(point)) return null;
  const { west, east, north, south } = R1_STATIC_VIEW;
  return {
    x: rect.left + (point.lng - west) / (east - west) * rect.width,
    y: rect.top + (north - point.lat) / (north - south) * rect.height,
  };
}

/** The inverse of localStopMapPoint. Use the existing native 7-decimal contract
 * and reject clicks outside the saved rectangle rather than inventing geography. */
export function localStopMapCoordinateAtPixel(rect: LocalStopMapRect, x: number, y: number): StopCoordinate | null {
  if (!localStopMapContains(rect, x, y)) return null;
  const { west, east, north, south } = R1_STATIC_VIEW;
  return validStopCoordinate(
    north - (y - rect.top) / rect.height * (north - south),
    west + (x - rect.left) / rect.width * (east - west),
  );
}

/** Read the currently mounted image; a previous load event is not evidence that
 * a remounted or failed image is ready for geographic point selection. */
export function localStopMapImageReady(image: Pick<HTMLImageElement, "complete" | "naturalWidth" | "naturalHeight"> | null): boolean {
  return Boolean(image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0);
}

/** Native CSS layout may round fractional raster dimensions differently from
 * the projected rectangle. Use the mounted image's actual client rectangle
 * for pointer inversion; the same geographical bounds and rounding apply. */
export function localStopMapCoordinateAtClientPoint(
  image: Pick<HTMLImageElement, "isConnected" | "complete" | "naturalWidth" | "naturalHeight" | "getBoundingClientRect"> | null,
  clientX: number,
  clientY: number,
): StopCoordinate | null {
  if (!image?.isConnected || !localStopMapImageReady(image)) return null;
  const { left, top, width, height } = image.getBoundingClientRect();
  return localStopMapCoordinateAtPixel({ left, top, width, height }, clientX, clientY);
}
