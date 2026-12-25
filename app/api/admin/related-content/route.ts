import type {NextRequest} from "next/server";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadRelated,parseRelatedQuery,listRelatedRoots,getRelatedView} from "@/lib/admin/city-related-view";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
export async function GET(req:NextRequest){
 try{
 const payload=await getPayloadClient();
 const operator=(await payload.auth({headers:req.headers})).user as RegistryPrincipal|null;
 if(!canReadRelated(operator))return json({ok:false,error:"Forbidden"},operator?403:401);
 const query=parseRelatedQuery(req.nextUrl.searchParams);
 if(!query)return json({ok:false,error:"Invalid query"},400);
 if(query.id===null)return json({ok:true,result:await listRelatedRoots(payload,operator,query.collection,query.q)});
 const result=await getRelatedView(payload,operator,query.collection,query.id);
 return json({ok:result.state!=="missing"&&result.state!=="unavailable",result},result.state==="missing"?404:result.state==="unavailable"?503:200);
 }catch{return json({ok:false,error:"Unavailable"},503);}
}

