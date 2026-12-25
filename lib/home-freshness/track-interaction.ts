/** Pure carousel geometry/gesture policy; no changes to editorial ordering. */
export const TRACK_DRAG_THRESHOLD=6;
export function isHorizontalTrackDrag(dx:number,dy:number){
 return Math.abs(dx)>=TRACK_DRAG_THRESHOLD&&Math.abs(dx)>=Math.abs(dy);
}
export function nearestTrackSnap(left:number,positions:readonly number[],max:number){
 const bound=(value:number)=>Math.max(0,Math.min(max,value));
 return [0,max,...positions.map(bound)].reduce((best,next)=>Math.abs(next-left)<Math.abs(best-left)?next:best,0);
}
export function partialTrackEdges(cards:readonly {left:number;right:number}[],viewport:{left:number;right:number},cap=44){
 let left=0,right=0;
 for(const card of cards){
  if(card.left<viewport.left-1&&card.right>viewport.left+1)left=Math.max(left,Math.min(cap,card.right-viewport.left));
  if(card.right>viewport.right+1&&card.left<viewport.right-1)right=Math.max(right,Math.min(cap,viewport.right-card.left));
 }
 return {left:Math.round(left),right:Math.round(right)};
}