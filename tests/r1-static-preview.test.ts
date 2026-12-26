import assert from "node:assert/strict";
import test from "node:test";
import {layoutR1StaticPreview,projectR1Point,R1_STATIC_VIEW} from "../lib/route-geometry/r1-static-preview";
import type {RoutePoint} from "../lib/data/routes";
const p=(order:number,lat:number,lng:number):RoutePoint=>({id:String(order),title:"Stop "+order,order,coordinates:{lat,lng},description:"",whatToNotice:""});
const points=[
 p(1,52.2876492,104.3048253),p(2,52.2879406,104.3026216),p(3,52.2889011,104.3019807),
 p(4,52.2909093,104.2956730),p(5,52.2906514,104.2956791),p(6,52.2900654,104.2941239),
 p(7,52.2896075,104.2933200),p(8,52.2890823,104.2930669),p(9,52.2881594,104.2917258),
];
test("fixed extent is identical to raster, north-up and never fitted to stops",()=>{
 assert.deepEqual(projectR1Point(p(1,R1_STATIC_VIEW.north,R1_STATIC_VIEW.west)),{x:0,y:0});
 assert.deepEqual(projectR1Point(p(1,R1_STATIC_VIEW.south,R1_STATIC_VIEW.east)),{x:R1_STATIC_VIEW.width,y:R1_STATIC_VIEW.height});
 assert(projectR1Point(points[3])!.y<projectR1Point(points[0])!.y);
 assert(projectR1Point(points[8])!.x<projectR1Point(points[0])!.x);
});
test("all nine native coordinates preserved, labels ordered and mobile collision-safe",()=>{
 const result=layoutR1StaticPreview([...points].reverse())!;
 assert(result);assert.deepEqual(result.map(x=>x.point.order),[1,2,3,4,5,6,7,8,9]);
 for(const v of result){assert.deepEqual({x:v.x,y:v.y},projectR1Point(v.point));assert(v.label.x>=22&&v.label.y>=22&&v.label.x<=R1_STATIC_VIEW.width-22&&v.label.y<=R1_STATIC_VIEW.height-22)}
 assert(result.every((x,i)=>result.every((y,j)=>i===j||Math.hypot(x.label.x-y.label.x,x.label.y-y.label.y)>=43)));
});
test("out-of-bounds/missing/invalid/ambiguous points cannot masquerade as a covered map",()=>{
 assert.equal(layoutR1StaticPreview([]),null);
 assert.equal(layoutR1StaticPreview([...points,p(10,52.3,104.3)]),null);
 assert.equal(layoutR1StaticPreview([...points,p(10,NaN,104.3)]),null);
 assert.equal(layoutR1StaticPreview([...points,p(1,52.29,104.3)]),null);
});
