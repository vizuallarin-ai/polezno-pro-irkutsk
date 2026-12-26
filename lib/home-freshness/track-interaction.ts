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
/** Keep the fade within the clipped peek and its nearby shadow bleed. */
export const TRACK_FADE_CAP=96;
export function trackFadeWidth(partial:number){
 return Math.min(TRACK_FADE_CAP,Math.max(12,Math.round(partial)+8));
}
export function trackSnapPositions(positions:readonly number[],max:number){
 const bound=(value:number)=>Math.max(0,Math.min(max,value));
 return [...new Set([0,max,...positions.map(bound)])].sort((a,b)=>a-b);
}
export function adjacentTrackSnap(left:number,positions:readonly number[],max:number,direction:-1|1){
 const stops=trackSnapPositions(positions,max);
 return direction===1?stops.find(stop=>stop>left+2)??max:[...stops].reverse().find(stop=>stop<left-2)??0;
}
/** A brief distance-sensitive ease-out, continuous and monotonic. */
export function trackSettleDuration(distance:number){
 return Math.min(380,Math.max(200,Math.abs(distance)*.6+170));
}
export function trackSettlePosition(start:number,target:number,progress:number){
 const t=Math.max(0,Math.min(1,progress));
 return start+(target-start)*(1-(1-t)**3);
}
