import type { Payload, Where } from "payload";
import { getAdminPageFields, resolvePageFieldTarget, type RegistryPrincipal, type RecordSelection } from "./page-field-registry";
import type { CollectionSlug, RegistryField } from "./page-field-registry";
import type { RecordDetail, RecordList, RecordSummary, Usage, MediaReadiness } from "./page-record-types";
import { PAGE_SURFACES } from "./page-field-locations";
import { isCmsDocPublicReady, isDemoPublicMarker } from "@/lib/content-readiness";
import { isValidSlug } from "@/lib/slug";
import { readEditorialCrop } from "@/lib/editorial-crop";

import { ARTICLE_PUBLISHED_WHERE, PHOTO_PUBLISHED_WHERE } from "@/lib/cms-filters";

type Row=Record<string,unknown>;
const rowOf=(v:unknown):Row=>typeof v==="object"&&v!==null&&!Array.isArray(v)?v as Row:{};
const txt=(v:unknown)=>typeof v==="string"?v:"";
export const numericId=(v:unknown):number|null=>{
  const raw=typeof v==="number"?v:typeof v==="string"&&/^[1-9][0-9]{0,15}$/.test(v)?Number(v):NaN;
  return Number.isSafeInteger(raw)&&raw>0?raw:null;
};
const refId=(v:unknown)=>numericId(typeof v==="object"&&v!==null?rowOf(v).id:v);
const exactSlug=(v:unknown)=>typeof v==="string"&&v.length<=160&&isValidSlug(v)?v:null;
const labelKey=(collection:CollectionSlug)=>collection==="media"?"filename":["guides","partners","passport-categories"].includes(collection)?"name":"title";
const nativeOnly=new Set<CollectionSlug>(["guides","passport-pages","partners","passport-categories","business-services"]);
const listingSelect=(collection:CollectionSlug):Record<string,true>=>{
  if(collection==="media")return {filename:true,alt:true,visibility:true};
  const key=labelKey(collection);
  if(collection==="places")return {[key]:true,slug:true};
  if(collection==="guides")return {[key]:true,slug:true,isActive:true};
  if(collection==="partners")return {[key]:true,status:true};
  if(collection==="passport-pages")return {[key]:true,key:true,status:true};
  return {[key]:true,slug:true,status:true,...(collection==="articles"?{_status:true}:{}),...(collection==="photos"?{moderationStatus:true,permissionConfirmed:true,rightsType:true}:{}),...(collection==="makers"?{placementStatus:true}:{})} as Record<string,true>;
};
export function collectionField(user:RegistryPrincipal|null|undefined,fieldId:string):RegistryField|null{
  const field=getAdminPageFields(user)?.find(f=>f.id===fieldId);
  return field?.owner.kind==="collection"?field:null;
}
export function displayRecord(collection:CollectionSlug,row:Row):RecordSummary|null{
  const id=numericId(row.id);if(!id)return null;
  if(collection==="media"&&row.visibility!=="public")return null;
  const name=collection==="media"?txt(row.alt)||txt(row.filename):txt(row[labelKey(collection)]);
  // Only the editorial title/label, never private media data or raw documents.
  const label=(name.trim()||`Запись #${id}`).slice(0,200);
  const status=collection==="media"||collection==="places"?"check-required":collection==="guides"?(row.isActive===true?"published":"not-published"):
    row.status==="published"&&(collection!=="articles"||row._status==="published")&&(collection!=="photos"||row.moderationStatus==="approved")&&(collection!=="makers"||row.placementStatus==="active")?"published":"not-published";
  return {id:String(id),label,status};
}
export function photoRightsConfirmed(row:Row){return row.permissionConfirmed===true&&typeof row.rightsType==="string"&&row.rightsType.trim()!==""&&row.rightsType!=="unknown";}
export function mediaFileState(row:Row):Pick<MediaReadiness,"file"|"crop">{
  const url=txt(row.url);
  const ready=row.visibility==="public"&&url.startsWith("/")&&!url.startsWith("//")&&!isDemoPublicMarker(url)&&![txt(row.filename),txt(row.alt)].some(isDemoPublicMarker);
  const raster=/^image\/(jpeg|png|webp)$/.test(txt(row.mimeType))&&typeof row.width==="number"&&row.width>0&&typeof row.height==="number"&&row.height>0;
  return {file:ready?"public-ready":"incomplete",crop:!raster?"not-supported":row.editorialCrop==null?"default":readEditorialCrop(row.editorialCrop)?"configured":"invalid"};
}
function collectionFrom(field:RegistryField):CollectionSlug{
  if(field.owner.kind!=="collection")throw Error("collection field required");
  return field.owner.slug;
}
function listWhere(collection:CollectionSlug,q:string,record?:number):Where{
  const parts:Where[]=[];
  if(collection==="media")parts.push({visibility:{equals:"public"}});
  if(record!==undefined)parts.push({id:{equals:record}});
  if(q)parts.push(collection==="media"?{or:[{filename:{contains:q}},{alt:{contains:q}}]}:{[labelKey(collection)]:{contains:q}});
  return parts.length===0?{}:parts.length===1?parts[0]:{and:parts};
}
export async function listPageRecords(payload:Payload,user:RegistryPrincipal,field:RegistryField,q:string,page:number):Promise<RecordList>{
  const authorized=collectionField(user,field.id);if(!authorized)throw Error("field access denied");field=authorized;
  const collection=collectionFrom(field);
  const result=await payload.find({collection,overrideAccess:false,user,depth:0,draft:false,select:listingSelect(collection),where:listWhere(collection,q),limit:20,page,sort:labelKey(collection)});
  return {records:result.docs.flatMap(doc=>{const summary=displayRecord(collection,rowOf(doc));return summary?[summary]:[]}),page,total:result.totalDocs,hasNext:result.hasNextPage};
}
const sameId=(doc:unknown,id:number)=>!!doc&&numericId(rowOf(doc).id)===id;
const publicMediaFields:Partial<Record<CollectionSlug,readonly string[]>>={
  articles:["coverImage","seo.image"],routes:["cover","seo.image","routePoints[].image"],
  excursions:["cover","seo.image"],photos:["image","seo.image"],events:["coverImage","seo.image"],
  products:["gallery[].image","seo.image"],makers:["avatar","coverImage","seo.image"],
  "ar-postcards":["coverImage","postcardImage","animationVideo","animationPosterImage","audioFile","seo.image"],
};
function relationValues(row:unknown,path:string):unknown[]{
  const [head,...tail]=path.split(".");
  if(head.endsWith("[]")){
    const arr=rowOf(row)[head.slice(0,-2)];
    return Array.isArray(arr)?arr.flatMap(v=>tail.length?relationValues(v,tail.join(".")):[v]):[];
  }
  const v=rowOf(row)[head];
  return tail.length?relationValues(v,tail.join(".")):[v];
}
export function publicMediaRefsReady(collection:CollectionSlug,row:Row,staffRow?:Row):boolean{
  const paths=publicMediaFields[collection]||[];
  const valid=(ref:unknown)=>ref==null||(typeof ref==="object"&&refId(ref)!==null&&rowOf(ref).visibility==="public");
  return paths.every(path=>{const exposed=relationValues(row,path);if(!exposed.every(valid))return false;if(!staffRow)return true;const expected=relationValues(staffRow,path).filter(ref=>ref!=null).map(refId);const actual=exposed.filter(ref=>ref!=null).map(refId);return expected.every(id=>id!==null)&&expected.length===actual.length&&expected.every((id,i)=>id===actual[i]);})&&(collection!=="photos"||row.image!=null);
}
async function publicDocumentMediaReady(payload:Payload,user:RegistryPrincipal,collection:CollectionSlug,id:number):Promise<boolean>{
  const paths=publicMediaFields[collection];if(!paths)return true;
  const select=Object.fromEntries(paths.map(path=>[path.split(".")[0].replace("[]",""),true])) as Record<string,true>;
  const [response,staff]=await Promise.all([payload.find({collection,overrideAccess:false,draft:false,depth:2,limit:1,where:{id:{equals:id}},select}),payload.find({collection,overrideAccess:false,user,draft:false,depth:0,limit:1,where:{id:{equals:id}},select})]);
  return sameId(response.docs[0],id)&&sameId(staff.docs[0],id)&&publicMediaRefsReady(collection,rowOf(response.docs[0]),rowOf(staff.docs[0]));
}

async function verifyPublicRecord(payload:Payload,user:RegistryPrincipal,collection:CollectionSlug,row:Row,id:number):Promise<boolean>{
  const slug=exactSlug(row.slug);
  if(!slug)return false;
  const summary=displayRecord(collection,row);
  if(collection!=="places"&&summary?.status!=="published")return false;
  if(collection==="photos"&&!photoRightsConfirmed(row))return false;
  if(!await publicDocumentMediaReady(payload,user,collection,id))return false;
  switch(collection){
    case "articles": {const {getExploreMaterial}=await import("@/lib/explore");const v=await getExploreMaterial(slug);return v?.source==="cms"&&sameId(v,id);}
    case "routes": {const {getRoutePageData}=await import("@/lib/routes");const v=await getRoutePageData(slug);return v.source==="cms"&&sameId(v.route,id);}
    case "excursions": return sameId(await (await import("@/lib/excursions")).getExcursionBySlug(slug),id);
    case "photos": return sameId(await (await import("@/lib/photos")).getPhotoBySlug(slug),id);
    case "products": return sameId(await (await import("@/lib/souvenirs")).getProductBySlug(slug),id);
    case "makers": return sameId(await (await import("@/lib/souvenirs")).getMakerBySlug(slug),id);
    case "ar-postcards": return sameId(await (await import("@/lib/ar-postcards")).getArPostcardBySlug(slug),id);
    case "places": {
      // Public Place projection omits inaccessible media. Keep the existing stricter editor preview gate by comparing native staff refs.
      const [places, staff] = await Promise.all([(await import("@/lib/discovery")).publicPlaces(),payload.find({collection:"places",overrideAccess:false,user,depth:0,limit:1,where:{id:{equals:id}},select:{photos:true}})]);
      const expected=relationValues(staff.docs[0],"photos[].image").map(refId);
      return sameId(staff.docs[0],id)&&places.some(p=>sameId(p,id)&&p.slug===slug&&expected.length===p.photos.length&&expected.every((ref,i)=>ref!==null&&ref===p.photos[i]?.image.id));
    }
    case "events":{
      // Exact same published/readiness predicate as the current detail page; additionally anonymous ACL.
      const res=await payload.find({collection:"events",overrideAccess:false,depth:1,draft:false,limit:1,
        where:{and:[{id:{equals:id}},{slug:{equals:slug}},{status:{equals:"published"}}]},
        select:{slug:true,title:true,status:true,description:true,coverImage:true,seo:true}});
      return sameId(res.docs[0],id)&&isCmsDocPublicReady("event",res.docs[0]);
    }
    default:return false;
  }
}
function asRecordSelection(collection:CollectionSlug,row:Row,publicReady:boolean):RecordSelection{
  return {collection,id:numericId(row.id)!,slug:txt(row.slug),key:txt(row.key),status:txt(row.status),_status:txt(row._status),moderationStatus:txt(row.moderationStatus),placementStatus:txt(row.placementStatus),isActive:row.isActive===true,visibility:txt(row.visibility),publicReady};
}
export function exactRecordHref(user:RegistryPrincipal,field:RegistryField,record:RecordSelection):string|undefined{
  const ix=field.locations.findIndex(l=>{const surface=PAGE_SURFACES[l.surface];return "collection" in surface&&surface.collection===record.collection});
  if(ix<0)return undefined;
  return resolvePageFieldTarget(user,field.id,ix,record)?.canonicalHref||undefined;
}
async function verifiedMediaUses(payload:Payload,user:RegistryPrincipal,row:Row):Promise<Usage[]>{
  const id=numericId(row.id);
  if(!id||mediaFileState(row).file!=="public-ready"||mediaFileState(row).crop==="not-supported")return [];
  const uses:Usage[]=[];
  const fields=getAdminPageFields(user)||[];
  const allowed=(key:string)=>fields.find(f=>f.id===key);
  const add=(usage:Usage)=>{if(!uses.some(x=>x.href===usage.href&&x.editHref===usage.editHref&&x.label===usage.label))uses.push(usage);};
  const articleField=allowed("articles:coverImage");
  if(articleField){
    const {getExploreMaterial,getFeaturedExploreMaterials}=await import("@/lib/explore");
    const result=await payload.find({collection:"articles",overrideAccess:false,user,depth:0,draft:false,
      where:{and:[ARTICLE_PUBLISHED_WHERE,{coverImage:{equals:id}}]},limit:12,
      select:{title:true,slug:true,status:true,_status:true,coverImage:true}});
    const featured=await getFeaturedExploreMaterials(3);
    for(const doc of result.docs){
      const r=rowOf(doc),recordId=numericId(r.id),slug=exactSlug(r.slug);
      if(!recordId||!slug||refId(r.coverImage)!==id)continue;
      if(!await publicDocumentMediaReady(payload,user,"articles",recordId))continue;
      const actual=await getExploreMaterial(slug);
      if(actual?.source!=="cms"||!sameId(actual,recordId)||numericId(actual.coverMediaId)!==id||!actual.coverUrl)continue;
      const selection=asRecordSelection("articles",r,true);
      const href=exactRecordHref(user,articleField,selection),editHref=resolvePageFieldTarget(user,articleField.id,0,selection)?.editHref;
      if(href&&editHref){
        add({label:"Обложка статьи: "+txt(r.title),href,editHref,crop:"supported",rights:"not-verified"});
        if(featured.some(m=>m.source==="cms"&&sameId(m,recordId)&&numericId(m.coverMediaId)===id&&!!m.coverUrl))
          add({label:"Главная · карточка статьи: "+txt(r.title),href:"/",editHref,crop:"supported",rights:"not-verified"});
      }
    }
  }
  const photoField=allowed("photos:image");
  if(photoField){
    const {getHomeHeroPhoto,getPhotoBySlug,getPublishedPhotos}=await import("@/lib/photos");
    const result=await payload.find({collection:"photos",overrideAccess:false,user,depth:0,draft:false,
      where:{and:[PHOTO_PUBLISHED_WHERE,{image:{equals:id}}]},limit:12,
      select:{title:true,slug:true,status:true,moderationStatus:true,permissionConfirmed:true,rightsType:true,image:true}});
    const [hero,archive]=await Promise.all([getHomeHeroPhoto(),getPublishedPhotos()]);
    for(const doc of result.docs){
      const r=rowOf(doc),recordId=numericId(r.id),slug=exactSlug(r.slug);
      if(!recordId||!slug||refId(r.image)!==id||!photoRightsConfirmed(r))continue;
      if(!await publicDocumentMediaReady(payload,user,"photos",recordId))continue;
      const actual=await getPhotoBySlug(slug);
      if(!sameId(actual,recordId)||!actual?.originalImageUrl)continue;
      const selection=asRecordSelection("photos",r,true);
      const href=exactRecordHref(user,photoField,selection),editHref=resolvePageFieldTarget(user,photoField.id,0,selection)?.editHref;
      if(href&&editHref){
        add({label:"Карточка фото · оригинал: "+txt(r.title),href,editHref,crop:"original",rights:"confirmed-photo"});
        if(sameId(hero,recordId)&&hero?.imageUrl&&!hero.imageUrl.includes("map-preview.svg"))
          add({label:"Главная · главное фото: "+txt(r.title),href:"/",editHref,crop:"supported",rights:"confirmed-photo"});
        if(archive.some(p=>sameId(p,recordId)))
          add({label:"Архив фото · входит в набор без фильтра: "+txt(r.title),href:"/explore/photos",editHref,crop:"supported",rights:"confirmed-photo"});
      }
    }
  }
  const authorField=allowed("site-settings:authorPhoto");
  if(authorField){
    const settings=await payload.findGlobal({slug:"site-settings",depth:1,overrideAccess:false,user,select:{authorPhoto:true}});
    const ref=rowOf(settings.authorPhoto);
    if(refId(ref)===id&&ref.visibility==="public"&&txt(ref.url)&&!txt(ref.url).endsWith("founder-portrait.svg")){
      const actual=await (await import("@/lib/site-settings")).getSiteSettings();
      if(actual.authorPhotoUrl===ref.url){
        const editHref=resolvePageFieldTarget(user,authorField.id)?.editHref;
        if(editHref)for(const href of ["/","/about"])add({label:(href==="/"?"Главная":"О проекте")+" · портрет автора",href,editHref,crop:"supported",rights:"not-verified"});
      }
    }
  }
  return uses;
}
export async function getPageRecord(payload:Payload,user:RegistryPrincipal,field:RegistryField,id:number):Promise<RecordDetail|null>{
  const authorized=collectionField(user,field.id);if(!authorized)throw Error("field access denied");field=authorized;
  const collection=collectionFrom(field);
  const select:Record<string,true>=collection==="media"?{...listingSelect(collection),url:true,mimeType:true,width:true,height:true,editorialCrop:true}:listingSelect(collection);
  const result=await payload.find({collection,overrideAccess:false,user,depth:0,draft:false,select,where:listWhere(collection,"",id),limit:1});
  const doc=result.docs[0];if(!doc)return null;
  const row=rowOf(doc);const summary=displayRecord(collection,row);
  if(!summary||numericId(row.id)!==id)return null;
  const selection=asRecordSelection(collection,row,false);
  const editHref=resolvePageFieldTarget(user,field.id,0,selection)?.editHref;
  if(!editHref)return null;
  if(collection==="media"){
    const state=mediaFileState(row);
    let uses:Usage[]=[];let usageStatus:MediaReadiness["usageStatus"]="checked";
    try{uses=await verifiedMediaUses(payload,user,row);}catch{usageStatus="unavailable";}
    return {id:summary.id,label:summary.label,editHref,readiness:"native-only",media:{...state,uses,usageStatus,partial:true}};
  }
  if(nativeOnly.has(collection))return {id:summary.id,label:summary.label,editHref,readiness:"native-only"};
  if(summary.status==="not-published")return {id:summary.id,label:summary.label,editHref,readiness:"not-published"};
  const verified=await verifyPublicRecord(payload,user,collection,row,id).catch(()=>false);
  const previewHref=verified?exactRecordHref(user,field,{...selection,publicReady:true}):undefined;
  return {id:summary.id,label:summary.label,editHref,readiness:previewHref?"verified-public":"not-verified",...(previewHref?{previewHref}:{})};
}
