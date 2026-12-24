import type {NextRequest} from "next/server";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadCurated,getCuratedReadiness} from "@/lib/admin/curated-readiness";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
export async function GET(req:NextRequest){
 try{
 const payload=await getPayloadClient();
 const operator=(await payload.auth({headers:req.headers})).user as RegistryPrincipal|null;
 if(!canReadCurated(operator))return json({ok:false,error:"Forbidden"},operator?403:401);
 if([...req.nextUrl.searchParams.keys()].length)return json({ok:false,error:"Invalid query"},400);
 const report=await getCuratedReadiness(payload,operator);
 return json({ok:report.state!=="unavailable",report},report.state==="unavailable"?503:200);
 }catch{return json({ok:false,error:"Unavailable"},503);}
}

