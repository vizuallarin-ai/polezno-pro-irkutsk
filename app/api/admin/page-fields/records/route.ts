import { getPayloadClient } from "@/lib/payload";
import type { RegistryPrincipal } from "@/lib/admin/page-field-registry";
import { getAdminPageFields } from "@/lib/admin/page-field-registry";
import { collectionField, getPageRecord, listPageRecords, numericId } from "@/lib/admin/page-records";

export const dynamic="force-dynamic";
export const revalidate=0;
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow"};
const json=(value:object,status=200)=>Response.json(value,{status,headers});
export async function GET(request:Request){
  try{
    const payload=await getPayloadClient();
    const {user}=await payload.auth({headers:request.headers});
    const operator=user as RegistryPrincipal|null;
    if(!operator)return json({ok:false,error:"Authentication required"},401);
    if(!getAdminPageFields(operator))return json({ok:false,error:"Access denied"},403);
    const p=new URL(request.url).searchParams;
    const fieldId=p.get("field")||"";
    if(fieldId.length>160)return json({ok:false,error:"Invalid field"},400);
    const field=collectionField(operator,fieldId);
    if(!field)return json({ok:false,error:"Not found"},404);
    const idRaw=p.get("record"),q=(p.get("q")||"").trim(),pageRaw=p.get("page")||"1";
    if(q.length>100||!/^[1-9][0-9]?$/.test(pageRaw)||Number(pageRaw)>50)return json({ok:false,error:"Invalid query"},400);
    if(idRaw!==null){
      const id=numericId(idRaw);if(!id)return json({ok:false,error:"Invalid record"},400);
      const detail=await getPageRecord(payload,operator,field,id);
      return detail?json({ok:true,detail}):json({ok:false,error:"Not found"},404);
    }
    return json({ok:true,...await listPageRecords(payload,operator,field,q,Number(pageRaw))});
  }catch{return json({ok:false,error:"Record verification unavailable"},503);}
}
