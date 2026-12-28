import {addCalendarDays,irkutskDay,irkutskMidnight,parseEventInstant,validCalendarDay,validCalendarMonth} from "@/lib/events/calendar";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {publicMediaSignal} from "@/lib/search/media";
import {isCmsDocPublicReady} from "@/lib/content-readiness";
import {isValidSlug} from "@/lib/slug";
import type {PhotoDoc} from "@/lib/photo-adapter";
import {projectNativePhoto} from "@/lib/photo-native-projection.server";
import {allowsNativeCardCover} from "@/lib/card-photo-framing";
import {photoDayFrameForMedia,photoDayGeometry,photoDayVisualMode} from "@/lib/photo-day-card-framing";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import {getPhotoLicenseHref} from "@/lib/photo-license";
import type {PublicPhoto} from "@/types/photos";
import type {FreshCandidate,FreshMedia} from "./policy";
import type {ReviewedOwnerPhotoBinding} from "@/lib/reviewed-owner-photo-info";

export const PHOTO_DAY_LIMIT=200;
export const validPhotoDay=(value:unknown):value is string=>validCalendarDay(value)&&validCalendarMonth(value.slice(0,7));
export const photoDayKey=(day:string)=>"photo-day:"+day;
export function photoDayHref(day:string){if(!validPhotoDay(day))throw Error("Invalid photo publication day");return "/explore/photos?publishedDay="+day;}
export function photoDayFor(value:unknown,now:Date):string|undefined{
 const parsed=parseEventInstant(value);
 if(!parsed||parsed.dateOnly||!Number.isFinite(now.getTime())||parsed.ms>now.getTime())return;
 const day=irkutskDay(parsed.ms);
 return validPhotoDay(day)?day:undefined;
}
export function photoDayBounds(day:string){
 if(!validPhotoDay(day))throw Error("Invalid photo publication day");
 return {start:irkutskMidnight(day),end:irkutskMidnight(addCalendarDays(day,1))};
}
export type PhotoDayCredit={author?:string;sourceLabel?:string;sourceUrl?:string;license?:string;licenseUrl?:string;photoTitle:string;modification?:string;reviewedOwnerPhoto?:ReviewedOwnerPhotoBinding};
type Eligible={photo:PublicPhoto;media:FreshMedia;credit:PhotoDayCredit};
/** Exact original geometry issued only after checking the stored file. CMS
 * dimensions alone may be raw JPEG axes rather than browser-oriented axes. */
export type PhotoDayGeometryProof={mediaId:number;imageSrc:string;width:number;height:number};
const text=(x:unknown)=>typeof x==="string"&&x.trim()?x.trim():undefined;
const positive=(x:unknown)=>typeof x==="number"&&x>0&&Number.isSafeInteger(x)?x:undefined;
const rights=new Set(["own_photo","user_permission","public_domain","licensed"]);
/** Explicit public permission + native managed media; no fallback image or private relation. */
function projectPublicPhotoOriginal(doc:PhotoDoc,proof?:PhotoDayGeometryProof):Eligible|undefined{
 if(doc.status!=="published"||doc.moderationStatus!=="approved"||doc.permissionConfirmed!==true||
  !rights.has(doc.rightsType??"")||!isValidSlug(doc.slug)||!isCmsDocPublicReady("photo",doc))return;
 const image=doc.image,signal=publicMediaSignal(image);
 if(!image||typeof image!=="object"||!signal||typeof image.url!=="string"||
  !image.url.startsWith("/")||/[?#\\]/u.test(image.url))return;
 const path=classifyMediaPath(image.url);
 if(path.kind!=="managed"||typeof image.filename!=="string"||path.filename!==image.filename)return;
 const license=doc.rightsType==="licensed"?text(doc.licenseText):undefined;
 if(doc.rightsType==="licensed"&&(!license||!text(doc.authorName)||!publicMediaCreditUrl(doc.sourceUrl)))return;
 // No nested relation hydration, no unvalidated derivative URL and no private source raw URL.
 const photo=projectNativePhoto({...doc,image:{...image,url:path.nativePath,sizes:undefined},sourceUrl:publicMediaCreditUrl(doc.sourceUrl),pairedPhoto:null,relatedArticles:[],relatedRoutes:[]});
 const attribution=photo.artifactAttribution;
 const credit={author:text(photo.authorName),sourceLabel:text(photo.sourceName),sourceUrl:publicMediaCreditUrl(photo.sourceUrl),
  license,licenseUrl:getPhotoLicenseHref(license),photoTitle:attribution?.sourceTitle||photo.title,modification:attribution?.modificationNote,reviewedOwnerPhoto:photo.reviewedOwnerPhotoId?{assetId:photo.reviewedOwnerPhotoId,imageSrc:path.nativePath}:undefined};
 const nativeWidth=positive(image.width),nativeHeight=positive(image.height);
 const geometryBound=proof&&proof.mediaId===signal.id&&proof.imageSrc===path.nativePath&&
  nativeWidth&&nativeHeight&&((proof.width===nativeWidth&&proof.height===nativeHeight)||(proof.width===nativeHeight&&proof.height===nativeWidth))&&photoDayGeometry(proof.width,proof.height);
 const media:FreshMedia={id:signal.id,url:path.nativePath,alt:photo.imageAlt,
  ...(geometryBound&&proof?{width:proof.width,height:proof.height}:{})};
 // Only exact raw rights proof on this original managed file permits auto-cover.
 // No rights record is returned; the bound presentation is an allowlisted flag.
 const geometry=photoDayGeometry(media.width,media.height);
 const fit=geometry?.exact?"original":geometry?.canCover&&allowsNativeCardCover(doc,signal.id,path.nativePath)?"cover":undefined;
 if(fit)media.photoDayFrame=photoDayFrameForMedia({fit,mediaId:signal.id,imageSrc:path.nativePath},media);
 return {photo,media,credit};
}
/** The album's admission still requires an explicit valid publication instant
 * belonging to the exact Irkutsk civil day. Legacy undated media cannot enter. */
export function projectPublishedPhoto(doc:PhotoDoc,day:string,now:Date,proof?:PhotoDayGeometryProof):Eligible|undefined{
 if(photoDayFor(doc.publishedAt,now)!==day)return;
 return projectPublicPhotoOriginal(doc,proof);
}
/** Public detail may be the target of an existing attribution link to an
 * older, intentionally undated photo. Never infer a publication date from an
 * edit time or capture year; only absent/null/empty native dates are undated. */
export function projectPublishedPhotoDetail(doc:PhotoDoc,now:Date):{photo:PublicPhoto;day:string|null}|undefined{
 if(!Number.isFinite(now.getTime()))return;
 const undated=doc.publishedAt==null||doc.publishedAt==="";
 const day=undated?null:photoDayFor(doc.publishedAt,now);
 if(!undated&&!day)return;
 const admitted=projectPublicPhotoOriginal(undated?{...doc,publishedAt:undefined}:doc);
 return admitted?{photo:admitted.photo,day:day??null}:undefined;
}
export type PhotoDayResult={state:"ready"|"limited"|"unavailable";photos:PublicPhoto[];card?:FreshCandidate};
export function photoCountLabel(n:number):string{
 const last=n%10,teens=n%100>=11&&n%100<=14;
 const unit=teens||last===0||last>=5?"фотографий":last===1?"фотография":"фотографии";
 return n+" "+unit;
}
export function photoDayArchiveStatus(result:PhotoDayResult|null,visibleCount:number,filtered:boolean):{message:string;count?:string;retry:boolean}{
 if(!result)return {message:"Выберите действительную дату публикации или откройте весь фотоархив.",retry:false};
 if(result.state==="limited")return {message:"Не удалось загрузить всю подборку за эту дату. Полное количество фотографий пока не подтверждено.",retry:true};
 if(result.state==="unavailable")return {message:"Фотоархив за эту дату временно недоступен. Попробуйте снова.",retry:true};
 const count=filtered?("По выбранным фильтрам: "+photoCountLabel(visibleCount)+". Всего за дату: "+photoCountLabel(result.photos.length)+"."):("За эту дату: "+photoCountLabel(result.photos.length)+".");
 return {message:visibleCount?"":filtered?"По выбранным фильтрам за эту дату нет опубликованных фотографий.":"За эту дату нет опубликованных фотографий.",count,retry:false};
}
export function photoDayRetryHref(day:string,query:{category?:unknown;type?:unknown;year?:unknown;street?:unknown;author?:unknown}):string{
 const q=new URLSearchParams({publishedDay:day});
 for(const key of ["category","type","year","street","author"] as const){
  const value=query[key];if(typeof value==="string"&&value)q.set(key,value);
 }
 return photoDayHref(day).split("?")[0]+"?"+q.toString();
}
/** Rank original dimensions and fit quality before category preference. A
 * tiny source (under a 320x180 preview) loses to usable original pixels;
 * within comparable visual classes prefer landscape/non-people, then exact
 * ratio proximity, resolution and finally stable slug. No cross-day fetch.
 * An unapproved crop never creates a full-bleed candidate. */
function coverRank(row:Eligible):number[]{
 const g=photoDayGeometry(row.media.width,row.media.height);
 if(!g)return [2,5,1,row.photo.category==="people"?1:0,1,0];
 const visual=g.loss<=.08?0:1; // called only for complete-frame eligible rows
 return [g.width>=320&&g.height>=180?0:1,visual,g.landscape?0:1,row.photo.category==="people"?1:0,g.loss,-Math.log(g.width)-Math.log(g.height)];
}
function compareCover(a:Eligible,b:Eligible):number{
 const x=coverRank(a),y=coverRank(b);
 for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]-y[i];}
 return a.photo.slug.localeCompare(b.photo.slug,"en");
}
/** Only an entire admitted day can emit a card/count. An incomplete read must
 * never summarize its verified subset as the complete daily batch. */
export function projectPhotoDay(day:string,docs:readonly PhotoDoc[],complete:boolean,now:Date,geometry:ReadonlyMap<number,PhotoDayGeometryProof>=new Map()):PhotoDayResult{
 if(!complete||!validPhotoDay(day)||!Array.isArray(docs)||docs.length>PHOTO_DAY_LIMIT||docs.some(doc=>!doc||typeof doc!=="object"||typeof doc.id!=="number"||!Number.isSafeInteger(doc.id)||doc.id<=0||photoDayFor(doc.publishedAt,now)!==day)||new Set(docs.map(x=>x.id)).size!==docs.length)return {state:"limited",photos:[]};
 const rows=docs.flatMap(doc=>{const x=projectPublishedPhoto(doc,day,now,typeof doc.id==="number"?geometry.get(doc.id):undefined);return x?[x]:[]}).sort((a,b)=>a.photo.slug.localeCompare(b.photo.slug,"en"));
 if(new Set(rows.map(x=>x.photo.slug)).size!==rows.length)return {state:"limited",photos:[]};
 const photos=rows.map(x=>x.photo);
 if(!rows.length)return {state:"ready",photos};
 // No eligible full-frame photograph means an honest text-led album card.
 const cover=rows.filter(x=>photoDayVisualMode(x.media)).sort(compareCover)[0];
 return {state:"ready",photos,card:{key:photoDayKey(day),kind:"photo-day",scope:"irkutsk-baikal",title:"Пополнение фотоархива",summary:`${photoCountLabel(photos.length)} в подборке за эту дату.`,
 canonicalHref:photoDayHref(day),dateKind:"published",date:day,...(cover?{media:cover.media,photoCredit:cover.credit}:{})}};
}
