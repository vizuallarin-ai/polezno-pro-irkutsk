import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {Route,RoutePoint} from "../lib/data/routes";
import {routeAtlasPresentation,hasRouteAtlasExplorer,BOUNDED_ATLAS_NOTICE,UNAVAILABLE_STREET_MAP_NOTICE} from "../lib/route-geometry/route-atlas-presentation";
import {R1_STATIC_VIEW} from "../lib/route-geometry/r1-static-preview";
import {r1OrderedStops,r1BuildHandoff} from "../lib/route-geometry/r1-handoff";
import {r1PassagePlacement} from "../lib/route-geometry/r1-passage";
import {R1RouteExplorer} from "../components/routes/r1-route-explorer";
import {LandmarkScheme} from "../components/routes/landmark-scheme";
import {payloadRouteToRoute,payloadRouteToRouteDocument} from "../lib/payload-route-adapter";
import {redactRoutePoints} from "../payload/hooks/route-point-privacy";

const point=(i:number,patch:Partial<RoutePoint>={}):RoutePoint=>({id:"native-"+i,order:i,title:"Stop "+i,description:"Author body "+i,descriptionVerbatim:true,whatToNotice:"",coordinates:{lat:52.287+i/10000,lng:104.291+i/10000},...patch});
const points=(n:number)=>Array.from({length:n},(_,i)=>point(i+1));
const route=(rows:RoutePoint[],patch:Partial<Route>={}):Route=>({id:"synthetic-g1b",slug:"synthetic-generic-walk",title:"Synthetic walk",description:"",fullDescription:"",format:"walking",mapCategory:"history",type:"free",duration:90,distance:0,pointsCount:rows.length,atlasSourceComplete:true,difficulty:"easy",tags:[],filters:[],routeLine:[],points:rows,isSelfGuided:true,isGuidedAvailable:false,isCorporateAvailable:false,...patch});
const source=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("complete native generic route reuses only the existing bounded map and nine-stop handoff limit",()=>{
 for(const n of [1,2,9,10,12])assert.equal(routeAtlasPresentation(route(points(n))),"bounded",String(n));
 for(const n of [0,13])assert.equal(routeAtlasPresentation(route(points(n))),"scheme",String(n));
 for(const n of [1,10,12])assert.equal(r1OrderedStops(points(n)),null);
 for(const n of [2,9])assert(r1OrderedStops(points(n)));
 const {north,south,west,east}=R1_STATIC_VIEW;
 assert.equal(routeAtlasPresentation(route([point(1,{coordinates:{lat:north,lng:west}}),point(2,{coordinates:{lat:south,lng:east}})])),"bounded");
 const r=route(points(2),{type:"paid",isGuidedAvailable:true});assert(hasRouteAtlasExplorer(r));
 assert.deepEqual(r1PassagePlacement(r),{integrated:true,showIntegratedHeading:false,showSeparateSection:true});
 assert.equal(routeAtlasPresentation(route(points(2),{isSelfGuided:false})),"scheme");
});

test("incomplete, invalid, mixed, duplicate and invented row identity fail closed",()=>{
 const {north,south,west,east}=R1_STATIC_VIEW;
 for(const coordinates of [{lat:north+1e-7,lng:west},{lat:south-1e-7,lng:east},{lat:north,lng:west-1e-7},{lat:south,lng:east+1e-7},{lat:0,lng:0},{lat:NaN,lng:west},{lat:north,lng:Infinity}]){
  assert.equal(routeAtlasPresentation(route([point(1),point(2,{coordinates})])),"scheme");
 }
 for(const bad of [{id:""},{id:" "},{id:" native-2 "},{id:"point-1"},{id:"native-1"},{order:0},{order:1.5},{order:1},{order:-1}]){
  assert.equal(routeAtlasPresentation(route([point(1),point(2,bad)])),"scheme");
 }
 assert.equal(routeAtlasPresentation(route(points(2),{pointsCount:3})),"scheme");
 const missing={...point(2),coordinates:undefined as unknown as RoutePoint["coordinates"]};
 assert.equal(routeAtlasPresentation(route([point(1),missing])),"scheme");
 assert.deepEqual(r1PassagePlacement(route([point(1),missing])),{integrated:false,showIntegratedHeading:false,showSeparateSection:true});
 // R1 pilot remains explicit so its established list/hash/stamp fallback survives
 // even if future content changes bounds. It still cannot render false streets.
 assert.equal(routeAtlasPresentation(route([point(1),missing],{slug:"sekrety-karla-marksa-chast-1"})),"r1");
});

test("native adapter fails closed before presentation defaults, preserving privacy and the valid public extent",()=>{
 const native=(i:number,patch:Record<string,unknown>={})=>({id:"native-"+i,order:i,title:"Public "+i,published:true,lat:52.287+i/10000,lng:104.291+i/10000,...patch});
 const raw=(rows:Record<string,unknown>[],patch:Record<string,unknown>={})=>({id:1,slug:"synthetic-native",title:"Public walk",format:"walking",isSelfGuided:true,pointsCount:rows.length,routePoints:rows,...patch});
 const projection=(doc:Record<string,unknown>)=>payloadRouteToRoute(payloadRouteToRouteDocument(redactRoutePoints(doc)));
 const valid=projection(raw([native(1),native(2)]));
 assert.equal(routeAtlasPresentation(valid),"bounded");
 assert.equal(valid.atlasSourceComplete,true);
 for(const doc of [
  raw([native(1),native(2),native(3,{lat:null})],{pointsCount:undefined}),
  raw([native(1),native(2),native(3,{lng:null})]),
  raw([native(1),native(2)],{pointsCount:undefined}),
  raw([native(1),native(2)],{format:undefined}),
  raw([native(1),native(2)],{format:"unknown"}),
  raw([native(1),native(2)],{isSelfGuided:undefined}),
  raw([native(1),native(2,{order:undefined})]),
  raw([native(1),native(2,{order:1})]),
  raw([native(1),native(2,{id:undefined})]),
  raw([native(1),native(2,{id:"native-1"})]),
 ]) {
  const result=projection(doc);
  assert.equal(result.atlasSourceComplete,false);
  assert.equal(routeAtlasPresentation(result),"scheme");
  const html=renderToStaticMarkup(createElement(R1RouteExplorer,{route:result}));
  assert.doesNotMatch(html,/data-r1-atlas|data-r1-handoff/u);
 }
 const hidden=native(3,{id:"PRIVATE-ROW",published:false,title:"PRIVATE-TITLE"});
 const safe=projection(raw([native(1),hidden,native(2)]));
 assert.equal(routeAtlasPresentation(safe),"bounded");
 assert.deepEqual(safe,valid);
 assert.doesNotMatch(JSON.stringify(safe),/PRIVATE-ROW|PRIVATE-TITLE/u);
 const hiddenNoCount=raw([native(1),hidden,native(2)]);delete (hiddenNoCount as Record<string,unknown>).pointsCount;
 assert.equal(routeAtlasPresentation(projection(hiddenNoCount)),"scheme");
 const malformedHidden=native(3,{id:"PRIVATE-ROW",published:false,title:"PRIVATE-TITLE",lat:null,order:null});
 assert.deepEqual(projection(raw([native(1),malformedHidden,native(2)])),valid);
 assert.deepEqual(projection(raw([native(1),hidden,native(2)],{pointsCount:2})),valid);
 for(const pointsCount of [null,undefined,NaN,-1,1.5,0,1,7]) {
  const visibleOnly=projection(raw([native(1),native(2)],{pointsCount}));
  const hiddenToo=projection(raw([native(1),hidden,native(2)],{pointsCount}));
  assert.equal(routeAtlasPresentation(visibleOnly),"scheme");
  assert.equal(routeAtlasPresentation(hiddenToo),"scheme");
  assert.equal(visibleOnly.atlasSourceComplete,hiddenToo.atlasSourceComplete);
 }
 assert.equal(routeAtlasPresentation({...valid,atlasSourceComplete:undefined}),"scheme");
});

test("bounded public explorer uses its own live stop IDs, one body each, no inferred stamps or line",()=>{
 const r=route(points(3),{routeLine:[[104.290001,52.286001],[104.290002,52.286002]],geometry:{source:"manual",status:"needs_review",showRouteLine:true,distanceMeters:100,durationMinutesMin:1,durationMinutesMax:2,lineColor:null,vertexCount:2,markersOnly:false}});
 const html=renderToStaticMarkup(createElement(R1RouteExplorer,{route:r,selfGuidedPassage:"compact"}));
 assert.match(html,/data-r1-atlas="true"/u);assert(html.includes(BOUNDED_ATLAS_NOTICE));assert.match(html,/data-bounded-atlas-markers-only="true"/u);
 assert.equal((html.match(/data-marker-id=/gu)||[]).length,3);assert.equal((html.match(/data-route-author-body=""/gu)||[]).length,3);
 assert(!html.includes("104.290001"));assert.doesNotMatch(html,/data-atlas-stamp|data-route-passport-stamp/u);
 const links=r1BuildHandoff(r.points)!;assert(html.includes(links.yandex.replaceAll("&","&amp;")));assert(html.includes(links.gis));
 const many=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route(points(12))}));
 assert.equal((many.match(/data-marker-id=/gu)||[]).length,12);assert.doesNotMatch(many,/data-r1-handoff/u);
 const baikal=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route(points(2),{format:"baikal"})}));
 assert.equal((baikal.match(/data-marker-id=/gu)||[]).length,2);assert.doesNotMatch(baikal,/data-r1-handoff/u);
 const incomplete=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route(points(2),{pointsCount:3})}));
 assert.doesNotMatch(incomplete,/data-r1-atlas|data-r1-handoff/u);
});

test("coordinate scheme is explicit, never a partial licensed street map for mixed extent",()=>{
 const rows=[point(1),point(2,{coordinates:{lat:52.4,lng:104.5}})];
 assert.equal(routeAtlasPresentation(route(rows)),"scheme");
 const html=renderToStaticMarkup(createElement(LandmarkScheme,{points:rows,mapUnavailable:true}));
 assert(html.includes(UNAVAILABLE_STREET_MAP_NOTICE));assert.match(html,/data-route-map-unavailable="true"/u);
 assert.doesNotMatch(html,/data-r1-static-map|data-r1-atlas|street-base\.webp|OpenStreetMap contributors/u);
 for(const p of rows)assert(html.includes(p.title));
});

test("site, My and map share one eligibility policy; local atlas never consumes a route line/provider",()=>{
 const detail=source("components/routes/route-detail-client.tsx"),my=source("app/(traveler)/my/routes/[slug]/page.tsx"),map=source("components/routes/route-map.tsx"),atlas=source("components/routes/r1-interactive-atlas.tsx");
 assert.match(detail,/const explorerPilot=hasRouteAtlasExplorer\(route\)/u);
 assert.match(my,/const hasExplorer=selfGuided&&hasRouteAtlasExplorer\(route\);/u);
 assert.match(my,/\{hasExplorer\?<R1RouteExplorer/u);
 assert.match(my,/<LandmarkScheme points=\{route.points\} mapUnavailable\/>/u);
 assert.match(map,/const localAtlas=Boolean\(detailRoute&&hasRouteAtlasExplorer\(detailRoute\)\)/u);
 assert.match(map,/detailRoute&&!localAtlas\s*\? \[routeToMapRoute\(detailRoute\)\]/u);
 assert.match(map,/detailRoute && localAtlas\) return <R1InteractiveAtlas points=\{detailRoute.points\}/u);
 assert.doesNotMatch(atlas,/routeLine|loadYandexMaps|\bfetch\(|XMLHttpRequest/u);
});