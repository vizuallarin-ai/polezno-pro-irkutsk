import type {NextRequest} from "next/server";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadMediaRights,getMediaRightsReport,parseRightsQuery} from "@/lib/admin/media-rights-coverage";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
export async function GET(req:NextRequest){
  try{
    const payload=await getPayloadClient();
    const {user}=await payload.auth({headers:req.headers});
    const operator=user as RegistryPrincipal|null;
    if(!canReadMediaRights(operator))return json({ok:false,error:"Forbidden"},operator?403:401);
    const query=parseRightsQuery(req.nextUrl.searchParams);
    if(!query)return json({ok:false,error:"Invalid query"},400);
    const report=await getMediaRightsReport(payload,operator,query);
    if(report.state==="unavailable")return json({ok:false,error:"Coverage unavailable"},503);
    return json({ok:true,report});
  }catch{return json({ok:false,error:"Coverage unavailable"},503);}
}
