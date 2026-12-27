/** Pure archive/feed contract only. Source adapters must first enforce native public
 * readiness and media rights. No database query, publication, or home change here.
 */
import {safeFeedArticle} from "@/lib/article-card-presentation";
import {cardPresentationForMedia} from "@/lib/card-presentation";
import {addCalendarDays,irkutskDay,irkutskMidnight,parseEventInstant} from "@/lib/events/calendar";
import {isValidSlug} from "@/lib/slug";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import {pressArchiveAnchor} from "@/lib/press-archive-anchor";
import {readSourceMarkFrame,sourceMarkId} from "@/lib/press-source-mark-frame";
import {placementDecision,type FreshnessPlacement} from "./placement";
import type {FreshCard,FreshKind,FreshMedia} from "./policy";
import {photoDayHref,photoDayKey,validPhotoDay} from "./photo-day";
import {getPhotoLicenseHref} from "@/lib/photo-license";

export const UPDATE_TYPES=["all","events","routes","articles","photos","press","announcements"] as const;
export const UPDATE_TOPICS=["all","baikal","history","passport","project","culture","excursions"] as const;
export type UpdateType=typeof UPDATE_TYPES[number];
export type UpdateTopic=typeof UPDATE_TOPICS[number];
export type UpdatesFilter={type:UpdateType;view:"editorial"|"upcoming";topic:UpdateTopic};
export const UPDATES_PAGE_SIZE=12;
type Query={type?:unknown;view?:unknown;topic?:unknown};
const allowed=<T extends readonly string[]>(list:T,value:unknown):value is T[number]=>typeof value==="string"&&list.includes(value);
export function parseUpdatesFilter(query:Query={}):UpdatesFilter {
 const type=allowed(UPDATE_TYPES,query.type)?query.type:"all";
 const topic=type!=="photos"&&allowed(UPDATE_TOPICS,query.topic)?query.topic:"all";
 // Events defaults to calendar schedule; separate editorial announcement view.
 return {type,view:type==="events"&&query.view!=="announced"?"upcoming":"editorial",topic};
}
export function updatesHref(filter:UpdatesFilter,cursor?:string):string {
 const q=new URLSearchParams();
 if(filter.type!=="all")q.set("type",filter.type);
 if(filter.type==="events"&&filter.view==="editorial")q.set("view","announced");
 if(filter.type!=="photos"&&filter.topic!=="all")q.set("topic",filter.topic);
 if(cursor)q.set("cursor",cursor);
 return "/updates"+(q.size?"?"+q.toString():"");
}
export type NativeTaxonomy={category?:unknown;format?:unknown;topic?:unknown};
/** Explicit editorial taxonomy mapping only; no text/geo/popularity inference. */
export function updateTopics(kind:FreshKind,native:NativeTaxonomy):Exclude<UpdateTopic,"all">[] {
 const values=new Set<Exclude<UpdateTopic,"all">>();
 if(native.category==="baikal"||kind==="route"&&native.format==="baikal")values.add("baikal");
 if(kind==="article"&&["history","architecture","streets"].includes(String(native.category))||
    kind==="route"&&["history","architecture","decembrists","wooden","soviet"].includes(String(native.category)))values.add("history");
 if(kind==="event"&&["culture","concert","exhibition","festival"].includes(String(native.category)))values.add("culture");
 if(kind==="press"&&native.topic==="passport")values.add("passport");
 if(kind==="press"&&native.topic==="project")values.add("project");
 if(kind==="press"&&native.topic==="excursions")values.add("excursions");
 return [...values].sort();
}
type CardBase=Omit<FreshCard,"date"|"dateKind"|"eventEnd"|"important">;
type Publication={value:string;precision:"civil"|"instant"};
type Schedule={start:string;end?:string|null};
/** Internal adapter input. publicReady is an assertion from verified native ACL/readiness,
 * never from query params or CMS arbitrary JSON. Placement/audit never crosses output.
 */
export type UpdateCandidate={card:CardBase;publicReady:boolean;publication?:Publication;schedule?:Schedule;
 taxonomy?:NativeTaxonomy;placement?:FreshnessPlacement|null};
type UpdateClock={kind:"published"|"announcement";date:string;time:number;precision:"civil"|"instant"};
export type UpdateItem=CardBase&{topics:Exclude<UpdateTopic,"all">[];editorial?:UpdateClock;schedule?:{start:string;end?:string|null};
 dateKind:"event"|"published"|"announcement";date:string;important?:boolean};
type Ranked={item:UpdateItem;time:number};
const prefixes={event:"/events/",route:"/map/",article:"/explore/"} as const;
const safeKey=(key:unknown):key is string=>{
 if(typeof key!=="string")return false;
 if(/^press:[a-z0-9:-]{1,100}$/i.test(key))return true;
 if(key.startsWith("photo-day:"))return validPhotoDay(key.slice(10));
 const native=/^(?:event|route|article):([1-9]\d{0,15})$/.exec(key);
 return Boolean(native&&Number.isSafeInteger(Number(native[1])));
};
export function compareUpdateKey(a:string,b:string){
 const aKind=a.slice(0,a.indexOf(":")),bKind=b.slice(0,b.indexOf(":"));
 if(aKind!==bKind)return aKind<bKind?-1:1;
 if(aKind!=="press"&&aKind!=="photo-day")return Number(a.slice(a.indexOf(":")+1))-Number(b.slice(b.indexOf(":")+1));
 return a<b?-1:a>b?1:0;
}
function validCard(card:CardBase):boolean {
 if(!safeKey(card.key)||!card.key.startsWith(card.kind+":")||card.scope!=="irkutsk-baikal"||typeof card.title!=="string"||!card.title.trim()||typeof card.canonicalHref!=="string")return false;
 if(card.kind==="press"){
  const original=publicMediaCreditUrl(card.originalHref),anchor=pressArchiveAnchor(original);
  return Boolean(anchor&&card.canonicalHref==="/press#"+anchor);
 }
 if(card.kind==="photo-day")return validPhotoDay(card.key.slice(10))&&card.canonicalHref===photoDayHref(card.key.slice(10));
 const prefix=prefixes[card.kind];return card.canonicalHref.startsWith(prefix)&&isValidSlug(card.canonicalHref.slice(prefix.length));
}
const optionalText=(value:unknown)=>typeof value==="string"&&value.trim()?value.trim():undefined;
const positive=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)&&value>0?value:undefined;
function safeMedia(value:FreshMedia|undefined,routePresentation=false):FreshMedia|undefined {
 if(!value||typeof value.url!=="string"||!value.url.startsWith("/")||value.url.startsWith("//")||/[?#\\]/.test(value.url))return;
 const path=classifyMediaPath(value.url);
 if(path.kind!=="managed")return;
 const presentation=routePresentation?cardPresentationForMedia(value.presentation,value.id):undefined;
 return {url:path.nativePath,alt:optionalText(value.alt)??"",caption:optionalText(value.caption),width:positive(value.width),height:positive(value.height),...(presentation?{id:presentation.mediaId,presentation}:{})};
}
/** Defense in depth: never spread caller objects into a public archive result. */
function safeCard(card:CardBase):CardBase {
 // Keep the already-projected native event/press text across home and archive.
 // A native preview may end with one additional ellipsis after its content cap.
 const limit=card.kind==="event"?320:card.kind==="press"?360:260;
 const text=optionalText(card.summary),chars=Array.from(text??"");
 const nativeEllipsis=(card.kind==="event"||card.kind==="press")&&chars.length===limit+1&&chars.at(-1)==="…";
 const summary=text&&chars.length>limit&&!nativeEllipsis?chars.slice(0,limit).join("").trimEnd()+"…":text;
 const mark=card.kind==="press"?safeMedia(card.sourceMark):undefined,markId=mark?sourceMarkId(card.sourceMark?.id):undefined;
 const credit=card.kind==="photo-day"?card.photoCredit:undefined;
 const photoCredit=credit&&optionalText(credit.photoTitle)?{author:optionalText(credit.author),sourceLabel:optionalText(credit.sourceLabel),sourceUrl:publicMediaCreditUrl(credit.sourceUrl),license:optionalText(credit.license),licenseUrl:getPhotoLicenseHref(credit.license),photoTitle:credit.photoTitle,modification:optionalText(credit.modification),reviewedOwnerPhoto:credit.reviewedOwnerPhoto?.imageSrc===card.media?.url&&optionalText(credit.reviewedOwnerPhoto?.assetId)?{assetId:credit.reviewedOwnerPhoto!.assetId,imageSrc:card.media!.url}:undefined}:undefined;
 return {key:card.key,kind:card.kind,scope:"irkutsk-baikal",title:card.title.trim(),subtitle:card.kind==="event"?optionalText(card.subtitle):undefined,summary,canonicalHref:card.canonicalHref,
  ...(card.kind==="event"&&card.registrationAvailable===true?{registrationAvailable:true as const}:{}),venue:card.kind==="event"?optionalText(card.venue):undefined,address:card.kind==="event"?optionalText(card.address):undefined,price:card.kind==="event"?optionalText(card.price):undefined,
  sourceName:card.kind==="press"?optionalText(card.sourceName):undefined,originalHref:card.kind==="press"?publicMediaCreditUrl(card.originalHref):undefined,
  articlePresentation:card.kind==="article"?safeFeedArticle(card.articlePresentation,card.key,card.canonicalHref):undefined,
  photoCredit,media:card.kind==="photo-day"&&!photoCredit?undefined:safeMedia(card.media,card.kind==="route"),sourceMark:mark?{...mark,id:markId}:undefined,sourceMarkFrame:mark&&markId?readSourceMarkFrame(card.sourceMarkFrame,markId):undefined};
}
function validEditorial(value:Publication|undefined,now:Date):UpdateClock|undefined {
 if(!value)return;
 const instant=parseEventInstant(value.value);if(!instant)return;
 if(value.precision==="civil"){
  const day=irkutskDay(instant.ms);if(day>irkutskDay(now))return;
  return {kind:"published",date:day,time:Date.parse(irkutskMidnight(day)),precision:"civil"};
 }
 if(value.precision!=="instant"||instant.ms>now.getTime())return;
 return {kind:"published",date:value.value,time:instant.ms,precision:"instant"};
}
function activeSchedule(schedule:Schedule|undefined,now:Date):{start:string;end?:string|null;time:number}|undefined {
 if(!schedule)return;
 const start=parseEventInstant(schedule.start),end=parseEventInstant(schedule.end);
 if(!start||schedule.end!=null&&(!end||end.ms<start.ms))return;
 const endExclusive=end?end.dateOnly?Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(end.ms),1))):end.ms:
  start.dateOnly?Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(start.ms),1))):null;
 if(endExclusive===null?start.ms<now.getTime():endExclusive<=now.getTime())return;
 return {start:schedule.start,end:schedule.end,time:start.ms};
}
const kindForType={events:"event",routes:"route",articles:"article",photos:"photo-day",press:"press"} as const;
/** Active portal updates, not a duplicate historical event archive. Old verified editorial
 * dates are accepted here (home freshness has its separate 45/30-day windows).
 */
export function projectUpdate(candidate:UpdateCandidate,filter:UpdatesFilter,now:Date):Ranked|undefined {
 if(!Number.isFinite(now.getTime())||!candidate.publicReady||!validCard(candidate.card))return;
 const card=candidate.card,decision=placementDecision(candidate.placement,now);
 if(decision.hidden)return;
 if(filter.type!=="all"&&filter.type!=="announcements"&&kindForType[filter.type]!==card.kind)return;
 const topics=updateTopics(card.kind,candidate.taxonomy??{});
 if(filter.topic!=="all"&&!topics.includes(filter.topic))return;
 const schedule=card.kind==="event"?activeSchedule(candidate.schedule,now):undefined;
 // Expired/invalid events never promoted, even in chronological announcements or pinned.
 if(card.kind==="event"&&!schedule)return;
 let editorial=validEditorial(candidate.publication,now);
 // Explicit invalid/future published date is not silently overridden by an announcement.
 if(candidate.publication&&!editorial)return;
 const announcement=parseEventInstant(decision.announcementAt);
 if(announcement&&(!editorial||announcement.ms>editorial.time)){
  editorial={kind:"announcement",date:decision.announcementAt!,time:announcement.ms,precision:"instant"};
 }
 // A press publication must have its verified original publication date, even on re-announcement.
 if(card.kind==="press"&&!candidate.publication)return;
 if(card.kind==="photo-day"&&(candidate.publication?.precision!=="civil"||!validPhotoDay(candidate.publication.value)||card.key!==photoDayKey(candidate.publication.value)||editorial?.kind!=="published"||candidate.placement!=null))return;
 if(filter.type==="announcements"&&editorial?.kind!=="announcement")return;
 const safeSchedule=schedule?{start:schedule.start,end:schedule.end}:undefined;
 const base={...safeCard(card),topics,editorial,schedule:safeSchedule,important:decision.pinOrder!=null||undefined};
 if(filter.view==="upcoming"){
  if(!schedule)return;
  return {item:{...base,dateKind:"event",date:schedule.start},time:schedule.time};
 }
 if(!editorial)return; // undated upcoming event belongs to schedule, never fake newest publication
 return {item:{...base,dateKind:editorial.kind,date:editorial.date},time:editorial.time};
}
const compare=(a:Ranked,b:Ranked,filter:UpdatesFilter)=>(filter.view==="upcoming"?a.time-b.time:b.time-a.time)||
 compareUpdateKey(a.item.key,b.item.key);
const filterKey=(filter:UpdatesFilter)=>[filter.type,filter.view,filter.topic].join(":");
export type UpdateCursor={v:1;filter:string;time:number;key:string};
function cursorFor(row:Ranked,filter:UpdatesFilter):string {
 return Buffer.from(JSON.stringify({v:1,filter:filterKey(filter),time:row.time,key:row.item.key} satisfies UpdateCursor)).toString("base64url");
}
export function decodeUpdatesCursor(value:unknown,filter:UpdatesFilter):UpdateCursor|undefined {
 if(typeof value!=="string"||value.length<1||value.length>512||!/^[A-Za-z0-9_-]+$/.test(value))return;
 try{
  const cursor=JSON.parse(Buffer.from(value,"base64url").toString("utf8")) as Partial<UpdateCursor>;
  if(cursor.v!==1||cursor.filter!==filterKey(filter)||!Number.isSafeInteger(cursor.time)||Math.abs(cursor.time!)>8.64e15||!safeKey(cursor.key))return;
  return cursor as UpdateCursor;
 }catch{return;}
}
export type FeedCompleteness="complete"|"partial"|"unavailable";
export type UpdatePage={items:UpdateItem[];nextCursor?:string;completeness:FeedCompleteness;invalidCursor:boolean};
/** Pure reference merge over already bounded adapter results. Real server pagination
 * must apply the same tuple boundary per source and never load every DB record.
 * No totalCount/popularity claims; limited/unavailable are not successful empty.
 */
export function pageMergedUpdates(candidates:readonly UpdateCandidate[],filter:UpdatesFilter,now:Date,
 options:{cursor?:unknown;limit?:number;completeness?:FeedCompleteness}={}):UpdatePage {
 const completeness=options.completeness??"complete";
 const cursor=options.cursor==null?undefined:decodeUpdatesCursor(options.cursor,filter);
 const invalidCursor=options.cursor!=null&&!cursor;
 if(invalidCursor||completeness==="unavailable")return {items:[],completeness,invalidCursor};
 const rows=candidates.flatMap(candidate=>{const row=projectUpdate(candidate,filter,now);return row?[row]:[]}).sort((a,b)=>compare(a,b,filter));
 const seen=new Set<string>(),hrefs=new Set<string>();
 const unique=rows.filter(row=>{if(seen.has(row.item.key)||hrefs.has(row.item.canonicalHref))return false;seen.add(row.item.key);hrefs.add(row.item.canonicalHref);return true;});
 const after=cursor?unique.filter(row=>filter.view==="upcoming"?
  row.time>cursor.time||row.time===cursor.time&&compareUpdateKey(row.item.key,cursor.key)>0:
  row.time<cursor.time||row.time===cursor.time&&compareUpdateKey(row.item.key,cursor.key)>0):unique;
 const limit=Number.isInteger(options.limit)&&options.limit!>=1&&options.limit!<=24?options.limit!:UPDATES_PAGE_SIZE;
 const selected=after.slice(0,limit);
 return {items:selected.map(row=>row.item),nextCursor:after.length>limit?cursorFor(selected[selected.length-1],filter):undefined,completeness,invalidCursor:false};
}