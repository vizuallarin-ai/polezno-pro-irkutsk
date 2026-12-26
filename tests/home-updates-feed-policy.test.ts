import test from "node:test";
import assert from "node:assert/strict";
import {parseUpdatesFilter,updatesHref,updateTopics,projectUpdate,pageMergedUpdates,decodeUpdatesCursor,type UpdateCandidate} from "@/lib/home-freshness/feed-policy";
import {freshEvent,freshPress} from "@/lib/home-freshness/policy";
import {pressArchiveAnchor} from "@/lib/press-archive-anchor";
const now=new Date("2026-12-25T04:00:00Z");
const pub=(value:string,precision:"instant"|"civil"="instant")=>({value,precision});
const article=(n:number,date="2026-12-23T04:00:00Z",extra:Partial<UpdateCandidate>={}):UpdateCandidate=>({
 card:{key:"article:"+n,kind:"article",scope:"irkutsk-baikal",title:"История города "+n,canonicalHref:"/explore/article-"+n},
 publicReady:true,publication:pub(date),taxonomy:{category:"history"},...extra});
const event=(n:number,start="2026-12-26T04:00:00Z",extra:Partial<UpdateCandidate>={}):UpdateCandidate=>({
 card:{key:"event:"+n,kind:"event",scope:"irkutsk-baikal",title:"Лекция",canonicalHref:"/events/event-"+n},
 publicReady:true,schedule:{start},taxonomy:{category:"culture"},...extra});
const route=(n:number,extra:Partial<UpdateCandidate>={}):UpdateCandidate=>({
 card:{key:"route:"+n,kind:"route",scope:"irkutsk-baikal",title:"Прогулка",canonicalHref:"/map/route-"+n},publicReady:true,...extra});
const pressUrl="https://news.example.com/story";
const press=(extra:Partial<UpdateCandidate>={}):UpdateCandidate=>({card:{key:"press:one",kind:"press",scope:"irkutsk-baikal",title:"СМИ о проекте",
 canonicalHref:"/press#"+pressArchiveAnchor(pressUrl),originalHref:pressUrl,sourceName:"Источник"},publicReady:true,
 publication:pub("2026-12-20T16:00:00Z","civil"),taxonomy:{topic:"passport"},...extra});
const all=parseUpdatesFilter();
test("canonical filter deeplinks, explicit upcoming vs announced, reject unknown/popularity",()=>{
 assert.deepEqual(parseUpdatesFilter({type:"bogus",view:"popularity",topic:"unknown"}),{type:"all",view:"editorial",topic:"all"});
 assert.equal(updatesHref(all),"/updates");
 const events=parseUpdatesFilter({type:"events"});assert.equal(events.view,"upcoming");assert.equal(updatesHref(events),"/updates?type=events");
 const announced=parseUpdatesFilter({type:"events",view:"announced",topic:"culture"});
 assert.equal(announced.view,"editorial");assert.equal(updatesHref(announced),"/updates?type=events&view=announced&topic=culture");
 assert.equal(parseUpdatesFilter({type:"press",view:"upcoming"}).view,"editorial");
});
test("archive newest verified editorial dates across types, not home seven-day window or future schedules",()=>{
 const entries=[article(1,"2025-01-01T00:00:00Z"),article(2),event(3),route(4,{publication:pub("2026-12-24T04:00:00Z")}),press()];
 const p=pageMergedUpdates(entries,all,now);
 assert.deepEqual(p.items.map(x=>x.key),["route:4","article:2","press:one","article:1"]);
 assert.equal(p.items[2].date,"2026-12-21");assert.equal(p.items[2].editorial?.precision,"civil");
 assert(!p.items.some(x=>x.kind==="event"));
});
test("upcoming events actual nearest start, editorial announcements separately, no duplicate or fake new",()=>{
 const undated=event(1,"2026-12-27T04:00:00Z");
 const announced=event(2,"2026-12-26T04:00:00Z",{placement:{announcementAt:"2026-12-24T04:00:00Z"}});
 const far=event(3,"2027-05-01T04:00:00Z");
 const rows=[undated,announced,far,announced];
 const upcoming=pageMergedUpdates(rows,parseUpdatesFilter({type:"events"}),now);
 assert.deepEqual(upcoming.items.map(x=>x.key),["event:2","event:1","event:3"]);
 assert.equal(upcoming.items[0].dateKind,"event");
 const editorial=pageMergedUpdates(rows,parseUpdatesFilter({type:"events",view:"announced"}),now);
 assert.deepEqual(editorial.items.map(x=>x.key),["event:2"]);assert.equal(editorial.items[0].dateKind,"announcement");
 assert.equal(editorial.items[0].schedule?.start,"2026-12-26T04:00:00Z");
});
test("expired/reversed/unknown events, future or invalid publication and rights/hidden denied even pinned",()=>{
 const pin={mode:"pinned" as const,pinOrder:1,pinUntil:"2027-01-01T00:00:00Z",announcementAt:"2026-12-24T04:00:00Z"};
 for(const x of [
  event(1,"2026-12-24T00:00:00Z",{placement:pin}),
  event(2,"2026-12-26T00:00:00Z",{schedule:{start:"2026-12-26T00:00:00Z",end:"2026-12-25T00:00:00Z"},placement:pin}),
  article(3,"2026-12-26T00:00:00Z",{placement:pin}),
  article(4,"not-a-date",{placement:pin}),
  article(5,undefined,{publicReady:false,placement:pin}),
  article(6,undefined,{placement:{mode:"hidden"}}),
  press({publication:undefined,placement:pin})
 ])assert.equal(projectUpdate(x,all,now),undefined);
 assert(projectUpdate(event(7,"2026-12-25"),parseUpdatesFilter({type:"events"}),now));
 assert.equal(projectUpdate(event(8,"2026-12-24"),parseUpdatesFilter({type:"events"}),now),undefined);
});
test("announcements facet derived latest significant action, no extra rows, pin badge not chronological reorder",()=>{
 const pin={mode:"pinned" as const,pinOrder:1,pinUntil:"2027-01-01T00:00:00Z"};
 const old=article(1,"2026-10-01T00:00:00Z",{placement:pin});
 const newest=article(2,"2026-12-24T10:00:00+08:00");
 const announcement=route(3,{placement:{...pin,announcementAt:"2026-12-24T04:00:00Z"}});
 const future=route(4,{placement:{announcementAt:"2026-12-26T00:00:00Z"}});
 const outdatedAnnouncement=article(5,"2026-12-23T00:00:00Z",{placement:{announcementAt:"2026-12-20T00:00:00Z"}});
 const list=pageMergedUpdates([old,newest,announcement,future,outdatedAnnouncement],all,now);
 assert.deepEqual(list.items.map(x=>x.key),["route:3","article:2","article:5","article:1"]);
 assert.equal(list.items[3].important,true);assert.equal(list.items[1].important,undefined);
 const only=pageMergedUpdates([old,newest,announcement,future,outdatedAnnouncement],parseUpdatesFilter({type:"announcements"}),now);
 assert.deepEqual(only.items.map(x=>x.key),["route:3"]);
 assert(!JSON.stringify(list).includes("pinUntil"));assert(!JSON.stringify(list).includes("pinOrder"));
});
test("topic mapping only explicit native taxonomy, separate press trust and exact canonical anchor",()=>{
 assert.deepEqual(updateTopics("article",{category:"baikal"}),["baikal"]);
 assert.deepEqual(updateTopics("route",{format:"baikal",category:"wooden"}),["baikal","history"]);
 assert.deepEqual(updateTopics("press",{topic:"passport"}),["passport"]);
 assert.deepEqual(updateTopics("article",{category:"unknown",topic:"passport"}),[]);
 const rows=[article(1),press(),route(2,{publication:pub("2026-12-24T00:00:00Z"),taxonomy:{format:"baikal"}})];
 assert.deepEqual(pageMergedUpdates(rows,parseUpdatesFilter({topic:"baikal"}),now).items.map(x=>x.key),["route:2"]);
 assert.deepEqual(pageMergedUpdates(rows,parseUpdatesFilter({type:"press"}),now).items.map(x=>x.key),["press:one"]);
 const wrong=press();wrong.card.canonicalHref="/press#wrong";assert.equal(projectUpdate(wrong,all,now),undefined);
 const bad=article(9);bad.card.canonicalHref="/explore/../admin";assert.equal(projectUpdate(bad,all,now),undefined);
});
test("stable newest cursor paging with equal timestamps, no skip/dup, cursor bound to filters",()=>{
 const rows=Array.from({length:7},(_,i)=>article(i+1,"2026-12-23T04:00:00Z"));
 const first=pageMergedUpdates([...rows,rows[0]],all,now,{limit:3});assert.deepEqual(first.items.map(x=>x.key),["article:1","article:2","article:3"]);
 assert(first.nextCursor);assert(decodeUpdatesCursor(first.nextCursor,all));
 const next=pageMergedUpdates([...rows].reverse(),all,now,{limit:3,cursor:first.nextCursor});
 assert.deepEqual(next.items.map(x=>x.key),["article:4","article:5","article:6"]);
 const last=pageMergedUpdates(rows,all,now,{limit:3,cursor:next.nextCursor});assert.deepEqual(last.items.map(x=>x.key),["article:7"]);assert.equal(last.nextCursor,undefined);
 const invalid=pageMergedUpdates(rows,parseUpdatesFilter({type:"press"}),now,{cursor:first.nextCursor});
 assert.equal(invalid.invalidCursor,true);assert.deepEqual(invalid.items,[]);
 assert.equal(pageMergedUpdates(rows,all,now,{cursor:"not-json"}).invalidCursor,true);
});
test("upcoming cursor sorted ascending, partial/unavailable not false empty or popularity count",()=>{
 const rows=[event(1,"2026-12-26T04:00:00Z"),event(2,"2026-12-27T04:00:00Z"),event(3,"2026-12-28T04:00:00Z")];
 const filter=parseUpdatesFilter({type:"events"});
 const first=pageMergedUpdates(rows,filter,now,{limit:1,completeness:"partial"});assert.equal(first.completeness,"partial");assert.equal(first.items[0].key,"event:1");
 const second=pageMergedUpdates(rows,filter,now,{limit:1,cursor:first.nextCursor,completeness:"partial"});assert.equal(second.items[0].key,"event:2");
 const down=pageMergedUpdates(rows,filter,now,{completeness:"unavailable"});assert.equal(down.completeness,"unavailable");assert.deepEqual(down.items,[]);
 const empty=pageMergedUpdates([],filter,now,{completeness:"complete"});assert.equal(empty.completeness,"complete");assert.deepEqual(empty.items,[]);
 assert(!("totalCount" in first));assert(!("popularity" in first));
});
test("public projection whitelists fields, strips raw provenance and unsafe media even if adapter passes extra fields",()=>{
 const raw=article(1);Object.assign(raw.card,{sourceReference:"PRIVATE-MARKER",privateAudit:"PRIVATE-AUDIT",
  originalHref:"https://secret.example.com/private",media:{url:"/media/approved.webp",alt:"Approved",sourceReference:"PRIVATE-MEDIA"}});
 const result=pageMergedUpdates([raw],all,now);
 assert.equal(result.items[0].media?.url,"/api/media/file/approved.webp");
 assert.equal(result.items[0].originalHref,undefined);
 assert(!JSON.stringify(result).includes("PRIVATE"));
 const unsafe=article(2);Object.assign(unsafe.card,{media:{url:"https://remote.example.com/secret",alt:"Unsafe"}});
 assert.equal(pageMergedUpdates([unsafe],all,now).items[0].media,undefined);
});
test("integrated archive keeps only validated public circle frame associated with exact source mark",()=>{
 const source=press(),frame={v:1 as const,mediaId:5,fit:"contain" as const,x:50,y:50,zoom:1};
 Object.assign(source.card,{sourceMark:{id:5,url:"/media/logo.png",alt:"Logo",width:100,height:50},sourceMarkFrame:frame});
 const good=pageMergedUpdates([source],all,now).items[0];
 assert.equal(good.sourceMark?.id,5);assert.deepEqual(good.sourceMarkFrame,frame);
 Object.assign(source.card,{sourceMarkFrame:{...frame,mediaId:6}});
 assert.equal(pageMergedUpdates([source],all,now).items[0].sourceMarkFrame,undefined);
 Object.assign(source.card,{sourceMark:{id:5,url:"https://private.example.com/logo.png",alt:"Logo"},sourceMarkFrame:frame});
 const denied=pageMergedUpdates([source],all,now).items[0];
 assert.equal(denied.sourceMark,undefined);assert.equal(denied.sourceMarkFrame,undefined);
});

test("archive preserves verified native event/press summary and public location without internal data",()=>{
 const description="Содержательное описание настоящего городского материала, дата и место подтверждены редакцией. ".repeat(12);
 const nativeEvent=freshEvent({id:82,slug:"actual-meet",title:"Встреча",subtitle:"Цикл",status:"published",startDate:"2027-01-04T02:00:00Z",description:"Введение.\n\nЧто делаем: "+description,venue:"Музей",address:"Улица 5",price:"750 ₽"},now,undefined,true);
 assert(nativeEvent);assert((nativeEvent.summary?.length??0)>260);
 const eventCandidate={card:{...nativeEvent,privateAddress:"SECRET-INTERNAL",privateAudit:"SECRET-AUDIT",sourceReference:"SECRET-MARKER"},publicReady:true,schedule:{start:nativeEvent.date}};
 const eventArchive=projectUpdate(eventCandidate,parseUpdatesFilter({type:"events"}),now)?.item;
 assert(eventArchive);assert.equal(eventArchive.summary,nativeEvent.summary);assert.equal(eventArchive.venue,nativeEvent.venue);assert.equal(eventArchive.address,nativeEvent.address);assert.equal(eventArchive.price,nativeEvent.price);
 assert(!JSON.stringify(eventArchive).includes("SECRET-"));
 const nativePress=freshPress({outlet:"Редакция",title:"Публикация",description,publishedAt:"2026-12-24",url:pressUrl,type:"article",status:"published",topic:"passport"} as Parameters<typeof freshPress>[0],now,undefined,true);
 assert(nativePress);assert((nativePress.summary?.length??0)>260);
 const pressCandidateCard={...nativePress,address:"SECRET-OTHER-KIND",venue:"SECRET-OTHER-VENUE",privateAudit:"SECRET-AUDIT"};
 const pressArchive=projectUpdate({card:pressCandidateCard,publicReady:true,publication:pub("2026-12-24","civil")},all,now)?.item;
 assert(pressArchive);assert.equal(pressArchive.summary,nativePress.summary);assert.equal(pressArchive.address,undefined);assert.equal(pressArchive.venue,undefined);assert(!JSON.stringify(pressArchive).includes("SECRET-"));
 const long="A".repeat(500);
 for(const [candidate,filter,limit] of [[event(1,undefined,{card:{...eventCandidate.card,summary:long}}),parseUpdatesFilter({type:"events"}),320],[press({card:{...nativePress,summary:long}}),all,360],[article(1,undefined,{card:{...article(1).card,summary:long,address:"SECRET"}}),all,260],[route(2,{card:{...route(2).card,summary:long},publication:pub("2026-12-24T00:00:00Z")}),all,260]] as const){
  const item=projectUpdate(candidate,filter,now)?.item;assert(item);assert.equal(item.summary,"A".repeat(limit)+"…");
 }
});

test("archive preserves only the matching route cover presentation",()=>{
 const presentation={v:1 as const,mediaId:7,desktop:{fit:"cover" as const,x:20,y:80,zoom:1.75}};
 const media={id:7,url:"/media/approved.webp",alt:"Public",presentation};
 const r=route(42,{publication:pub("2026-12-24T04:00:00Z")});
 const item=projectUpdate({...r,card:{...r.card,media}},all,now)?.item;
 assert.deepEqual(item?.media?.presentation,presentation);assert.equal(item?.media?.id,7);
 assert.equal(projectUpdate({...r,card:{...r.card,media:{...media,id:8}}},all,now)?.item.media?.presentation,undefined);
 const s=article(43);assert.equal(projectUpdate({...s,card:{...s.card,media}},all,now)?.item.media?.presentation,undefined);
});