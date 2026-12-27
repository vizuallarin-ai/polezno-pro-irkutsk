import {test} from "node:test";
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