import test from "node:test";
import assert from "node:assert/strict";
import { freshArticle, freshEvent, freshPress, freshRoute, selectFreshness, eventWindow, editorialWindowStart, type FreshCard, type FreshSource } from "@/lib/home-freshness/policy";
import { collectFreshSource, freshnessArticleWhere, freshnessEventWhere, getHomeFreshness, resolveFreshnessSources } from "@/lib/home-freshness/server";
import type { PassportMedia } from "@/lib/passport-media";
const now = new Date("2026-12-25T04:00:00.000Z"); // 12:00 Irkutsk
const pub = "2026-12-23T04:00:00.000Z";
const image = { id: 7, filename: "approved.webp", url: "/media/approved.webp", visibility: "public", alt: "Approved", width: 800, height: 600, sourceReference: "PRIVATE-MARKER" };
const evt = (extra: object = {}) => ({ id: 1, title: "Event", slug: "event-example", status: "published", category: "culture", startDate: "2026-12-26T04:00:00.000Z", endDate: "2026-12-26T06:00:00.000Z", description: "Short", price: "1500", venue: "Centre", coverImage: image, ...extra });
const art = (extra: object = {}) => ({ id: 2, title: "Story", slug: "story-example", status: "published", _status: "published", publishedAt: pub, excerpt: "Summary", coverImage: image, ...extra });
const press = (extra: object = {}) => ({ outlet: "Press", title: "Report", description: "Summary", type: "article", status: "published", url: "https://news.example.com/story", publishedAt: "2026-12-20T16:00:00.000Z", image, sourceMark: image, ...extra }) as PassportMedia;
const route = { id: 3, title: "Walking route", slug: "walking-route", status: "published", description: "History", cover: image, updatedAt: pub, createdAt: pub };
test("rolling seven Irkutsk dates drop eighth day at midnight; archive and upcoming event unaffected",()=>{
 const clock=new Date("2026-12-26T04:00:00Z");
 const floor="2026-12-19T16:00:00.000Z",old="2026-12-19T15:59:59.999Z";
 assert.equal(editorialWindowStart(clock),floor);
 assert(freshArticle(art({publishedAt:floor}),clock));assert.equal(freshArticle(art({publishedAt:old}),clock),undefined);
 assert(freshArticle(art({publishedAt:old}),clock,undefined,true));
 assert(freshPress(press({publishedAt:"2026-12-20"}),clock));assert.equal(freshPress(press({publishedAt:"2026-12-19"}),clock),undefined);
 assert(freshPress(press({publishedAt:"2026-12-19"}),clock,undefined,true));
 assert(freshRoute(route,undefined,clock,undefined,floor));assert.equal(freshRoute(route,undefined,clock,undefined,old),undefined);
 assert(freshRoute(route,undefined,clock,undefined,old,true));
 assert(freshEvent(evt({startDate:"2027-01-04T11:30:00Z",endDate:null}),clock,{announcementAt:old}));
 assert.equal(editorialWindowStart(new Date("2026-12-26T16:00:00Z")),"2026-12-20T16:00:00.000Z");
 assert(JSON.stringify(freshnessArticleWhere(clock)).includes(floor));
});
test("event schedule, not isPast or edit timestamp; exact canonical URL and public projection", () => {
  const card = freshEvent(evt({ isPast: true }), now)!;
  assert(card); assert.equal(card.canonicalHref, "/events/event-example"); assert.equal(card.dateKind, "event");
  assert.equal(card.date, "2026-12-26T04:00:00.000Z"); assert.equal(card.price, "1500");
  assert.equal(card.media?.url, "/api/media/file/approved.webp");
  assert(!JSON.stringify(card).includes("PRIVATE-MARKER")); assert(!("coverImage" in card));
  assert.equal(freshEvent(evt({ startDate: "2026-12-25T00:00:00Z", endDate: "2026-12-25T04:00:00Z", isPast: false }), now), undefined);
  assert(freshEvent(evt({ startDate: "2026-12-25T00:00:00Z", endDate: "2026-12-25T04:00:01Z" }), now));
});
test("Irkutsk civil date-only and timed no-end boundary, future horizon", () => {
  assert(freshEvent(evt({ startDate: "2026-12-25", endDate: null }), now));
  assert.equal(freshEvent(evt({ startDate: "2026-12-24", endDate: null }), now), undefined);
  assert(freshEvent(evt({ startDate: now.toISOString(), endDate: null }), now));
  assert.equal(freshEvent(evt({ startDate: "2026-12-25T03:59:59Z", endDate: null }), now), undefined);
  assert.equal(freshEvent(evt({ startDate: eventWindow(now).end, endDate: null }), now), undefined);
  assert.equal(eventWindow(now).start, "2026-12-24T16:00:00.000Z");
});
test("event rejects wrong city, hidden/archived/cancelled/postponed, invalid date/slug and reverse end", () => {
  for (const extra of [{status:"hidden"},{status:"archived"},{status:"draft"},{cityScope:"moscow"},{cancelled:true},{eventStatus:"postponed"},
    {startDate:"2026-02-30"},{endDate:"wrong"},{endDate:"2026-12-01T00:00:00Z"},{slug:"../private"},{slug:"x?secret=1"}]) {
    assert.equal(freshEvent(evt(extra), now), undefined, JSON.stringify(extra));
  }
});
test("article native publication required; old/future/missing dates and dual-status denied; edit never bumps", () => {
  const card = freshArticle(art({ updatedAt: now.toISOString() }), now)!;
  assert.equal(card.date, pub); assert.equal(card.canonicalHref, "/explore/story-example");
  for(const extra of [{publishedAt:null,updatedAt:pub,createdAt:pub},{publishedAt:"2026-01-01"},{publishedAt:"2026-12-26"},
    {publishedAt:"2026-02-30"},{status:"draft"},{_status:"draft"},{_status:null},{cityScope:"unknown"}]) assert.equal(freshArticle(art(extra), now), undefined);
});
test("strict local media relation: private, pending, unresolved, unsafe external or alias paths denied", () => {
  for(const coverImage of [{...image,visibility:"private"},{...image,visibility:"pending"},7,{...image,url:"https://remote.example.com/image.webp"},
    {...image,url:"//remote.example.com/file"},{...image,url:"/media/%2e%2e/private.webp"},{...image,url:"/media/approved.webp?token=abc"},
    {...image,url:"/media/other.webp"}]) {
    assert.equal(freshArticle(art({coverImage}), now),undefined);
    assert.equal(freshEvent(evt({coverImage}), now),undefined);
  }
  assert.equal(freshArticle(art({seo:{image:{...image,visibility:"private"}}}),now),undefined);
  const without = freshArticle(art({coverImage:null,coverUrl:"https://private.example.com/hidden"}),now)!;
  assert(without);assert.equal(without.media,undefined);assert(!JSON.stringify(without).includes("hidden"));
});
test("route is deferred without independently verified announcement; no updatedAt/createdAt backfill", () => {
  assert.equal(freshRoute(route, undefined, now),undefined);
  assert.equal(freshRoute(route, "2026-01-01", now),undefined);
  const card = freshRoute(route,pub,now)!;
  assert(card);assert.equal(card.dateKind,"announcement");assert.equal(card.canonicalHref,"/map/walking-route");
  assert.equal(freshRoute({...route,status:"hidden"},pub,now),undefined);
});
test("press civil publication date and HTTPS source; private image/logo stripped, not attached to different outlet", () => {
  const card = freshPress(press(), now)!;
  assert.equal(card.date, "2026-12-21"); assert.equal(card.originalHref, "https://news.example.com/story");
  assert.match(card.canonicalHref,/^\/press#press-[a-f0-9]{24}$/);assert.equal(card.sourceName,"Press");
  assert(!JSON.stringify(card).includes("PRIVATE-MARKER"));
  const privateMark = freshPress(press({image:{...image,visibility:"private"}, sourceMark:{...image,visibility:"private"}}),now)!;
  assert(privateMark);assert.equal(privateMark.media,undefined);assert.equal(privateMark.sourceMark,undefined);
  for(const extra of [{status:"draft"},{publishedAt:null},{publishedAt:"2026-12-26"},{publishedAt:"2026-02-30"},{url:"http://news.example.com/story"},
    {url:"https://abc:secret@news.example.com/story"},{url:"https://127.0.0.1/story"},{url:"https://news.example.com/story?private=token"},{title:""}])
    assert.equal(freshPress(press(extra),now),undefined,JSON.stringify(extra));
});
const source = (kind: FreshSource["kind"], cards: FreshCard[], state: FreshSource["state"]="ready"):FreshSource=>({kind,cards,state});
test("deterministic editorial chronology, per-kind max3, max8, no duplicates; undated events survive",()=>{
  const events = Array.from({length:5},(_,i)=>freshEvent(evt({id:i+1,slug:"event-"+(i+1),startDate:"2026-12-"+(26+i)+"T04:00:00Z",endDate:null}),now)!);
  const articles = Array.from({length:5},(_,i)=>freshArticle(art({id:i+1,slug:"article-"+(i+1)}),now)!);
  const presses = Array.from({length:5},(_,i)=>freshPress(press({url:"https://news.example.com/story-"+i}),now)!);
  const run=(reversed:boolean)=>selectFreshness([source("event",reversed?[...events].reverse():[...events,events[0]]),source("article",reversed?[...articles].reverse():articles),
    source("press",reversed?[...presses].reverse():[...presses,presses[0]]),source("route",[],"deferred"),source("photo-day",[],"deferred")]);
  const a=run(false),b=run(true);assert.deepEqual(a,b);assert.equal(a.state,"ready");assert.equal(a.cards.length,8);
  assert.equal(a.cards[0].key,"article:1");assert.equal(a.cards[6].key,"event:1");assert(a.cards.filter(x=>x.kind==="event").length>=2);
  for(const kind of ["event","article","press"])assert(a.cards.filter(x=>x.kind===kind).length<=3);
  assert.equal(new Set(a.cards.map(x=>x.key)).size,8);
});
test("one kind can fill up to eight, incomplete source states not false empty; unavailable rows ignored",()=>{
  const cards = Array.from({length:10},(_,i)=>freshArticle(art({id:i+1,slug:"article-"+(i+1)}),now)!);
  const result=selectFreshness([source("article",cards,"limited"),source("event",[freshEvent(evt(),now)!],"unavailable"),
    source("press",[]),source("route",[],"deferred"),source("photo-day",[],"deferred")]);
  assert.equal(result.state,"partial");assert.equal(result.cards.length,8);assert(result.cards.every(x=>x.kind==="article"));
  assert.equal(selectFreshness([source("article",[],"unavailable"),source("event",[],"unavailable"),source("press",[],"unavailable"),source("route",[],"deferred"),source("photo-day",[],"deferred")]).state,"unavailable");
  assert.equal(selectFreshness([source("article",[]),source("event",[]),source("press",[]),source("route",[],"deferred"),source("photo-day",[],"deferred")]).state,"ready");
});
test("bounded page adapter finds later valid row, distinguishes source failure/limit, no duplicate fetching",async()=>{
  const calls:number[]=[];
  const result=await collectFreshSource("article",async(page,limit)=>{calls.push(page);assert.equal(limit,50);
    return {page,hasNextPage:page<2,docs:page===1?[art({publishedAt:null})]:[art()]};},r=>freshArticle(r,now));
  assert.deepEqual(calls,[1,2]);assert.equal(result.state,"ready");assert.equal(result.cards.length,1);
  const partial=await collectFreshSource("article",async page=>{if(page>1)throw Error("unavailable");return {page,hasNextPage:true,docs:[art()]};},r=>freshArticle(r,now));
  assert.equal(partial.state,"limited");assert.equal(partial.cards.length,1);
  const limited=await collectFreshSource("article",async page=>({page,hasNextPage:true,docs:[art({id:page})]}),r=>freshArticle(r,now));
  assert.equal(limited.state,"limited");assert.equal(limited.cards.length,4);
  const failed=await collectFreshSource("article",async()=>{throw Error("offline");},r=>freshArticle(r,now));
  assert.equal(failed.state,"unavailable");assert.deepEqual(failed.cards,[]);
});
test("server where gates status and schedule/publication, no stale isPast or updatedAt",()=>{
 const e=JSON.stringify(freshnessEventWhere(now)),a=JSON.stringify(freshnessArticleWhere(now));
 assert(e.includes("published")&&e.includes("startDate")&&e.includes("endDate"));assert(!e.includes("isPast"));
 assert(a.includes("publishedAt")&&a.includes("_status")&&!a.includes("updatedAt"));
});
test("actual source orchestration preserves verified peers when one source rejects, and reports no database unavailable",async()=>{
 const r=await resolveFreshnessSources({event:async()=>{throw Error("event source unavailable");},
   article:async()=>source("article",[freshArticle(art(),now)!]),
   press:async()=>source("press",[freshPress(press(),now)!]),route:async()=>source("route",[]),"photo-day":async()=>source("photo-day",[])});
 assert.equal(r.state,"partial");assert.deepEqual(r.sources,{event:"unavailable",article:"ready",press:"ready",route:"ready","photo-day":"ready"});
 assert.deepEqual(r.cards.map(c=>c.kind).sort(),["article","press"]);
 const wrong=await resolveFreshnessSources({event:async()=>source("article",[freshArticle(art(),now)!]),article:async()=>source("article",[]),press:async()=>source("press",[]),route:async()=>source("route",[]),"photo-day":async()=>source("photo-day",[])});
 assert.equal(wrong.sources.event,"unavailable");assert.deepEqual(wrong.cards,[]);
 // Invalid clock must never attempt I/O, even when another environment is configured.
 const noDb=await getHomeFreshness(new Date(NaN));assert.equal(noDb.state,"unavailable");assert.deepEqual(noDb.cards,[]);
});
test("integrated native event subtitle only, no hidden full programme or invented registration",()=>{
 const card=freshEvent(evt({subtitle:"Отдельный формат",fullDescription:"PRIVATE-PROGRAMME",showFullDescription:false,hasApplicationForm:true}),now)!;
 assert.equal(card.subtitle,"Отдельный формат");assert(!JSON.stringify(card).includes("PRIVATE-PROGRAMME"));
 assert.equal(card.canonicalHref,"/events/event-example");
});
test("integrated source mark frame follows exact public media identity, invalid/mismatched frame falls back",()=>{
 const frame={v:1,mediaId:7,fit:"cover",x:35,y:65,zoom:1.5};
 const card=freshPress(press({sourceMarkFrame:frame}),now)!;
 assert.equal(card.sourceMark?.id,7);assert.deepEqual(card.sourceMarkFrame,frame);
 assert.equal(freshPress(press({sourceMarkFrame:{...frame,mediaId:999}}),now)?.sourceMarkFrame,undefined);
 const privateMark=freshPress(press({sourceMark:{...image,visibility:"private"},sourceMarkFrame:frame}),now)!;
 assert.equal(privateMark.sourceMark,undefined);assert.equal(privateMark.sourceMarkFrame,undefined);
 assert.equal(freshPress(press({publishedAt:"2026-12-21T25:00:00Z"}),now),undefined);
});
test("home chronology never uses future event start as publication; explicit announcement and pins retain their meaning",()=>{
 const events=[freshEvent(evt(),now)!,freshEvent(evt({id:2,slug:"announced-event"}),now,{announcementAt:"2026-12-24T04:00:00Z"})!];
 const results=selectFreshness([source("event",events),source("article",[freshArticle(art(),now)!]),source("press",[freshPress(press(),now)!]),source("route",[],"deferred"),source("photo-day",[],"deferred")]);
 assert.deepEqual(results.cards.map(c=>c.key),[events[1].key,"article:2",freshPress(press(),now)!.key,events[0].key]);
 assert.equal(events[0].announcementAt,undefined);
 assert.equal(events[1].announcementAt,"2026-12-24T04:00:00.000Z");
 assert.equal(events[1].dateKind,"event");assert.equal(events[1].date,evt().startDate);
 assert.equal(freshEvent(evt(),now,{announcementAt:pub},true)?.announcementAt,undefined);
});
test("preserve at least one upcoming event when dated editorial would fill all slots",()=>{
 const articles=Array.from({length:3},(_,i)=>freshArticle(art({id:i+1,slug:"story-"+i}),now)!);
 const presses=Array.from({length:3},(_,i)=>freshPress(press({url:"https://news.example.com/story-"+i}),now)!);
 const routes=Array.from({length:3},(_,i)=>freshRoute({...route,id:i+1,slug:"route-"+i},undefined,now,undefined,pub)!);
 const event=freshEvent(evt(),now)!;
 assert(routes.every(Boolean));
 const result=selectFreshness([source("event",[event]),source("article",articles),source("press",presses),source("route",routes)]);
 assert.equal(result.cards.length,8);assert.equal(result.cards.at(-1)?.key,event.key);
 assert(result.cards.filter(c=>c.kind==="event").length===1);
});

test("home route uses only a matching public cover presentation",()=>{
 const cardPresentation={v:1,mediaId:image.id,desktop:{fit:"cover",x:20,y:80,zoom:1.75},mobile:{fit:"contain"}};
 const item=freshRoute({...route,cardPresentation},pub,now)!;
 assert.deepEqual(item.media?.presentation,cardPresentation);assert.equal(item.media?.id,image.id);
 assert.equal(freshRoute({...route,cardPresentation:{...cardPresentation,mediaId:99}},pub,now)?.media?.presentation,undefined);
 assert.equal(freshRoute({...route,cover:{...image,visibility:"private"},cardPresentation},pub,now),undefined);
 assert.equal(freshArticle(art({cardPresentation}),now)?.media?.presentation,undefined);
});