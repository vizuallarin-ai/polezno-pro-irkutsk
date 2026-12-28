import type {Where} from "payload";
import {cache} from "react";
import {PHOTO_PUBLISHED_WHERE} from "@/lib/cms-filters";
import {irkutskDay,irkutskMidnight,addCalendarDays} from "@/lib/events/calendar";
import {isValidSlug} from "@/lib/slug";
import type {PublicPhoto} from "@/types/photos";
import type {PhotoDoc} from "@/lib/photo-adapter";
import {photoDayBounds,photoDayFor,photoDayKey,projectPhotoDay,projectPublishedPhoto,validPhotoDay,PHOTO_DAY_LIMIT,type PhotoDayResult} from "./photo-day";
import {compareUpdateKey,type UpdateCandidate,type UpdateCursor} from "./feed-policy";
import type {FreshSource} from "./policy";
import {readPhotoDayGeometry} from "./photo-day-geometry.server";
type Client=Awaited<ReturnType<typeof import("@/lib/payload").getPayloadClient>>;
const and=(...clauses:Where[]):Where=>({and:clauses});
const eligibleWhere=and(PHOTO_PUBLISHED_WHERE,{permissionConfirmed:{equals:true}},{rightsType:{in:["own_photo","user_permission","public_domain","licensed"]}});
const photoSelect={status:true,moderationStatus:true,permissionConfirmed:true,rightsType:true,publishedAt:true,title:true,slug:true,description:true,category:true,photoType:true,year:true,period:true,street:true,place:true,district:true,authorName:true,sourceName:true,sourceUrl:true,licenseText:true,imageAlt:true,image:true} as const;
const unavailable=():PhotoDayResult=>({state:"unavailable",photos:[]});
async function readDay(payload:Client,day:string,now:Date):Promise<PhotoDayResult>{
 if(!validPhotoDay(day)||day>irkutskDay(now))return {state:"ready",photos:[]};
 try{
  const {start,end}=photoDayBounds(day);
  const result=await payload.find({collection:"photos",where:and(eligibleWhere,{publishedAt:{greater_than_equal:start,less_than:end,less_than_equal:now.toISOString()}}),
   depth:1,draft:false,overrideAccess:false,limit:PHOTO_DAY_LIMIT,page:1,sort:["slug","id"],
   select:photoSelect});
  const complete=Array.isArray(result.docs)&&(result.page==null||result.page===1)&&result.hasNextPage===false&&Number.isSafeInteger(result.totalDocs)&&result.totalDocs===result.docs.length;
  const docs=Array.isArray(result.docs)?result.docs as PhotoDoc[]:[];
  const initial=projectPhotoDay(day,docs,complete,now);
  // Only an admitted complete day can invoke the bounded original-file probe.
  // An individual unproved original never degrades the complete album count.
  if(initial.state!=="ready"||!initial.card)return initial;
  return projectPhotoDay(day,docs,true,now,await readPhotoDayGeometry(docs,day,now));
 }catch{return unavailable();}
}
export const readPublishedPhotoDay=cache(async(day:string,now:Date):Promise<PhotoDayResult>=>{
 if(!process.env.DATABASE_URL)return unavailable();
 try{const {getPayloadClient}=await import("@/lib/payload");return readDay(await getPayloadClient(),day,now);}catch{return unavailable();}
});
/** Native detail is the same admitted original as the exact publication-day
 * album. No fallback, unverified derivative or nested relation crosses it. */
export type PhotoDayDetailResult=
 {state:"ready";photo:PublicPhoto;day:string}|{state:"missing"|"unavailable"};
export async function readPhotoDayDetail(payload:Client,slug:string,now:Date):Promise<PhotoDayDetailResult>{
 if(!isValidSlug(slug)||slug.length>160)return {state:"missing"};
 if(!Number.isFinite(now.getTime()))return {state:"unavailable"};
 try{
  const result=await payload.find({collection:"photos",where:and(eligibleWhere,{slug:{equals:slug}},{publishedAt:{less_than_equal:now.toISOString()}}),
   depth:1,draft:false,overrideAccess:false,limit:2,page:1,select:photoSelect});
  const docs=result.docs;
  if(!Array.isArray(docs)||(result.page!=null&&result.page!==1)||result.hasNextPage!==false||
   !Number.isSafeInteger(result.totalDocs)||result.totalDocs!==docs.length||docs.length>1)return {state:"unavailable"};
  if(!docs.length)return {state:"missing"};
  const doc=docs[0] as unknown as PhotoDoc;
  if(!doc||typeof doc.id!=="number"||!Number.isSafeInteger(doc.id)||doc.id<=0||doc.slug!==slug)return {state:"unavailable"};
  const day=photoDayFor(doc.publishedAt,now);
  const admitted=day&&projectPublishedPhoto(doc,day,now);
  return admitted?{state:"ready",photo:admitted.photo,day}:{state:"missing"};
 }catch{return {state:"unavailable"};}
}
export const readPublishedPhotoDayDetail=cache(async(slug:string,now:Date):Promise<PhotoDayDetailResult>=>{
 if(!isValidSlug(slug)||slug.length>160)return {state:"missing"};
 if(!process.env.DATABASE_URL)return {state:"unavailable"};
 try{const {getPayloadClient}=await import("@/lib/payload");return readPhotoDayDetail(await getPayloadClient(),slug,now);}catch{return {state:"unavailable"};}
});
export async function getHomePhotoDays(now:Date):Promise<FreshSource>{
 const kind="photo-day" as const;
 if(!process.env.DATABASE_URL)return {kind,state:"unavailable",cards:[]};
 try{
  const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient(),today=irkutskDay(now);
  // Same bounded complete-day collector as the archive, constrained to today + six days.
  const result=await getPhotoDayUpdates(payload,now,7,undefined,addCalendarDays(today,-6));
  const cards=result.candidates.flatMap(c=>c.publication?[{...c.card,dateKind:"published" as const,date:c.publication.value}]:[]);
  return {kind,state:result.state,cards};
 }catch{return {kind,state:"unavailable",cards:[]};}
}
/** Civil day cursor, not the timestamp of a randomly chosen photograph. */
export function photoArchiveUpperBound(cursor:UpdateCursor|undefined,now:Date):string{
 if(!cursor||cursor.time>now.getTime())return irkutskMidnight(addCalendarDays(irkutskDay(now),1));
 const day=irkutskDay(cursor.time),start=irkutskMidnight(day);
 // Same-day batch sorts by midnight and then kind/day key.
 return Date.parse(start)===cursor.time&&compareUpdateKey(photoDayKey(day),cursor.key)<=0?start:irkutskMidnight(addCalendarDays(day,1));
}
export async function getPhotoDayUpdates(payload:Client,now:Date,target:number,cursor?:UpdateCursor,minDay?:string):Promise<{state:"ready"|"limited"|"unavailable";candidates:UpdateCandidate[]}>{
 const candidates:UpdateCandidate[]=[];let partial=false;
 if(!Number.isInteger(target)||target<1||target>25)return {state:"unavailable",candidates};
 try{
  let before=photoArchiveUpperBound(cursor,now);
  const floor=minDay?photoDayBounds(minDay).start:undefined;
  // At most target+8 day reads; every skipped day is explicit limited when needed.
  for(let i=0;i<target+8;i++){
   if(floor&&before<=floor)return {state:partial?"limited":"ready",candidates};
   const latest=await payload.find({collection:"photos",where:and(eligibleWhere,{publishedAt:{less_than:before,less_than_equal:now.toISOString(),...(floor?{greater_than_equal:floor}:{})}}),
    depth:0,draft:false,overrideAccess:false,limit:1,page:1,sort:["-publishedAt","id"],select:{publishedAt:true}});
   if(!Array.isArray(latest.docs)||latest.docs.length>1||(latest.page!=null&&latest.page!==1)||!Number.isSafeInteger(latest.totalDocs)||latest.totalDocs<latest.docs.length||(!latest.docs.length&&latest.totalDocs!==0)||latest.hasNextPage!==(latest.totalDocs>latest.docs.length))return {state:candidates.length?"limited":"unavailable",candidates};
   if(!latest.docs.length)return {state:partial?"limited":"ready",candidates};
   if(!Number.isSafeInteger(latest.docs[0].id)||latest.docs[0].id<=0)return {state:candidates.length?"limited":"unavailable",candidates};
   const day=photoDayFor(latest.docs[0].publishedAt,now);
   if(!day||photoDayBounds(day).start>=before||floor&&photoDayBounds(day).start<floor)return {state:candidates.length?"limited":"unavailable",candidates};
   before=photoDayBounds(day).start;
   const result=await readDay(payload,day,now);
   if(result.state!=="ready")partial=true;
   if(result.card)candidates.push({card:result.card,publicReady:true,publication:{value:day,precision:"civil"}});
   if(candidates.length>=target)return {state:partial?"limited":"ready",candidates};
  }
  return {state:"limited",candidates};
 }catch{return {state:candidates.length?"limited":"unavailable",candidates};}
}
