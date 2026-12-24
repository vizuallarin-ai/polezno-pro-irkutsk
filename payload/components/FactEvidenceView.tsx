import type {AdminViewServerProps} from "payload";
import {Gutter} from "@payloadcms/ui";
import {redirect} from "next/navigation";
import {roleOf,type UserWithRole} from "../roles";
import {FactEvidencePanel} from "./FactEvidencePanel";
import {factRef} from "@/lib/admin/fact-evidence-contract";
export default function FactEvidenceView({initPageResult,searchParams}:AdminViewServerProps){
 const user=initPageResult.req.user;
 if(!user)redirect("/admin/login");
 const role=roleOf(user as UserWithRole);
 if(role!=="admin"&&role!=="editor"&&role!=="developer")return <Gutter><h1>Доступ ограничен</h1></Gutter>;
 return <Gutter><FactEvidencePanel canWrite={role!=="developer"} initialRef={factRef(searchParams?.target,searchParams?.targetId,searchParams?.fieldKey)}/></Gutter>;
}
