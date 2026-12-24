import {TASK_TARGETS,TASK_KIND_LABELS,TASK_STATE_LABELS,type TaskKind,type TaskState,type TaskTarget} from "./editor-task-contract";
import {FACT_TARGETS,factField,factStateLabels,type FactTargetType,type FactState} from "./fact-evidence-contract";
export const EDITORIAL_SIGNAL_LIMIT=8;
export type EditorialSignal={
 key:string;revision:number;source:"task"|"fact";reason:"overdue"|"ready_review"|"assigned"|"unassigned"|"due_fact";
 subject:string;state:string;href:string;dueAt:string|null;dueLocalDate:string|null;
};
export type EditorialSignals={total:number;records:EditorialSignal[];generatedAt:string};
export type EditorialSignalRow={
 key:string;revision:number;source:"task"|"fact";reason:EditorialSignal["reason"];source_id:string;
 target_type:string;target_id:number|null;kind:string|null;field_key:string|null;state:string;
 due_at:Date|null;due_date:string|null;total:number;
};
export const SIGNAL_LABELS:Record<EditorialSignal["reason"],string>={
 overdue:"Просроченная задача",ready_review:"Задача на проверке",assigned:"Назначенная задача",unassigned:"Задача без исполнителя",due_fact:"Факт требует проверки"
};
export function editorialSignalDto(row:EditorialSignalRow):EditorialSignal{
 // Only fixed labels and canonical references; no source URL, notes, reason text or actor/account metadata.
 if(row.source==="task"){
  const target=TASK_TARGETS[row.target_type as TaskTarget];
  const kind=TASK_KIND_LABELS[row.kind as TaskKind],state=TASK_STATE_LABELS[row.state as TaskState];
  if(!target||!kind||!state||!/^[1-9]\d{0,18}$/u.test(row.source_id))throw Error("Invalid task signal");
  return {key:row.key,revision:row.revision,source:row.source,reason:row.reason,subject:kind+" · "+target.label+(row.target_id?" #"+row.target_id:" (новый материал)"),state,
   href:"/admin/editor-tasks?task="+encodeURIComponent(row.source_id),dueAt:row.due_at?.toISOString()??null,dueLocalDate:null};
 }
 const type=row.target_type as FactTargetType,target=FACT_TARGETS[type],field=target?factField(type,row.field_key):null,state=factStateLabels[row.state as FactState];
 if(!target||!field||!state||!row.target_id)throw Error("Invalid fact signal");
 const query=new URLSearchParams({target:type,targetId:String(row.target_id),fieldKey:row.field_key!});
 return {key:row.key,revision:row.revision,source:row.source,reason:row.reason,subject:target.label+" #"+row.target_id+" · "+field.label,state,
  href:"/admin/fact-evidence?"+query.toString(),dueAt:null,dueLocalDate:row.due_date};
}