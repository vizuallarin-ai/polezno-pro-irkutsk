import {cache} from "react";
import type {Payload} from "payload";
import {readPublicExploreMaterial,type ExploreMaterialView} from "@/lib/explore";
import {readPublicEvent} from "@/lib/events/registration-server";
import {isValidSlug} from "@/lib/slug";
import {catalogCardImageUrl,catalogPublicMedia} from "@/lib/catalog-card-media";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {PHOTO_PUBLISHED_WHERE} from "@/lib/cms-filters";
import {isCmsDocPublicReady} from "@/lib/content-readiness";
import {exactNativeCardPhoto,allowsNativeCardCover} from "@/lib/card-photo-framing";
import {projectNativePhoto} from "@/lib/photo-native-projection.server";
import {assertCompleteCatalogPage} from "./guest";
import type {PhotoDoc} from "@/lib/photo-adapter";
import type {PublicPhoto} from "@/types/photos";
import type {EditorialCardMedia} from "@/components/visual/editorial-card";

const mediaSelectors={visibility:true,filename:true,url:true,alt:true,width:true,height:true,caption:true,mimeType:true} as const;
export type TravelerArticleCover={media:EditorialCardMedia;photo?:PublicPhoto;canCover:boolean};

/** Same public relation/file identity as article cards. A native relation
 * cannot be replaced by a legacy alternate URL. Missing/ambiguous photo rights
 * do not authorize a new crop; an actual failed query reaches the error boundary. */
export async function readTravelerArticleCover(payload:Payload,article:ExploreMaterialView):Promise<TravelerArticleCover|undefined>{
 let media:EditorialCardMedia|undefined;
 if(article.coverMediaId!=null){
  const id=Number(article.coverMediaId);
  if(!Number.isSafeInteger(id)||id<=0)return;
  // A bounded public query distinguishes a missing/withdrawn relation from DB failure.
  const result=await payload.find({collection:"media",where:{and:[{id:{equals:id}},{visibility:{equals:"public"}}]},overrideAccess:false,depth:0,limit:2,select:mediaSelectors});
  assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,2);
  if(result.docs.length!==1)return;
  media=catalogPublicMedia(result.docs[0]);
  if(media?.id!==id||media?.url!==catalogCardImageUrl(article.coverUrl))return;
 }else{
  const url=catalogCardImageUrl(article.coverUrl);
  if(!url)return;
  if(url.startsWith("/images/"))return {media:{url,alt:article.title},canCover:false};
  const target=classifyMediaPath(url);
  if(target.kind!=="managed")return;
  const result=await payload.find({collection:"media",where:{and:[{filename:{equals:target.filename}},{visibility:{equals:"public"}}]},overrideAccess:false,depth:0,limit:2,select:mediaSelectors});
  assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,2);
  if(result.docs.length!==1)return;
  media=catalogPublicMedia(result.docs[0]);
  if(media?.url!==url)return;
 }
 if(!media||typeof media.id!=="number")return;
 const mediaId=media.id;
 const result=await payload.find({collection:"photos",where:{and:[PHOTO_PUBLISHED_WHERE,{image:{equals:mediaId}}]},overrideAccess:false,draft:false,depth:1,limit:2});
 assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,2);
 if(result.docs.length===0)return {media,canCover:false};
 // Multiple or mismatched credit records are not a basis for display/cropping.
 if(result.docs.length!==1)return;
 const raw=result.docs[0] as unknown as PhotoDoc;
 if(!isCmsDocPublicReady("photo",raw)||!exactNativeCardPhoto(raw,mediaId,media.url))return;
 const photo=projectNativePhoto(raw);
 if(catalogCardImageUrl(photo.originalImageUrl)!==media.url)return;
 return {media,photo,canCover:allowsNativeCardCover(raw,mediaId,media.url)};
}

export const travelerArticleDetail=cache(async(slug:string)=>{
 if(!isValidSlug(slug))return null;
 if(!process.env.DATABASE_URL)throw Error("article unavailable");
 const {getPayloadClient}=await import("@/lib/payload");
 const payload=await getPayloadClient();
 const article=await readPublicExploreMaterial(payload,slug);
 if(!article)return null;
 const cover=await readTravelerArticleCover(payload,article);
 return {article,cover};
});

export const travelerEventDetail=cache(async(slug:string)=>{
 if(!isValidSlug(slug))return null;
 if(!process.env.DATABASE_URL)throw Error("event unavailable");
 const {getPayloadClient}=await import("@/lib/payload");
 return readPublicEvent(await getPayloadClient(),slug);
});
