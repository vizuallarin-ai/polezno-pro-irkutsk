import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { LOCAL_STOP_MAP_CENTER, localStopMapRect, localStopMapContains, localStopMapPoint, localStopMapCoordinateAtPixel, localStopMapCoordinateAtClientPoint, localStopMapImageReady, isLocalStopMapCoordinate } from "../lib/route-geometry/local-stop-basemap";
import { R1_STATIC_VIEW, R1_STATIC_ASSET, hasR1RouteCardFallback } from "../lib/route-geometry/r1-static-preview";
import { coordinateAtPixel, viewportPoint } from "../lib/route-geometry/stop-picker";

test("local map retains same Mercator viewport corners; native raster projection is exact", () => {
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
  const localMid=localStopMapPoint(LOCAL_STOP_MAP_CENTER,rect)!;
  assert(Math.abs(localMid.x-(rect.left+rect.width/2))<1e-8);
  assert(Math.abs(localMid.y-(rect.top+rect.height/2))<1e-8);
  // Before G1a the center marker/pointer used Mercator's approximation. At z18
  // its Y differs from the exact equirectangular center, even though sub-pixel.
  if(zoom===18)assert(Math.abs(mid.y-localMid.y)>1e-4);
  assert.deepEqual(localStopMapCoordinateAtPixel(rect,localMid.x,localMid.y),LOCAL_STOP_MAP_CENTER);
  assert(!localStopMapContains(rect,rect.left-1,rect.top));
 }
});
test("exact raster inverse preserves native coordinates under viewport size, zoom and pan",()=>{
 const {north,south,west,east}=R1_STATIC_VIEW;
 const points=[{lat:north,lng:west},{lat:south,lng:east},{lat:52.2876492,lng:104.3048253},{lat:52.2906514,lng:104.2956791},{lat:52.2860137,lng:104.2900011}];
 for(const width of [640,390,320]) for(const zoom of [10,13,15,18]) for(const center of [LOCAL_STOP_MAP_CENTER,{lat:north,lng:west}]){
  const view={center,zoom,width,height:240},rect=localStopMapRect(view);
  assert(rect); // May be partially clipped, the full georeferenced rectangle remains unchanged.
  for(const point of points){
   const pixel=localStopMapPoint(point,rect);assert(pixel);
   const expectedX:number=rect.left+(point.lng-west)/(east-west)*rect.width;
   const expectedY:number=rect.top+(north-point.lat)/(north-south)*rect.height;
   assert.deepEqual(pixel,{x:expectedX,y:expectedY});
   assert.deepEqual(localStopMapCoordinateAtPixel(rect,pixel.x,pixel.y),point);
  }
  // Pointer at the middle of known coverage must give the same geographic point at each zoom.
  const pixel={x:rect.left+rect.width*.25,y:rect.top+rect.height*.75};
  const known={lat:52.2874,lng:104.293625};
  assert.deepEqual(localStopMapCoordinateAtPixel(rect,pixel.x,pixel.y),known);
 }
});

test("pointer inversion follows actual fractional client-image layout, not the projected CSS input",()=>{
 const view={center:LOCAL_STOP_MAP_CENTER,zoom:15,width:390,height:240},projected=localStopMapRect(view);
 assert(projected);
 const actual={left:projected.left+80.125,top:projected.top+120.375,width:Math.floor(projected.width*64)/64,height:Math.floor(projected.height*64)/64};
 const image={isConnected:true,complete:true,naturalWidth:1920,naturalHeight:1160,getBoundingClientRect:()=>({...actual,x:actual.left,y:actual.top,right:actual.left+actual.width,bottom:actual.top+actual.height,toJSON:()=>actual})};
 const x=actual.left+actual.width*.42,y=actual.top+actual.height*.43;
 const {north,south,west,east}=R1_STATIC_VIEW,round=(v:number)=>Math.round(v*1e7)/1e7;
 assert.deepEqual(localStopMapCoordinateAtClientPoint(image,x,y),{lat:round(north-.43*(north-south)),lng:round(west+.42*(east-west))});
 assert.equal(localStopMapCoordinateAtClientPoint(image,actual.left-1,y),null);
 assert.equal(localStopMapCoordinateAtClientPoint({...image,isConnected:false},x,y),null);
 assert.equal(localStopMapCoordinateAtClientPoint({...image,complete:false},x,y),null);
 assert.equal(localStopMapCoordinateAtClientPoint({...image,naturalWidth:0},x,y),null);
 assert.equal(localStopMapCoordinateAtClientPoint({...image,getBoundingClientRect:()=>({...image.getBoundingClientRect(),width:0})},x,y),null);
 assert.equal(localStopMapCoordinateAtClientPoint(null,x,y),null);
});
test("local selection refuses out-of-extent, malformed and unready raster input",()=>{
 const rect={left:10,top:20,width:480,height:290};
 const {north,south,west,east}=R1_STATIC_VIEW;
 for(const point of [{lat:north+.0000001,lng:west},{lat:south-.0000001,lng:east},{lat:north,lng:west-.0000001},{lat:south,lng:east+.0000001},{lat:NaN,lng:west},{lat:north,lng:Infinity}]){
  assert(!isLocalStopMapCoordinate(point));assert.equal(localStopMapPoint(point,rect),null);
 }
 for(const [x,y] of [[9,20],[491,310],[10,19],[490,311],[NaN,20],[10,Infinity]]){
  assert(!localStopMapContains(rect,x,y));assert.equal(localStopMapCoordinateAtPixel(rect,x,y),null);
 }
 for(const bad of [{...rect,width:0},{...rect,height:-1},{...rect,left:NaN}]){
  assert.equal(localStopMapPoint(LOCAL_STOP_MAP_CENTER,bad),null);
  assert.equal(localStopMapCoordinateAtPixel(bad,10,20),null);
 }
 assert(!localStopMapImageReady(null));assert(!localStopMapImageReady({complete:false,naturalWidth:1920,naturalHeight:1160}));
 assert(!localStopMapImageReady({complete:true,naturalWidth:0,naturalHeight:0}));
 assert(!localStopMapImageReady({complete:true,naturalWidth:1920,naturalHeight:0}));
 assert(localStopMapImageReady({complete:true,naturalWidth:1920,naturalHeight:1160}));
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
 assert.match(editor,/localReady&&localRect&&event.currentTarget.contains\(localImageRef.current\)\?localStopMapCoordinateAtClientPoint\(localImageRef.current,event.clientX,event.clientY\):null/);
 assert.match(editor,/candidatePixel=candidate\?projectStop\(candidate\):null/);
 assert.match(editor,/id:row.id,\.\.\.projectStop\(row.coordinate\)/);
 assert.match(editor,/localStopMapPoint\(point,localRect\)\?\?viewportPoint\(point,viewport\)/);
 assert.match(editor,/ref=\{bindLocalImage\}/);
 assert.match(editor,/localImageRef.current=image;\s*setLocalLoaded\(localStopMapImageReady\(image\)\)/);
 assert.match(editor,/event.currentTarget===localImageRef.current\)setLocalLoaded\(localStopMapImageReady\(event.currentTarget\)\)/);
 assert.match(editor,/clientWidth!==viewport.width\|\|event.currentTarget.clientHeight!==viewport.height/);
 assert.match(editor,/https:\/\/www.openstreetmap.org\/copyright/);
 assert.match(crop,/routeCardCoverSource\(kind,routeSlug/);
 const source=readFileSync("lib/route-card-cover-source.ts","utf8");
 assert.match(source,/hasR1RouteCardFallback\(slug\)/);
 assert.match(crop,/data-route-auto-cover-preview/);
 assert.match(crop,/objectFit:'cover',objectPosition:'center'/);
 assert.match(pub,/mapPreview\?<><Image src=\{R1_STATIC_ASSET\}/);
 assert.match(css,/\.filledImage\{object-fit:cover\}/);
});

test("local workflow uses existing native form while advanced geometry remains optional and provider guarded",()=>{
 const editor=readFileSync("payload/components/RouteStopPicker.tsx","utf8");
 const panel=readFileSync("payload/components/RouteGeometryPanel.tsx","utf8");
 const routes=readFileSync("payload/collections/Routes.ts","utf8");
 const loader=readFileSync("lib/yandex-maps-loader.ts","utf8");
 assert.match(editor,/aria-label="Действия с остановками"[\s\S]*Добавить остановку[\s\S]*aria-label="Управление картой"/u);
 assert.match(editor,/Это не карта всего Иркутска/u);
 assert.match(editor,/вне сохранённой карты/u);
 assert.match(editor,/заполните поля широты и долготы ниже/u);
 assert.match(editor,/обычную кнопку сохранения маршрута/u);
 assert.match(editor,/<details[^>]*>\s*<summary>Дополнительная внешняя подложка \(Яндекс Карты\)<\/summary>/u);
 assert.match(editor,/onClick=\{\(\)=>tiles.enabled\?tiles.disable\(\):void tiles.activate\(\)\}/);
 assert.match(editor,/addFieldRow\(\{path,schemaPath:path/);
 assert.match(editor,/moveFieldRow\(\{path,moveFromIndex:from,moveToIndex:to\}\)/);
 assert.match(editor,/removeFieldRow\(\{path,rowIndex:row.index\}\)/);
 assert.match(editor,/routeGeometry.showRouteLine",false/);
 assert.match(editor,/onClick=\{confirm\}/);
 assert.doesNotMatch(editor,/\bfetch\(/); // No new writes or network from primary workflow.
 assert.match(routes,/label: "Дополнительно: линия маршрута на карте",\s*admin: \{ initCollapsed: true \}/u);
 assert.doesNotMatch(panel,/RouteGeometryMapEditor|loadYandexMaps/);
 assert.match(panel,/disabled=\{!canAct \|\| state\?\.routerConfigured!==true \|\| publishedPoints.length < 2\}/);
 assert.match(panel,/if \(state\?\.routerConfigured!==true\) return;/);
 assert.match(panel,/window.confirm\([\s\S]*?callAction\("build_pedestrian"/);
 assert.match(panel,/normalizeLineString\(JSON.parse\(geoJsonText\)\)/);
 assert.match(panel,/callAction\("save_manual", \{ geometry \}\)/);
 assert.match(panel,/callAction\("activate_manual"\)/);
 assert.match(loader,/window.location.pathname !== PILOT_MAP_PATH/);
});
