export type GalleryPoint={x:number;y:number};
export const GALLERY_TAP_SLOP=8;
export const galleryMoved=(from:GalleryPoint,to:GalleryPoint)=>Math.hypot(to.x-from.x,to.y-from.y)>GALLERY_TAP_SLOP;
export function gallerySwipe(from:GalleryPoint,to:GalleryPoint): -1|0|1 {
 const dx=to.x-from.x,dy=to.y-from.y;
 return Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4?(dx>0?-1:1):0;
}
export function galleryPanTarget(origin:GalleryPoint,scroll:GalleryPoint,point:GalleryPoint,max:GalleryPoint):GalleryPoint {
 return {x:Math.max(0,Math.min(Math.max(0,max.x),scroll.x+origin.x-point.x)),y:Math.max(0,Math.min(Math.max(0,max.y),scroll.y+origin.y-point.y))};
}
