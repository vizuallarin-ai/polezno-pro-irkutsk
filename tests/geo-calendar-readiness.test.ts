import test from "node:test";
import assert from "node:assert/strict";
import {coordinatePairState,routeReadiness,calendarReadiness} from "../lib/admin/geo-calendar-model";
import {computePointsFingerprint} from "../lib/route-geometry/hash";
import {canReadGeo,parseGeoQuery} from "../lib/admin/geo-calendar-readiness";
test("strict coordinate state, missing is not 0,0 and valid range is not fact verification",()=>{
 assert.equal(coordinatePairState(null,null),"missing");
 assert.equal(coordinatePairState(52.28,null),"partial");
 assert.equal(coordinatePairState(0,0),"zero-pair");
 assert.equal(coordinatePairState(0,104.1),"valid-range");
 assert.equal(coordinatePairState(91,104),"invalid");
 assert.equal(coordinatePairState(52.28,181),"invalid");
 assert.equal(coordinatePairState("52.28",104),"invalid");
 assert.equal(coordinatePairState(NaN,104),"invalid");
 assert.equal(coordinatePairState(90,-180),"valid-range");
});
test("route markers and current native geometry/fingerprint distinguish fallback from reviewed facts",()=>{
 const points=[{lat:52.28,lng:104.28,published:true,order:1},{lat:52.29,lng:104.29,published:true,order:2},{lat:0,lng:0,published:false,order:3}];
 const normal=routeReadiness({routePoints:points,routeGeometry:{activeSource:"fallback",status:"active",pointsFingerprint:computePointsFingerprint(points),distanceMeters:200,durationMinutesMin:4,durationMinutesMax:6}});
 assert.equal(normal.pointStates["zero-pair"],1);assert.equal(normal.visiblePointStates["zero-pair"],0);
 assert.equal(normal.nativeValid,2);assert.equal(normal.nativeInvalid,0);
 assert.equal(normal.fingerprint,"matches");assert.equal(normal.resolvedSource,"fallback");assert.equal(normal.geometryShape,"valid-shape");
 assert.equal(normal.storedMetrics,"valid-numbers");assert.equal(normal.reviewDateRecorded,false);
 const broken=routeReadiness({routePoints:[...points,{lat:0,lng:0,published:true}],routeGeometry:{activeSource:"manual",status:"needs_review",pointsFingerprint:"old",manualGeometry:{type:"LineString",coordinates:[[104,52],[999,99]]},distanceMeters:1,durationMinutesMin:9,durationMinutesMax:2}});
 assert.equal(broken.nativeInvalid,1);assert.equal(broken.fingerprint,"changed");
 assert.equal(broken.geometryShape,"invalid");assert.equal(broken.geometryShapeBasis,"configured");assert.equal(broken.storedMetrics,"invalid");
 assert.equal(routeReadiness({routePoints:[{lat:1,lng:null}]}).nativeValid,null);
 assert.equal(routeReadiness({routePoints:Array.from({length:251},()=>({lat:1,lng:2}))}).limited,true);
});
test("event interval status in Irkutsk and legacy isPast separate, end exact exclusive",()=>{
 const now=new Date("2026-12-24T16:30:00Z");
 const upcoming=calendarReadiness({startDate:"2026-12-25T01:00:00+08:00",isPast:true},now);
 assert.equal(upcoming.startDay,"2026-12-25");assert.equal(upcoming.timeState,"upcoming");assert.equal(upcoming.pastFlag,"stale");assert.equal(upcoming.startLocalTime,"01:00");assert.equal(upcoming.storedIsPast,true);assert.equal(upcoming.derivedIsPast,false);
 assert.equal(calendarReadiness({startDate:"2026-12-24T16:00:00Z",endDate:"2026-12-24T17:00:00Z",isPast:false},now).timeState,"ongoing");
 assert.equal(calendarReadiness({startDate:"2026-12-24T16:00:00Z",endDate:"2026-12-24T16:30:00Z",isPast:false},now).timeState,"elapsed");
 assert.equal(calendarReadiness({startDate:"2026-12-24T16:00:00Z",isPast:false},now).timeState,"start-passed-no-end");
 assert.equal(calendarReadiness({startDate:"2026-12-25",endDate:"2026-12-25"},now).timeState,"ongoing");
 assert.equal(calendarReadiness({startDate:"2026-12-25"},now).timeState,"civil-day-current");
 assert.equal(calendarReadiness({startDate:"2026-12-26",endDate:"2026-12-25"},now).interval,"reversed");
 assert.equal(calendarReadiness({startDate:"2026-12-25T12:30:00"},now).interval,"invalid-start");
 assert.equal(calendarReadiness({startDate:null},now).interval,"missing-start");
});
test("private role and strict query contract",()=>{
 for(const role of ["admin","editor","developer"] as const)assert(canReadGeo({id:1,collection:"users",role}));
 assert(!canReadGeo({id:1,collection:"users",role:"coordinator"}));assert(!canReadGeo(null));
 assert.deepEqual(parseGeoQuery(new URLSearchParams("collection=events&id=12")),{collection:"events",page:1,id:12});
 assert.equal(parseGeoQuery(new URLSearchParams("collection=leads")),null);
 assert.equal(parseGeoQuery(new URLSearchParams("id=2&page=2")),null);
 assert.equal(parseGeoQuery(new URLSearchParams("collection=places&collection=routes")),null);
});

