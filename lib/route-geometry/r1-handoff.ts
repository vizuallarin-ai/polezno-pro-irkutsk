import type { RoutePoint } from "@/lib/data/routes";
import { projectR1Point } from "./r1-static-preview";

export function r1OrderedStops(points: readonly RoutePoint[]): RoutePoint[] | null {
  if (!Array.isArray(points) || points.length < 2 || points.length > 9) return null;
  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const point of points) {
    if (!point || typeof point.id !== "string" || !point.id || ids.has(point.id) ||
        !Number.isInteger(point.order) || point.order < 1 || orders.has(point.order) ||
        !point.coordinates || !projectR1Point(point)) return null;
    ids.add(point.id);
    orders.add(point.order);
  }
  return [...points].sort((a,b) => a.order - b.order);
}

export function r1BuildHandoff(points: readonly RoutePoint[]) {
  // Validate without sorting: preserve the visitor's selected order.
  if (!r1OrderedStops(points)) return null;
  const yandex = "https://yandex.ru/maps/?mode=routes&rtext=" +
    points.map(p => encodeURIComponent(p.coordinates.lat + "," + p.coordinates.lng)).join("~") + "&rtt=pd";
  const gis = "https://2gis.ru/directions/tab/pedestrian/points/" +
    points.map(p => p.coordinates.lng + "," + p.coordinates.lat).join("|");
  const text = points.map((p,i) => (i+1) + ". " + p.title).join("\n") +
    "\n\nЯндекс Карты: " + yandex + "\n2ГИС: " + gis;
  return { yandex, gis, text };
}

export function r1MoveStop(order: readonly string[], id: string, delta: -1 | 1): string[] {
  const i = order.indexOf(id);
  const j = i + delta;
  const result = [...order];
  if (i >= 0 && j >= 0 && j < order.length) [result[i], result[j]] = [result[j], result[i]];
  return result;
}

export type R1ShareOutcome = "shared" | "copied" | "manual" | "canceled";
export async function r1ShareHandoff(text: string, capabilities: {
  share?: (payload: {title:string;text:string}) => Promise<void>;
  copy?: (text:string) => Promise<void>;
}): Promise<R1ShareOutcome> {
  if (capabilities.share) {
    try { await capabilities.share({title:"Маршрут прогулки",text}); return "shared"; }
    catch (error) {
      if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return "canceled";
    }
  }
  if (capabilities.copy) {
    try { await capabilities.copy(text); return "copied"; } catch { /* manual fallback */ }
  }
  return "manual";
}
