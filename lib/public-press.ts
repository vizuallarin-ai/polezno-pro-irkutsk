import { getPayloadClient } from "@/lib/payload";
import { publishedPassportMedia,type PassportMedia } from "@/lib/passport-media";
import { cache } from "react";
export const getPublicPress = cache(async():Promise<{items:PassportMedia[];unavailable:boolean}>=>{
 if(!process.env.DATABASE_URL)return {items:[],unavailable:false};
 try {
 const payload=await getPayloadClient();
 const data=await payload.find({collection:"passport-pages",where:{and:[{key:{equals:"project"}},{status:{equals:"published"}}]},draft:false,depth:1,limit:1,overrideAccess:true});
 const project=data.docs[0];
 return {items:publishedPassportMedia(project?.mediaCoverageEnabled===true,(project?.mediaCoverage||[]) as unknown as PassportMedia[]),unavailable:false};
 }catch{return {items:[],unavailable:true};}
});
