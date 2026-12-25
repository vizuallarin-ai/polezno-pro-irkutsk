import pg from "pg";
import type {Payload,Where} from "payload";
import {roleOf} from "@/payload/roles";
import {canReadRelated,relatedRecordSummary} from "./city-related-view";
import {numericId} from "./page-records";
import type {RegistryPrincipal} from "./page-field-registry";
import {readPartnerFactReadiness,type FactActor} from "./fact-evidence";
import {asPassportRow,partnerCompleteness,passportEditionCompleteness,passportMediaReadiness,passportSetReadiness,presentText} from "./passport-readiness-model";
type State="complete"|"limited"|"unavailable";
type MediaState="missing"|"unresolved"|"private"|"public-reference"|"public-no-url"|"unknown";
type CategoryState="missing"|"unresolved"|"published"|"not-published"|"unknown";
export type PassportQuery={page:number;id:number|null};
export function canReadPassportReadiness(u:RegistryPrincipal|null|undefined):u is RegistryPrincipal{return canReadRelated(u);}
export function parsePassportQuery(params:URLSearchParams):PassportQuery|null{
 if([...params.keys()].some(k=>!["page","id"].includes(k)||params.getAll(k).length!==1))return null;
 const page=params.get("page")||"1",id=params.get("id")||null;
 if(!/^[1-9]\d{0,2}$/.test(page)||Number(page)>250)return null;
 if(id!==null&&(!/^[1-9]\d{0,9}$/.test(id)||Number(id)>2147483647||Number(page)!==1))return null;
 return {page:Number(page),id:id===null?null:Number(id)};
}
type FactRow=Awaited<ReturnType<typeof readPartnerFactReadiness>>[number];
type FactReader=(actor:FactActor,ids:readonly number[],now:Date)=>Promise<FactRow[]>;
async function facts(actor:FactActor,ids:readonly number[],now:Date){
 if(!process.env.DATABASE_URL)throw Error("Evidence unavailable");
 const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});
 try{await c.connect();return await readPartnerFactReadiness(c,actor,ids,now);}finally{await c.end().catch(()=>undefined);}
}
const refId=(v:unknown)=>numericId(typeof v==="object"&&v!==null?asPassportRow(v).id:v);
const absent=(x:unknown)=>x===null||x===undefined;
type Point={id:string;label:string;status:string;editHref:string|null;selection:ReturnType<typeof partnerCompleteness>;facts:Array<{key:string;label:string;recorded:boolean;state:FactRow["state"]|"unavailable";checkedDate:string|null;nextReviewDate:string|null;claimCurrent:boolean|null;href:string}>;category:CategoryState;stampMedia:MediaState};
type Edition={key:string;id:string|null;label:string;status:string|null;editHref:string|null;completeness:ReturnType<typeof passportEditionCompleteness>|null;heroMedia:MediaState;media:ReturnType<typeof passportMediaReadiness>|null;state:State};
const EDITIONS=[["project","О проекте"],["adult","Взрослый паспорт"],["child","Детский паспорт"]] as const;
const PAGE=30;
export async function getPassportReadiness(payload:Payload,user:RegistryPrincipal,query:PassportQuery,now:Date=new Date(),readFacts:FactReader=facts){
 if(!canReadPassportReadiness(user))throw Error("Forbidden");
 const role=roleOf(user) as FactActor["role"];
 const actor={role,id:numericId(user.id)!};
 const pointRows=new Map<string,Record<string,unknown>>(),editionRows=new Map<string,Record<string,unknown>>();
 const points:Point[]=[],editions:Edition[]=[];
 let pointState:State="complete",editionState:State="complete",factState:State="complete",mediaState:State="complete",categoryState:State="complete";
 let total:number|null=null,hasNext=false,completePublishedSet:boolean|null=null;
 try{
  const where:Where=query.id===null?{}:{id:{equals:query.id}};
  const result=await payload.find({collection:"partners",user,overrideAccess:false,depth:0,draft:false,page:query.page,limit:PAGE,sort:"id",where,select:{name:true,status:true,adult:true,child:true,category:true,address:true,latitude:true,longitude:true,openingHours:true,stampLocation:true,stampConditions:true,stampImage:true,benefits:true,benefitConditions:true,url:true}});
  total=result.totalDocs;hasNext=result.hasNextPage===true;if(hasNext)pointState="limited";
  for(const doc of result.docs){
   const r=asPassportRow(doc),summary=relatedRecordSummary("partners",r);
   if(!summary){pointState="limited";continue;}pointRows.set(summary.ref.id,r);
   const selection=partnerCompleteness(r);
   points.push({id:summary.ref.id,label:summary.label,status:summary.status,editHref:role==="developer"?null:"/admin/collections/partners/"+summary.ref.id,selection,
    facts:selection.fields.map(f=>({...f,state:"unavailable",checkedDate:null,nextReviewDate:null,claimCurrent:null,href:"/admin/fact-evidence?"+new URLSearchParams({target:"partners",targetId:summary.ref.id,fieldKey:f.key})})),category:"unknown",stampMedia:"unknown"});
  }
 }catch{pointState="unavailable";}
 try{
  const result=await payload.find({collection:"passport-pages",user,overrideAccess:false,depth:0,draft:false,limit:20,sort:"id",select:{key:true,status:true,title:true,summary:true,description:true,rules:true,purchaseText:true,purchaseUrl:true,heroImage:true,mediaCoverageEnabled:true,mediaCoverage:{status:true,outlet:true,title:true,url:true,type:true,image:true}}});
  const rows=result.docs.map(asPassportRow);
  if(result.hasNextPage)editionState="limited";
  completePublishedSet=passportSetReadiness(rows,result.hasNextPage===true);
  for(const [key,label] of EDITIONS){
   const matches=rows.filter(r=>r.key===key);
   if(matches.length!==1){
    const state=matches.length===0&&!result.hasNextPage?"complete":"limited";
    if(state==="limited")editionState="limited";
    editions.push({key,id:null,label,status:null,editHref:null,completeness:null,heroMedia:"unknown",media:null,state});continue;
   }
   const r=matches[0],id=numericId(r.id);
   if(id==null){editionState="limited";editions.push({key,id:null,label,status:null,editHref:null,completeness:null,heroMedia:"unknown",media:null,state:"limited"});continue;}
   const media=key==="project"?passportMediaReadiness(r.mediaCoverageEnabled,r.mediaCoverage):null;
   if(media?.limited)editionState="limited";
   editionRows.set(key,r);editions.push({key,id:String(id),label,status:typeof r.status==="string"?r.status:null,editHref:role==="developer"?null:"/admin/collections/passport-pages/"+id,completeness:passportEditionCompleteness(r),heroMedia:"unknown",media,state:media?.limited?"limited":"complete"});
  }
 }catch{editionState="unavailable";}
 if(points.length){
  try{
   const records=await readFacts(actor,points.map(p=>Number(p.id)),now),map=new Map(records.map(f=>[f.targetId+":"+f.fieldKey,f]));
   for(const p of points)for(const fact of p.facts){
    const row=map.get(p.id+":"+fact.key);
    if(!row){factState="limited";continue;}
    fact.state=row.state;fact.checkedDate=row.checkedDate;fact.nextReviewDate=row.nextReviewDate;fact.claimCurrent=row.claimCurrent;
   }
  }catch{factState="unavailable";}
 }else if(pointState==="unavailable")factState="unavailable";
 const mediaIds=[...new Set([...pointRows.values()].map(r=>refId(r.stampImage)).concat([...editionRows.values()].map(r=>refId(r.heroImage))).filter((id):id is number=>id!==null))];
 const media=new Map<number,Record<string,unknown>>();
 if(mediaIds.length){
  try{const result=await payload.find({collection:"media",user,overrideAccess:false,depth:0,draft:false,limit:mediaIds.length,where:{id:{in:mediaIds}},select:{visibility:true,url:true,filename:true}});
   if(result.hasNextPage)mediaState="limited";
   for(const doc of result.docs){const row=asPassportRow(doc),id=numericId(row.id);if(id!==null&&mediaIds.includes(id))media.set(id,row);}
  }catch{mediaState="unavailable";}
 }
 function attachment(value:unknown):MediaState{
  if(absent(value))return "missing";const id=refId(value);if(id===null)return "unresolved";
  const record=media.get(id);if(!record)return mediaState!=="complete"?"unknown":"unresolved";
  return record.visibility==="public"?(presentText(record.url)?"public-reference":"public-no-url"):record.visibility==="private"?"private":"unknown";
 }
 const catIds=[...new Set([...pointRows.values()].map(r=>refId(r.category)).filter((id):id is number=>id!==null))],categories=new Map<number,string>();
 if(catIds.length){
  try{const result=await payload.find({collection:"passport-categories",user,overrideAccess:false,depth:0,draft:false,limit:catIds.length,where:{id:{in:catIds}},select:{status:true}});
   if(result.hasNextPage)categoryState="limited";
   for(const doc of result.docs){const row=asPassportRow(doc),id=numericId(row.id);if(id!==null&&catIds.includes(id)&&typeof row.status==="string")categories.set(id,row.status);}
  }catch{categoryState="unavailable";}
 }
 for(const p of points){
  const r=pointRows.get(p.id)!;p.stampMedia=attachment(r.stampImage);
  const c=refId(r.category),status=c!==null?categories.get(c):undefined;
  p.category=absent(r.category)?"missing":c===null?"unresolved":status!==undefined?status==="published"?"published":"not-published":categoryState!=="complete"?"unknown":"unresolved";
 }
 for(const e of editions){const r=editionRows.get(e.key);if(r)e.heroMedia=attachment(r.heroImage);}
 const state=pointState==="unavailable"&&editionState==="unavailable"?"unavailable":[pointState,editionState,factState,mediaState,categoryState].some(s=>s!=="complete")?"limited":"complete";
 return {state,generatedAt:now.toISOString(),pointState,editionState,factState,mediaState,categoryState,completePublishedSet,page:query.page,total,hasNext,points,editions};
}

