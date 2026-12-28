import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { layoutStopMarkers, STOP_MARKER_BADGE_SIZE, STOP_MARKER_HIT_SIZE, type StopMarkerPlacement, type StopMarkerPoint, type StopMarkerAnchor } from "../lib/route-geometry/stop-marker-layout";
import { fitStopViewport, viewportPoint, type StopCoordinate } from "../lib/route-geometry/stop-picker";

const karlMarx: StopCoordinate[] = [
  {lat:52.2876492,lng:104.3048253},{lat:52.2879406,lng:104.3026216},
  {lat:52.2889011,lng:104.3019807},{lat:52.2909093,lng:104.295673},
  {lat:52.2906514,lng:104.2956791},{lat:52.2900654,lng:104.2941239},
  {lat:52.2896075,lng:104.29332},{lat:52.2890823,lng:104.2930669},
  {lat:52.2881594,lng:104.2917258},
];
const distance=(a:StopMarkerPoint,b:StopMarkerPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
// Independent geometric oracle used to test the rendered-label contract.
function segmentDistance(p:StopMarkerPoint,a:StopMarkerPoint,b:StopMarkerPoint){
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  if(len<1e-8)return distance(p,a);
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len));
  return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function conflictingLeaders(a:StopMarkerPoint,b:StopMarkerPoint,c:StopMarkerPoint,d:StopMarkerPoint){
  if(distance(a,b)<.0001||distance(c,d)<.0001)return false;
  const cross=(p:StopMarkerPoint,q:StopMarkerPoint,r:StopMarkerPoint)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const values=[cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)];
  if(values[0]*values[1]<0&&values[2]*values[3]<0)return true;
  if(!values.every(v=>Math.abs(v)<.0001))return false;
  const axis=Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?"x":"y";
  return Math.min(Math.max(a[axis],b[axis]),Math.max(c[axis],d[axis]))>
    Math.max(Math.min(a[axis],b[axis]),Math.min(c[axis],d[axis]))+.0001;
}
function assertSafe(placements:StopMarkerPlacement[],width:number,height:number){
  const labeled=placements.filter(p=>p.label!==null);
  for(const p of labeled){
    const l=p.label!;assert(l.x>=24&&l.x<=width-24&&l.y>=24&&l.y<=height-24);
    const d=distance(l,p.anchor);assert(d<=96.0001&&(d<=.0001||d>=22));
    for(const q of placements){
      if(q===p)continue;
      assert(distance(l,q.anchor)>=20,"label must not cover an unrelated geographic anchor");
      const separation=distance(p.anchor,q.anchor);
      if(d>.0001&&separation>.0001){
        assert(segmentDistance(q.anchor,p.anchor,l)>=Math.min(6,separation)-.00011,
          "leader approaches/passes through another geographic anchor");
      }
    }
  }
  for(const [i,p] of labeled.entries()) for(const q of labeled.slice(i+1)){
    assert(Math.abs(p.label!.x-q.label!.x)>=48||Math.abs(p.label!.y-q.label!.y)>=48,
      "separate 44px hit areas with 4px gap");
    assert(!conflictingLeaders(p.anchor,p.label!,q.anchor,q.label!),"crossing or collinear overlapping leaders are ambiguous");
  }
}

test("all nine real route labels fit at desktop/mobile initial view for every selection without moving anchors",()=>{
  assert.equal(STOP_MARKER_HIT_SIZE,44);assert.equal(STOP_MARKER_BADGE_SIZE,28);
  for(const size of [{width:638,height:318},{width:322,height:238},{width:324,height:240}]){
    const fit=fitStopViewport(karlMarx,size.width,size.height);assert(fit);
    const viewport={...fit,...size};
    const anchors=karlMarx.map((p,i)=>({id:String(i+1),...viewportPoint(p,viewport)}));
    const input=structuredClone(anchors);
    const normal=layoutStopMarkers(anchors,size.width,size.height);
    for(const selected of [null,...anchors.map(a=>a.id)]){
      const result=layoutStopMarkers(anchors,size.width,size.height,{selected});
      assert.deepEqual(anchors,input);
      assert.equal(result.length,9);assert.equal(result.filter(p=>p.label).length,9);
      assert.deepEqual(result.map(p=>({id:p.id,...p.anchor})),anchors);
      assertSafe(result,size.width,size.height);
      assert(result.some(p=>distance(p.anchor,p.label!)>=22),"close pins need clearly connected offsets");
      assert.deepEqual(result,normal,"a valid label layout must not scatter when the selected stop changes");
    }
  }
});
test("every distinct real selected stop stays labeled when the map actually recenters, with honest fallback for other crowded labels",()=>{
  for(const size of [{width:638,height:318},{width:322,height:238},{width:324,height:240}]){
    const fit=fitStopViewport(karlMarx,size.width,size.height);assert(fit);
    for(const [index,center] of karlMarx.entries()){
      const anchors:StopMarkerAnchor[]=karlMarx.map((p,i):StopMarkerAnchor=>({id:String(i+1),...viewportPoint(p,{center,zoom:fit.zoom,...size})}));
      const visible:StopMarkerAnchor[]=anchors.filter(a=>a.x>=0&&a.x<=size.width&&a.y>=0&&a.y<=size.height);
      const selected=String(index+1);
      const result=layoutStopMarkers(anchors,size.width,size.height,{selected});
      assert.deepEqual(result.map(p=>({id:p.id,...p.anchor})),visible);
      assert(result.find(p=>p.id===selected)?.label,"selected stop must keep a usable label");
      assertSafe(result,size.width,size.height);
    }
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
test("close and collinear anchors force distinct leaders, coincident anchors may only share the exact start",()=>{
  const anchors=[{id:"a",x:70,y:80},{id:"b",x:75,y:80},{id:"c",x:90,y:80},{id:"d",x:85,y:92},{id:"coincident",x:70,y:80}];
  for(const selected of anchors.map(a=>a.id)){
    const result=layoutStopMarkers(anchors,280,240,{selected});
    assertSafe(result,280,240);assert(result.find(p=>p.id===selected)?.label);
    assert(result.find(p=>p.id==="a")?.coincident);assert(result.find(p=>p.id==="coincident")?.coincident);
    assert(result.find(p=>p.id==="b")?.nearby);assert(!result.find(p=>p.id==="b")?.coincident);
    assert(result.filter(p=>p.label).length>=4,"ambiguity rules should not unnecessarily discard feasible labels");
  }
});
test("very dense points retain all true anchors, preserve list order, prioritize selected label and degrade without overlap",()=>{
  const anchors=Array.from({length:40},(_,i)=>({id:String(i),x:65,y:65}));
  const result=layoutStopMarkers(anchors,130,130,{selected:"39"});
  assert.deepEqual(result.map(p=>({id:p.id,...p.anchor})),anchors);
  assert(result.some(p=>p.label===null));assert(result.find(p=>p.id==="39")?.label);
  assert(result.every(p=>p.coincident&&!p.nearby));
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
  assert.deepEqual(layoutStopMarkers([{id:"tiny",x:20,y:20}],40,40),[{id:"tiny",anchor:{x:20,y:20},label:null,coincident:false,nearby:false}]);
  assert.deepEqual(layoutStopMarkers(anchors,0,130),[]);
});
test("admin labels, anchor overlays and pending coordinate click are separated from public card rendering",()=>{
  const editor=readFileSync("payload/components/RouteStopPicker.tsx","utf8");
  const css=readFileSync("payload/components/route-stop-picker.module.css","utf8");
  assert.match(editor,/data-stop-marker-anchor=\{id\}/);
  assert.match(editor,/data-stop-marker-leader=\{id\}/);
  assert.match(editor,/data-stop-marker-label=\{row.id\}/);
  assert.match(editor,/disabled=\{Boolean\(pending\)\}/);
  assert.match(editor,/const point=tiles.ready\?coordinateAtPixel\(x,y,viewport\)\s*:localReady&&localRect&&event.currentTarget.contains\(localImageRef.current\)\?localStopMapCoordinateAtClientPoint\(localImageRef.current,event.clientX,event.clientY\):null/);
  assert.match(editor,/candidatePixel=candidate\?projectStop\(candidate\):null/);
  assert.match(editor,/id:row.id,\.\.\.projectStop\(row.coordinate\)/);
  assert.match(editor,/sharedAnchor&&/);
  assert.match(editor,/markerById.get\(chosen.id\)\?\.label===null/);
  assert.match(css,/\.surface \.stopMarker:disabled\s*\{[^}]*pointer-events: none/);
  assert.match(css,/\.surface \.stopMarker:focus-visible/);
  assert.match(css,/\.stopBadge\s*\{[^}]*width: 28px; height: 28px/);
  assert.match(css,/\.surface \.stopMarker[^}]*width: 44px; height: 44px/);
  assert.doesNotMatch(readFileSync("components/visual/editorial-card.tsx","utf8"),/stop-marker-layout/);
});
