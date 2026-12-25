import test from "node:test";
import assert from "node:assert/strict";
import { normalizePlacement, placementDecision, updatePlacement, routeFirstPublication } from "@/lib/home-freshness/placement";
import { freshArticle, freshEvent, freshRoute, selectFreshness, type FreshSource } from "@/lib/home-freshness/policy";
import { FRESHNESS_MARKERS, PLACEMENT_TABLES } from "@/payload/migrations/20261225_140000_portal_freshness";
import { pressArchiveAnchor } from "@/lib/press-archive-anchor";
const now=new Date("2026-12-25T04:00:00Z"),past="2026-12-24T04:00:00Z",future="2026-12-26T04:00:00Z";
const article={id:1,status:"published",_status:"published",slug:"test-article-one",title:"История города",publishedAt:"2026-01-01"};
const event={id:2,status:"published",slug:"event-one",title:"Лекция",startDate:future,endDate:null};
const route={id:3,status:"published",slug:"route-one",title:"Маршрут"};
test("legacy defaults, first genuine route publication and no backfill on existing edits/republication",()=>{
 assert.equal(routeFirstPublication("published",null,"published",false,now),null);
 assert.equal(routeFirstPublication("archived",null,"published",false,now),null);
 assert.equal(routeFirstPublication("hidden",null,"published",false,now),null);
 assert.equal(routeFirstPublication("draft",null,"published",false,now),now.toISOString());
 assert.equal(routeFirstPublication(undefined,null,"published",true,now),now.toISOString());
 assert.equal(routeFirstPublication("draft",past,"published",false,now),past);
 assert.equal(routeFirstPublication(undefined,null,"draft",true,now),null);
 assert.equal(normalizePlacement(undefined).mode,"auto");
});
test("explicit placement edit requires current revision and authorized actor, audit cannot be spoofed",()=>{
 const old=normalizePlacement(undefined);
 const changed=updatePlacement(old,{mode:"pinned",pinOrder:1,pinUntil:future,revision:0,changedBy:999},12,now);
 assert.equal(changed.revision,1);assert.equal(changed.changedBy,12);assert.equal(changed.changedAt,now.toISOString());
 assert.throws(()=>updatePlacement(changed,{mode:"hidden",revision:0},12,now),/Обновите/);
 assert.throws(()=>updatePlacement(old,{mode:"hidden",revision:0},undefined,now),/редактору/);
 assert.deepEqual(updatePlacement(changed,{...changed,changedBy:999},12,now),changed);
 assert.throws(()=>updatePlacement(old,{mode:"pinned",pinOrder:3,pinUntil:future},12,now));
 assert.throws(()=>updatePlacement(old,{mode:"pinned",pinOrder:1,pinUntil:past},12,now));
 assert.throws(()=>updatePlacement(old,{announcementAt:"invalid"},12,now));
 const reset=updatePlacement(changed,{mode:"auto",revision:1},12,now);assert.equal(reset.pinOrder,null);assert.equal(reset.pinUntil,null);assert.equal(reset.revision,2);
});
test("pins never override public status, expiry, rights or date windows; hidden suppresses only placement",()=>{
 const pin={mode:"pinned" as const,pinOrder:1,pinUntil:future};
 assert.equal(freshArticle(article,now,pin),undefined); // old native date, no explicit announcement
 assert.equal(freshArticle({...article,status:"hidden"},now,{...pin,announcementAt:past}),undefined);
 assert.equal(freshArticle({...article},now,{...pin,announcementAt:future}),undefined);
 assert.equal(freshArticle({...article,publishedAt:future},now,{...pin,announcementAt:past}),undefined);
 const announced=freshArticle(article,now,{...pin,announcementAt:past})!;assert.equal(announced.dateKind,"announcement");assert.equal(announced.pinOrder,1);
 assert.equal(freshEvent({...event,startDate:past},now,pin),undefined);
 assert.equal(freshEvent(event,now,{mode:"hidden"}),undefined);
 assert.equal(freshEvent({...event,coverImage:{id:1,visibility:"private",url:"/media/no.webp"}},now,pin),undefined);
 assert.equal(placementDecision({...pin,pinUntil:past},now).pinOrder,undefined);
 assert.equal(freshRoute(route,undefined,now,undefined,past)?.dateKind,"published");
 assert.equal(freshRoute(route,undefined,now,{announcementAt:past})?.dateKind,"announcement");
});
test("deterministic max2 pins and public DTO excludes revision, actor, private placement settings",()=>{
 const pin={mode:"pinned" as const,pinOrder:1,pinUntil:future,revision:55,changedBy:999};
 const cards=Array.from({length:4},(_,i)=>freshEvent({...event,id:i+1,slug:"event-pin-"+i},now,pin)!);
 const sources:FreshSource[]=[{kind:"event",state:"ready",cards},{kind:"article",state:"ready",cards:[]},{kind:"route",state:"ready",cards:[]},{kind:"press",state:"ready",cards:[]}];
 const result=selectFreshness(sources);assert.equal(result.cards.filter(c=>c.important).length,2);assert.equal(result.cards.length,4);
 for(const needle of ["revision","changedBy","pinOrder","pinUntil","999"])assert(!JSON.stringify(result).includes(needle));
 assert.deepEqual(selectFreshness([{...sources[0],cards:[...cards].reverse()},...sources.slice(1)]),result);
});
test("press anchor exact safe canonical original, invalid query/private URL has no anchor",()=>{
 assert.equal(pressArchiveAnchor("https://news.example.com/report"),pressArchiveAnchor("https://news.example.com/report"));
 assert.notEqual(pressArchiveAnchor("https://news.example.com/report"),pressArchiveAnchor("https://news.example.com/report2"));
 assert.equal(pressArchiveAnchor("https://news.example.com/report?token=secret"),undefined);
});
test("one additive NF2 marker manifest covers all current/version columns and pin constraints",()=>{
 assert.equal(PLACEMENT_TABLES.length,7);assert.equal(FRESHNESS_MARKERS.columns.length,55);
 assert.equal(new Set(FRESHNESS_MARKERS.columns.map(c=>c.join("."))).size,55);
 assert.equal(FRESHNESS_MARKERS.enums.length,21);assert.equal(FRESHNESS_MARKERS.constraints.length,7);
 assert(FRESHNESS_MARKERS.columns.some(c=>c.join(".")==="routes.first_published_at"));
 assert(FRESHNESS_MARKERS.columns.some(c=>c.join(".")==="public_headings.home_freshness_heading"));
});