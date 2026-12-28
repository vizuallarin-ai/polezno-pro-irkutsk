import test from "node:test";
import assert from "node:assert/strict";
import { freshArticle, freshRoute, freshPress, freshEvent, selectFreshness, eventWindow, editorialWindowStart, type FreshSource } from "@/lib/home-freshness/policy";
import { effectiveEditorialClock } from "@/lib/home-freshness/editorial-clock";
import { parseUpdatesFilter, pageMergedUpdates, projectUpdate, type UpdateCandidate } from "@/lib/home-freshness/feed-policy";
import { collectUpdatesStream } from "@/lib/home-freshness/updates-server";
import { routeFirstPublication } from "@/lib/home-freshness/placement";
import type { PassportMedia } from "@/lib/passport-media";

const now = new Date("2026-12-26T04:00:00Z");
const before = new Date("2026-12-26T15:59:59.999Z"), after = new Date("2026-12-26T16:00:00Z");
const floor = "2026-12-19T16:00:00.000Z", pub = "2026-12-24T04:00:00Z", earlier = "2026-12-23T04:00:00Z", later = "2026-12-25T04:00:00Z";
const article = (extra = {}) => ({ id: 8, title:"Статья", slug:"article-eight", status:"published", _status:"published", publishedAt:pub, ...extra });
const route = { id: 6, title:"Маршрут", slug:"route-six", status:"published" };
const event = { id: 7, title:"Событие", slug:"event-seven", status:"published", startDate:"2027-01-02T04:00:00Z", endDate:null };
const press = { outlet:"СМИ", title:"Публикация", description:"Описание", type:"article", status:"published", url:"https://news.example.com/story", publishedAt:"2026-12-24" } as PassportMedia;
const all = parseUpdatesFilter();
const placement = (announcementAt:string) => ({announcementAt});
const asArchive = (card:NonNullable<ReturnType<typeof freshArticle>>, publication:UpdateCandidate["publication"], announcementAt:string):UpdateCandidate => ({
  card, publicReady:true, publication, placement:placement(announcementAt),
});

test("shared editorial date chooses a strictly later announcement only, independent of home or archive", () => {
  for (const [announcementAt, kind, date] of [[earlier,"published",pub],[pub,"published",pub],[later,"announcement",new Date(later).toISOString()],["2026-12-28T04:00:00Z","published",pub]]) {
    const home = freshArticle(article(),now,placement(announcementAt))!;
    const nativeArchive = freshArticle(article(),now,placement(announcementAt),true)!;
    const archive = projectUpdate(asArchive(nativeArchive,{value:pub,precision:"instant"},announcementAt),all,now)!;
    assert.equal(home.dateKind,kind); assert.equal(home.date,date);
    assert.equal(nativeArchive.dateKind,kind); assert.equal(archive.item.dateKind,kind);
    assert.equal(archive.item.date,home.date);
    const routeCard = freshRoute(route,undefined,now,placement(announcementAt),pub)!;
    assert.equal(routeCard.dateKind,kind); assert.equal(routeCard.date,date);
  }
  assert.equal(freshPress(press,now,placement(earlier))?.dateKind,"published");
  // Original date has civil precision: same calendar day doesn't prove an announcement came later.
  assert.equal(freshPress(press,now,placement("2026-12-24T04:00:00Z"))?.dateKind,"published");
  const pressLater = freshPress(press,now,placement(later))!;
  const pressArchive = projectUpdate({card:pressLater,publicReady:true,publication:{value:press.publishedAt!,precision:"civil"},placement:placement(later)},all,now)!;
  assert.equal(pressLater.dateKind,"announcement"); assert.equal(pressArchive.item.date,pressLater.date);
});
test("local midnight excludes eighth-day material and stale event announcement while retaining real event schedule", () => {
  assert.equal(editorialWindowStart(before),floor);
  assert.equal(editorialWindowStart(after),"2026-12-20T16:00:00.000Z");
  assert(freshArticle(article({publishedAt:floor}),before));
  assert.equal(freshArticle(article({publishedAt:floor}),after),undefined);
  assert(freshArticle(article({publishedAt:floor}),after,undefined,true));
  assert.equal(freshEvent(event,before,placement(floor))?.announcementAt,floor);
  const old = freshEvent(event,after,placement(floor))!;
  assert.equal(old.announcementAt,undefined); assert.equal(old.dateKind,"event"); assert.equal(old.date,event.startDate);
  assert.equal(freshEvent(event,after,placement("2026-12-27T04:00:00Z"))?.announcementAt,undefined);
  assert.equal(freshEvent({...event,startDate:eventWindow(now).end},now),undefined);
  assert(freshEvent({...event,startDate:eventWindow(now).end},now,undefined,true));
  const historical = projectUpdate({card:old,publicReady:true,schedule:{start:event.startDate},placement:placement(floor)},all,after)!;
  assert.equal(historical.item.dateKind,"announcement"); assert.equal(historical.item.date,floor);
});
test("invalid native date cannot be rescued by announcement, edits and pins never invent source clock or bypass eligibility", () => {
  const pin = {mode:"pinned" as const,pinOrder:1,pinUntil:"2027-01-10T00:00:00Z"};
  for (const date of ["bad","2027-01-02T00:00:00Z"]) {
    assert.equal(freshArticle(article({publishedAt:date}),now,{...pin,announcementAt:later}),undefined);
    assert.equal(freshRoute(route,undefined,now,{...pin,announcementAt:later},date),undefined);
    assert.equal(effectiveEditorialClock({value:date,precision:"instant"},later,now,true),undefined);
  }
  assert.equal(freshArticle(article({publishedAt:null,createdAt:later,updatedAt:later}),now,pin),undefined);
  assert.equal(freshRoute({...route,createdAt:later,updatedAt:later},undefined,now,pin),undefined);
  assert.equal(freshArticle(article({publishedAt:"2025-01-01"}),now,pin),undefined);
  assert.equal(freshArticle(article({status:"draft"}),now,{...pin,announcementAt:later}),undefined);
  assert.equal(freshArticle(article({_status:"draft"}),now,{...pin,announcementAt:later}),undefined);
  assert.equal(freshEvent({...event,startDate:earlier},now,pin),undefined);
  assert.equal(freshEvent({...event,coverImage:{visibility:"private",url:"/media/private.png"}},now,pin),undefined);
  assert.equal(routeFirstPublication("hidden",pub,"published",false,now),pub);
  assert.equal(routeFirstPublication("published",pub,"published",false,now),pub);
  assert.equal(routeFirstPublication("archived",null,"published",false,now),null);
  assert.equal(freshArticle(article({updatedAt:later}),now)?.date,pub);
});
test("duplicate source ID and canonical destination retain one latest real card without schedule being ranked as news", () => {
  const cards = [
    freshArticle(article(),now,placement(earlier))!,
    freshArticle(article(),now,placement(later))!,
    freshArticle(article({id:9}),now)!,
  ];
  const pending = freshEvent(event,now,placement("2026-01-01"))!;
  const sources:FreshSource[] = [{kind:"article",state:"ready",cards},{kind:"event",state:"ready",cards:[pending]}];
  const result = selectFreshness(sources);
  assert.equal(result.cards.length,2);
  assert.equal(result.cards[0].dateKind,"announcement");
  assert.equal(result.cards[0].key,"article:8");
  assert.equal(result.cards[1].key,"event:7");
  assert.equal(result.cards[1].announcementAt,undefined);
  assert.deepEqual(selectFreshness([{...sources[0],cards:[...cards].reverse()},sources[1]]),result);
});
test("raw publication/announcement streams emit same native tuple only once; equal timestamp cursor and partial source are stable", async () => {
  const rows = [8,10].map(id => {
    const card = freshArticle(article({id,slug:"article-"+id}),now,placement(earlier),true)!;
    return asArchive(card,{value:pub,precision:"instant"},earlier);
  });
  const candidates = new Map(rows.map(row=>[Number(row.card.key.slice(8)),row]));
  const publication = await collectUpdatesStream({kind:"articles",clock:"publishedAt"},all,now,3,async()=>({rows:[{id:8,publishedAt:pub},{id:10,publishedAt:pub}],hasMore:false,candidates}));
  const announcement = await collectUpdatesStream({kind:"articles",clock:"freshness.announcementAt"},all,now,3,async()=>({rows:[{id:8,freshness:placement(earlier)},{id:10,freshness:placement(earlier)}],hasMore:false,candidates}));
  assert.equal(publication.state,"ready"); assert.equal(publication.candidates.length,2);
  assert.equal(announcement.state,"ready"); assert.equal(announcement.candidates.length,0);
  const first = pageMergedUpdates(publication.candidates,all,now,{limit:1,completeness:"partial"});
  assert.equal(first.items[0].key,"article:8"); assert.equal(first.completeness,"partial");
  assert.equal(pageMergedUpdates(publication.candidates,all,now,{cursor:first.nextCursor,limit:1}).items[0].key,"article:10");
  const partial = await collectUpdatesStream({kind:"articles",clock:"publishedAt"},all,now,2,async(after)=>{
    if(after)throw Error("offline");
    return {rows:[{id:8,publishedAt:pub}],hasMore:true,candidates};
  });
  assert.equal(partial.state,"limited"); assert.equal(partial.candidates.length,1);
});
