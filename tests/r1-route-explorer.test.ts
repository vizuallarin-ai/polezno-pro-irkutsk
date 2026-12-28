import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {Route,RoutePoint} from "../lib/data/routes";
import {R1RouteExplorer} from "../components/routes/r1-route-explorer";
import {R1RouteHandoff} from "../components/routes/r1-route-handoff";
import {landmarkMapHref} from "../lib/route-geometry/landmark-scheme";
import {r1BuildHandoff} from "../lib/route-geometry/r1-handoff";
import {r1PassagePlacement,SELF_GUIDED_PASSAGE_TITLE,SELF_GUIDED_PASSAGE_TEXT} from "../lib/route-geometry/r1-passage";
import {ManagedHeadingsProvider} from "../components/cms/managed-text";

const point=(i:number):RoutePoint=>({id:String(i),order:i,title:"Stop "+i,
  coordinates:{lat:52.286+i/10000,lng:104.290+i/10000},
  description:"Авторский  текст "+i+".\n\nНичего не менять. ",descriptionVerbatim:true,
  time:"12:00",whatToNotice:"Деталь "+i,editorialNote:"Примечание "+i,
  editorialNoteSource:"https://example.invalid/note/"+i});
const points=Array.from({length:9},(_,i)=>point(i+1));
const route=(rows:RoutePoint[]):Route=>({id:"synthetic",slug:"sekrety-karla-marksa-chast-1",
 title:"Test route",description:"",fullDescription:"",format:"walking",mapCategory:"history" as Route["mapCategory"],
 type:"free",duration:120,distance:0,pointsCount:rows.length,difficulty:"easy",tags:[],filters:[],
 routeLine:[],points:rows});
const src=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("one native details per stop, original order and body bytes, metadata and source, native map link outside summary",()=>{
 const html=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route([...points].reverse())}));
 const rows=[...html.matchAll(/<details[^>]*id="point-([^"]+)"[^>]*>([\s\S]*?)<\/details>/gu)];
 assert.equal(rows.length,9);assert.deepEqual(rows.map(row=>row[1]),points.map(p=>p.id));
 assert.equal((html.match(/data-route-author-body=""/gu)||[]).length,9);
 assert.equal((html.match(/data-route-stop-description="true"/gu)||[]).length,9);
 assert.equal(rows.filter(row=>/\sopen=""/u.test(row[0].split(">")[0])).length,1);
 for(const [i,row] of rows.entries()){
   const p=points[i],summary=row[2].match(/<summary[^>]*>[\s\S]*?<\/summary>/u)?.[0]??"";
   assert(!/<a|<button|<input/u.test(summary),summary);
   assert(summary.includes(p.title));assert(summary.includes(p.time!));
   const author=row[2].match(/<p[^>]*data-route-author-body=""[^>]*>([\s\S]*?)<\/p>/u);
   assert(author);assert.equal(author[1],p.description);assert.match(author[0],/whitespace-pre-wrap/u);
   assert(row[2].includes(p.whatToNotice));assert(row[2].includes(p.editorialNote!));
   assert(row[2].includes(p.editorialNoteSource!));assert(row[2].includes(landmarkMapHref(p)!.replaceAll("&","&amp;")));
 }
 assert.equal((html.match(/data-route-stop-map="true"/gu)||[]).length,9);
 assert.match(html,/data-enhanced="false"/u);
 assert.doesNotMatch(html,/Подробнее об остановке/u);
});
test("malformed coordinates retain native text and suppress the invalid navigation link and composer",()=>{
 const malformed={...point(2),coordinates:undefined as unknown as RoutePoint["coordinates"]};
 const html=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route([point(1),malformed])}));
 assert.equal((html.match(/data-route-author-body=""/gu)||[]).length,2);
 assert.equal((html.match(/data-route-stop-map="true"/gu)||[]).length,1);
 assert.doesNotMatch(html,/data-r1-handoff|data-marker-id/u);
 assert.equal(landmarkMapHref(malformed),null);
 assert.match(renderToStaticMarkup(createElement(R1RouteExplorer,{route:route([])})),/Остановки маршрута пока не опубликованы/u);
});
test("embedded composer retains full controlled handoff but has no second opener",()=>{
 const html=renderToStaticMarkup(createElement(R1RouteHandoff,{points,embeddedOpen:true}));
 assert.doesNotMatch(html,/<button[^>]*>Составить маршрут<\/button>/u);
 assert.equal((html.match(/type="checkbox"/gu)||[]).length,9);
 const links=r1BuildHandoff(points)!;
 assert(html.includes(links.yandex.replaceAll("&","&amp;")));assert(html.includes(links.gis));
 assert.match(renderToStaticMarkup(createElement(R1RouteHandoff,{points,embeddedOpen:false})),/data-r1-handoff="true" hidden=""/u);
});
test("normal selection only scrolls its desktop content; explicit hash path is isolated",()=>{
 const code=src("components/routes/r1-route-explorer.tsx"),css=src("components/routes/r1-route-explorer.module.css");
 assert.match(code,/window.addEventListener\("hashchange",sync\)/u);
 assert.doesNotMatch(code,/window\.scrollTo\(|window\.location\.hash\s*=/u);
 assert.match(code,/list.scrollTop\+=row.getBoundingClientRect/u);
 assert.match(code,/const desktop=matchMedia\(desktopQuery\)\.matches/u);
 assert.match(code,/if\(!desktop\)return;/u);
 assert.match(code,/if\(fragment\)\{[\s\S]*?scrollIntoView/u);
 assert.match(code,/onPointSelect=\{handleMap\}/u);
 assert.match(code,/embeddedOpen=\{composing\}/u);
 assert.match(css,/grid-template-columns:minmax\(0,1\.65fr\) minmax\(0,1fr\)/u);
 assert.match(css,/overflow-y:auto/u);
 assert.match(css,/@media\(max-width:840px\)[\s\S]*?overflow:visible/u);
 assert.match(css,/\.card\[data-enhanced=true\] \.stop:not\(\[open\]\)\{display:none\}/u);
});

test("eligible routes get one primary explorer anchor and grouped share while other routes retain legacy controls",()=>{
 const detail=src("components/routes/route-detail-client.tsx");
 assert.match(detail,/const explorerPilot=hasRouteAtlasExplorer\(route\)/u);
 assert.match(detail,/explorerPilot&&<div[^>]*>\s*<a href="#route-points"/u);
 assert.match(detail,/extraAction=\{<ShareButton kind="route"/u);
 assert.match(detail,/explorerPilot\?<R1RouteExplorer route=\{route\} selfGuidedPassage=\{/u);
 assert.match(detail,/!explorerPilot&&route.isSelfGuided !== false/u);
 assert.match(detail,/onClick=\{scrollToPoints\}/u);
 assert.doesNotMatch(detail,/<R1RouteHandoff/u);
});


test("self-guided guidance is moved only when the route has an actual unique-stop explorer",()=>{
 const pilot={...route(points),isSelfGuided:true,isGuidedAvailable:false,isCorporateAvailable:false};
 assert.deepEqual(r1PassagePlacement(pilot),{integrated:true,showIntegratedHeading:true,showSeparateSection:false});
 for(const other of [{isGuidedAvailable:true},{isCorporateAvailable:true},{isGuidedAvailable:undefined},{isGuidedAvailable:true,isCorporateAvailable:true}]){
   assert.deepEqual(r1PassagePlacement({...pilot,...other}),{integrated:true,showIntegratedHeading:false,showSeparateSection:true});
 }
 assert.deepEqual(r1PassagePlacement({...pilot,slug:"other",atlasSourceComplete:true}),{integrated:true,showIntegratedHeading:true,showSeparateSection:false});
 assert.deepEqual(r1PassagePlacement({...pilot,slug:"other"}),{integrated:false,showIntegratedHeading:false,showSeparateSection:true});
 for(const legacy of [{...pilot,slug:"other",pointsCount:10},{...pilot,points:[]},{...pilot,points:[points[0],points[0]]},{...pilot,isSelfGuided:false}]){
   assert.deepEqual(r1PassagePlacement(legacy),{integrated:false,showIntegratedHeading:false,showSeparateSection:true});
 }
 const detail=src("components/routes/route-detail-client.tsx");
 assert.match(detail,/passagePlacement\.showSeparateSection && <section[^>]*data-route-passage-section/u);
 assert.match(detail,/variant\.available && !\(omitSelfGuided && variant\.key === "self-guided"\)/u);
 assert.match(detail,/href: guidedHref/u);
 assert.match(detail,/href: programHref\(route, "corporate"\)/u);
 assert.match(detail,/omitSelfGuided=\{passagePlacement\.integrated\}/u);
 assert.match(detail,/title: SELF_GUIDED_PASSAGE_TITLE/u);
 assert.match(detail,/\? SELF_GUIDED_PASSAGE_TEXT/u);
});

test("in-map guidance retains exact text and a single managed heading, no standalone CTA or author changes",()=>{
 const pilot=route(points);
 const html=renderToStaticMarkup(createElement(ManagedHeadingsProvider,{values:{walks_routedetailcli_02:"Custom passage heading"}},createElement(R1RouteExplorer,{route:pilot,selfGuidedPassage:"heading"})));
 assert.equal((html.match(/data-r1-self-guided-passage="true"/gu)||[]).length,1);
 assert.equal((html.match(/data-content-key="walks_routedetailcli_02"/gu)||[]).length,1);
 assert(html.includes("Custom passage heading"));
 assert(html.includes(SELF_GUIDED_PASSAGE_TITLE));
 assert(html.includes(SELF_GUIDED_PASSAGE_TEXT));
 assert.equal((html.match(/data-route-author-body=""/gu)||[]).length,9);
 assert.equal((html.match(/data-route-stop-map="true"/gu)||[]).length,9);
 assert(html.indexOf("data-r1-self-guided-passage")<html.indexOf("data-r1-explorer-panel"));
 const compact=renderToStaticMarkup(createElement(R1RouteExplorer,{route:pilot,selfGuidedPassage:"compact"}));
 assert(compact.includes(SELF_GUIDED_PASSAGE_TEXT));
 assert.doesNotMatch(compact,/data-content-key="walks_routedetailcli_02"/u);
 const fallback=renderToStaticMarkup(createElement(R1RouteExplorer,{route:route([points[0],points[0]]),selfGuidedPassage:"heading"}));
 assert.doesNotMatch(fallback,/data-r1-self-guided-passage/u);
});

test("desktop reader height follows available viewport rather than map aspect; mobile remains in natural flow",()=>{
 const css=src("components/routes/r1-route-explorer.module.css");
 assert.match(css,/height:clamp\(460px,calc\(100dvh - 156px\),844px\)/u);
 assert.match(css,/@media\(min-width:841px\) and \(max-width:1100px\)[\s\S]*?height:clamp\(460px,calc\(100dvh - 156px\),720px\)/u);
 assert.match(css,/@media\(max-width:840px\)[\s\S]*?\.card\[data-enhanced=true\] \.panel\{height:auto\}[\s\S]*?\.panelContent\{overflow:visible/u);
});
