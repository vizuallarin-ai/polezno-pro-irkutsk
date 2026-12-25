import type { Where } from "payload";
import type { PassportMedia } from "@/lib/passport-media";
import type { FreshnessPlacement } from "./placement";
import { addCalendarDays, irkutskDay, irkutskMidnight } from "@/lib/events/calendar";
import { eventWindow, FRESHNESS_POLICY, freshArticle, freshEvent, freshPress, freshRoute, selectFreshness, type FreshCandidate, type FreshKind, type FreshSource, type FreshnessResult } from "./policy";

const PAGE_SIZE = 50, MAX_PAGES = 4;
type Page<T> = { docs: readonly T[]; hasNextPage: boolean; page?: number | null; };
/** Explicit failure/limit state; a failing page never yields an invented complete count. */
export async function collectFreshSource<T>(kind: FreshKind, fetchPage: (page: number, limit: number) => Promise<Page<T>>, project: (row: T) => FreshCandidate | undefined): Promise<FreshSource> {
  const cards: FreshCandidate[] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await fetchPage(page, PAGE_SIZE);
      if (!Array.isArray(result.docs) || result.docs.length > PAGE_SIZE || typeof result.hasNextPage !== "boolean" ||
        (result.page != null && result.page !== page)) {
        return { kind, state: cards.length ? "limited" : "unavailable", cards };
      }
      const projected = result.docs.flatMap(row => { const card = project(row); return card ? [card] : []; });
      cards.push(...projected);
      if (!result.hasNextPage) return { kind, state: "ready", cards };
    }
    return { kind, state: "limited", cards };
  } catch {
    return { kind, state: cards.length ? "limited" : "unavailable", cards };
  }
}
export function freshnessEventWhere(now: Date): Where {
  const { start, end } = eventWindow(now);
  return { and: [{ status: { equals: "published" } }, { startDate: { less_than: end } },
    { or: [{ startDate: { greater_than_equal: start } }, { endDate: { greater_than_equal: start } }] }] };
}
export function freshnessArticleWhere(now: Date): Where {
  // Date-only legacy values may be at city midnight; precise acceptance is in the projector.
  const since = irkutskMidnight(addCalendarDays(irkutskDay(now), -FRESHNESS_POLICY.editorialDays - 1));
  return { and: [{ status: { equals: "published" } }, { _status: { equals: "published" } },
    { publishedAt: { greater_than_equal: since } }, { publishedAt: { less_than_equal: now.toISOString() } }] };
}
const unavailable = (kind: FreshKind): FreshSource => ({ kind, state: "unavailable", cards: [] });
/** Source failures are independent; never claim all sources ready when one rejects. */
export async function resolveFreshnessSources(loaders: Record<FreshKind, () => Promise<FreshSource>>): Promise<FreshnessResult> {
  const kinds = ["event", "article", "press", "route"] as const;
  const each = await Promise.allSettled(kinds.map(kind => Promise.resolve().then(loaders[kind])));
  return selectFreshness(each.map((result, i) => result.status === "fulfilled" && result.value.kind === kinds[i] ? result.value : unavailable(kinds[i])));
}
export type NativeKind="events"|"articles"|"routes";
type Meta = { id:number; freshness?:FreshnessPlacement|null; firstPublishedAt?:string|null };
type PublicRow = { id:number };
export const publicWhere=(kind:NativeKind):Where => kind==="articles"?{and:[{status:{equals:"published"}},{_status:{equals:"published"}}]}:{status:{equals:"published"}};
export const idsWhere=(ids:number[]):Where=>({id:{in:ids}});
function publicationWindow(now:Date):Where {
  const since=irkutskMidnight(addCalendarDays(irkutskDay(now),-FRESHNESS_POLICY.editorialDays-1));
  return {and:[{"freshness.announcementAt":{greater_than_equal:since}},{"freshness.announcementAt":{less_than_equal:now.toISOString()}}]};
}
function routeWindow(now:Date):Where {
 const since=irkutskMidnight(addCalendarDays(irkutskDay(now),-FRESHNESS_POLICY.editorialDays-1));
 return {or:[{and:[{firstPublishedAt:{greater_than_equal:since}},{firstPublishedAt:{less_than_equal:now.toISOString()}}]},publicationWindow(now)]};
}
function articleWindow(now:Date):Where {
 return {or:[freshnessArticleWhere(now),publicationWindow(now)]};
}
/** Narrow placement metadata only AFTER anonymous native rows have been admitted.
 * Missing metadata (including retracted publication between reads) fails closed.
 */
export async function joinPlacement<T extends PublicRow>(kind:NativeKind, docs:readonly T[], payload:Awaited<ReturnType<typeof import("@/lib/payload").getPayloadClient>>) {
 const ids=docs.map(doc=>doc.id);
 if(!ids.length)return [];
 const meta=await payload.find({collection:kind,where:{and:[publicWhere(kind),idsWhere(ids)]},overrideAccess:true,draft:false,depth:0,
  limit:ids.length,select:kind==="routes"?{freshness:{mode:true,announcementAt:true,pinOrder:true,pinUntil:true},firstPublishedAt:true}:{freshness:{mode:true,announcementAt:true,pinOrder:true,pinUntil:true}}});
 const selected=new Map(meta.docs.map(doc=>[doc.id,doc as Meta]));
 return docs.flatMap(doc=>{const placement=selected.get(doc.id);return placement?[{doc,placement}]:[]});
}
/** Server only. No cache/demo/write. Privileged ID-only discovery for private date
 * criteria; then anonymous exact ID read/readiness, then narrowly selected metadata.
 * No privileged raw content returned, and no metadata from non-public IDs reaches cards.
 */
export async function getHomeFreshness(now: Date = new Date()): Promise<FreshnessResult> {
  if (!Number.isFinite(now.getTime()) || !process.env.DATABASE_URL) return selectFreshness([unavailable("event"), unavailable("article"), unavailable("press"),unavailable("route")]);
  const events = async (): Promise<FreshSource> => {
    const { getPayloadClient } = await import("@/lib/payload"); const payload = await getPayloadClient();
    return collectFreshSource("event",async(page,limit)=>{
      const result=await payload.find({collection:"events",where:freshnessEventWhere(now),page,limit,depth:1,
        overrideAccess:false,draft:false,sort:["startDate","id"],
        select:{status:true,title:true,subtitle:true,slug:true,category:true,startDate:true,endDate:true,venue:true,address:true,price:true,description:true,coverImage:true,seo:true,hasApplicationForm:true}});
      const docs=await joinPlacement("events",result.docs,payload);
      return {docs,hasNextPage:result.hasNextPage,page:result.page};
    },row=>freshEvent(row.doc,now,row.placement.freshness));
  };
  const articles = async (): Promise<FreshSource> => {
    const { getPayloadClient } = await import("@/lib/payload"); const payload = await getPayloadClient();
    return collectFreshSource("article",async(page,limit)=>{
      // Date criteria on staff-only field is evaluated only inside this narrow ID discovery.
      const candidates=await payload.find({collection:"articles",where:{and:[publicWhere("articles"),articleWindow(now)]},page,limit,depth:0,
        overrideAccess:true,draft:false,sort:["-freshness.announcementAt","-publishedAt","id"],select:{status:true}});
      const ids=candidates.docs.map(doc=>doc.id);
      const result=ids.length?await payload.find({collection:"articles",where:{and:[publicWhere("articles"),idsWhere(ids)]},limit:ids.length,depth:1,
        overrideAccess:false,draft:false,select:{status:true,_status:true,title:true,slug:true,excerpt:true,category:true,publishedAt:true,coverImage:true,coverUrl:true,seo:true}}):{docs:[]};
      const docs=await joinPlacement("articles",result.docs,payload);
      return {docs,hasNextPage:candidates.hasNextPage,page:candidates.page};
    },row=>freshArticle(row.doc,now,row.placement.freshness));
  };
  const routes=async():Promise<FreshSource>=>{
    const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
    return collectFreshSource("route",async(page,limit)=>{
      const candidates=await payload.find({collection:"routes",where:{and:[publicWhere("routes"),routeWindow(now)]},page,limit,depth:0,
        overrideAccess:true,draft:false,sort:["-freshness.announcementAt","-firstPublishedAt","id"],select:{status:true}});
      const ids=candidates.docs.map(doc=>doc.id);
      const result=ids.length?await payload.find({collection:"routes",where:{and:[publicWhere("routes"),idsWhere(ids)]},limit:ids.length,depth:2,
        overrideAccess:false,draft:false,select:{status:true,title:true,slug:true,description:true,cover:true,coverUrl:true,seo:true}}):{docs:[]};
      const docs=await joinPlacement("routes",result.docs,payload);
      return {docs,hasNextPage:candidates.hasNextPage,page:candidates.page};
    },row=>freshRoute(row.doc,undefined,now,row.placement.freshness,row.placement.firstPublishedAt??undefined));
  };
  const press=async():Promise<FreshSource>=>{
    const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
    // Same intentionally narrow staff-only public press source; no raw project content returned.
    const data=await payload.find({collection:"passport-pages",where:{and:[{key:{equals:"project"}},{status:{equals:"published"}}]},
      overrideAccess:true,draft:false,depth:1,limit:1,select:{status:true,key:true,mediaCoverageEnabled:true,mediaCoverage:{topic:true,outlet:true,title:true,description:true,publishedAt:true,type:true,url:true,status:true,image:true,sourceMark:true,sourceMarkFrame:true,freshness:{mode:true,announcementAt:true,pinOrder:true,pinUntil:true}}}});
    const project=data.docs[0];
    if(!project||project.mediaCoverageEnabled!==true)return {kind:"press",state:"ready",cards:[]};
    const rows=project.mediaCoverage??[],limit=PAGE_SIZE*MAX_PAGES;
    const cards=rows.slice(0,limit).flatMap(row=>{
      const card=freshPress(row as unknown as PassportMedia,now,row.freshness);return card?[card]:[];
    });
    return {kind:"press",state:rows.length>limit?"limited":"ready",cards};
  };
  return resolveFreshnessSources({event:events,article:articles,press,route:routes});
}