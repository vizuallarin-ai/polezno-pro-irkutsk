import {cache} from "react";
import {catalogCardImageUrl,catalogPublicMedia} from "@/lib/catalog-card-media";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import type {EditorialCardMedia} from "@/components/visual/editorial-card";
import type {ArticleCardMaterial} from "@/lib/article-card-presentation";
const selectors={visibility:true,filename:true,url:true,alt:true,width:true,height:true,caption:true,mimeType:true} as const;
/** Public article lists may read only the public relation, not privileged raw
 * media or its staff-only sourceReference. A private/missing relation fails
 * closed to the common type visual; no alternate cover can resurrect it. */
const resolve=cache(async (coverId:string|null|undefined,coverUrl:string|null|undefined,source:ArticleCardMaterial["source"],title:string):Promise<EditorialCardMedia|undefined>=>{
 if(coverId!=null){
  const id=Number(coverId);if(!Number.isSafeInteger(id)||id<=0||!process.env.DATABASE_URL)return;
  try{const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
   const raw=await payload.findByID({collection:"media",id,overrideAccess:false,depth:0,select:selectors});
   return catalogPublicMedia(raw);
  }catch{return;}
 }
 const url=catalogCardImageUrl(coverUrl);if(!url)return;
 if(url.startsWith("/images/"))return {url,alt:title};
 if(source!=="cms"||!process.env.DATABASE_URL)return;
 const target=classifyMediaPath(url);if(target.kind!=="managed")return;
 try{const {getPayloadClient}=await import("@/lib/payload");const payload=await getPayloadClient();
  const rows=await payload.find({collection:"media",where:{and:[{filename:{equals:target.filename}},{visibility:{equals:"public"}}]},overrideAccess:false,depth:0,limit:2,select:selectors});
  return rows.docs.length===1?catalogPublicMedia(rows.docs[0]):undefined;
 }catch{return;}
});
export function getCatalogArticleMedia(material:ArticleCardMaterial){
 return resolve(material.coverMediaId,material.coverUrl,material.source,material.title);
}
