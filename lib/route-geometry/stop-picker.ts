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
/** Fit actual known points, with padding for touch-size markers. Never invent a map. */
export function fitStopViewport(points:StopCoordinate[],width:number,height:number) {
  if(!points.length)return null;
  for(let zoom=18;zoom>=10;zoom--){
    const projected=points.map(p=>projectMercator(p,zoom));
    const xs=projected.map(p=>p.x),ys=projected.map(p=>p.y);
    const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
    if((x2-x1<=Math.max(1,width-120)&&y2-y1<=Math.max(1,height-120))||zoom===10){
      const center=unprojectMercator((x1+x2)/2,(y1+y2)/2,zoom);
      if(center)return {center,zoom};
    }
  }
  return null;
}
export type StopTile={x:number;y:number;z:number;left:number;top:number};
export function visibleStopTiles(view:StopViewport):StopTile[]{
  const p=projectMercator(view.center,view.zoom),left=p.x-view.width/2,top=p.y-view.height/2;
  const limit=2**view.zoom,tiles:StopTile[]=[];
  for(let y=Math.floor(top/256);y<Math.ceil((top+view.height)/256);y++)for(let x=Math.floor(left/256);x<Math.ceil((left+view.width)/256);x++){
    if(x>=0&&y>=0&&x<limit&&y<limit)tiles.push({x,y,z:view.zoom,left:x*256-left,top:y*256-top});
  }
  return tiles;
}