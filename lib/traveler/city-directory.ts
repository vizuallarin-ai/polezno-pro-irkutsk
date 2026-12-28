import {cache} from "react";
import {getPayloadClient} from "@/lib/payload";
import {completePublicPlaces} from "@/lib/discovery";
import {isDemoPublicMarker} from "@/lib/content-readiness";
import {PUBLISHED_STATUS_WHERE} from "@/lib/cms-filters";
import {publicRouteFromRecord} from "@/lib/routes";
import {isR1PassportRoute,attachR1PassportStamps} from "@/lib/route-passport-stamps";
import {isValidSlug} from "@/lib/slug";
import {assertCompleteCatalogPage,MAX_CATALOG_PER_KIND} from "./guest";
import type {Route} from "@/lib/data/routes";

/** Exact same anonymous CMS admission gates as canonical public pages. No demo
 * fallback and no error-to-empty conversion. Never pass a raw record to UI. */
export const travelerPlaces=cache(async()=>{
 return (await completePublicPlaces()).filter(p=>!isDemoPublicMarker(p.slug)&&!isDemoPublicMarker(p.title));
});
export const travelerRoutes=cache(async()=>{
 if(!process.env.DATABASE_URL)throw Error("catalog unavailable");
 const payload=await getPayloadClient();
 const result=await payload.find({collection:"routes",where:PUBLISHED_STATUS_WHERE,draft:false,overrideAccess:false,depth:2,limit:MAX_CATALOG_PER_KIND,sort:["_order","title","id"]});
 assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,MAX_CATALOG_PER_KIND);
 return result.docs.map(publicRouteFromRecord).filter((route):route is Route=>route!==null);
});
export const travelerRouteDetail=cache(async(slug:string)=>{
 if(!isValidSlug(slug))return null;
 if(!process.env.DATABASE_URL)throw Error("catalog unavailable");
 const payload=await getPayloadClient();
 const result=await payload.find({collection:"routes",where:{and:[PUBLISHED_STATUS_WHERE,{slug:{equals:slug}}]},draft:false,overrideAccess:false,depth:2,limit:2});
 assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,2);
 if(result.docs.length>1)throw Error("ambiguous route");
 const route=publicRouteFromRecord(result.docs[0]);
 if(!route||!isR1PassportRoute(route))return route;
 // Same canonical partner source; failure never invents a stamp.
 try{const {getPublishedPartners}=await import("@/lib/passport-public-data");const partners=await getPublishedPartners();return partners?attachR1PassportStamps(route,partners):route;}catch{return route;}
});
