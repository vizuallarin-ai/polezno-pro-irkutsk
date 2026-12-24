import type { AdminViewServerProps } from "payload";
import { Gutter } from "@payloadcms/ui";
import { redirect } from "next/navigation";
import { buildPagePreviewModel } from "@/lib/admin/page-preview";
import type { RegistryPrincipal } from "@/lib/admin/page-field-registry";
import { PagePreviewPanel } from "./PagePreviewPanel";

export default function PagePreviewView({initPageResult}:AdminViewServerProps){
  const user=initPageResult.req.user;
  if(!user)redirect("/admin/login");
  const model=buildPagePreviewModel(user as RegistryPrincipal);
  if(!model)return <Gutter><h1>Доступ ограничен</h1></Gutter>;
  return <Gutter><PagePreviewPanel model={model}/></Gutter>;
}
