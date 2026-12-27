import {addCalendarDays,irkutskDay,irkutskMidnight,parseEventInstant,validCalendarDay,validCalendarMonth} from "@/lib/events/calendar";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {publicMediaSignal} from "@/lib/search/media";
import {isCmsDocPublicReady} from "@/lib/content-readiness";
import {isValidSlug} from "@/lib/slug";
import {photoDocToPublicPhoto,type PhotoDoc} from "@/lib/photo-adapter";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import {getBoundPhotoArtifactAttribution} from "@/lib/photo-artifact-attribution";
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
const text=(x:unknown)=>typeof x==="string"&&x.trim()?x.trim():undefined;
const positive=(x:unknown)=>typeof x==="number"&&x>0&&Number.isFinite(x)?x:undefined;
const rights=new Set(["own_photo","user_permission","public_domain","licensed"]);
/** Explicit public permission + native managed media; no fallback image or private relation. */
export function projectPublishedPhoto(doc:PhotoDoc,day:string,now:Date):Eligible|undefined{
 if(doc.status!=="published"||doc.moderationStatus!=="approved"||doc.permissionConfirmed!==true||
  !rights.has(doc.rightsType??"")||!isValidSlug(doc.slug)||photoDayFor(doc.publishedAt,now)!==day||!isCmsDocPublicReady("photo",doc))return;
 const image=doc.image;
 if(!image||typeof image!=="object"||!publicMediaSignal(image)||typeof image.url!=="string"||
  !image.url.startsWith("/")||/[?#\\]/u.test(image.url))return;
 const path=classifyMediaPath(image.url);
 if(path.kind!=="managed"||typeof image.filename!=="string"||path.filename!==image.filename)return;
 const license=doc.rightsType==="licensed"?text(doc.licenseText):undefined;
 if(doc.rightsType==="licensed"&&(!license||!text(doc.authorName)||!publicMediaCreditUrl(doc.sourceUrl)))return;
 // No nested relation hydration, no unvalidated derivative URL and no private source raw URL.
 const photo=photoDocToPublicPhoto({...doc,image:{...image,url:path.nativePath,sizes:undefined},sourceUrl:publicMediaCreditUrl(doc.sourceUrl),pairedPhoto:null,relatedArticles:[],relatedRoutes:[]});
 const attribution=getBoundPhotoArtifactAttribution({slug:doc.slug,filename:image.filename,ownerMediaId:image.ownerMediaId,sourceUrl:doc.sourceUrl,author:doc.authorName,license});
 const credit={author:text(photo.authorName),sourceLabel:text(photo.sourceName),sourceUrl:publicMediaCreditUrl(photo.sourceUrl),
  license,licenseUrl:getPhotoLicenseHref(license),photoTitle:attribution?.sourceTitle||photo.title,modification:attribution?.modificationNote,reviewedOwnerPhoto:photo.reviewedOwnerPhotoId?{assetId:photo.reviewedOwnerPhotoId,imageSrc:path.nativePath}:undefined};
 return {photo,media:{url:path.nativePath,alt:photo.imageAlt,width:positive(image.width),height:positive(image.height)},credit};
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
/** Only an entire admitted day can emit a card/count. An incomplete read must
 * never summarize its verified subset as the complete daily batch. */
export function projectPhotoDay(day:string,docs:readonly PhotoDoc[],complete:boolean,now:Date):PhotoDayResult{
 if(!complete||!validPhotoDay(day)||!Array.isArray(docs)||docs.length>PHOTO_DAY_LIMIT||docs.some(doc=>!doc||typeof doc!=="object"||typeof doc.id!=="number"||!Number.isSafeInteger(doc.id)||doc.id<=0||photoDayFor(doc.publishedAt,now)!==day)||new Set(docs.map(x=>x.id)).size!==docs.length)return {state:"limited",photos:[]};
 const rows=docs.flatMap(doc=>{const x=projectPublishedPhoto(doc,day,now);return x?[x]:[]}).sort((a,b)=>a.photo.slug.localeCompare(b.photo.slug,"en"));
 if(new Set(rows.map(x=>x.photo.slug)).size!==rows.length)return {state:"limited",photos:[]};
 const photos=rows.map(x=>x.photo);
 if(!rows.length)return {state:"ready",photos};
 const cover=rows.find(x=>x.photo.category!=="people")??rows[0];
 return {state:"ready",photos,card:{key:photoDayKey(day),kind:"photo-day",scope:"irkutsk-baikal",title:"Пополнение фотоархива",summary:`${photoCountLabel(photos.length)} в подборке за эту дату.`,
 canonicalHref:photoDayHref(day),dateKind:"published",date:day,media:cover.media,photoCredit:cover.credit}};
}
