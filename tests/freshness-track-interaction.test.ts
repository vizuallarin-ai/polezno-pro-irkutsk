import test from "node:test";
import assert from "node:assert/strict";
import {isHorizontalTrackDrag,nearestTrackSnap,partialTrackEdges,trackFadeWidth,TRACK_FADE_CAP,adjacentTrackSnap,trackSettleDuration,trackSettlePosition} from "../lib/home-freshness/track-interaction";
test("mouse gesture threshold never marks a tap or vertical motion as drag",()=>{
 assert.equal(isHorizontalTrackDrag(5,0),false);
 assert.equal(isHorizontalTrackDrag(6,20),false);
 assert(isHorizontalTrackDrag(-6,2));
 assert(isHorizontalTrackDrag(100,25));
});
test("nearest snap clamps to genuine start/end and permits reverse gesture",()=>{
 assert.equal(nearestTrackSnap(219,[20,220,440,660],580),220);
 assert.equal(nearestTrackSnap(57,[-20,220,440],580),0);
 assert.equal(nearestTrackSnap(577,[20,220,440,660],580),580);
 assert.equal(nearestTrackSnap(-20,[20,220],400),0);
});
test("partial peeks are bounded to actual clipped cards, never fully visible cards or fake edges",()=>{
 const viewport={left:0,right:1000};
 assert.deepEqual(partialTrackEdges([{left:12,right:300},{left:320,right:610},{left:630,right:920},{left:940,right:1230}],viewport),{left:0,right:44});
 assert.deepEqual(partialTrackEdges([{left:-250,right:18},{left:38,right:315},{left:335,right:612},{left:632,right:909},{left:929,right:1206}],viewport),{left:18,right:44});
 assert.deepEqual(partialTrackEdges([{left:-250,right:18},{left:38,right:315},{left:335,right:612},{left:632,right:988}],viewport),{left:18,right:0});
 assert.deepEqual(partialTrackEdges([{left:0,right:500},{left:520,right:1000}],viewport),{left:0,right:0});
});
test("extended fade follows real peek and shadow rather than an opaque overlay",()=>{
 const viewport={left:0,right:1000};
 const edges=partialTrackEdges([{left:-250,right:37},{left:57,right:330},{left:350,right:623},{left:643,right:916},{left:936,right:1210}],viewport,88);
 assert.deepEqual(edges,{left:37,right:64});
 assert.equal(trackFadeWidth(edges.left),45);assert.equal(trackFadeWidth(edges.right),72);
 assert.equal(trackFadeWidth(0),12);assert.equal(trackFadeWidth(150),TRACK_FADE_CAP);
});
test("arrow snap advances exactly one directional slot including real start and end",()=>{
 const stops=[-38,368,774,1180,1586,1992],max=1950;
 assert.equal(adjacentTrackSnap(0,stops,max,1),368);
 assert.equal(adjacentTrackSnap(368,stops,max,1),774);
 assert.equal(adjacentTrackSnap(774,stops,max,-1),368);
 assert.equal(adjacentTrackSnap(1586,stops,max,1),1950);
 assert.equal(adjacentTrackSnap(1950,stops,max,1),1950);
 assert.equal(adjacentTrackSnap(0,stops,max,-1),0);
});
test("settle has intermediate monotonic positions and exact finite target in both directions",()=>{
 for(const [start,target] of [[138,0],[255,368],[368,774],[774,368]]){
  const x=[0,.1,.25,.5,.75,.99,1].map(t=>trackSettlePosition(start,target,t));
  assert.equal(x[0],start);assert.equal(x.at(-1),target);
  assert(x.slice(1,-1).every(n=>n>Math.min(start,target)&&n<Math.max(start,target)));
  assert(x.every((n,i)=>i===0||(target>start?n>x[i-1]:n<x[i-1])));
  assert(trackSettleDuration(target-start)>=200&&trackSettleDuration(target-start)<=380);
 }
});
