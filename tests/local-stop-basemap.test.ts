import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { LOCAL_STOP_MAP_CENTER, localStopMapRect, localStopMapContains } from "../lib/route-geometry/local-stop-basemap";
import { R1_STATIC_VIEW, R1_STATIC_ASSET, hasR1RouteCardFallback } from "../lib/route-geometry/r1-static-preview";
import { coordinateAtPixel, viewportPoint } from "../lib/route-geometry/stop-picker";

test("local map uses same projected corner pixels as native stops", () => {
 const { north,south,west,east }=R1_STATIC_VIEW;
 for(const width of [640,390,320]) for(const zoom of [10,13,15,18]) {
  const view={center:LOCAL_STOP_MAP_CENTER,zoom,width,height:320},rect=localStopMapRect(view);
  assert(rect);const nw=viewportPoint({lat:north,lng:west},view),se=viewportPoint({lat:south,lng:east},view);
  assert.deepEqual(rect,{left:nw.x,top:nw.y,width:se.x-nw.x,height:se.y-nw.y});
  // R1 raster is equirectangular; measure the nonlinearity over the actual extent.
  for(let n=0;n<=100;n++){const f=n/100,pt={lat:north-(north-south)*f,lng:west+(east-west)*f};const px=viewportPoint(pt,view);
   assert(Math.abs(px.x-(rect.left+rect.width*f))<0.000001);
   assert(Math.abs(px.y-(rect.top+rect.height*f))<0.05,JSON.stringify({zoom,f,px,rect}));}
  const mid=viewportPoint(LOCAL_STOP_MAP_CENTER,view);assert(localStopMapContains(rect,mid.x,mid.y));assert.deepEqual(coordinateAtPixel(mid.x,mid.y,view),LOCAL_STOP_MAP_CENTER);
  assert(!localStopMapContains(rect,rect.left-1,rect.top));
 }
});
test("outside saved extent returns no map and no invented data",()=>{
 assert.equal(localStopMapRect({center:{lat:52.4,lng:104.5},zoom:18,width:640,height:320}),null);
 const view={center:{lat:R1_STATIC_VIEW.north,lng:R1_STATIC_VIEW.west},zoom:15,width:320,height:240};
 const rect=localStopMapRect(view);assert(rect);assert.equal(rect.left,160);assert.equal(rect.top,120);
 assert(!localStopMapContains(rect,100,100));assert(localStopMapContains(rect,170,130));
 assert(hasR1RouteCardFallback("sekrety-karla-marksa-chast-1"));assert(!hasR1RouteCardFallback("another-route"));assert(!hasR1RouteCardFallback(null));
 assert.equal(R1_STATIC_ASSET,"/map-assets/r1/street-base.webp");
});
test("admin preview and local layer are scoped and attribution remains",()=>{
 const editor=readFileSync("payload/components/RouteStopPicker.tsx","utf8");
 const crop=readFileSync("payload/components/CardPresentationField.tsx","utf8");
 const pub=readFileSync("components/visual/editorial-card.tsx","utf8");
 const css=readFileSync("components/visual/editorial-card.module.css","utf8");
 assert.match(editor,/localStopMapRect\(viewport\)/);
 assert.match(editor,/data-local-stop-basemap src=\{R1_STATIC_ASSET\}/);
 assert.match(editor,/!tiles.ready&&\(!localReady\|\|!localRect\|\|!localStopMapContains/);
 assert.match(editor,/https:\/\/www.openstreetmap.org\/copyright/);
 assert.match(crop,/routeCardCoverSource\(kind,routeSlug/);
 const source=readFileSync("lib/route-card-cover-source.ts","utf8");
 assert.match(source,/hasR1RouteCardFallback\(slug\)/);
 assert.match(crop,/data-route-auto-cover-preview/);
 assert.match(crop,/objectFit:'cover',objectPosition:'center'/);
 assert.match(pub,/mapPreview\?<><Image src=\{R1_STATIC_ASSET\}/);
 assert.match(css,/\.filledImage\{object-fit:cover\}/);
});
