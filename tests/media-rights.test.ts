import test from "node:test";
import assert from "node:assert/strict";
import type {Payload,Field} from "payload";
import {getMediaRightsReport,mediaRightsScopes,canReadMediaRights,parseRightsQuery} from "@/lib/admin/media-rights-coverage";
import {extractRightsUses,extractLexicalMedia,photoEvidence,buildRightsRows,deduplicateRightsUses,type RightsUse} from "@/lib/admin/media-rights-model";
import {Articles} from "@/payload/collections/Articles";
import {Routes} from "@/payload/collections/Routes";
import {Excursions} from "@/payload/collections/Excursions";
import {Events} from "@/payload/collections/Events";
import {Places} from "@/payload/collections/Places";
import {Photos} from "@/payload/collections/Photos";
import {Products} from "@/payload/collections/Products";
import {Makers} from "@/payload/collections/Makers";
import {ArPostcards} from "@/payload/collections/ArPostcards";
import {Guides} from "@/payload/collections/Guides";
import {PassportPages} from "@/payload/collections/PassportPages";
import {Partners} from "@/payload/collections/Partners";
import {Reviews} from "@/payload/collections/Reviews";
import {SiteSettings} from "@/payload/globals/SiteSettings";
const owner={id:1,collection:"users",role:"admin" as const};
const editor={id:2,collection:"users",role:"editor" as const};
const developer={id:3,collection:"users",role:"developer" as const};
const coordinator={id:4,collection:"users",role:"coordinator" as const};
const now=new Date("2026-12-24T12:00:00Z");
const photo={id:9,image:40,rightsType:"own_photo",permissionConfirmed:true,authorName:"Synthetic author",sourceName:"Synthetic archive",sourceUrl:"https://example.invalid/photo",licenseText:"",moderationStatus:"approved",reviewedAt:"2026-12-23T12:00:00Z"};
const use:RightsUse={source:"photos",recordId:"9",label:"Photo",field:"image",publication:"published",href:"/admin/collections/photos/9",mediaId:40,occurrences:1};
const media={id:40,visibility:"public",filename:"fixture.png",alt:"Fixture",sourceReference:"PRIVATE-LOCAL-PATH",url:"/media/fixture.png",mimeType:"image/png",width:100,height:100};

test("strict editorial principals, role-bound globals, disallowed query selectors",()=>{
 for(const user of [owner,editor,developer])assert.equal(canReadMediaRights(user),true);
 for(const user of [coordinator,null,{...owner,collection:"travelers"},{...owner,id:0}])assert.equal(canReadMediaRights(user),false);
 assert.equal(mediaRightsScopes(editor).some(s=>s.kind==="global"),false);
 assert.equal(mediaRightsScopes(owner).some(s=>s.kind==="global"),true);
 assert.equal(mediaRightsScopes(developer).some(s=>s.kind==="global"),true);
 assert.deepEqual(mediaRightsScopes(coordinator),[]);
 assert.deepEqual(parseRightsQuery(new URLSearchParams("status=review&page=2")),{filter:"review",page:2});
 for(const q of ["page=0","page=251","page=1e2","status=private","page=NaN"])assert.equal(parseRightsQuery(new URLSearchParams(q)),null);
});
function flatten(fields:Field[],prefix="",out=new Map<string,Field>()){
 for(const f of fields){
  if(f.type==="tabs"){for(const tab of f.tabs)flatten(tab.fields,"name" in tab&&tab.name?prefix+tab.name+".":prefix,out);continue;}
  const path="name" in f&&f.name?prefix+f.name:null;
  if(path)out.set(path,f);
  if("fields" in f&&Array.isArray(f.fields))flatten(f.fields,path?path+(f.type==="array"?"[]":"")+".":prefix,out);
 }
 return out;
}
test("every declared upload/structured rich-text path resolves in native schema; all direct media uploads in audited collections covered",()=>{
 const configs=[Articles,Routes,Excursions,Events,Places,Photos,Products,Makers,ArPostcards,Guides,PassportPages,Partners,Reviews,SiteSettings];
 const scopes=mediaRightsScopes(owner);
 for(const config of configs){
  const paths=flatten(config.fields);const scope=scopes.find(s=>s.name===config.slug);assert(scope,config.slug);
  for(const field of scope.fields){
   const f=paths.get(field.path);assert(f,config.slug+":"+field.path);
   if(field.kind==="upload"){assert.equal(f.type,"upload",field.path);assert.equal((f as {relationTo?:unknown}).relationTo,"media");}
   else assert.equal(f.type,"richText",field.path);
  }
  for(const [path,f] of paths)if(f.type==="upload"&&f.relationTo==="media")assert(scope.fields.some(x=>x.path===path),config.slug+":"+path);
 }
});
test("references deduplicate across scans, count nested repeats, unknown malformed links and structured Lexical only",()=>{
 const row={gallery:[{image:40},{image:{id:"40"}},{image:{id:"invalid"}},{image:null}],
  content:{root:{children:[{type:"paragraph",children:[{type:"upload",relationTo:"media",value:{id:40}}]},
   {type:"upload",relationTo:"media",value:41},{type:"relationship",relationTo:"media",value:99},{type:"text",text:"https://example.invalid/40"}]}}};
 const record={source:"articles",recordId:"1",label:"Synthetic",publication:"published" as const,href:"/admin/collections/articles/1"};
 const found=extractRightsUses(row,[{path:"gallery[].image",kind:"upload"},{path:"content",kind:"lexical"}],record);
 assert.equal(found.partial,false);
 assert.deepEqual(found.uses.map(x=>[x.field,x.mediaId,x.occurrences]),[["gallery[].image",40,2],["gallery[].image",null,1],["content",40,1],["content",41,1]]);
 assert.equal(deduplicateRightsUses([...found.uses,...found.uses]).length,4);
 assert.equal(extractRightsUses({gallery:{image:40}},[{path:"gallery[].image",kind:"upload"}],record).uses[0].mediaId,null);
 assert.deepEqual(extractLexicalMedia({root:{children:[{type:"upload",value:7}]}}).ids,[null]);
 assert.equal(extractLexicalMedia({root:{children:Array(10001).fill({type:"text"})}}).partial,true);
});
test("rights flags alone insufficient, unsupported/unknown licenses and dates do not masquerade as confirmed",()=>{
 assert.equal(photoEvidence(photo,"published",now)?.status,"ready");
 for(const bad of [{permissionConfirmed:false},{rightsType:"unknown"},{rightsType:"not-a-real-right"}])
  assert.equal(photoEvidence({...photo,...bad},"published",now)?.status,"unconfirmed");
 for(const bad of [{authorName:""},{sourceName:"",sourceUrl:"file:///private"},{reviewedAt:null},{reviewedAt:"2030-01-01"},{moderationStatus:"pending"},
   {rightsType:"licensed",licenseText:"Other unclear terms"},{rightsType:"public_domain",licenseText:""}])
  assert.equal(photoEvidence({...photo,...bad},"draft",now)?.status,"review");
 assert.equal(photoEvidence({...photo,rightsType:"licensed",licenseText:"CC BY 4.0"},"published",now)?.status,"ready");
 assert.equal(photoEvidence({...photo,image:null},"published",now),null);
});
test("file evidence is exact image only; cross-use, conflicts, missing, unavailable and duplicate separated",()=>{
 const evidence=photoEvidence(photo,"published",now)!;
 const make=(overrides:Partial<Parameters<typeof buildRightsRows>[0]>={})=>buildRightsRows({uses:[use],media:new Map([[40,media]]),evidence:[evidence],failedMediaIds:new Set(),evidenceComplete:true,evidenceConflicts:new Set(),...overrides});
 assert.equal(make()[0].status,"ready");
 const cross=make({uses:[use,{...use,source:"articles",recordId:"2",field:"coverImage",href:"/admin/collections/articles/2"}]});
 assert.equal(cross.length,1);assert.equal(cross[0].usageCount,2);assert.equal(cross[0].status,"review");assert(cross[0].reasons.includes("cross-use-unverified"));
 assert.equal(make({evidenceConflicts:new Set([40])})[0].status,"review");
 assert.equal(make({evidence:[]})[0].status,"unconfirmed");
 assert.equal(make({evidence:[],evidenceComplete:false})[0].status,"review");
 assert.equal(make({media:new Map()})[0].status,"unconfirmed");
 assert.equal(make({media:new Map(),failedMediaIds:new Set([40])})[0].status,"review");
 assert.equal(make({uses:[use,use]})[0].occurrences,1);
 assert.equal(make({uses:[{...use,mediaId:null}]})[0].status,"unconfirmed");
 assert.equal(make({media:new Map([[40,{...media,visibility:"private",filename:"PRIVATE-FILE"}]])})[0].status,"review");
 assert(!JSON.stringify(make()).includes("PRIVATE-LOCAL-PATH"));
});
test("actual loader uses current role and least projection; separates live and latest draft; never returns private source data",async()=>{
 const calls:Record<string,unknown>[]=[];
 const payload={
  find:async(args:Record<string,unknown>)=>{calls.push(args);
   const collection=args.collection;
   if(collection==="articles")return {docs:args.draft?[{id:2,title:"Draft",status:"published",_status:"draft",coverImage:42}]:[{id:2,title:"Live",status:"published",_status:"published",coverImage:40}],hasNextPage:false};
   if(collection==="photos")return {docs:[{...photo,title:"Photo",status:"published",submittedByEmail:"PRIVATE-EMAIL"}],hasNextPage:false};
   if(collection==="media")return {docs:[media,{...media,id:42}],hasNextPage:false};
   return {docs:[],hasNextPage:false};
  },
  findGlobal:async(args:Record<string,unknown>)=>{calls.push(args);return {authorPhoto:40,contact:{email:"PRIVATE-GLOBAL"}};}
 } as unknown as Payload;
 const report=await getMediaRightsReport(payload,editor,{filter:"all",page:1},now);
 assert.equal(report.state,"complete");assert.equal(report.summary.linkedMedia,2);assert.equal(report.summary.ready,0);
 assert.equal(report.rows.find(r=>r.mediaId===40)?.status,"review");assert.equal(report.rows.find(r=>r.mediaId===42)?.status,"unconfirmed");
 assert(report.rows.some(r=>r.uses.some(u=>u.publication==="draft")));
 assert(calls.every(c=>c.user===editor&&c.overrideAccess===false&&c.depth===0));
 assert(calls.every(c=>c.slug!=="site-settings"));
 for(const c of calls)assert(!JSON.stringify(c.select).includes("submittedBy"));
 const json=JSON.stringify(report);for(const secret of ["PRIVATE-EMAIL","PRIVATE-GLOBAL","PRIVATE-LOCAL-PATH","https://example.invalid/photo"])assert(!json.includes(secret));
 await assert.rejects(getMediaRightsReport(payload,coordinator,{filter:"all",page:1},now),/Access denied/);
});
test("unavailable source is not exact empty; complete empty and partial sample are distinct",async()=>{
 const empty={find:async()=>({docs:[],hasNextPage:false}),findGlobal:async()=>({})} as unknown as Payload;
 const good=await getMediaRightsReport(empty,owner,{filter:"all",page:1},now);assert.equal(good.state,"complete");assert.equal(good.summary.linkedMedia,0);
 const failure={find:async()=>{throw Error("private secret");},findGlobal:async()=>{throw Error("private secret");}} as unknown as Payload;
 const bad=await getMediaRightsReport(failure,owner,{filter:"all",page:1},now);assert.equal(bad.state,"unavailable");assert(bad.scope.every(s=>s.state==="unavailable"));
 const partial={find:async(args:Record<string,unknown>)=>{if(args.collection==="photos")throw Error("failure");
  return {docs:args.collection==="events"?Array.from({length:100},(_,i)=>({id:i+1,title:"Event",status:"published",coverImage:40})):args.collection==="media"?[media]:[],hasNextPage:args.collection==="events"};}} as unknown as Payload;
 const result=await getMediaRightsReport(partial,editor,{filter:"all",page:1},now);
 assert.equal(result.state,"partial");assert(result.scope.some(s=>s.source==="events"&&s.state==="partial"&&s.scanned===500));
 assert(result.scope.some(s=>s.source==="photos"&&s.state==="unavailable"));assert.equal(result.rows[0].status,"review");
});
