import {createHash} from "node:crypto";
import type { Payload, Where } from "payload";
import { getAdminPageFields, type RegistryPrincipal } from "./page-field-registry";
import { numericId } from "./page-records";
import { asRow, cleanText, extractRightsUses, photoEvidence, buildRightsRows,
  type RightsField, type RightsPublication, type RightsRow, type RightsStatus,
  type RightsUse, type PhotoEvidence } from "./media-rights-model";
import { roleOf, isEditorialRole } from "@/payload/roles";

type EditorialCollection = "articles"|"excursions"|"routes"|"events"|"places"|"photos"|"products"|"makers"|"ar-postcards"|"guides"|"passport-pages"|"partners"|"reviews";
type Scope = {name: EditorialCollection|"site-settings";kind:"collection"|"global";fields:RightsField[]};
type ScopeState = {source:string;view:"current"|"latest"|"global";state:"complete"|"partial"|"unavailable";scanned:number};
export type RightsFilter = "all"|RightsStatus;
export type RightsQuery = {filter:RightsFilter;page:number};
export type MediaRightsReport = {
  state:"complete"|"partial"|"unavailable"; generatedAt:string; scope:ScopeState[];
  summary:{linkedMedia:number;unknownReferences:number;unconfirmed:number;review:number;ready:number;references:number};
  filter:RightsFilter;page:number;total:number;hasNext:boolean;rows:RightsRow[];
};
const ROW_CAP=500, USE_CAP=5000, PAGE_SIZE=20;
const ALLOWED=new Set<EditorialCollection>(["articles","excursions","routes","events","places","photos","products","makers","ar-postcards","guides","passport-pages","partners","reviews"]);
const sourceLabels:Record<EditorialCollection|"site-settings",string>={
  articles:"Статья",excursions:"Экскурсия",routes:"Маршрут",events:"Событие",places:"Место",photos:"Фото",
  products:"Сувенир",makers:"Мастер", "ar-postcards":"AR-открытка", guides:"Гид",
  "passport-pages":"Страница паспорта",partners:"Партнёр",reviews:"Отзыв","site-settings":"Настройки сайта",
};

export function canReadMediaRights(user:RegistryPrincipal|null|undefined):user is RegistryPrincipal {
  return !!user&&user.collection==="users"&&numericId(user.id)!=null&&isEditorialRole(roleOf(user));
}

/** The visual field registry is the canonical editorial scope for registered
 * uploads and structured Lexical. Supplemental existing native upload paths
 * are explicitly audited here; no storage or permissions are added. */
export function mediaRightsScopes(user:RegistryPrincipal):Scope[] {
  if(!canReadMediaRights(user))return [];
  const map=new Map<string,Scope>();
  const add=(name:Scope["name"],kind:Scope["kind"],field:RightsField)=>{
    let scope=map.get(name);if(!scope){scope={name,kind,fields:[]};map.set(name,scope);}
    if(!scope.fields.some(f=>f.path===field.path&&f.kind===field.kind))scope.fields.push(field);
  };
  for(const field of getAdminPageFields(user)||[]){
    if(field.type!=="upload"&&field.type!=="richText")continue;
    if(field.owner.kind==="collection"&&ALLOWED.has(field.owner.slug as EditorialCollection))
      add(field.owner.slug as EditorialCollection,"collection",{path:field.fieldPath,kind:field.type==="upload"?"upload":"lexical"});
    else if(field.owner.kind==="global"&&field.owner.slug==="site-settings")
      add("site-settings","global",{path:field.fieldPath,kind:field.type==="upload"?"upload":"lexical"});
  }
  // Existing native upload fields not visual-edit registry targets. Reviews use
  // an anonymous record label (never author, city, text or contact).
  for(const path of ["audioGuide","pdfGuide"])add("routes","collection",{path,kind:"upload"});
  add("reviews","collection",{path:"photo",kind:"upload"});
  for(const path of ["gallery[].image","mediaCoverage[].sourceMark"])add("passport-pages","collection",{path,kind:"upload"});
  if(roleOf(user)!=="editor"){
    for(const path of ["heroVideo","heroVideoPoster","defaultSeo.ogImage","founderPhoto","ogImage"])
      add("site-settings","global",{path,kind:"upload"});
  }
  return [...map.values()];
}
export function parseRightsQuery(params:URLSearchParams):RightsQuery|null{
  const filter=params.get("status")||"all",page=params.get("page")||"1";
  if(!["all","unconfirmed","review","ready"].includes(filter)||!/^[1-9][0-9]{0,2}$/.test(page)||Number(page)>250)return null;
  return {filter:filter as RightsFilter,page:Number(page)};
}
function photoSelect():Record<string,true>{
  return {image:true,rightsType:true,permissionConfirmed:true,authorName:true,sourceName:true,sourceUrl:true,licenseText:true,moderationStatus:true,reviewedAt:true};
}
function sourceSelect(scope:Scope):Record<string,true>{
  const fields:Record<string,true>={};
  for(const field of scope.fields)fields[field.path.split(".")[0].replace("[]","")]=true;
  if(scope.kind==="global")return fields;
  if(scope.name!=="reviews")fields[["guides","partners"].includes(scope.name)?"name":"title"]=true;
  if(scope.name==="guides")fields.isActive=true;
  else if(scope.name!=="places")fields.status=true;
  if(scope.name==="articles")fields._status=true;
  if(scope.name==="makers")fields.placementStatus=true;
  if(scope.name==="photos")Object.assign(fields,photoSelect());
  return fields;
}
function publication(scope:Scope,row:Record<string,unknown>):RightsPublication|null{
  if(scope.kind==="global")return "global";
  if(scope.name==="places")return "catalog";
  if(scope.name==="guides")return row.isActive===true?"catalog":"draft";
  if(row.status!=="published"&&row.status!=="draft")return null;
  if(scope.name==="articles"&&row._status!=="published")return "draft";
  if(scope.name==="makers"&&row.status==="published"&&row.placementStatus!=="active")return "catalog";
  return row.status;
}
const statusWhere:Where={status:{in:["draft","published"]}};
const selectMedia={filename:true,alt:true,sourceReference:true,visibility:true,url:true,mimeType:true,width:true,height:true,editorialCrop:true} as const;
function evidenceSignature(row:Record<string,unknown>){
  // Compare existing source/author/type/claim. Raw URLs and licenses never
  // appear in the report, and are not dereferenced.
  const exact=(value:unknown)=>typeof value==="string"?value.trim():"";
  return createHash("sha256").update(JSON.stringify([
    row.permissionConfirmed===true,exact(row.rightsType),exact(row.authorName),
    exact(row.sourceName),exact(row.sourceUrl),exact(row.licenseText),
  ])).digest("hex");
}

export async function getMediaRightsReport(payload:Payload,user:RegistryPrincipal,query:RightsQuery,now:Date=new Date()):Promise<MediaRightsReport>{
  if(!canReadMediaRights(user))throw Error("Access denied");
  const uses:RightsUse[]=[],evidences:PhotoEvidence[]=[],scopes:ScopeState[]=[];
  const signatures=new Map<number,Set<string>>();
  const append=(scope:Scope,row:Record<string,unknown>,pub:RightsPublication)=>{
    const id=scope.kind==="global"?"global":numericId(row.id);
    if(id==null)return false;
    const label=scope.kind==="global"?sourceLabels[scope.name]:(
      cleanText(row[["guides","partners"].includes(scope.name)?"name":"title"])||sourceLabels[scope.name]+" #"+id);
    const href=scope.kind==="global"?"/admin/globals/site-settings":"/admin/collections/"+scope.name+"/"+id;
    const found=extractRightsUses(row,scope.fields,{source:scope.name,recordId:String(id),label,publication:pub,href});
    const remaining=Math.max(0,USE_CAP-uses.length);uses.push(...found.uses.slice(0,remaining));
    if(scope.name==="photos"){
      const evidence=photoEvidence(row,pub,now);
      if(evidence){evidences.push(evidence);const set=signatures.get(evidence.mediaId)||new Set<string>();set.add(evidenceSignature(row));signatures.set(evidence.mediaId,set);}
    }
    return !found.partial&&found.uses.length<=remaining;
  };
  for(const scope of mediaRightsScopes(user)){
    if(scope.kind==="global"){
      const state:ScopeState={source:scope.name,view:"global",state:"complete",scanned:0};scopes.push(state);
      try{
        const data=await payload.findGlobal({slug:"site-settings",user,overrideAccess:false,depth:0,select:sourceSelect(scope)});
        if(data){state.scanned=1;if(!append(scope,asRow(data),"global"))state.state="partial";}
      }catch{state.state="unavailable";}
      continue;
    }
    const views=scope.name==="articles"?["current","latest"] as const:["current"] as const;
    for(const view of views){
      const state:ScopeState={source:scope.name,view,state:"complete",scanned:0};scopes.push(state);
      try{
        for(let page=1;state.scanned<ROW_CAP;page++){
          const result=await payload.find({collection:scope.name as EditorialCollection,user,overrideAccess:false,depth:0,
            draft:view==="latest",select:sourceSelect(scope),limit:100,page,sort:"id",
            where:scope.name==="guides"||scope.name==="places"?{}:statusWhere});
          if(!Array.isArray(result.docs))throw Error("Missing records");
          for(const data of result.docs){
            if(state.scanned>=ROW_CAP){state.state="partial";break;}
            state.scanned++;
            const row=asRow(data),pub=publication(scope,row);
            if(!pub)continue;
            // Keep the live snapshot and latest working draft separately. A
            // latest published snapshot is already represented by current.
            if(scope.name==="articles"&&view==="latest"&&pub==="published")continue;
            if(!append(scope,row,pub))state.state="partial";
          }
          if(!result.hasNextPage)break;
          if(state.scanned>=ROW_CAP||result.docs.length===0){state.state="partial";break;}
        }
      }catch{state.state=state.scanned>0?"partial":"unavailable";}
    }
  }
  const media=new Map<number,Record<string,unknown>>(),failedMediaIds=new Set<number>();
  const ids=[...new Set(uses.flatMap(use=>use.mediaId==null?[]:[use.mediaId]))];
  for(let offset=0;offset<ids.length;offset+=100){
    const batch=ids.slice(offset,offset+100);
    try{
      const data=await payload.find({collection:"media",user,overrideAccess:false,depth:0,limit:batch.length,pagination:false,
        where:{id:{in:batch}},select:selectMedia});
      if(!Array.isArray(data.docs)||data.hasNextPage)throw Error("Incomplete media query");
      for(const doc of data.docs){const row=asRow(doc),id=numericId(row.id);if(id!=null&&batch.includes(id))media.set(id,row);}
    }catch{for(const id of batch)failedMediaIds.add(id);}
  }
  const evidenceComplete=scopes.some(s=>s.source==="photos"&&s.state==="complete")&&
    scopes.filter(s=>s.source==="photos").every(s=>s.state==="complete");
  const evidenceConflicts=new Set([...signatures].filter(([,values])=>values.size>1).map(([id])=>id));
  const rows=buildRightsRows({uses,media,evidence:evidences,failedMediaIds,evidenceComplete,evidenceConflicts});
  const summary={linkedMedia:ids.length,unknownReferences:rows.filter(r=>r.mediaId==null).length,
    unconfirmed:rows.filter(r=>r.status==="unconfirmed").length,review:rows.filter(r=>r.status==="review").length,
    ready:rows.filter(r=>r.status==="ready").length,references:rows.reduce((n,r)=>n+r.occurrences,0)};
  const state=scopes.length===0||scopes.every(s=>s.state==="unavailable")?"unavailable":
    failedMediaIds.size||scopes.some(s=>s.state!=="complete")?"partial":"complete";
  const filtered=rows.filter(r=>query.filter==="all"||r.status===query.filter),start=(query.page-1)*PAGE_SIZE;
  return {state,generatedAt:now.toISOString(),scope:scopes,summary,filter:query.filter,page:query.page,total:filtered.length,
    hasNext:start+PAGE_SIZE<filtered.length,rows:filtered.slice(start,start+PAGE_SIZE)};
}
