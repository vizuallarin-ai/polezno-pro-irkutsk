import assert from "node:assert/strict";
import {test} from "node:test";
import {coordinateAtPixel,viewportPoint,moveArrayIndex,parseStopCoordinate,validStopCoordinate} from "../lib/route-geometry/stop-picker";
import {redactRoutePoints,hasSensitiveRouteQuery,protectRoutePointQueries} from "../payload/hooks/route-point-privacy";
test("Web Mercator projection uses exact known viewport and bounded input",()=>{
 const center={lat:52.2978,lng:104.2964}, view={center,zoom:13,width:640,height:320};
 assert.deepEqual(coordinateAtPixel(320,160,view),center);
 const point={lat:52.2876492,lng:104.3048253},pixel=viewportPoint(point,view);
 assert.deepEqual(coordinateAtPixel(pixel.x,pixel.y,view),point);
 assert.equal(coordinateAtPixel(-1,160,view),null);
 assert.equal(validStopCoordinate(0,0),null);assert.equal(validStopCoordinate(90,104),null);
 assert.equal(validStopCoordinate(NaN,104),null);assert.equal(validStopCoordinate(52,181),null);
 assert.equal(parseStopCoordinate("", "104"),null);assert.deepEqual(parseStopCoordinate("52,28","104,29"),{lat:52.28,lng:104.29});
});
test("reorder keeps actual row object identity and untouched fields",()=>{
 const a={id:"a",description:"line\nline",image:42},b={id:"b",published:false},rows=[a,b];
 const moved=moveArrayIndex(rows,0,1);assert.equal(moved[0],b);assert.equal(moved[1],a);assert.equal(rows[0],a);
});
test("public route projection strips hidden points and raw geometry fail closed",()=>{
 const line={type:"LineString",coordinates:[[104,52],[105,53]]};
 const visible={id:"p",published:true,title:"Public"},hidden={id:"h",published:false,title:"Hidden",lat:53,lng:105};
 const raw={routePoints:[visible,hidden],pointsCount:2,geoLine:line,routeGeometry:{manualGeometry:line,showRouteLine:true}};
 const safe=redactRoutePoints(raw);assert.deepEqual(safe.routePoints,[visible]);assert.equal(safe.geoLine,null);assert.deepEqual(safe.routeGeometry,{activeSource:"none",showRouteLine:false,status:"needs_review"});assert.equal(safe.pointsCount,1);assert.equal(raw.routePoints.length,2);
 const all={...raw,routePoints:[visible]};assert.equal(redactRoutePoints(all),all);
 assert.equal(redactRoutePoints({geoLine:line}).geoLine,null);
 assert.deepEqual(redactRoutePoints({routePoints:[{title:"Unknown flag"}]}).routePoints,[]);
});
test("nonpublic row query paths cannot act as filter/count oracles",()=>{
 assert.equal(hasSensitiveRouteQuery({and:[{or:[{"routePoints.title":{contains:"secret"}}]}]}),true);
 assert.equal(hasSensitiveRouteQuery({"routeGeometry.manualGeometry":{exists:true}}),true);
 assert.equal(hasSensitiveRouteQuery({status:{equals:"published"},title:{contains:"routePoints"}}),false);
});
test("Payload beforeOperation uses read/readDistinct/count hook names, staff remains authorized",()=>{
 const check=(operation:"read"|"readDistinct"|"count",args:object,user:object|null=null,payloadAPI="REST")=>
   protectRoutePointQueries({operation,args,req:{user,payloadAPI}} as Parameters<typeof protectRoutePointQueries>[0]);
 for(const operation of ["read","readDistinct","count"] as const){
   assert.throws(()=>check(operation,{where:{"routePoints.title":{contains:"secret"}}}),/Private route query/);
   assert.throws(()=>check(operation,{field:"routePoints.description"}),/Private route query/);
   assert.throws(()=>check(operation,{sort:"-routeGeometry.status"}),/Private route query/);
   assert.doesNotThrow(()=>check(operation,{where:{"routePoints.title":{contains:"secret"}}},{role:"editor"}));
   assert.doesNotThrow(()=>check(operation,{where:{status:{equals:"published"}}}));
   assert.throws(()=>check(operation,{field:"routePoints.description"},{role:"coordinator"}),/Private route query/);
 }
 assert.doesNotThrow(()=>check("read",{overrideAccess:true,field:"routePoints.description"},null,"local"));
});