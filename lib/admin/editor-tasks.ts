import type {Client} from "pg";
import {createHash} from "node:crypto";
import {irkutskDay} from "@/lib/events/calendar";
import {factField,FACT_CITY,type FactState,type FactTargetType} from "./fact-evidence-contract";
import {effectiveFactState} from "./fact-review-policy";
import {confirmFactActor,FactRejected,type FactActor} from "./fact-evidence";
import {TASK_CITY,TASK_TARGETS,taskTarget,taskNativeHref,taskNativeVersionHref,taskDueAt,parseDueFactKey,allowedTaskTransition,isTaskTerminal,type TaskCommand,type TaskTarget,type TaskState,type TaskKind,type TaskPriority} from "./editor-task-contract";

const sqlIdent=(s:string)=>{if(!/^_?[a-z][a-z0-9_]*$/u.test(s))throw Error("Invalid configured task identifier");return '"'+s+'"';};
const tableFor=(target:TaskTarget)=>"public."+sqlIdent(TASK_TARGETS[target].table);
const digest=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const cleanLabel=(value:unknown)=>typeof value==="string"&&value.trim()?value.trim().slice(0,200):"Без названия";
type NativeRef={title:string;token:string;updatedAt:Date;versionId:number|null};
type TaskRow={id:string;city_id:string;target_type:TaskTarget;target_id:number|null;task_kind:TaskKind;reason:string;reason_key:string;fact_evidence_id:string|null;fact_revision:number|null;dedup_key:string|null;assigned_to:number|null;priority:TaskPriority;due_at:Date|null;state:TaskState;review_native_token:string|null;review_native_at:Date|null;review_version_id:number|null;submitted_by:number|null;revision:number;created_by:number;updated_by:number;created_at:Date;updated_at:Date};
type FactRow={id:string;city_id:string;target_type:FactTargetType;target_id:number;field_key:string;state:FactState;next_review_date:string|null;target_deleted:boolean;revision:number};
const TASK_SELECT="id::text,city_id,target_type,target_id,task_kind,reason,reason_key,fact_evidence_id::text,fact_revision,dedup_key,assigned_to,priority,due_at,state,review_native_token,review_native_at,review_version_id,submitted_by,revision,created_by,updated_by,created_at,updated_at";
async function withTx<T>(c:Client,a:FactActor,write:boolean,fn:()=>Promise<T>):Promise<T>{
 await c.query("BEGIN");try{await confirmFactActor(c,a,write);const result=await fn();await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}
}
async function currentNative(c:Client,target:TaskTarget,id:number,lock=false):Promise<NativeRef|null>{
 const config=TASK_TARGETS[target];
 const q=await c.query("SELECT "+sqlIdent(config.labelColumn)+"::text AS title,updated_at,extract(epoch from updated_at)::text AS epoch FROM "+tableFor(target)+" WHERE id=$1"+(lock?" FOR SHARE":""),[id]);
 const row=q.rows[0];if(!row)return null;
 const latest=config.versions?(await c.query("SELECT id,extract(epoch from updated_at)::text AS epoch FROM public."+sqlIdent(config.versions)+" WHERE parent_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 1"+(lock?" FOR SHARE":""),[id])).rows[0]:null;
 return {title:cleanLabel(row.title),token:digest([target,id,row.epoch,latest?.id??null,latest?.epoch??null]),updatedAt:row.updated_at,versionId:latest?.id??null};
}
function canRead(a:FactActor,row:TaskRow){return a.role!=="editor"||row.assigned_to===a.id;}
function requireRead(a:FactActor,row:TaskRow|undefined):TaskRow{if(!row||!canRead(a,row))throw new FactRejected(404);return row;}
async function taskById(c:Client,id:string,lock=false){return (await c.query<TaskRow>("SELECT "+TASK_SELECT+" FROM public.editor_tasks WHERE city_id=$1 AND id=$2"+(lock?" FOR UPDATE":""),[TASK_CITY,id])).rows[0];}
async function factById(c:Client,id:string,lock:"none"|"share"|"update"="none"){
 return (await c.query<FactRow>("SELECT id::text,city_id,target_type,target_id,field_key,state,next_review_date::text AS next_review_date,target_deleted,revision FROM public.fact_evidence WHERE city_id=$1 AND id=$2"+(lock==="share"?" FOR SHARE":lock==="update"?" FOR UPDATE":""),[FACT_CITY,id])).rows[0]??null;
}
function factRelation(row:TaskRow,fact:FactRow|null,today:string){
 if(!row.fact_evidence_id)return null;
 if(!fact||fact.target_deleted)return {state:"obsolete",factState:null,revision:fact?.revision??null};
 const state=effectiveFactState(fact.state,fact.next_review_date,today);
 return {state:fact.revision===row.fact_revision?(state==="verified"?"resolved":"pending"):state==="verified"?"resolved":"superseded",factState:state,revision:fact.revision};
}
function taskDto(row:TaskRow,title:string,native?:NativeRef|null,fact?:FactRow|null,today?:string){
 return {id:row.id,cityId:row.city_id,target:row.target_type,targetId:row.target_id,title,nativeHref:taskNativeHref(row.target_type,row.target_id),taskKind:row.task_kind,reason:row.reason,assignedTo:row.assigned_to,priority:row.priority,dueAt:row.due_at,state:row.state,revision:row.revision,createdBy:row.created_by,updatedBy:row.updated_by,createdAt:row.created_at,updatedAt:row.updated_at,
  reviewNativeAt:row.review_native_at,reviewVersionId:row.review_version_id,reviewVersionHref:taskNativeVersionHref(row.target_type,row.target_id,row.review_version_id),submittedBy:row.submitted_by,
  reviewStale:native===undefined?null:row.review_native_token!==null&&native?.token!==row.review_native_token,targetExists:native===undefined?null:row.target_id===null?null:!!native,
  factEvidenceId:row.fact_evidence_id,factRevision:row.fact_revision,dueFactKey:row.dedup_key,factRelation:today===undefined?null:factRelation(row,fact??null,today)};
}
async function currentAssignee(c:Client,a:FactActor,requested:number|null){
 const assignee=a.role==="editor"?a.id:requested;
 if(a.role==="editor"&&requested!==null&&requested!==a.id)throw new FactRejected(403);
 if(assignee!==null){const r=await c.query("SELECT id FROM public.users WHERE id=$1 AND role::text IN ('admin','editor') FOR SHARE",[assignee]);if(r.rowCount!==1)throw new FactRejected(400);}
 return assignee;
}
async function audit(c:Client,a:FactActor,id:string,action:string,old:TaskRow|null,note:string|null){
 await c.query("INSERT INTO public.editor_task_audit(task_id,revision,actor_id,action,note,previous_value,current_value) SELECT id,revision,$2,$3,$4,$5::jsonb,to_jsonb(editor_tasks) FROM public.editor_tasks WHERE id=$1",[id,a.id,action,note,old?JSON.stringify(old):null]);
}
const success=(row:{id:string;revision:number;state:TaskState},dedup=false)=>({ok:true,id:row.id,revision:row.revision,state:row.state,dedup});
async function activeByKey(c:Client,key:string){return (await c.query<TaskRow>("SELECT "+TASK_SELECT+" FROM public.editor_tasks WHERE city_id=$1 AND active_key=$2 FOR UPDATE",[TASK_CITY,key])).rows[0];}
async function insertTask(c:Client,a:FactActor,input:{target:TaskTarget;targetId:number|null;kind:TaskKind;reason:string;key:string;factId:string|null;factRevision:number|null;dedupKey:string|null;assignee:number|null;priority:TaskPriority;dueAt:string|null},action:"created"|"generated_fact"){
 const r=await c.query<TaskRow>("INSERT INTO public.editor_tasks(city_id,target_type,target_id,task_kind,reason,reason_key,fact_evidence_id,fact_revision,dedup_key,assigned_to,priority,due_at,created_by,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING "+TASK_SELECT,[TASK_CITY,input.target,input.targetId,input.kind,input.reason,input.key,input.factId,input.factRevision,input.dedupKey,input.assignee,input.priority,input.dueAt,a.id]);
 const row=r.rows[0];await audit(c,a,row.id,action,null,null);return success(row);
}
async function createTask(c:Client,a:FactActor,cmd:Extract<TaskCommand,{action:"create"}>){
 if(cmd.targetId!==null&&!await currentNative(c,cmd.target,cmd.targetId,true))throw new FactRejected(404);
 const assignee=await currentAssignee(c,a,cmd.assignedTo);
 const key="manual:"+digest([cmd.target,cmd.targetId,cmd.taskKind,cmd.reason.normalize("NFC").trim().replace(/\s+/gu," ").toLocaleLowerCase("ru")]);
 await c.query("SELECT pg_advisory_xact_lock(hashtext($1))",[key]);
 const old=await activeByKey(c,key);
 if(old){if(!canRead(a,old))throw new FactRejected(409);return success(old,true);}
 return insertTask(c,a,{target:cmd.target,targetId:cmd.targetId,kind:cmd.taskKind,reason:cmd.reason,key,factId:null,factRevision:null,dedupKey:null,assignee,priority:cmd.priority,dueAt:taskDueAt(cmd.dueDate)},"created");
}
async function generateFactTask(c:Client,a:FactActor,cmd:Extract<TaskCommand,{action:"generate_fact"}>,now:Date){
 const parsed=parseDueFactKey(cmd.dueKey);if(!parsed)throw new FactRejected(400);
 // Serialize all attempts for the same fact ID before locking any corresponding task.
 const fact=await factById(c,parsed.id,"update");if(!fact)throw new FactRejected(404);
 if(fact.revision!==parsed.revision||fact.target_deleted)throw new FactRejected(409);
 const today=irkutskDay(now),state=effectiveFactState(fact.state,fact.next_review_date,today);
 if(state==="verified")throw new FactRejected(409);
 const target=taskTarget(fact.target_type),field=factField(fact.target_type,fact.field_key);
 if(!target||!field)throw new FactRejected(400);
 // No native record lock here: the fact row lock coordinates logical due generation
 // and avoids reversing the native-edit → evidence-trigger lock order.
 const existing=(await c.query<TaskRow>("SELECT "+TASK_SELECT+" FROM public.editor_tasks WHERE city_id=$1 AND dedup_key=$2",[TASK_CITY,cmd.dueKey])).rows[0];
 if(existing){if(!canRead(a,existing))throw new FactRejected(409);return success(existing,true);}
 const key="fact:"+fact.id,prior=await activeByKey(c,key);
 if(prior){
  if(!canRead(a,prior))throw new FactRejected(409);
  // A new explicit generation supersedes an obsolete active task, not a successful review.
  const reason="Предыдущая версия доказательства устарела. Создаётся задача по текущей версии.";
  await c.query("UPDATE public.editor_tasks SET state='cancelled',revision=revision+1,updated_by=$2,updated_at=now() WHERE id=$1",[prior.id,a.id]);
  await audit(c,a,prior.id,"superseded",prior,reason);
 }
 const assignee=await currentAssignee(c,a,null);
 return insertTask(c,a,{target,targetId:fact.target_id,kind:"fact",reason:"Повторная проверка: "+field.label,key,factId:fact.id,factRevision:fact.revision,dedupKey:cmd.dueKey,assignee,priority:state==="unverified"?"normal":"high",dueAt:fact.next_review_date?taskDueAt(fact.next_review_date,true):taskDueAt(today)},"generated_fact");
}
async function modifyTask(c:Client,a:FactActor,cmd:Exclude<TaskCommand,{action:"create"|"generate_fact"}>,now:Date){
 // Preliminary scoped read gives immutable ref. Lock native first (native content trigger
 // acquires evidence second), then fact row, then task to prevent lock-order cycle.
 const pre=requireRead(a,await taskById(c,cmd.id));
 const needsRevision=cmd.action==="transition"&&(cmd.nextState==="ready_review"||cmd.nextState==="done");
 const nativeId=cmd.action==="attach"?cmd.targetId:pre.target_id;
 const native=(needsRevision||cmd.action==="attach")&&nativeId!==null?await currentNative(c,pre.target_type,nativeId,true):null;
 const fact=pre.fact_evidence_id?await factById(c,pre.fact_evidence_id,"share"):null;
 const row=requireRead(a,await taskById(c,cmd.id,true));
 if(row.revision!==cmd.baseRevision||row.target_type!==pre.target_type||row.target_id!==pre.target_id||row.fact_evidence_id!==pre.fact_evidence_id)throw new FactRejected(409);
 if(isTaskTerminal(row.state))throw new FactRejected(409);
 const finish=async(action:string,note:string|null)=>{
  await audit(c,a,row.id,action,row,note);const fresh=await taskById(c,row.id);if(!fresh)throw Error("Task lost");return success(fresh);
 };
 if(cmd.action==="note"){
  await c.query("UPDATE public.editor_tasks SET revision=revision+1,updated_by=$2,updated_at=now() WHERE id=$1",[row.id,a.id]);return finish("noted",cmd.note);
 }
 if(cmd.action==="plan"){
  if(a.role!=="admin")throw new FactRejected(403);
  const assignee=await currentAssignee(c,a,cmd.assignedTo),dueAt=cmd.dueDate&&row.due_at&&irkutskDay(row.due_at)===cmd.dueDate?row.due_at.toISOString():taskDueAt(cmd.dueDate);
  if(row.assigned_to===assignee&&row.priority===cmd.priority&&(row.due_at?.toISOString()??null)===dueAt&&!cmd.note)return success(row,true);
  await c.query("UPDATE public.editor_tasks SET assigned_to=$2,priority=$3,due_at=$4,revision=revision+1,updated_by=$5,updated_at=now() WHERE id=$1",[row.id,assignee,cmd.priority,dueAt,a.id]);return finish("planned",cmd.note);
 }
 if(cmd.action==="attach"){
  if(row.task_kind!=="create"||row.target_id!==null||row.state==="ready_review"||!native)throw new FactRejected(native?409:404);
  await c.query("UPDATE public.editor_tasks SET target_id=$2,revision=revision+1,updated_by=$3,updated_at=now() WHERE id=$1",[row.id,cmd.targetId,a.id]);return finish("attached",cmd.note);
 }
 if(!allowedTaskTransition(a.role,row.state,cmd.nextState,cmd.note))throw new FactRejected(a.role==="editor"&&["done","needs_changes","cancelled"].includes(cmd.nextState)?403:409);
 if(cmd.nextState==="ready_review"){
  if(row.target_id===null||!native)throw new FactRejected(409);
  await c.query("UPDATE public.editor_tasks SET state=$2,review_native_token=$3,review_native_at=$4,review_version_id=$5,submitted_by=$6,revision=revision+1,updated_by=$6,updated_at=now() WHERE id=$1",[row.id,cmd.nextState,native.token,native.updatedAt,native.versionId,a.id]);
 }else if(cmd.nextState==="done"){
  // Do not update publication state or native content. Approval pertains only to the actual saved review revision.
  if(!native||native.token!==row.review_native_token)throw new FactRejected(409);
  if(row.fact_evidence_id){
   if(!fact||fact.target_deleted||fact.revision<=(row.fact_revision??0)||effectiveFactState(fact.state,fact.next_review_date,irkutskDay(now))!=="verified")throw new FactRejected(409);
  }
  await c.query("UPDATE public.editor_tasks SET state='done',revision=revision+1,updated_by=$2,updated_at=now() WHERE id=$1",[row.id,a.id]);
 }else if(cmd.nextState==="cancelled"){
  await c.query("UPDATE public.editor_tasks SET state='cancelled',revision=revision+1,updated_by=$2,updated_at=now() WHERE id=$1",[row.id,a.id]);
 }else{
  await c.query("UPDATE public.editor_tasks SET state=$2,review_native_token=NULL,review_native_at=NULL,review_version_id=NULL,submitted_by=NULL,revision=revision+1,updated_by=$3,updated_at=now() WHERE id=$1",[row.id,cmd.nextState,a.id]);
 }
 return finish("transitioned",cmd.note);
}
export async function runEditorTaskCommand(c:Client,a:FactActor,cmd:TaskCommand,now=new Date()){
 return withTx(c,a,true,()=>cmd.action==="create"?createTask(c,a,cmd):cmd.action==="generate_fact"?generateFactTask(c,a,cmd,now):modifyTask(c,a,cmd,now));
}
export async function readEditorTask(c:Client,a:FactActor,id:string,now=new Date()){
 return withTx(c,a,false,async()=>{
  const row=requireRead(a,await taskById(c,id)),native=row.target_id!==null?await currentNative(c,row.target_type,row.target_id):null;
  const fact=row.fact_evidence_id?await factById(c,row.fact_evidence_id):null;
  const history=await c.query("SELECT id::text,revision,actor_id,action,note,created_at,previous_value->>'state' AS previous_state,current_value->>'state' AS state,previous_value->>'assigned_to' AS previous_assignee,current_value->>'assigned_to' AS assigned_to,current_value->>'review_version_id' AS review_version_id,current_value->>'review_native_at' AS review_native_at FROM public.editor_task_audit WHERE task_id=$1 ORDER BY revision DESC LIMIT 50",[id]);
  return {role:a.role,actorId:a.id,today:irkutskDay(now),task:taskDto(row,native?.title??(row.target_id===null?"Новая запись":"Объект удалён"),native,fact,irkutskDay(now)),history:history.rows};
 });
}
export async function listEditorTasks(c:Client,a:FactActor,page:number,state:TaskState|"active"|"all",mine:boolean){
 return withTx(c,a,false,async()=>{
  const values:unknown[]=[TASK_CITY],conds=["city_id=$1"];
  if(a.role==="editor"||mine){values.push(a.id);conds.push("assigned_to=$"+values.length);}
  if(state==="active")conds.push("state NOT IN ('done','cancelled')");else if(state!=="all"){values.push(state);conds.push("state=$"+values.length);}
  const where=" WHERE "+conds.join(" AND "),count=await c.query("SELECT count(*)::int AS total FROM public.editor_tasks"+where,values);
  const rows=(await c.query<TaskRow>("SELECT "+TASK_SELECT+" FROM public.editor_tasks"+where+" ORDER BY (state IN ('done','cancelled')),CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,due_at NULLS LAST,updated_at DESC,id DESC LIMIT 30 OFFSET $"+(values.length+1),[...values,(page-1)*30])).rows;
  const records=[];
  for(const row of rows){const native=row.target_id!==null?await currentNative(c,row.target_type,row.target_id):null;records.push(taskDto(row,native?.title??(row.target_id===null?"Новая запись":"Объект удалён")));}
  return {role:a.role,actorId:a.id,cityId:TASK_CITY,total:count.rows[0].total,page,records};
 });
}
export async function listEditorTaskTargets(c:Client,a:FactActor,target:TaskTarget,q:string,page:number){
 return withTx(c,a,false,async()=>{
  const label=sqlIdent(TASK_TARGETS[target].labelColumn),table=tableFor(target),where=q?" WHERE "+label+" ILIKE $1":"",values=q?["%"+q+"%"]:[];
  const count=await c.query("SELECT count(*)::int AS total FROM "+table+where,values);
  const records=await c.query("SELECT id,left(coalesce("+label+",''),200) AS title FROM "+table+where+" ORDER BY "+label+",id LIMIT 20 OFFSET $"+(values.length+1),[...values,(page-1)*20]);
  return {total:count.rows[0].total,page,records:records.rows};
 });
}
export async function listEditorTaskStaff(c:Client,a:FactActor){
 return withTx(c,a,false,async()=>{
  if(a.role!=="admin")throw new FactRejected(403);
  const r=await c.query("SELECT id,role::text,left(trim(regexp_replace(coalesce(name,'') ,'[[:cntrl:]]',' ','g')),80) AS name FROM public.users WHERE role::text IN ('admin','editor') ORDER BY role,id LIMIT 100");
  return {staff:r.rows};
 });
}
