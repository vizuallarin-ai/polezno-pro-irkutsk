import {addCalendarDays,irkutskDay,validCalendarDay} from "@/lib/events/calendar";
import {FACT_SOURCE_KINDS,FACT_STATES,factField,factRef,type FactRef,type FactSourceKind,type FactState} from "./fact-evidence-contract";
export type ReviewCommand=FactRef&{baseRevision:number;claimToken:string;state:FactState;sourceKind:FactSourceKind|null;sourceUrl:string|null;sourceNote:string|null;checkedDate:string|null;nextReviewDate:string|null;comment:string|null};
const keys=new Set(["target","targetId","fieldKey","baseRevision","claimToken","state","sourceKind","sourceUrl","sourceNote","checkedDate","nextReviewDate","comment"]);
function text(value:unknown,max:number):string|null|undefined {
 if(value==null||value==="")return null;
 if(typeof value!=="string"||value.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value))return undefined;
 return value.trim()||null;
}
export function normalizeFactSourceUrl(value:unknown):string|null|undefined {
 const s=text(value,2048);if(s==null)return s;
 // No fetch, preview, resolver or server-side network access for editorial citations.
 if(/[\s\u0000-\u001f\u007f]/u.test(s)||!/^https?:\/\//iu.test(s))return undefined;
 try{const u=new URL(s);if(!["http:","https:"].includes(u.protocol)||!u.hostname||u.username||u.password||u.href.length>2048)return undefined;return u.href;}catch{return undefined;}
}
export function parseReviewCommand(input:unknown):ReviewCommand|null {
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const v=input as Record<string,unknown>;if(Object.keys(v).some(k=>!keys.has(k)))return null;
 const ref=factRef(v.target,v.targetId,v.fieldKey);
 if(!ref||typeof v.baseRevision!=="number"||!Number.isSafeInteger(v.baseRevision)||v.baseRevision<0||v.baseRevision>=2147483647||
 typeof v.claimToken!=="string"||!/^[a-f0-9]{64}$/u.test(v.claimToken)||!(FACT_STATES as readonly unknown[]).includes(v.state))return null;
 const sourceKind=v.sourceKind==null||v.sourceKind===""?null:(FACT_SOURCE_KINDS as readonly unknown[]).includes(v.sourceKind)?v.sourceKind as FactSourceKind:undefined;
 const sourceUrl=normalizeFactSourceUrl(v.sourceUrl),sourceNote=text(v.sourceNote,2000),comment=text(v.comment,2000);
 if([sourceKind,sourceUrl,sourceNote,comment].some(x=>x===undefined))return null;
 const date=(value:unknown)=>value==null||value===""?null:validCalendarDay(value)?value:undefined;
 const checkedDate=date(v.checkedDate),nextReviewDate=date(v.nextReviewDate);
 if(checkedDate===undefined||nextReviewDate===undefined)return null;
 return {...ref,baseRevision:v.baseRevision,claimToken:v.claimToken,state:v.state as FactState,sourceKind:sourceKind!,sourceUrl:sourceUrl!,sourceNote:sourceNote!,comment:comment!,checkedDate,nextReviewDate};
}
export function claimPresent(claim:unknown):boolean {
 if(!claim||typeof claim!=="object"||Array.isArray(claim))return false;
 return Object.values(claim).some(v=>typeof v==="string"?v.trim().length>0:v!=null);
}
/** Date-only city civil dates; explicit human check, never auto-mark an old record verified.
 * Scheduled event review should be no later than its future start date (same-day check may be reviewed tomorrow).
 */
export function reviewPolicy(command:ReviewCommand,claim:unknown,now=new Date()):{nextReviewDate:string|null}|null {
 const today=irkutskDay(now),{checkedDate,state,sourceKind,sourceUrl,sourceNote,comment}=command;
 if(checkedDate&&checkedDate>today)return null;
 if(state==="verified"&&(!checkedDate||!sourceKind||(!sourceUrl&&!sourceNote)||!claimPresent(claim)))return null;
 if(state==="verified" && command.fieldKey==="coordinates"){
  const point=claim as {latitude?:unknown;longitude?:unknown};
  if(typeof point.latitude!=="number"||typeof point.longitude!=="number"||!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||Math.abs(point.latitude)>90||Math.abs(point.longitude)>180||(point.latitude===0&&point.longitude===0))return null;
 }
 if(state==="verified"&&command.target==="events"&&command.fieldKey==="schedule"){
  const schedule=claim as {startDate?:unknown;endDate?:unknown};
  if(typeof schedule.startDate!=="string"||!Number.isFinite(Date.parse(schedule.startDate))||
     (schedule.endDate!=null&&(typeof schedule.endDate!=="string"||!Number.isFinite(Date.parse(schedule.endDate))||Date.parse(schedule.endDate)<Date.parse(schedule.startDate))))return null;
 }
 if(state==="disputed"&&!comment)return null;
 if(state==="outdated"&&!checkedDate)return null;
 if((sourceUrl||sourceNote)&&!sourceKind)return null;
 if(command.nextReviewDate&&!checkedDate)return null;
 let nextReviewDate=command.nextReviewDate;
 if(checkedDate){
  const f=factField(command.target,command.fieldKey);if(!f)return null;
  let latest=addCalendarDays(checkedDate,f.intervalDays);
  if(command.target==="events"&&command.fieldKey==="schedule"&&claim&&typeof claim==="object"){
   const start=(claim as Record<string,unknown>).startDate;
   if(typeof start==="string"&&Number.isFinite(Date.parse(start))){
    const day=irkutskDay(new Date(start));
    if(day>checkedDate&&day<latest)latest=day;
   }
  }
  if(nextReviewDate&&(nextReviewDate<=checkedDate||nextReviewDate>latest))return null;
  if(state==="verified"&&!nextReviewDate)nextReviewDate=latest;
 }
 return {nextReviewDate};
}
export function effectiveFactState(state:FactState,nextReviewDate:string|null,today:string):FactState{
 return state==="verified"&&nextReviewDate!==null&&nextReviewDate<=today?"outdated":state;
}
export function dueFactKey(id:string,revision:number):string{return "fact-evidence:"+id+":"+revision;}
