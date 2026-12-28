import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { layoutStopMarkers, STOP_MARKER_BADGE_SIZE, STOP_MARKER_HIT_SIZE, type StopMarkerPlacement } from "../lib/route-geometry/stop-marker-layout";
import { fitStopViewport, viewportPoint, type StopCoordinate } from "../lib/route-geometry/stop-picker";

const karlMarx: StopCoordinate[] = [
  {lat:52.2876492,lng:104.3048253},{lat:52.2879406,lng:104.3026216},
  {lat:52.2889011,lng:104.3019807},{lat:52.2909093,lng:104.295673},
  {lat:52.2906514,lng:104.2956791},{lat:52.2900654,lng:104.2941239},
  {lat:52.2896075,lng:104.29332},{lat:52.2890823,lng:104.2930669},
  {lat:52.2881594,lng:104.2917258},
];
const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
function assertSafe(placements:StopMarkerPlacement[],width:number,height:number){
  const labeled=placements.filter(p=>p.label!==null);
  for(const p of labeled){
    const l=p.label!;assert(l.x>=24&&l.x<=width-24&&l.y>=24&&l.y<=height-24);
    const d=distance(l,p.anchor);assert(d<=96.0001&&(d<=.0001||d>=22));
    for(const q of placements){if(q===p)continue;assert(distance(l,q.anchor)>=20,"label must not cover an unrelated geographic anchor");}
  }
  for(const [i,p] of labeled.entries()) for(const q of labeled.slice(i+1)){
    assert(Math.abs(p.label!.x-q.label!.x)>=48||Math.abs(p.label!.y-q.label!.y)>=48,
      "separate 44px hit areas with 4px gap");
  }
}

test("all nine real route labels fit at desktop and mobile editor viewport sizes without moving anchors",()=>{
  assert.equal(STOP_MARKER_HIT_SIZE,44);assert.equal(STOP_MARKER_BADGE_SIZE,28);
  for(const size of [{width:638,height:318},{width:322,height:238},{width:324,height:240}]){
    const fit=fitStopViewport(karlMarx,size.width,size.height);assert(fit);
    const viewport={...fit,...size};
    const anchors=karlMarx.map((p,i)=>({id:String(i+1),...viewportPoint(p,viewport)}));
    const input=structuredClone(anchors);
    const result=layoutStopMarkers(anchors,size.width,size.height);
    assert.deepEqual(anchors,input);
    assert.equal(result.length,9);assert.equal(result.filter(p=>p.label).length,9);
    assert.deepEqual(result.map(p=>({id:p.id,...p.anchor})),anchors);
    assertSafe(result,size.width,size.height);
    assert(result.some(p=>distance(p.anchor,p.label!)>=22),"close pins need clearly connected offsets");
    assert.deepEqual(layoutStopMarkers(anchors,size.width,size.height),result);
  }
});

test("distant anchors keep centered labels, edge anchors use a clear bounded leader",()=>{
  const anchors=[{id:"a",x:100,y:100},{id:"b",x:280,y:200},{id:"edge",x:1,y:20}];
  const result=layoutStopMarkers(anchors,400,280);
  assert.deepEqual(result[0].label,result[0].anchor);
  assert.deepEqual(result[1].label,result[1].anchor);
  assert(result[2].label);assert(distance(result[2].anchor,result[2].label!)>=22);
  assertSafe(result,400,280);
});

test("very dense points retain all true anchors, preserve list order, prioritize selected label and degrade without overlap",()=>{
  const anchors=Array.from({length:40},(_,i)=>({id:String(i),x:65,y:65}));
  const result=layoutStopMarkers(anchors,130,130,{selected:"39"});
  assert.deepEqual(result.map(p=>({id:p.id,...p.anchor})),anchors);
  assert(result.some(p=>p.label===null));assert(result.find(p=>p.id==="39")?.label);
  assertSafe(result,130,130);
  assert.deepEqual(layoutStopMarkers(anchors,130,130,{selected:"39"}),result);
});
test("logo obstacle, invalid/offscreen anchors and extremely narrow surface remain safe",()=>{
  const anchors=[{id:"edge",x:170,y:100},{id:"outside",x:210,y:100},{id:"bad",x:NaN,y:30}];
  const avoid={left:112,top:82,width:88,height:48};
  const result=layoutStopMarkers(anchors,200,130,{avoid:[avoid]});
  assert.equal(result.length,1);assert.deepEqual(result[0].anchor,{x:170,y:100});
  assert(result[0].label);
  const label=result[0].label!;
  assert(label.x+24<=avoid.left||label.x-24>=avoid.left+avoid.width||label.y+24<=avoid.top||label.y-24>=avoid.top+avoid.height);
  assertSafe(result,200,130);
  assert.deepEqual(layoutStopMarkers([{id:"tiny",x:20,y:20}],40,40),[{id:"tiny",anchor:{x:20,y:20},label:null}]);
  assert.deepEqual(layoutStopMarkers(anchors,0,130),[]);
});
test("admin labels, anchor overlays and pending coordinate click are separated from public card rendering",()=>{
  const editor=readFileSync("payload/components/RouteStopPicker.tsx","utf8");
  const css=readFileSync("payload/components/route-stop-picker.module.css","utf8");
  assert.match(editor,/data-stop-marker-anchor=\{id\}/);
  assert.match(editor,/data-stop-marker-leader=\{id\}/);
  assert.match(editor,/data-stop-marker-label=\{row.id\}/);
  assert.match(editor,/disabled=\{Boolean\(pending\)\}/);
  assert.match(editor,/const point=coordinateAtPixel\(x,y,viewport\)/);
  assert.match(css,/\.surface \.stopMarker:disabled\s*\{[^}]*pointer-events: none/);
  assert.match(css,/\.surface \.stopMarker:focus-visible/);
  assert.match(css,/\.stopBadge\s*\{[^}]*width: 28px; height: 28px/);
  assert.match(css,/\.surface \.stopMarker[^}]*width: 44px; height: 44px/);
  assert.doesNotMatch(readFileSync("components/visual/editorial-card.tsx","utf8"),/stop-marker-layout/);
});
