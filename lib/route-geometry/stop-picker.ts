export type StopCoordinate = { lat: number; lng: number };
export const MAX_MERCATOR_LAT = 85.05112878;
const round = (n: number) => Math.round(n * 1e7) / 1e7;

export function validStopCoordinate(lat: unknown, lng: unknown): StopCoordinate | null {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) ||
    !Number.isFinite(lng) || Math.abs(lat) > MAX_MERCATOR_LAT || Math.abs(lng) > 180 ||
    (lat === 0 && lng === 0)) return null;
  return {lat: round(lat), lng: round(lng)};
}
export function parseStopCoordinate(lat: string, lng: string) {
  return lat.trim() && lng.trim() ? validStopCoordinate(Number(lat.replace(",", ".")), Number(lng.replace(",", "."))) : null;
}
export type StopViewport = { center: StopCoordinate; zoom: number; width: number; height: number };
const worldSize = (zoom: number) => 256 * 2 ** zoom;
export function projectMercator(point: StopCoordinate, zoom: number) {
  const size = worldSize(zoom); const sine = Math.sin(point.lat * Math.PI / 180);
  return {x:(point.lng+180)/360*size, y:(0.5-Math.log((1+sine)/(1-sine))/(4*Math.PI))*size};
}
export function unprojectMercator(x: number, y: number, zoom: number): StopCoordinate | null {
  const size=worldSize(zoom);
  if (x<0 || y<0 || x>size || y>size) return null;
  return validStopCoordinate(Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,x/size*360-180);
}
export function viewportPoint(point: StopCoordinate, viewport: StopViewport) {
  const center=projectMercator(viewport.center,viewport.zoom),p=projectMercator(point,viewport.zoom);
  return {x:p.x-center.x+viewport.width/2,y:p.y-center.y+viewport.height/2};
}
export function coordinateAtPixel(x:number,y:number,viewport: StopViewport) {
  if(x<0||y<0||x>viewport.width||y>viewport.height)return null;
  const c=projectMercator(viewport.center,viewport.zoom);
  return unprojectMercator(c.x+x-viewport.width/2,c.y+y-viewport.height/2,viewport.zoom);
}
export function moveArrayIndex<T>(rows:readonly T[], from:number,to:number):T[] {
  if(from<0||to<0||from>=rows.length||to>=rows.length)return [...rows];
  const next=[...rows];const [item]=next.splice(from,1);next.splice(to,0,item);return next;
}