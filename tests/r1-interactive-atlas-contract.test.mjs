import {test} from "node:test";
import {bindR1MapWheel} from "../components/routes/r1-atlas-engine.js";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const text=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("atlas uses exact bounded licensed source reproducibly",()=>{
 const script=new URL("../scripts/generate-r1-atlas-data.mjs",import.meta.url);
 const result=execFileSync(process.execPath,[script.pathname.replace(/^\/(?=[A-Za-z]:)/,""),"--check"],{encoding:"utf8"});
 assert.match(result,/R1_ATLAS_EXACT_SOURCE_PASS/);
 const data=JSON.parse(text("lib/route-geometry/r1-atlas-data.json"));
 assert.equal(data.labels.length,106);
 assert.equal(data.W,960);assert.equal(data.H,580);
 assert.equal("points" in data,false);assert.equal("route" in data,false);
});
test("R1 page uses live coordinates; old scheme remains as fallback",()=>{
 const map=text("components/routes/route-map.tsx");
 assert.match(map,/detailRoute\?\.slug === "sekrety-karla-marksa-chast-1"\) return <R1InteractiveAtlas points=\{detailRoute.points\}/);
 const ui=text("components/routes/r1-interactive-atlas.tsx");
 assert.match(ui,/projectR1Point\(p\)/);
 assert.match(ui,/if\(!data\|\|failed\)return <LandmarkScheme/);
 assert.match(ui,/OpenStreetMap contributors/);assert.match(ui,/R1_STATIC_SOURCE/);
 assert.doesNotMatch(ui,/<iframe|dangerouslySetInnerHTML/);
});
test("scoped runtime has no unsolicited network, cleans up and supports camera controls",()=>{
 const engine=text("components/routes/r1-atlas-engine.js");
 assert.doesNotMatch(engine,/\bfetch\(|XMLHttpRequest|document\.getElementById|document\.querySelectorAll/);
 for(const token of ["animateTo","markerPositions","previousEdge","labelBucket","pointerdown","pointermove","pointercancel","wheel","keydown","ResizeObserver","controller.abort()","observer.disconnect()"])assert.ok(engine.includes(token),token);
});
test("wheel is consumed on map without focus even at zoom bounds, scoped and removed on cleanup",()=>{
 const map=new EventTarget(),outside=new EventTarget(),controller=new AbortController();
 let zoom=1,calls=0;
 bindR1MapWheel(map,controller.signal,e=>{calls++;zoom=Math.max(1,Math.min(6,zoom*Math.exp(-e.deltaY/330)))});
 const wheel=(deltaY)=>Object.assign(new Event("wheel",{cancelable:true,bubbles:true}),{deltaY,ctrlKey:false});
 const atMin=wheel(330);assert.equal(map.dispatchEvent(atMin),false);assert.equal(zoom,1);assert.equal(atMin.defaultPrevented,true);
 const hover=wheel(-330);assert.equal(map.dispatchEvent(hover),false);assert(zoom>1);
 for(let i=0;i<5;i++)assert.equal(map.dispatchEvent(wheel(-330)),false);assert.equal(zoom,6);
 const atMax=wheel(-330);assert.equal(map.dispatchEvent(atMax),false);assert.equal(zoom,6);
 const count=calls;const ordinary=wheel(330);assert.equal(outside.dispatchEvent(ordinary),true);assert.equal(ordinary.defaultPrevented,false);assert.equal(calls,count);
 controller.abort();const removed=wheel(330);assert.equal(map.dispatchEvent(removed),true);assert.equal(calls,count);
 const ui=text("components/routes/r1-interactive-atlas.tsx");
 assert.match(ui,/data-atlas-map data-lenis-prevent-wheel=""/);
 const engine=text("components/routes/r1-atlas-engine.js");
 assert.match(engine,/bindR1MapWheel\(map,signal,e=>setZoom/);
 assert.match(engine,/passive:false,signal/);
 assert.doesNotMatch(engine,/!e\.ctrlKey&&document\.activeElement!==map/);
});
