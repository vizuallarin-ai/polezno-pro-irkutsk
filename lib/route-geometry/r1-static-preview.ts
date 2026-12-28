import type { RoutePoint } from "@/lib/data/routes";
import { hasLandmarkCoordinates } from "./landmark-scheme";

/** The raster's equirectangular extent and aspect ratio. Never fit it to the
 * current markers: its streets are georeferenced against these exact bounds. */
export const R1_STATIC_VIEW = {
  width: 480, height: 290, west: 104.289, south: 52.2857, east: 104.3075, north: 52.2925,
} as const;
export const R1_STATIC_ASSET = "/map-assets/r1/street-base.webp";
export const R1_ROUTE_CARD_SLUG = "sekrety-karla-marksa-chast-1";
export function hasR1RouteCardFallback(slug: unknown): boolean { return slug === R1_ROUTE_CARD_SLUG; }
export const R1_STATIC_SOURCE = "/map-assets/r1/osm-source.json.gz";
export const R1_STATIC_DATA_DATE = "26.12.2026";
type Point2D = {x:number;y:number};
export function projectR1Point(point: Pick<RoutePoint,"coordinates">): Point2D | null {
  if (!hasLandmarkCoordinates(point)) return null;
  const {lat,lng}=point.coordinates;
  const {west,south,east,north,width,height}=R1_STATIC_VIEW;
  if(lng<west||lng>east||lat<south||lat>north) return null;
  return {x:(lng-west)/(east-west)*width,y:(north-lat)/(north-south)*height};
}

/** Label placement moves the numbered labels, never their geographic anchors.
 * Reserve the larger mobile marker diameter even on desktop. If any point
 * cannot be represented honestly in this extent, retain the old schematic. */
export function layoutR1StaticPreview(points: RoutePoint[]) {
  if(!points.length||points.length>12) return null;
  const anchors=[...points].sort((a,b)=>a.order-b.order).map(point=>({point,anchor:projectR1Point(point)}));
  if(anchors.some(a=>!a.anchor)||new Set(anchors.map(a=>a.point.order)).size!==anchors.length) return null;
  const valid=anchors.flatMap(a=>a.anchor?[{point:a.point,...a.anchor}]:[]);
  const occupied:Point2D[]=[];
  const placed=[];
  const {width,height}=R1_STATIC_VIEW;
  for(const anchor of valid){
    let label:Point2D|null=null;
    for(const radius of [0,26,39,52,68,82]){
      for(const angle of [-Math.PI/2,0,Math.PI/2,Math.PI,-Math.PI/4,Math.PI/4,3*Math.PI/4,-3*Math.PI/4]){
        const x=anchor.x+radius*Math.cos(angle),y=anchor.y+radius*Math.sin(angle);
        if(x<22||x>width-22||y<22||y>height-22) continue;
        if(valid.some(p=>p.point.id!==anchor.point.id&&Math.hypot(p.x-x,p.y-y)<23))continue;
        if(occupied.some(p=>Math.hypot(p.x-x,p.y-y)<43))continue;
        label={x,y};break;
      }
      if(label)break;
    }
    if(!label)return null;
    occupied.push(label);placed.push({...anchor,label});
  }
  return placed;
}
