import { isValidLat, isValidLng } from "@/lib/route-geometry/coordinates";
import type { RoutePoint } from "@/lib/data/routes";

export const LANDMARK_VIEW = {width: 480, height: 300, padding: 40} as const;

export function hasLandmarkCoordinates(point: Pick<RoutePoint, "coordinates">): boolean {
  if (!point?.coordinates) return false;
  const {lat,lng}=point.coordinates;
  return isValidLat(lat) && isValidLng(lng) && (lat !== 0 || lng !== 0);
}

export function landmarkMapHref(point: Pick<RoutePoint, "coordinates">): string | null {
  if (!hasLandmarkCoordinates(point)) return null;
  const {lat,lng}=point.coordinates;
  const coords = [lat,lng].map(String);
  return `https://yandex.ru/maps/?pt=${coords[1]},${coords[0]}&z=18&l=map`;
}

export function layoutLandmarks(points: RoutePoint[]) {
  const valid=points.filter(hasLandmarkCoordinates).sort((a,b)=>a.order-b.order);
  if (!valid.length) return [];
  const {width,height,padding}=LANDMARK_VIEW;
  const latitude=valid.reduce((sum,p)=>sum+p.coordinates.lat,0)/valid.length;
  const longitude=valid.reduce((sum,p)=>sum+p.coordinates.lng,0)/valid.length;
  const factor=Math.cos(latitude*Math.PI/180);
  const projected=valid.map(point=>({point,x:(point.coordinates.lng-longitude)*factor,y:-(point.coordinates.lat-latitude)}));
  const xs=projected.map(p=>p.x),ys=projected.map(p=>p.y);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const spanX=maxX-minX,spanY=maxY-minY;
  const scale=Math.min(spanX>0?(width-2*padding)/spanX:Infinity,spanY>0?(height-2*padding)/spanY:Infinity);
  const s=Number.isFinite(scale)?scale:1;
  const anchors=projected.map(p=>({point:p.point,x:width/2+(p.x-(minX+maxX)/2)*s,y:height/2+(p.y-(minY+maxY)/2)*s}));
  const occupied: {x:number;y:number}[]=[];
  return anchors.map(anchor=>{
    let label: {x:number;y:number}|null=null;
    // Dots always retain their actual projected coordinates. Only number labels move.
    for(const radius of [16,28,40,52,64]) {
      for(const a of [-Math.PI/2,0,Math.PI/2,Math.PI,-Math.PI/4,Math.PI/4,3*Math.PI/4,-3*Math.PI/4]){
        const x=anchor.x+radius*Math.cos(a),y=anchor.y+radius*Math.sin(a);
        if(x<14||x>width-14||y<14||y>height-14) continue;
        if(anchors.some(p=>Math.hypot(p.x-x,p.y-y)<13)||occupied.some(p=>Math.hypot(p.x-x,p.y-y)<26)) continue;
        label={x,y};break;
      }
      if(label)break;
    }
    if(label)occupied.push(label);
    return {...anchor,label};
  });
}
