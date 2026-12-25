import test from "node:test";
import assert from "node:assert/strict";
import {isHorizontalTrackDrag,nearestTrackSnap,partialTrackEdges} from "../lib/home-freshness/track-interaction";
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