import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import "./register-css-module-stub.mjs";
Object.assign(globalThis,{React});
const {TravelerDirectoryFrame}=await import("@/components/traveler/traveler-directory-frame");
const source=(p:string)=>readFileSync(new URL(p,import.meta.url),"utf8");
test("traveler header has exactly one optional action before complete original description",()=>{
 const description="Авторский текст.\n\nВторая строка остаётся без изменений.";
 const action=createElement("a",{href:"#route-points"},"К карте и остановкам");
 const child=createElement("section",{"aria-labelledby":"route-points"},createElement("h2",{id:"route-points",tabIndex:-1},"Остановки"));
 const html=renderToStaticMarkup(<TravelerDirectoryFrame title="Маршрут" description={description} headerAction={action}>{child}</TravelerDirectoryFrame>);
 assert.equal((html.match(/href="#route-points"/g)||[]).length,1);
 assert(html.indexOf("Маршрут</h1>")<html.indexOf("К карте и остановкам"));
 assert(html.indexOf("К карте и остановкам")<html.indexOf(description));
 assert(html.indexOf(description)<html.indexOf('id="route-points"'));
 const ordinary=renderToStaticMarkup(<TravelerDirectoryFrame title="Место" description={description}>{child}</TravelerDirectoryFrame>);
 assert(!ordinary.includes('href="#route-points"'));
 assert(ordinary.includes(description));
});
test("site moves the existing single explorer action before full description and focuses real target",()=>{
 const s=source("../components/routes/route-detail-client.tsx");
 assert.equal((s.match(/href="#route-points"/g)||[]).length,1);
 assert(s.indexOf('href="#route-points"')<s.indexOf("{routePassportIntro(route)}"));
 assert(s.indexOf("{routePassportIntro(route)}")<s.indexOf('<dl className='));
 assert.match(s,/<section aria-labelledby="route-points"[^>]*>[\s\S]*?<h2 id="route-points" tabIndex=\{explorerPilot\?-1:undefined\} className="type-section-title mb-6 scroll-mt-24 w-fit max-w-full"/);
});
test("My route only exposes one jump for self-guided nonempty stops, with honest fallback label",()=>{
 const s=source("../app/(traveler)/my/routes/[slug]/page.tsx");
 assert.equal((s.match(/href="#route-points"/g)||[]).length,1);
 assert.match(s,/const hasExplorer=selfGuided&&hasRouteAtlasExplorer\(route\);/);
 assert.match(s,/const headerAction=selfGuided&&route\.points\.length>0\?<a href="#route-points"[^>]+>\{hasExplorer\?"К карте и остановкам":"К остановкам"\}<\/a>:undefined;/u);
 assert.match(s,/description=\{routePassportIntro\(route\)\} headerAction=\{headerAction\}/);
 assert.match(s,/route\.points\.length>0\?<section aria-labelledby="route-points"><h2 id="route-points" tabIndex=\{-1\} className="type-section-title mb-4 scroll-mt-24 w-fit max-w-full"/);
 assert.match(s,/hasExplorer\?<R1RouteExplorer route=\{route\} travelerMode/);
});

test("the one offline action follows the compact heading target in its labelled section, not above the jump",()=>{
 for(const file of ["../components/routes/route-detail-client.tsx","../app/(traveler)/my/routes/[slug]/page.tsx"]){
  const s=source(file);
  const section=s.indexOf('<section aria-labelledby="route-points"'); const target=s.indexOf('<h2 id="route-points"'); const sectionEnd=s.indexOf("</section>",target);
  const download=s.indexOf("<OfflineRouteDownload sheet={offlineSheet}/>");
  const explorer=s.indexOf("<R1RouteExplorer",target);
  assert(section>=0&&target>section&&download>target&&explorer>download&&sectionEnd>explorer); assert.equal((s.match(/id="route-points"/g)||[]).length,1); assert.doesNotMatch(s,/<section[^>]*tabIndex=[^>]*aria-labelledby="route-points"/);
  assert.equal((s.match(/<OfflineRouteDownload /g)||[]).length,1);
  assert.match(s,/offlineSheet\s*&&\s*<div className="mb-4"><OfflineRouteDownload sheet=\{offlineSheet\}\/>/u);
 }
});
