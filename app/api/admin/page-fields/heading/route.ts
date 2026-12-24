import {NextRequest} from "next/server";
import {revalidatePath,revalidateTag} from "next/cache";
import {APIError} from "payload";
import {getPayloadClient} from "@/lib/payload";
import {getAdminPageFields,type RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {parseHeadingSave} from "@/lib/admin/heading-edit-contract";
import {canDirectEdit,readHeading,saveHeading,HeadingConflict,HeadingUnchanged} from "@/lib/admin/heading-edit";
import {readLimitedJson,RequestBodyTooLargeError} from "@/lib/leads-request-guard.mjs";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
const authorized=(operator:RegistryPrincipal|null)=>operator&&getAdminPageFields(operator);
export async function GET(req:NextRequest){
  try{
    const payload=await getPayloadClient();const {user}=await payload.auth({headers:req.headers});
    const operator=user as RegistryPrincipal|null;
    if(!authorized(operator))return json({ok:false,error:"Forbidden"},operator?403:401);
    const field=req.nextUrl.searchParams.get("field")||"";
    if(field.length>160||!canDirectEdit(operator,field))return json({ok:false,error:"Not found"},404);
    return json({ok:true,snapshot:await readHeading(payload,operator!,field)});
  }catch{return json({ok:false,error:"Heading unavailable"},503);}
}
export async function PATCH(req:NextRequest){
  try{
    const expectedOrigin=new URL(process.env.NEXT_PUBLIC_SERVER_URL||req.nextUrl.origin).origin;
    if(req.headers.get("origin")!==expectedOrigin||req.headers.get("content-type")?.split(";")[0]!=="application/json")return json({ok:false,error:"Forbidden"},403);
    const payload=await getPayloadClient();const {user}=await payload.auth({headers:req.headers});
    const operator=user as RegistryPrincipal|null;
    if(!authorized(operator))return json({ok:false,error:"Forbidden"},operator?403:401);
    let raw:unknown;try{raw=await readLimitedJson(req,8192);}catch(e){return json({ok:false,error:"Invalid body"},e instanceof RequestBodyTooLargeError?413:400);}
    const command=parseHeadingSave(raw);
    if(!command)return json({ok:false,error:"Invalid heading"},400);
    if(!canDirectEdit(operator,command.field))return json({ok:false,error:"Not found"},404);
    const snapshot=await saveHeading(payload,operator!,command);
    let revalidation:"requested"|"unavailable"="requested";
    try{revalidatePath("/","layout");revalidateTag("cms:public-headings","max");}catch{revalidation="unavailable";}
    return json({ok:true,changed:true,snapshot,revalidation});
  }catch(e){
    if(e instanceof HeadingConflict)return json({ok:false,error:"Conflict",snapshot:e.snapshot},409);
    if(e instanceof HeadingUnchanged)return json({ok:true,changed:false,snapshot:e.snapshot,revalidation:"not-needed"});
    if(e instanceof APIError&&e.status===409)return json({ok:false,error:"Heading busy or locked"},409);
    if(e instanceof APIError&&[401,403].includes(e.status))return json({ok:false,error:"Forbidden"},403);
    return json({ok:false,error:"Heading write unavailable"},503);
  }
}
