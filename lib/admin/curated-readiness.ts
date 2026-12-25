import type {Payload} from "payload";
import {roleOf} from "@/payload/roles";
import type {RegistryPrincipal} from "./page-field-registry";
import {canReadRelated,loadRelatedPublicIndex,relatedPublicMembership,relatedRecordSummary,relatedRecordSelect} from "./city-related-view";
import {NATIVE_ASSOCIATIONS,diagnoseNativeAssociation,canonicalCityRef,refKey,type CanonicalCityRef,type CityCollection,type NativeAssociation,type PublicTargetIndex} from "./city-association-contract";
type Row=Record<string,unknown>;
type State="complete"|"limited"|"unavailable";
type Target=NonNullable<ReturnType<typeof relatedRecordSummary>>;
type SelectionState="catalog-present"|"edition-only"|"not-in-catalog"|"unresolved"|"unknown";
type RefResult={ref:CanonicalCityRef;record:Target|null;occurrences:number;state:SelectionState};
type Selector={path:string;target:CityCollection;meaning:NativeAssociation["meaning"];state:State;items:RefResult[];malformedCount:number};
type Group={key:string;label:string;source:"home"|"passport";recordId:string|null;nativeStatus:string|null;scope:State;editHref:string|null;selectors:Selector[]};
const approved=NATIVE_ASSOCIATIONS.filter(a=>a.meaning==="curation"||a.meaning==="standalone-place-selection"||a.meaning==="edition-selection");
const HOME_GROUPS=[
 ["guest","Гости города","homeContent.scenarios.guest."],["local","Жители города","homeContent.scenarios.local."],
 ["team","Команды","homeContent.scenarios.team."],["learn","Узнать город","homeContent.scenarios.learn."],
 ["places","Места для самостоятельного посещения","homeContent.sections.places"],
 ["baikal","Байкал","homeContent.sections.baikal."],["club","Клуб краеведов","homeContent.sections.club."],
] as const;
const EDITIONS=[["project","О проекте"],["adult","Взрослый паспорт"],["child","Детский паспорт"]] as const;
const LIMIT=60;
const row=(x:unknown):Row=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:{};
export function canReadCurated(user:RegistryPrincipal|null|undefined):user is RegistryPrincipal{return canReadRelated(user);}
function selectors(record:unknown,fields:readonly NativeAssociation[]):Selector[]{
 return fields.map(a=>{
  const d=diagnoseNativeAssociation(a,record);
  return {path:a.path,target:a.target,meaning:a.meaning,state:d.malformedCount||d.refs.length>LIMIT?"limited":"complete",malformedCount:d.malformedCount,items:d.refs.slice(0,LIMIT).map(v=>({ref:v.ref,record:null,occurrences:v.occurrences,state:"unknown"}))};
 });
}
export function classifyCuratedRef({ref,record,meaning,sourcePublic,index,readFailed}:{ref:CanonicalCityRef;record:Target|null;meaning:NativeAssociation["meaning"];sourcePublic:boolean;index:PublicTargetIndex;readFailed:boolean}):SelectionState{
 if(readFailed)return "unknown";
 if(!record)return "unresolved";
 const state=relatedPublicMembership(ref,index);
 if(state==="present")return "catalog-present";
 if(state==="absent-in-complete-index"){
  if(meaning==="edition-selection"&&ref.collection==="places"&&sourcePublic)return "edition-only";
  return "not-in-catalog";
 }
 return "unknown";
}
export async function getCuratedReadiness(payload:Payload,user:RegistryPrincipal){
 if(!canReadCurated(user))throw Error("Forbidden");
 const role=roleOf(user),groups:Group[]=[],index=await loadRelatedPublicIndex();
 const homeScope=role==="editor"?"not-permitted":"included";
 if(homeScope==="included"){
  try{
   const source=await payload.findGlobal({slug:"site-settings",user,overrideAccess:false,depth:0,select:{homeContent:true}});
   // An absent homeContent is not silently interpreted as a complete selection.
   if(!source||!source.homeContent)throw Error("Home selection unavailable");
   for(const [key,label,prefix] of HOME_GROUPS){
    const fields=approved.filter(a=>a.source==="site-settings"&&(key==="places"?a.path===prefix:a.path.startsWith(prefix)));
    groups.push({key:"home:"+key,label,source:"home",recordId:null,nativeStatus:null,scope:"complete",editHref:role==="admin"?"/admin/globals/site-settings":null,selectors:selectors(source,fields)});
   }
  }catch{groups.push({key:"home:unavailable",label:"Подборки главной",source:"home",recordId:null,nativeStatus:null,scope:"unavailable",editHref:null,selectors:[]});}
 }
 try{
  const result=await payload.find({collection:"passport-pages",user,overrideAccess:false,depth:0,draft:false,select:{key:true,status:true,title:true,places:true,routes:true,articles:true},limit:20,sort:"id"});
  const fields=approved.filter(a=>a.source==="passport-pages");
  for(const [key,label] of EDITIONS){
   const rows=result.docs.filter(doc=>doc.key===key);
   if(rows.length!==1){groups.push({key:"passport:"+key,label,source:"passport",recordId:null,nativeStatus:null,scope:rows.length===0&&!result.hasNextPage?"complete":"limited",editHref:null,selectors:[]});continue;}
   const doc=rows[0],ref=canonicalCityRef("passport-pages",doc.id);
   if(!ref){groups.push({key:"passport:"+key,label,source:"passport",recordId:null,nativeStatus:null,scope:"limited",editHref:null,selectors:[]});continue;}
   groups.push({key:"passport:"+key,label,source:"passport",recordId:ref.id,nativeStatus:doc.status,scope:result.hasNextPage?"limited":"complete",editHref:role==="developer"?null:"/admin/collections/passport-pages/"+ref.id,selectors:selectors(doc,fields)});
  }
 }catch{groups.push({key:"passport:unavailable",label:"Подборки паспорта",source:"passport",recordId:null,nativeStatus:null,scope:"unavailable",editHref:null,selectors:[]});}
 const refs=new Map<string,CanonicalCityRef>();
 for(const g of groups)for(const s of g.selectors)for(const item of s.items)refs.set(refKey(item.ref),item.ref);
 const resolved=new Map<string,Target>(),failed=new Set<string>();
 for(const c of [...new Set([...refs.values()].map(r=>r.collection))]){
  const ids=[...refs.values()].filter(r=>r.collection===c);
  for(let offset=0;offset<ids.length;offset+=60){
   const batch=ids.slice(offset,offset+60),numbers=batch.map(r=>Number(r.id));
   try{
    const result=await payload.find({collection:c,user,overrideAccess:false,depth:0,draft:false,select:relatedRecordSelect(c),limit:batch.length,where:{id:{in:numbers}}});
    if(result.hasNextPage)throw Error("Incomplete target read");
    for(const doc of result.docs){const item=relatedRecordSummary(c,row(doc));if(item&&numbers.includes(Number(item.ref.id)))resolved.set(refKey(item.ref),item);}
   }catch{for(const r of batch)failed.add(refKey(r));}
  }
 }
 for(const g of groups){
  const sourceRef=g.source==="passport"&&g.recordId?canonicalCityRef("passport-pages",g.recordId):null;
  const sourcePublic=!!sourceRef&&g.nativeStatus==="published"&&relatedPublicMembership(sourceRef,index)==="present";
  for(const s of g.selectors){
   for(const item of s.items){
    const key=refKey(item.ref);item.record=resolved.get(key)||null;
    item.state=classifyCuratedRef({ref:item.ref,record:item.record,meaning:s.meaning,sourcePublic,index,readFailed:failed.has(key)});
    if(failed.has(key))s.state="limited";
   }
   if(s.state!=="complete"&&g.scope==="complete")g.scope="limited";
  }
 }
 const state=groups.every(g=>g.scope==="unavailable")?"unavailable":groups.some(g=>g.scope!=="complete")||index.state!=="ready"?"limited":"complete";
 return {state,homeScope,indexState:index.state,groups};
}

