import { getPayloadClient } from "@/lib/payload";
import { getAdminPageFields, getSurfaceTemplate, resolvePageFieldTarget, type RegistryPrincipal } from "@/lib/admin/page-field-registry";
import type { UserWithRole } from "@/payload/roles";

export const dynamic="force-dynamic";
export const revalidate=0;
const privateHeaders={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow"};

/** DEV-05 discovery only. No documents/values, URLs from user input, or writes.
 * Later editor stages must fetch the selected document under Payload ACL. */
export async function GET(request:Request){
  const payload=await getPayloadClient();
  const {user}=await payload.auth({headers:request.headers});
  const operator=user as RegistryPrincipal|null;
  const fields=getAdminPageFields(operator);
  if(!fields)return Response.json({ok:false,error:"Authentication required"},{status:401,headers:privateHeaders});
  return Response.json({ok:true,schemaVersion:1,fields:fields.map(field=>({
    ...field,edit:resolvePageFieldTarget(operator,field.id)?.editHref,
    locations:field.locations.map(location=>({...location,routeTemplate:getSurfaceTemplate(location.surface)})),
  }))},{headers:privateHeaders});
}
