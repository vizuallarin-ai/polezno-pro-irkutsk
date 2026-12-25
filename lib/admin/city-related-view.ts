import type {Payload, Where} from "payload";
import {roleOf,isEditorialRole} from "@/payload/roles";
import {numericId} from "./page-records";
import type {RegistryPrincipal} from "./page-field-registry";
import {NATIVE_ASSOCIATIONS,canonicalCityRef,diagnoseNativeAssociation,diagnosePublicMembership,refKey,AUDITED_COLLECTIONS,type CanonicalCityRef,type CityCollection,type NativeAssociation,type PublicTargetIndex} from "./city-association-contract";
import {loadCatalog} from "@/lib/search/load";
type Row=Record<string,unknown>;
type State="complete"|"limited"|"unavailable";
type View="current"|"latest"|"global";
const relations:readonly NativeAssociation[]=NATIVE_ASSOCIATIONS.filter(a=>a.kind==="relationship");
export const RELATED_COLLECTIONS=AUDITED_COLLECTIONS.filter(c=>relations.some(a=>a.source===c||a.target===c));
const kinds:Partial<Record<CityCollection,string>>={articles:"article",routes:"route",excursions:"excursion",places:"place",photos:"photo",events:"event",products:"product",makers:"maker","ar-postcards":"ar_postcard",guides:"guide","passport-pages":"passport","business-services":"service"};
const collectionByKind=new Map(Object.entries(kinds).map(([c,k])=>[k,c as CityCollection]));
const labelField=(collection:CityCollection)=>["guides","partners","passport-categories"].includes(collection)?"name":"title";
const row=(x:unknown):Row=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:{};
const clean=(x:unknown)=>typeof x==="string"?x.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,200):"";
export function canReadRelated(u:RegistryPrincipal|null|undefined):u is RegistryPrincipal{return !!u&&u.collection==="users"&&numericId(u.id)!=null&&isEditorialRole(roleOf(u));}
export function parseRelatedQuery(params:URLSearchParams){
 if([...params.keys()].some(k=>!["collection","id","q"].includes(k)||params.getAll(k).length!==1))return null;
 const collection=params.get("collection") as CityCollection|null;
 const id=params.get("id"),q=(params.get("q")||"").trim();
 if(!collection||!RELATED_COLLECTIONS.includes(collection)||q.length>96||id!==null&&numericId(id)==null)return null;
 return {collection,id:id===null?null:Number(id),q};
}
export function relatedRecordSelect(collection:CityCollection,assoc:readonly NativeAssociation[]=[]):Record<string,true>{
 const select:Record<string,true>={[labelField(collection)]:true};
 if(collection==="guides")select.isActive=true;else if(collection!=="places")select.status=true;
 if(collection==="articles")select._status=true;
 for(const a of assoc)select[a.path.split(".")[0].replace("[]","")]=true;
 return select;
}
const asRef=(collection:CityCollection,r:Row)=>canonicalCityRef(collection,r.id);
export function relatedRecordSummary(collection:CityCollection,r:Row){
 const ref=asRef(collection,r);if(!ref)return null;
 return {ref,label:clean(r[labelField(collection)])||collection+" #"+ref.id,status:collection==="articles"&&r._status==="draft"?"draft":collection==="guides"?(r.isActive===true?"active":"inactive"):clean(r.status)||"catalog"};
}
type Summary=NonNullable<ReturnType<typeof relatedRecordSummary>>;
type Edge={direction:"outgoing"|"incoming"|"global";path:string;meaning:NativeAssociation["meaning"];view:View;other:CanonicalCityRef|null;occurrences:number;record:Summary|null;membership:"present"|"absent-in-complete-index"|"unknown"};
type Scope={source:string;view:View;state:State};
const CAP=60;
export function publicIndex(result:Awaited<ReturnType<typeof loadCatalog>>):PublicTargetIndex{
 const refs=result.entries.flatMap(e=>{const [kind,id,...rest]=e.id.split(":");const c=collectionByKind.get(kind);const ref=c&&!rest.length?canonicalCityRef(c,id):null;return ref?[ref]:[];});
 return {state:result.failed?"limited":result.limited?"limited":"ready",refs};
}
export function relatedPublicMembership(ref:CanonicalCityRef|null,index:PublicTargetIndex):Edge["membership"]{
 return ref&&kinds[ref.collection]?diagnosePublicMembership(ref,index):"unknown";
}
export async function loadRelatedPublicIndex(){return loadCatalog().then(publicIndex).catch(()=>({state:"unavailable",refs:[]} as PublicTargetIndex));}
export async function listRelatedRoots(payload:Payload,user:RegistryPrincipal,collection:CityCollection,q:string){
 if(!canReadRelated(user)||!RELATED_COLLECTIONS.includes(collection))throw Error("Forbidden");
 const id=numericId(q);
 const where:Where=q?(id?{id:{equals:id}}:{[labelField(collection)]:{contains:q}}):{};
 const result=await payload.find({collection,user,overrideAccess:false,depth:0,draft:collection==="articles",select:relatedRecordSelect(collection),where,limit:30,sort:"id"});
 return {state:result.hasNextPage?"limited":"complete",records:result.docs.flatMap(v=>{const s=relatedRecordSummary(collection,row(v));return s?[s]:[];})};
}
export async function getRelatedView(payload:Payload,user:RegistryPrincipal,collection:CityCollection,id:number){
 if(!canReadRelated(user)||!RELATED_COLLECTIONS.includes(collection)||numericId(id)==null)throw Error("Forbidden");
 const root=canonicalCityRef(collection,id)!;
 const scopes:Scope[]=[],edges:Edge[]=[];
 const index=await loadRelatedPublicIndex();
 const homeApplicable=relations.some(a=>a.source==="site-settings"&&a.target===collection);
 const homeScope=!homeApplicable?"not-applicable":roleOf(user)==="editor"?"not-permitted":"included";
 const allowed=relations.filter(a=>a.source!=="site-settings"||roleOf(user)!=="editor");
 const add=(a:NativeAssociation,view:View,direction:Edge["direction"],other:CanonicalCityRef|null,occurrences:number,record:Summary|null)=>{
  edges.push({direction,path:a.path,meaning:a.meaning,view,other,occurrences,record,membership:relatedPublicMembership(other,index)});
 };
 const outgoing=allowed.filter(a=>a.source===collection);
 const views:View[]=collection==="articles"?["current","latest"]:["current"];
 let rootRecord:Summary|null=null,found=false;
 for(const view of views){
  const scope:Scope={source:collection,view,state:"complete"};scopes.push(scope);
  try{
   const result=await payload.find({collection,user,overrideAccess:false,depth:0,draft:view==="latest",where:{id:{equals:id}},select:relatedRecordSelect(collection,outgoing),limit:1});
   const r=row(result.docs[0]);const summary=relatedRecordSummary(collection,r);
   if(!summary||refKey(summary.ref)!==refKey(root))continue;
   found=true;if(!rootRecord||view==="latest")rootRecord=summary;
   if(view==="latest"&&r._status!=="draft")continue;
   for(const a of outgoing){const d=diagnoseNativeAssociation(a,r);if(d.malformedCount)scope.state="limited";if(d.refs.length>CAP)scope.state="limited";for(const v of d.refs.slice(0,CAP))add(a,view,"outgoing",v.ref,v.occurrences,null);}
  }catch{scope.state="unavailable";}
 }
 if(!found)return {state:scopes.some(s=>s.state==="unavailable")?"unavailable":"missing",root:null,edges:[],scopes,homeScope,indexState:index.state,placeSelection:"unknown"};
 const incoming=allowed.filter(a=>a.target===collection&&a.source!=="site-settings"&&a.source!=="navigation");
 for(const source of [...new Set(incoming.map(a=>a.source))]){
  const c=source as CityCollection, fields=incoming.filter(a=>a.source===source);
  for(const view of (c==="articles"?["current","latest"]:["current"]) as View[]){
   const scope:Scope={source:c,view,state:"complete"};scopes.push(scope);
   try{
    const predicates=fields.map(a=>({[a.path.replaceAll("[]","")]:{equals:id}}));
    const result=await payload.find({collection:c,user,overrideAccess:false,depth:0,draft:view==="latest",select:relatedRecordSelect(c,fields),where:predicates.length===1?predicates[0]:{or:predicates},limit:CAP,sort:"id"});
    if(result.hasNextPage)scope.state="limited";
    for(const doc of result.docs){
      const r=row(doc),summary=relatedRecordSummary(c,r);if(!summary){scope.state="limited";continue;}
      if(view==="latest"&&r._status!=="draft")continue;
      for(const a of fields){const d=diagnoseNativeAssociation(a,r);if(d.malformedCount)scope.state="limited";const v=d.refs.find(v=>refKey(v.ref)===refKey(root));if(v)add(a,view,"incoming",summary.ref,v.occurrences,summary);}
    }
   }catch{scope.state="unavailable";}
  }
 }
 const globalFields=allowed.filter(a=>a.source==="site-settings"&&a.target===collection);
 if(globalFields.length){
  const scope:Scope={source:"site-settings",view:"global",state:"complete"};scopes.push(scope);
  try{const r=await payload.findGlobal({slug:"site-settings",user,overrideAccess:false,depth:0,select:{homeContent:true}});
   for(const a of globalFields){const d=diagnoseNativeAssociation(a,r);if(d.malformedCount)scope.state="limited";const v=d.refs.find(v=>refKey(v.ref)===refKey(root));if(v)add(a,"global","global",null,v.occurrences,null);}
  }catch{scope.state="unavailable";}
 }
 // Resolve each distinct outgoing reference only through the user's native ACL.
 const resolved=new Map<string,Summary>();
 for(const c of [...new Set(edges.flatMap(e=>e.direction==="outgoing"&&e.other?[e.other.collection]:[]))]){
  const refs=[...new Set(edges.flatMap(e=>e.direction==="outgoing"&&e.other?.collection===c?[Number(e.other.id)]:[]))];
  for(let offset=0;offset<refs.length;offset+=60){
   const ids=refs.slice(offset,offset+60);const scope:Scope={source:c,view:"current",state:"complete"};scopes.push(scope);
   try{const result=await payload.find({collection:c,user,overrideAccess:false,depth:0,draft:false,select:relatedRecordSelect(c),where:{id:{in:ids}},limit:ids.length});
    if(result.hasNextPage)scope.state="limited";
    for(const doc of result.docs){const s=relatedRecordSummary(c,row(doc));if(s&&ids.includes(Number(s.ref.id)))resolved.set(refKey(s.ref),s);}
   }catch{scope.state="unavailable";}
  }
 }
 for(const e of edges)if(e.direction==="outgoing"&&e.other)e.record=resolved.get(refKey(e.other))||null;
 let placeSelection="unknown";
 if(collection==="places"){
  const member=relatedPublicMembership(root,index);
  const edition=edges.some(e=>e.direction==="incoming"&&e.meaning==="edition-selection"&&e.record?.status==="published"&&e.membership==="present");
  placeSelection=member==="present"?"standalone-selected":edition&&member==="absent-in-complete-index"?"edition-selected-only":"unknown";
 }
 const state=scopes.some(s=>s.state!=="complete")||index.state!=="ready"?"limited":"complete";
 return {state,root:rootRecord,edges,scopes,homeScope,indexState:index.state,placeSelection};
}

