import type {AdminViewServerProps} from "payload";
import {Gutter} from "@payloadcms/ui";
import {redirect} from "next/navigation";
import {roleOf,type UserWithRole} from "../roles";
import {EditorTaskPanel} from "./EditorTaskPanel";
import {taskBigId} from "@/lib/admin/editor-task-contract";
export default function EditorTaskView({initPageResult,searchParams}:AdminViewServerProps){
 const user=initPageResult.req.user;
 if(!user)redirect("/admin/login");
 const role=roleOf(user as UserWithRole),actorId=Number(user.id);
 if((role!=="admin"&&role!=="editor"&&role!=="developer")||!Number.isSafeInteger(actorId)||actorId<=0)return <Gutter><h1>Доступ ограничен</h1></Gutter>;
 return <Gutter><EditorTaskPanel role={role} actorId={actorId} initialTaskId={taskBigId(searchParams?.task)}/></Gutter>;
}
