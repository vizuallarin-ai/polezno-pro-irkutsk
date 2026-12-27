import type {Where} from "payload";
import {pressCivilDay,type PassportMedia} from "@/lib/passport-media";
import {irkutskDay,irkutskMidnight,parseEventInstant} from "@/lib/events/calendar";
import {freshArticle,freshEvent,freshPress,freshRoute,type FreshKind} from "./policy";
import type {FreshnessPlacement} from "./placement";
import {idsWhere,joinPlacement,publicWhere,type NativeKind} from "./server";
import {getPhotoDayUpdates} from "./photo-day-server";
import {decodeUpdatesCursor,pageMergedUpdates,projectUpdate,UPDATES_PAGE_SIZE,type UpdateCandidate,type UpdateCursor,type UpdatePage,type UpdatesFilter} from "./feed-policy";

const RAW_LIMIT=40,MAX_CHUNKS=4,PRESS_LIMIT=500;
const KINDS={events:"event",articles:"article",routes:"route"} as const;
type ClockField="publishedAt"|"firstPublishedAt"|"freshness.announcementAt"|"startDate";
type Stream={kind:NativeKind;clock:ClockField};
type Boundary={time:number;key:string};
type LocalBoundary={time:number;id:number};
type Discovery={id:number;publishedAt?:string|null;firstPublishedAt?:string|null;startDate?:string|null;freshness?:{announcementAt?:string|null}|null};
type Meta={id:number;freshness?:FreshnessPlacement|null;firstPublishedAt?:string|null};
type Row=Record<string,unknown>;
type Chunk={rows:readonly Discovery[];hasMore:boolean;candidates:ReadonlyMap<number,UpdateCandidate>};
type StreamResult={state:"ready"|"limited"|"unavailable";candidates:UpdateCandidate[]};
type PayloadClient=Awaited<ReturnType<typeof import("@/lib/payload").getPayloadClient>>;
const noSource=():StreamResult=>({state:"unavailable",candidates:[]});
const isStart=(stream:Stream)=>stream.clock==="startDate";
const expectedKind=(stream:Stream)=>isStart(stream)?"event":stream.clock==="freshness.announcementAt"?"announcement":"published";
const key=(stream:Stream,id:number)=>KINDS[stream.kind]+":"+id;
const and=(...conditions:(Where|undefined)[]):Where=>({and:conditions.filter((condition):condition is Where=>Boolean(condition))});
const dateValue=(doc:Discovery,clock:ClockField)=>clock==="freshness.announcementAt"?doc.freshness?.announcementAt:doc[clock];
/** Native numeric ID ascending ties match public cursor's kind+numeric-id comparator.
 * No offset paging; a valid boundary contains only an admitted public tuple.
 */
export function updatesKeysetWhere(clock:ClockField,kind:FreshKind,upcoming:boolean,boundary?:Boundary):Where|undefined{
 if(!boundary)return;
 const at=new Date(boundary.time).toISOString();
 const strictly:Where={[clock]:upcoming?{greater_than:at}:{less_than:at}};
 const boundaryKind=boundary.key.slice(0,boundary.key.indexOf(":"));
 if(kind<boundaryKind)return strictly;
 if(kind>boundaryKind)return {or:[strictly,{[clock]:{equals:at}}]};
 const id=Number(boundary.key.slice(boundary.key.indexOf(":")+1));
 if(!Number.isSafeInteger(id)||id<=0)return strictly;
 return {or:[strictly,{and:[{[clock]:{equals:at}},{id:{greater_than:id}}]}]};
}
function scheduleWhere(now:Date):Where{
 const today=irkutskMidnight(irkutskDay(now));
 return {or:[{startDate:{greater_than_equal:today}},{endDate:{greater_than_equal:today}}]};
}
export function updateStreams(filter:UpdatesFilter):Stream[]{
 if(filter.view==="upcoming")return [{kind:"events",clock:"startDate"}];
 const streams:Stream[]=[];
 if(filter.type==="all"||filter.type==="articles"||filter.type==="announcements"){
  if(filter.type!=="announcements")streams.push({kind:"articles",clock:"publishedAt"});
  streams.push({kind:"articles",clock:"freshness.announcementAt"});
 }
 if(filter.type==="all"||filter.type==="routes"||filter.type==="announcements"){
  if(filter.type!=="announcements")streams.push({kind:"routes",clock:"firstPublishedAt"});
  streams.push({kind:"routes",clock:"freshness.announcementAt"});
 }
 if(filter.type==="all"||filter.type==="events"||filter.type==="announcements")streams.push({kind:"events",clock:"freshness.announcementAt"});
 return streams;
}
function streamWhere(stream:Stream,now:Date,cursor?:UpdateCursor,local?:LocalBoundary):Where{
 return and(publicWhere(stream.kind),
  stream.kind==="events"?scheduleWhere(now):undefined,
  {[stream.clock]:isStart(stream)?{exists:true}:{less_than_equal:now.toISOString()}},
  updatesKeysetWhere(stream.clock,KINDS[stream.kind],isStart(stream),cursor),
  updatesKeysetWhere(stream.clock,KINDS[stream.kind],isStart(stream),local?{time:local.time,key:key(stream,local.id)}:undefined));
}
function candidate(kind:NativeKind,raw:object,meta:Meta,now:Date):UpdateCandidate|undefined{
 const doc=raw as Row;
 const placement=meta.freshness;
 if(kind==="events"){
  const card=freshEvent(doc,now,placement,true);
  return card?{card,publicReady:true,placement,schedule:{start:card.date,end:card.eventEnd},taxonomy:{category:doc.category}}:undefined;
 }
 if(kind==="articles"){
  const card=freshArticle(doc,now,placement,true);
  return card?{card,publicReady:true,placement,publication:typeof doc.publishedAt==="string"?{value:doc.publishedAt,precision:"instant"}:undefined,taxonomy:{category:doc.category}}:undefined;
 }
 const card=freshRoute(doc,undefined,now,placement,meta.firstPublishedAt??undefined,true);
 return card?{card,publicReady:true,placement,publication:meta.firstPublishedAt?{value:meta.firstPublishedAt,precision:"instant"}:undefined,taxonomy:{category:doc.category,format:doc.format}}:undefined;
}
/** Scan raw clock-ordered chunks until enough eligible rows for global merge, or
 * explicitly limited. Wrong-clock rows (later real announcement/publication) are
 * admitted only by their own stream, avoiding a greatest-date SQL guess.
 */
export async function collectUpdatesStream(stream:Stream,filter:UpdatesFilter,now:Date,target:number,fetchChunk:(after?:LocalBoundary)=>Promise<Chunk>):Promise<StreamResult>{
 const candidates:UpdateCandidate[]=[];let local:LocalBoundary|undefined,drift=false;
 try{
  for(let chunkIndex=0;chunkIndex<MAX_CHUNKS;chunkIndex++){
   const chunk=await fetchChunk(local);
   if(chunk.rows.length>RAW_LIMIT||typeof chunk.hasMore!=="boolean"||!chunk.rows.length&&chunk.hasMore)return {state:candidates.length?"limited":"unavailable",candidates};
   for(const discovery of chunk.rows){
    const clock=parseEventInstant(dateValue(discovery,stream.clock));
    if(!clock||!Number.isSafeInteger(discovery.id)||discovery.id<=0)return {state:candidates.length?"limited":"unavailable",candidates};
    const previous=local;
    if(previous&&(isStart(stream)?clock.ms<previous.time:clock.ms>previous.time)||
       previous&&clock.ms===previous.time&&discovery.id<=previous.id)return {state:candidates.length?"limited":"unavailable",candidates};
    local={time:clock.ms,id:discovery.id};
    const entry=chunk.candidates.get(discovery.id);
    if(!entry)continue;
    const projected=projectUpdate(entry,filter,now);
    if(!projected||projected.item.dateKind!==expectedKind(stream))continue;
    if(projected.time!==clock.ms||projected.item.key!==key(stream,discovery.id)){drift=true;continue;}
    candidates.push(entry);
    if(candidates.length>=target)return {state:drift?"limited":"ready",candidates};
   }
   if(!chunk.hasMore)return {state:drift?"limited":"ready",candidates};
  }
  return {state:"limited",candidates};
 }catch{return {state:candidates.length?"limited":"unavailable",candidates};}
}
/** Privileged discovery reads only status + exact sort-clock values, not raw content.
 * Hydration is anonymous on exact IDs, then shared narrow placement read on admitted IDs.
 */
async function nativeChunk(payload:PayloadClient,stream:Stream,now:Date,cursor?:UpdateCursor,local?:LocalBoundary):Promise<Chunk>{
 const sort=[(isStart(stream)?"":"-")+stream.clock,"id"];
 const where=streamWhere(stream,now,cursor,local);
 let discovery:{docs:Discovery[];hasNextPage:boolean};
 let admitted:{doc:object;placement:Meta}[]=[];
 if(stream.kind==="articles"){
  discovery=await payload.find({collection:"articles",where,limit:RAW_LIMIT,page:1,depth:0,draft:false,overrideAccess:true,sort,
   select:{status:true,publishedAt:true,freshness:{announcementAt:true}}});
  const ids=discovery.docs.map(doc=>doc.id);
  if(ids.length){
   const result=await payload.find({collection:"articles",where:and(publicWhere("articles"),idsWhere(ids)),limit:ids.length,depth:1,draft:false,overrideAccess:false,
    select:{status:true,_status:true,title:true,slug:true,excerpt:true,subtitle:true,author:true,authorName:true,readTime:true,isHiddenGem:true,category:true,publishedAt:true,coverImage:true,coverUrl:true,seo:true}});
   admitted=await joinPlacement("articles",result.docs,payload);
  }
 }else if(stream.kind==="routes"){
  discovery=await payload.find({collection:"routes",where,limit:RAW_LIMIT,page:1,depth:0,draft:false,overrideAccess:true,sort,
   select:{status:true,firstPublishedAt:true,freshness:{announcementAt:true}}});
  const ids=discovery.docs.map(doc=>doc.id);
  if(ids.length){
   const result=await payload.find({collection:"routes",where:and(publicWhere("routes"),idsWhere(ids)),limit:ids.length,depth:2,draft:false,overrideAccess:false,
    select:{status:true,title:true,slug:true,description:true,cover:true,coverUrl:true,cardPresentation:true,seo:true,category:true,format:true}});
   admitted=await joinPlacement("routes",result.docs,payload);
  }
 }else{
  discovery=await payload.find({collection:"events",where,limit:RAW_LIMIT,page:1,depth:0,draft:false,overrideAccess:!isStart(stream),sort,
   select:isStart(stream)?{status:true,startDate:true}:{status:true,startDate:true,freshness:{announcementAt:true}}});
  const ids=discovery.docs.map(doc=>doc.id);
  if(ids.length){
   const result=await payload.find({collection:"events",where:and(publicWhere("events"),idsWhere(ids)),limit:ids.length,depth:1,draft:false,overrideAccess:false,
    select:{status:true,title:true,subtitle:true,slug:true,category:true,startDate:true,endDate:true,venue:true,address:true,price:true,description:true,coverImage:true,seo:true,hasApplicationForm:true}});
   admitted=await joinPlacement("events",result.docs,payload);
  }
 }
 const candidates=new Map<number,UpdateCandidate>();
 for(const row of admitted){const entry=candidate(stream.kind,row.doc,row.placement,now);if(entry)candidates.set(row.placement.id,entry);}
 return {rows:discovery.docs,hasMore:discovery.hasNextPage,candidates};
}
async function pressUpdates(payload:PayloadClient,now:Date):Promise<StreamResult>{
 const result=await payload.find({collection:"passport-pages",where:{and:[{key:{equals:"project"}},{status:{equals:"published"}}]},
  draft:false,overrideAccess:true,depth:1,limit:1,select:{status:true,key:true,mediaCoverageEnabled:true,mediaCoverage:{topic:true,outlet:true,title:true,description:true,publishedAt:true,type:true,url:true,status:true,image:true,sourceMark:true,sourceMarkFrame:true,freshness:{mode:true,announcementAt:true,pinOrder:true,pinUntil:true}}}});
 const project=result.docs[0];
 if(!project||project.mediaCoverageEnabled!==true)return {state:"ready",candidates:[]};
 const rows=project.mediaCoverage??[];
 const candidates=rows.slice(0,PRESS_LIMIT).flatMap(row=>{
  const card=freshPress(row as unknown as PassportMedia,now,row.freshness,true);
  const civilDay=pressCivilDay(row.publishedAt);if(!card||!civilDay)return [];
  return [{card,publicReady:true,publication:{value:civilDay,precision:"civil" as const},placement:row.freshness,taxonomy:{topic:row.topic}}];
 });
 return {state:rows.length>PRESS_LIMIT?"limited":"ready",candidates};
}
/** Actual server keyset archive. Never calls capped home selector or returns total/popularity.
 * All applicable streams bounded; partial results retain verified peers and state.
 */
export async function getUpdatesPage(filter:UpdatesFilter,options:{cursor?:unknown;limit?:number;now?:Date}={}):Promise<UpdatePage>{
 const now=options.now??new Date(),limit=Number.isInteger(options.limit)&&options.limit!>=1&&options.limit!<=24?options.limit!:UPDATES_PAGE_SIZE;
 const cursor=options.cursor==null?undefined:decodeUpdatesCursor(options.cursor,filter);
 if(options.cursor!=null&&!cursor)return pageMergedUpdates([],filter,now,{cursor:options.cursor,limit});
 if(!process.env.DATABASE_URL||!Number.isFinite(now.getTime()))return pageMergedUpdates([],filter,now,{limit,completeness:"unavailable"});
 try{
  const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
  const loaders=updateStreams(filter).map(stream=>collectUpdatesStream(stream,filter,now,limit+1,local=>nativeChunk(payload,stream,now,cursor,local)));
  if(["all","press","announcements"].includes(filter.type))loaders.push(pressUpdates(payload,now));
  if(["all","photos"].includes(filter.type)&&filter.topic==="all"&&filter.view==="editorial")loaders.push(getPhotoDayUpdates(payload,now,limit+1,cursor));
  const settled=await Promise.allSettled(loaders);
  const sources=settled.map(result=>result.status==="fulfilled"?result.value:noSource());
  const completeness=sources.length>0&&sources.every(source=>source.state==="unavailable")?"unavailable":
   sources.some(source=>source.state!=="ready")?"partial":"complete";
  return pageMergedUpdates(sources.flatMap(source=>source.candidates),filter,now,{cursor:options.cursor,limit,completeness});
 }catch{return pageMergedUpdates([],filter,now,{limit,completeness:"unavailable"});}
}