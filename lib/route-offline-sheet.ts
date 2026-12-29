import type { Route, RoutePoint } from "@/lib/data/routes";
import { hasLandmarkCoordinates } from "@/lib/route-geometry/landmark-scheme";
import { isR1PassportRoute, routePassportIntro, routePointLogistics } from "@/lib/route-passport-stamps";
import { isCatalogSlug } from "@/lib/traveler/guest";

export type RouteOfflineSheet = { filename: string; text: string };

const MAX_STOPS = 12;
const MAX_BYTES = 256 * 1024;
const nativeId = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value));
const cleanText = (value: unknown): value is string =>
  typeof value === "string" && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);

/** A user-requested text snapshot of the already admitted public native DTO.
 * No HTML/RSC/API persistence, location collection, tiles or inferred direction.
 * Incomplete public provenance is disqualifying, never silently drop a stop.
 */
export function buildRouteOfflineSheet(route: Route, nativePublished: boolean): RouteOfflineSheet | null {
  if (nativePublished !== true || route.type !== "free" || route.isSelfGuided !== true ||
      route.atlasSourceComplete !== true || route.offlineSourceComplete !== true || !nativeId(route.id) || !isCatalogSlug(route.slug) ||
      !cleanText(route.title) || !route.title.trim() || !cleanText(route.description) || !cleanText(route.fullDescription) ||
      !Array.isArray(route.points) || route.points.length < 2 || route.points.length > MAX_STOPS ||
      route.pointsCount !== route.points.length) return null;

  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const point of route.points) {
    if (!point || typeof point.id !== "string" || !point.id.trim() || point.id !== point.id.trim() ||
        /^point-\d+$/.test(point.id) || ids.has(point.id) ||
        !Number.isSafeInteger(point.order) || point.order < 1 || orders.has(point.order) ||
        !hasLandmarkCoordinates(point) || !cleanText(point.title) || !point.title.trim() ||
        !cleanText(point.description) || !cleanText(point.whatToNotice) ||
        [point.time, point.editorialNote, point.editorialNoteSource].some(v => v !== undefined && !cleanText(v))) return null;
    // At present only the exact R1 published-catalogue projection supplies stamps.
    // Never infer partners from point titles, coordinates, legacy text or proximity.
    const stamp = point.passportStamp;
    if (stamp && (!isR1PassportRoute(route) || !nativeId(stamp.partnerId) ||
        !cleanText(stamp.partnerName) || !stamp.partnerName.trim() ||
        !cleanText(stamp.stampConditions) || !stamp.stampConditions.trim())) return null;
    ids.add(point.id);
    orders.add(point.order);
  }

  const points = [...route.points].sort((a, b) => a.order - b.order);
  const paragraphs = [
    route.title,
    "Памятка для самостоятельной прогулки. Полезно про Иркутск.",
    "Сведения из открытой страницы. Сохраните файл до прогулки: он не требует подключения для чтения. Это список остановок и ориентиров, а не проверенная пешеходная навигация. Учитывайте обстановку на месте. Условия получения печатей могут измениться; после восстановления связи проверьте актуальные сведения на сайте.",
    routePassportIntro(route) || route.description,
  ];
  for (const point of points) paragraphs.push(stopText(point));

  // Preserve the exact displayed author and editorial bodies, including line
  // endings and whitespace; the added labels are outside those bodies.
  const text = paragraphs.filter(paragraph => paragraph.length > 0).join("\n\n") + "\n";
  if (new TextEncoder().encode(text).byteLength + 3 > MAX_BYTES) return null;
  const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route.slug) && route.slug.length <= 100
    ? route.slug : "route-" + route.id;
  return { filename: "irkutsk-" + safeSlug + ".txt", text };
}

function stopText(point: RoutePoint): string {
  const parts = [
    point.order + ". " + point.title,
    "Координаты остановки (широта, долгота): " + point.coordinates.lat + ", " + point.coordinates.lng,
  ];
  if (point.time) parts.push("Время на остановке: " + point.time);
  if (point.description) parts.push(point.description);
  const logistics = routePointLogistics(point);
  if (logistics) parts.push("На заметку:\n" + logistics);
  if (point.editorialNote) {
    parts.push("Примечание редакции:\n" + point.editorialNote);
    if (point.editorialNoteSource) parts.push("Источник примечания: " + point.editorialNoteSource);
  }
  if (point.passportStamp) parts.push("Печать в паспорте путешественника - " +
    point.passportStamp.partnerName + ":\n" + point.passportStamp.stampConditions);
  return parts.join("\n\n");
}
