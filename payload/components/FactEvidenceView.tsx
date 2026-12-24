import type {AdminViewServerProps} from "payload";
import {Gutter} from "@payloadcms/ui";
import {redirect} from "next/navigation";
import {roleOf,type UserWithRole} from "../roles";
import {FactEvidencePanel} from "./FactEvidencePanel";
export default function FactEvidenceView({initPageResult}:AdminViewServerProps){
 const user=initPageResult.req.user;
 if(!user)redirect("/admin/login");
 const role=roleOf(user as UserWithRole);
 if(role!=="admin"&&role!=="editor"&&role!=="developer")return <Gutter><h1>Доступ ограничен</h1></Gutter>;
 return <Gutter><FactEvidencePanel canWrite={role!=="developer"}/></Gutter>;
}
