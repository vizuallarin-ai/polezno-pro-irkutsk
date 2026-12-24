import {TASK_TARGETS_V1} from "./editor-task-targets-v1";
import {validCalendarDay,irkutskMidnight,addCalendarDays} from "@/lib/events/calendar";
export const TASK_CITY="irkutsk" as const;
export const TASK_TARGETS=TASK_TARGETS_V1;
export type TaskTarget=keyof typeof TASK_TARGETS;
export const TASK_TARGET_TYPES=Object.keys(TASK_TARGETS) as TaskTarget[];
export const TASK_KINDS=["create","update","review","fact","photo","right","link","localization"] as const;
export const TASK_PRIORITIES=["low","normal","high","urgent"] as const;
export const TASK_STATES=["todo","in_progress","needs_changes","ready_review","done","cancelled"] as const;
export type TaskKind=typeof TASK_KINDS[number];
export type TaskPriority=typeof TASK_PRIORITIES[number];
export type TaskState=typeof TASK_STATES[number];
export type TaskActorRole="admin"|"editor"|"developer";
export const TASK_KIND_LABELS:Record<TaskKind,string>={create:"Создать материал",update:"Обновить материал",review:"Редакционная проверка",fact:"Проверить факт",photo:"Фотография",right:"Права медиа",link:"Ссылка",localization:"Локализация"};
export const TASK_PRIORITY_LABELS:Record<TaskPriority,string>={low:"Низкий",normal:"Обычный",high:"Высокий",urgent:"Срочный"};
export const TASK_STATE_LABELS:Record<TaskState,string>={todo:"К выполнению",in_progress:"В работе",needs_changes:"На доработке",ready_review:"На проверке",done:"Выполнено",cancelled:"Отменено"};
export function taskTarget(value:unknown):TaskTarget|null{return typeof value==="string"&&Object.hasOwn(TASK_TARGETS,value)?value as TaskTarget:null;}
export function taskObjectId(value:unknown):number|null{
 const n=typeof value==="string"&&/^[1-9]\d{0,9}$/u.test(value)?Number(value):value;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>0&&n<=2147483647?n:null;
}
export function taskBigId(value:unknown):string|null{return typeof value==="string"&&/^[1-9]\d{0,18}$/u.test(value)&&BigInt(value)<=BigInt("9223372036854775807")?value:null;}
const member=<T extends readonly string[]>(value:unknown,arr:T):value is T[number]=>typeof value==="string"&&arr.includes(value);
const plain=(v:unknown)=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const allowed=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k));
function text(v:unknown,max:number,required=false):string|null|undefined{
 if(v==null||v==="")return required?undefined:null;
 if(typeof v!=="string"||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(v))return undefined;
 return v.trim()||(required?undefined:null);
}
function optDate(v:unknown):string|null|undefined{return v==null||v===""?null:validCalendarDay(v)&&v<="2100-12-31"?v:undefined;}
function optId(v:unknown):number|null|undefined{return v==null||v===""?null:taskObjectId(v)??undefined;}
export type TaskCommand=
 | {action:"create";target:TaskTarget;targetId:number|null;taskKind:TaskKind;reason:string;assignedTo:number|null;priority:TaskPriority;dueDate:string|null}
 | {action:"generate_fact";dueKey:string}
 | {action:"transition";id:string;baseRevision:number;nextState:TaskState;note:string|null}
 | {action:"plan";id:string;baseRevision:number;assignedTo:number|null;priority:TaskPriority;dueDate:string|null;note:string|null}
 | {action:"attach";id:string;baseRevision:number;targetId:number;note:string|null}
 | {action:"note";id:string;baseRevision:number;note:string};
export function parseTaskCommand(input:unknown):TaskCommand|null{
 const v=plain(input);if(!v)return null;
 if(v.action==="create"){
  if(!allowed(v,["action","target","targetId","taskKind","reason","assignedTo","priority","dueDate"]))return null;
  const target=taskTarget(v.target),id=optId(v.targetId),assignee=optId(v.assignedTo),reason=text(v.reason,1000,true),dueDate=optDate(v.dueDate);
  if(!target||id===undefined||assignee===undefined||typeof reason!=="string"||dueDate===undefined||!member(v.taskKind,TASK_KINDS)||!member(v.priority,TASK_PRIORITIES)||(id===null&&v.taskKind!=="create"))return null;
  return {action:"create",target,targetId:id,taskKind:v.taskKind,reason,assignedTo:assignee,priority:v.priority,dueDate};
 }
 if(v.action==="generate_fact"){
  if(!allowed(v,["action","dueKey"])||typeof v.dueKey!=="string"||!parseDueFactKey(v.dueKey))return null;
  return {action:"generate_fact",dueKey:v.dueKey};
 }
 const id=taskBigId(v.id),revision=v.baseRevision;
 if(!id||typeof revision!=="number"||!Number.isInteger(revision)||revision<1||revision>=2147483647)return null;
 const note=text(v.note,1000,v.action==="note");if(note===undefined)return null;
 const base={id,baseRevision:revision};
 if(v.action==="transition"&&allowed(v,["action","id","baseRevision","nextState","note"])&&member(v.nextState,TASK_STATES))return {action:"transition",...base,nextState:v.nextState,note};
 if(v.action==="note"&&allowed(v,["action","id","baseRevision","note"])&&typeof note==="string")return {action:"note",...base,note};
 if(v.action==="attach"&&allowed(v,["action","id","baseRevision","targetId","note"])){
  const targetId=taskObjectId(v.targetId);return targetId?{action:"attach",...base,targetId,note}:null;
 }
 if(v.action==="plan"&&allowed(v,["action","id","baseRevision","assignedTo","priority","dueDate","note"])&&member(v.priority,TASK_PRIORITIES)){
  const assignee=optId(v.assignedTo),dueDate=optDate(v.dueDate);return assignee!==undefined&&dueDate!==undefined?{action:"plan",...base,assignedTo:assignee,priority:v.priority,dueDate,note}:null;
 }
 return null;
}
export function parseDueFactKey(value:string):{id:string;revision:number}|null{
 const m=value.match(/^fact-evidence:([1-9]\d{0,18}):([1-9]\d{0,9})$/u);if(!m)return null;
 const id=taskBigId(m[1]),revision=Number(m[2]);return id&&revision<=2147483647?{id,revision}:null;
}
export const isTaskTerminal=(state:TaskState)=>state==="done"||state==="cancelled";
export function allowedTaskTransition(role:TaskActorRole,state:TaskState,next:TaskState,note:string|null):boolean{
 if(role==="developer"||isTaskTerminal(state))return false;
 if(next==="in_progress")return state==="todo"||state==="needs_changes";
 if(next==="ready_review")return state==="in_progress";
 if(role!=="admin")return false;
 if(next==="needs_changes"||next==="done")return state==="ready_review"&&!!note;
 return next==="cancelled"&&!!note;
}
/** Manual deadlines are end-of-date in Irkutsk. Due fact dates mean review due at start of that date. */
export function taskDueAt(date:string|null,fromFact=false):string|null{
 if(!date)return null;return fromFact?irkutskMidnight(date):new Date(Date.parse(irkutskMidnight(addCalendarDays(date,1)))-1).toISOString();
}
export function taskNativeHref(target:TaskTarget,id:number|null):string{
 return "/admin/collections/"+target+"/"+(id===null?"create":String(id));
}
export function taskNativeVersionHref(target:TaskTarget,id:number|null,version:number|null):string|null{
 return id&&version&&TASK_TARGETS[target].versions?taskNativeHref(target,id)+"/versions/"+version:null;
}
