import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { matchesApprovedMissingRestore, verifiedDerivativeNames, restoreCollisionWhere, selectStoredOriginal } from "../payload/hooks/verified-media-restore";
import { APIError } from "payload";
import { provesNeverPublished, proveFirstPhotoPublication } from "../payload/hooks/photo-first-publication";
import { photoDocToPublicPhoto, type PhotoDoc } from "../lib/photo-adapter";
import { projectNativePhoto } from "../lib/photo-native-projection.server";
import { preparePhotoReplacement, assertReviewedReplacementPublication, assertNewMediaUploadIdentity, stampPhotoTransitions } from "../payload/hooks/photo-replacement-rights";
import manifest from "../docs/owner-content/licensed-city-media/manifest.json";
import { getPhotoLicenseHref } from "../lib/photo-license";

const entry = manifest.photos.find(x=>x.modification&&x.sourceTitle&&getPhotoLicenseHref(x.licenseText??manifest.license));
assert(entry);
const media={id:1,ownerMediaId:entry.id,filename:entry.filename,url:"/api/media/file/"+entry.filename,visibility:"public"};
const native={id:1,slug:entry.id,title:"City photo",category:"streets",photoType:"modern",status:"published",moderationStatus:"approved",permissionConfirmed:true,
 rightsType:"licensed",authorName:entry.author,sourceName:"Wikimedia Commons",sourceUrl:entry.sourcePage,licenseText:entry.licenseText??manifest.license,image:media} satisfies PhotoDoc;

test("manifest enrichment requires exact reviewed native file and rights, never slug alone",()=>{
 const p=projectNativePhoto(native);
 assert.equal(photoDocToPublicPhoto(native).artifactAttribution,undefined); // shared adapter carries no manifest
 assert(!readFileSync(new URL("../lib/photo-adapter.ts",import.meta.url),"utf8").includes("photo-artifact-attribution"));
 assert.equal(p.artifactAttribution?.sourceTitle,entry.sourceTitle);
 assert.equal(p.artifactAttribution?.modificationNote,entry.modification);
 assert.equal(p.authorName,native.authorName);
 assert(!JSON.stringify(p).includes("ownerMediaId"));
 for(const row of [{...native,status:"draft"},{...native,permissionConfirmed:false},{...native,moderationStatus:"pending" as const},
  {...native,rightsType:"own_photo" as const},{...native,image:{...media,id:2,filename:"own.webp",url:"/api/media/file/own.webp"}},
  {...native,image:{...media,ownerMediaId:"other"}},{...native,image:{...media,url:"/api/media/file/other.webp"}},
  {...native,image:{...media,visibility:"private"}},{...native,image:{...media,sizes:{hero:{url:"/api/media/file/other.webp"}}}},
  {...native,sourceUrl:"https://commons.wikimedia.org/wiki/File:Another.jpg"},{...native,authorName:"New author"},{...native,licenseText:"another license"}]){
  const changed=projectNativePhoto(row);
  assert.equal(changed.artifactAttribution,undefined);
  assert.equal(changed.authorName,row.authorName); // do not delete native attribution simply because enrichment is unavailable
 }
 const original=media.filename.replace(/\.webp$/, "-800x600.webp");
 assert(projectNativePhoto({...native,image:{...media,sizes:{card:{url:"/media/"+original}}}}).artifactAttribution);
 const own=projectNativePhoto({...native,rightsType:"own_photo",authorName:"Our Photographer",sourceName:undefined,sourceUrl:undefined,licenseText:undefined,image:{...media,id:2,filename:"own.webp",url:"/media/own.webp",ownerMediaId:undefined}});
 assert.equal(own.authorName,"Our Photographer");assert.equal(own.licenseText,undefined);assert.equal(own.artifactAttribution,undefined);
});

test("unrelated saves, same relation representation and create leave metadata untouched",()=>{
 for(const data of [{title:"new title"},{image:undefined},{image:1},{image:"1"},{image:{id:1}},{image:{id:1},status:"published",authorName:"Edited credit"}]){
  assert.equal(preparePhotoReplacement(data,native,"update"),data);
 }
 const created={image:2,status:"draft",authorName:"New author"};
 assert.equal(preparePhotoReplacement(created,undefined,"create"),created);
});

test("published image replacement rejects unchanged status and echoed confirmation; explicit draft clears rights",()=>{
 for(const data of [{image:2},{image:2,status:"published",permissionConfirmed:true,moderationStatus:"approved"},{image:2,status:"hidden"},{image:null,status:"draft"}]){
  assert.throws(()=>preparePhotoReplacement(data,native,"update"));
 }
 const data={...native,image:2,status:"draft",title:"Keep title and historical fields",publishedAt:"2026-12-01T10:00:00Z"};
 const changed=preparePhotoReplacement(data,native,"update");
 assert.equal(changed.status,"draft");assert.equal(changed.image,2);
 assert.equal(changed.moderationStatus,"needs_review");assert.equal(changed.rightsType,"unknown");assert.equal(changed.permissionConfirmed,false);
 for(const key of ["authorName","sourceName","sourceUrl","licenseText","imageAlt","reviewedAt","reviewedBy"] as const)assert.equal((changed as Record<string,unknown>)[key],null);
 assert.equal(changed.title,data.title);assert.equal(changed.publishedAt,data.publishedAt);assert.equal(data.authorName,native.authorName);
 assert.throws(()=>assertReviewedReplacementPublication({status:"published",permissionConfirmed:true,moderationStatus:"approved"},changed,"update"));
 assert.throws(()=>assertReviewedReplacementPublication({status:"published",permissionConfirmed:true,moderationStatus:"approved",rightsType:"licensed",licenseText:"CC BY 4.0"},changed,"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({status:"published",permissionConfirmed:true,moderationStatus:"approved",rightsType:"own_photo",authorName:"Our Photographer"},changed,"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({status:"published",permissionConfirmed:true,moderationStatus:"approved",rightsType:"licensed",authorName:"Actual photographer",licenseText:"CC BY 4.0",sourceUrl:"https://commons.wikimedia.org/wiki/File:New.jpg"},changed,"update"));
});

test("all uploaded replacements rejected before filesystem generation; metadata updates unchanged",()=>{
 const file={name:"new.webp"};
 assert.throws(()=>assertNewMediaUploadIdentity("update",false,file));
 assert.throws(()=>assertNewMediaUploadIdentity("update",undefined,file));
 assert.throws(()=>assertNewMediaUploadIdentity("update",true,file));
 assert.throws(()=>Reflect.apply(assertNewMediaUploadIdentity,undefined,["update",true,file,true]));
 assert.throws(()=>Reflect.apply(assertNewMediaUploadIdentity,undefined,["update",false,file,true]));
 assert.doesNotThrow(()=>assertNewMediaUploadIdentity("update",false,undefined));
 assert.doesNotThrow(()=>assertNewMediaUploadIdentity("create",false,file));
 const source=readFileSync(new URL("../payload/collections/Media.ts",import.meta.url),"utf8");
 assert.match(source,/beforeOperation:[\s\S]*assertNewMediaUploadIdentity\(operation, overrideAccess, req.file\)/);
 assert.doesNotMatch(source,/overwriteExistingFiles|restoreApprovedMissingOriginal/);
});


test("several draft saves cannot bypass final licensed publication validation",()=>{
 const reset=preparePhotoReplacement({image:2,status:"draft"},native,"update");
 const draft={...native,...reset,rightsType:"licensed",permissionConfirmed:true,moderationStatus:"approved"};
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"still draft"},draft,"update"));
 for(const invalid of [{licenseText:null,sourceUrl:null},{licenseText:"CC BY 4.0",sourceUrl:null},{licenseText:null,sourceUrl:"https://commons.wikimedia.org/wiki/File:New.jpg"},{licenseText:"CC BY 4.0",sourceUrl:"file:///private"},{licenseText:"CC BY 4.0",sourceUrl:"https://example.test/secret?token=abc"}]){
  const saved={...draft,...invalid};assert.throws(()=>assertReviewedReplacementPublication({status:"published"},saved,"update"));
 }
 const valid={...draft,authorName:"Actual photographer",licenseText:"CC BY 4.0",sourceUrl:"https://commons.wikimedia.org/wiki/File:New.jpg"};
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({status:"published"},valid,"update"));
 for(const status of ["hidden","archived"]){assert.throws(()=>assertReviewedReplacementPublication({status:"published"},{...draft,status},"update"));}
 assert.throws(()=>assertReviewedReplacementPublication({status:"published"},{...draft,rightsType:"unknown"},"update"));
 assert.throws(()=>assertReviewedReplacementPublication({rightsType:"licensed",sourceUrl:null},{...native,rightsType:"own_photo",licenseText:null},"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"edited title"},native,"update"));
 const legacy={...native,sourceUrl:undefined};
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"edited title",status:"published"},legacy,"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"edited title",status:"published",authorName:native.authorName,licenseText:native.licenseText},legacy,"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"edited title",status:"published",sourceUrl:null},legacy,"update"));
 assert.throws(()=>assertReviewedReplacementPublication({status:"published"},undefined,"update"));
});

test("original user-submission consent cannot authorize a different file or be erased to bypass the guard",()=>{
 const submitted={...native,photoType:"user_submitted",submittedAt:"2026-12-01T10:00:00Z",submittedByName:"Synthetic submitter",consentText:"Old file only",consentVersion:"2026-06-01"};
 for(const old of [submitted,{...submitted,photoType:"modern"},{...native,photoType:"user_submitted"},{...native,consentText:"Old file only"}]){
  assert.throws(()=>preparePhotoReplacement({image:2,status:"draft",photoType:"modern",consentText:null,submittedAt:null,submittedByName:null},old,"update"));
 }
 assert.throws(()=>preparePhotoReplacement({photoType:"modern",consentText:null,submittedAt:null,submittedByName:null},submitted,"update"));
 const privacyEdit={submittedByName:null,submittedByContact:null,submittedByEmail:null,consentText:null,submittedAt:null};
 assert.equal(preparePhotoReplacement(privacyEdit,submitted,"update"),privacyEdit);
 const ordinary={...native,consentVersion:"2026-06-01"};
 assert.equal(preparePhotoReplacement<Record<string,unknown>>({image:2,status:"draft"},ordinary,"update").rightsType,"unknown");
 const same={image:1,title:"Edited title"};assert.equal(preparePhotoReplacement(same,submitted,"update"),same);
 assert.equal(submitted.consentText,"Old file only");
});


test("trusted override alone is not proof: only missing original with exact approved bytes, identity and provenance may be restored",()=>{
 const bytes=Buffer.from("synthetic approved original"), expected={ownerMediaId:"approved-id",filename:"original.webp",sha256:createHash("sha256").update(bytes).digest("hex"),mimeType:"image/webp",sourceReference:"https://commons.wikimedia.org/wiki/File:Original.webp"};
 const existing={ownerMediaId:expected.ownerMediaId,filename:expected.filename,sourceReference:expected.sourceReference,mimeType:expected.mimeType,filesize:bytes.length};
 const incoming={ownerMediaId:expected.ownerMediaId,sourceReference:expected.sourceReference};
 const file={name:expected.filename,mimetype:expected.mimeType,data:bytes};
 const matched={expected,existing,incoming,file,storedFileMissing:true};
 assert(matchesApprovedMissingRestore(matched));
 for(const mismatched of [{storedFileMissing:false},{file:{...file,data:Buffer.from("new file")}}, {file:{...file,name:"else.webp"}},
  {file:{...file,mimetype:"application/pdf"}},{existing:{...existing,filename:"../../original.webp"}},{existing:{...existing,ownerMediaId:"different"}},
  {existing:{...existing,filename:"same-stem-but-different.webp"}},{existing:{...existing,sourceReference:"other"}},{incoming:{...incoming,sourceReference:"changed"}},{incoming:{...incoming,ownerMediaId:"other"}},{incoming:{...incoming,visibility:"public"}},{incoming:{...incoming,sizes:{thumbnail:{filename:"other.webp"}}}}]){
  assert.equal(matchesApprovedMissingRestore({...matched,...mismatched}),false);
 }
 const owner={...expected,filename:"008.jpg",mimeType:"image/jpeg",sourceReference:undefined};
 assert.equal(matchesApprovedMissingRestore({...matched,expected:owner,existing:{...existing,filename:"008.webp",mimeType:"image/webp"},file:{...file,name:"008.jpg",mimetype:"image/jpeg"}}),false);
 assert(matchesApprovedMissingRestore({...matched,expected:owner,existing:{...existing,filename:"008.jpg",mimeType:"image/jpeg"},file:{...file,name:"008.jpg",mimetype:"image/jpeg"}}));
});


test("review/publication dates assigned only on genuine transitions: no routine-edit news or overwritten prior timestamp",()=>{
 const now=new Date("2026-12-27T13:00:00Z"), edit={status:"published",title:"edited"};
 assert.equal(stampPhotoTransitions(edit,undefined,"update",now),edit);
 for(const legacy of [{...native,publishedAt:null,reviewedAt:null},{...native,publishedAt:"2026-12-01T10:00:00Z",reviewedAt:"2026-12-01T09:00:00Z"}])assert.equal(stampPhotoTransitions(edit,legacy,"update",now),edit);
 const first=stampPhotoTransitions({status:"published",moderationStatus:"approved"},{status:"draft",moderationStatus:"needs_review",publishedAt:null,reviewedAt:null},"update",now,true) as Record<string,unknown>;
 assert.equal(first.publishedAt,now.toISOString());assert.equal(first.reviewedAt,now.toISOString());
 const prior="2026-12-01T10:00:00Z";
 const replacement=stampPhotoTransitions({status:"published",moderationStatus:"approved"},{status:"draft",moderationStatus:"needs_review",publishedAt:prior,reviewedAt:null},"update",now) as Record<string,unknown>;
 assert.equal(replacement.publishedAt,undefined);assert.equal(replacement.reviewedAt,now.toISOString());
});


test("server owns publishedAt: no REST/Local API historical rewrite, draft predate or refresh",()=>{
 const now=new Date("2026-12-27T13:00:00Z"), prior="2026-12-01T10:00:00Z", fake="2001-01-01T00:00:00Z";
 const created=stampPhotoTransitions({status:"published",publishedAt:fake},undefined,"create",now);
 assert.equal(created.publishedAt,now.toISOString());
 assert.equal(stampPhotoTransitions({status:"draft",publishedAt:fake},undefined,"create",now).publishedAt,null);
 for(const previous of [{status:"published",publishedAt:prior},{status:"archived",publishedAt:prior},{status:"draft",publishedAt:prior}]){
  for(const payload of [{title:"ordinary edit",publishedAt:fake},{publishedAt:null},{status:"published",publishedAt:now.toISOString()}])assert.equal(stampPhotoTransitions(payload,previous,"update",now,true).publishedAt,prior);
 }
 for(const status of ["published","draft","archived"]){
  const previous={status,publishedAt:null};
  assert.equal(stampPhotoTransitions({title:"edit",publishedAt:fake},previous,"update",now,false).publishedAt,null);
  assert.equal(stampPhotoTransitions({status:"published",publishedAt:fake},previous,"update",now,false).publishedAt,null);
 }
 const first=stampPhotoTransitions({status:"published",publishedAt:fake},{status:"draft",publishedAt:null},"update",now,true);
 assert.equal(first.publishedAt,now.toISOString());
 assert.throws(()=>stampPhotoTransitions({publishedAt:fake},undefined,"update",now));
});

test("only complete bounded native history starting at creation can establish first update publication",async()=>{
 const createdAt="2026-12-25T10:00:00.000Z", previous={id:41,status:"draft",createdAt};
 const entry=(id:number,status="draft",when="2026-12-25T10:00:00.010Z")=>({id,parent:41,createdAt:when,version:{status,createdAt,publishedAt:null}});
 const complete={page:1,hasNextPage:false,totalDocs:2,docs:[entry(1),entry(2,"hidden","2026-12-25T12:00:00.000Z")]};
 assert(provesNeverPublished(previous,complete));
 for(const invalid of [{...complete,docs:[entry(1,"published"),entry(2)]},{...complete,hasNextPage:true},{...complete,totalDocs:3},{...complete,page:2},{...complete,docs:[entry(1,"draft","2026-12-26T10:00:00.000Z"),entry(2,"draft","2026-12-26T11:00:00.000Z")]},
  {...complete,docs:[entry(1),{...entry(2),parent:42}]},{...complete,docs:[entry(1),entry(1)]},{...complete,docs:[entry(1),{...entry(2),version:{...entry(2).version,publishedAt:createdAt}}]},
  {page:1,hasNextPage:false,totalDocs:25,docs:Array.from({length:25},(_,i)=>entry(i+1))},{page:1,hasNextPage:false,totalDocs:0,docs:[]}])assert.equal(provesNeverPublished(previous,invalid),false);
 const calls:unknown[]=[];const fake={payload:{findVersions:async(args:unknown)=>{calls.push(args);return complete;}}} as unknown as Parameters<typeof proveFirstPhotoPublication>[1];
 assert(await proveFirstPhotoPublication(previous,fake));
 assert.equal(calls.length,1);const call=calls[0] as Record<string,unknown>;assert.equal(call.collection,"photos");assert.equal(call.limit,25);assert.deepEqual(call.where,{parent:{equals:41}});
 const unavailable={payload:{findVersions:async()=>{throw Error("unavailable");}}} as unknown as Parameters<typeof proveFirstPhotoPublication>[1];assert.equal(await proveFirstPhotoPublication(previous,unavailable),false);
});

test("licensed first create, republish and actual rights change need actual author plus source and terms; unrelated legacy saves preserved",()=>{
 const licensed={status:"published",rightsType:"licensed",licenseText:"CC BY 4.0",sourceUrl:"https://commons.wikimedia.org/wiki/File:Actual.jpg",permissionConfirmed:true,moderationStatus:"approved"};
 assert.throws(()=>assertReviewedReplacementPublication(licensed,undefined,"create"));
 assert.throws(()=>assertReviewedReplacementPublication({...licensed,authorName:"   "},undefined,"create"));
 assert.throws(()=>assertReviewedReplacementPublication({...licensed,authorName:"Actual author",sourceUrl:null},undefined,"create"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({...licensed,authorName:"Actual author"},undefined,"create"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({...licensed,status:"draft"},undefined,"create"));
 assert.throws(()=>assertReviewedReplacementPublication({status:"published"},{...licensed,status:"draft"},"update"));
 assert.throws(()=>assertReviewedReplacementPublication({authorName:null},{...licensed,authorName:"Actual author"},"update"));
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({title:"ordinary metadata"},licensed,"update"));
});


test("expected validation errors are public client errors without path or secret",()=>{
 for(const action of [()=>assertNewMediaUploadIdentity("update",false,{name:"private-path-secret"}),()=>assertNewMediaUploadIdentity("update",true,{name:"private-path-secret"}),()=>preparePhotoReplacement({image:2},native,"update"),()=>assertReviewedReplacementPublication({status:"published",rightsType:"licensed"},undefined,"create")]){
  assert.throws(action,(e:unknown)=>e instanceof APIError && [400,409].includes(e.status)&&e.isPublic===true&&!e.message.includes("private-path-secret"));
 }
});

test("approved recovery distinguishes raw from normalized WebP and checks every derivative identity",async()=>{
 const known=manifest.photos.find(x=>x.sha256==="ad977fddb4579eec6bcaa62656c6be30680c02c4c26e2fc4de56d49f8d91a80e");assert(known);
 const source=readFileSync(new URL("../docs/owner-content/licensed-city-media/"+known.filename,import.meta.url));
 const approved={ownerMediaId:known.id,filename:known.filename,sha256:known.sha256,mimeType:"image/webp",sourceReference:known.sourcePage};
 const original={width:1920,height:1276,filesize:source.length};
 const raw=await selectStoredOriginal(approved,original,source);assert.equal(raw?.representation,"raw");assert(raw?.bytes.equals(source));
 const native=await selectStoredOriginal(approved,{...original,filesize:511626},source);assert.equal(native?.representation,"native");
 assert.equal(createHash("sha256").update(native!.bytes).digest("hex"),"7396a9d98496cf61f539bf9a7406a2fe4d3679b8f65ab3162b038dfec5ed251a");
 for(const row of [{...original,filesize:1},{...original,width:1},{...original,height:1}])assert.equal(await selectStoredOriginal(approved,row,source),undefined);
 assert.equal(await selectStoredOriginal({...approved,sha256:"0".repeat(64)},original,source),undefined);
 const entry={ownerMediaId:"id",filename:"original.webp",sha256:"a".repeat(64),mimeType:"image/webp"};
 const size=(name:string,width:number,height:number)=>({filename:name,width,height,filesize:50,mimeType:"image/webp"});
 const existing={width:900,height:600,sizes:{thumbnail:size("original-400x300.webp",400,300),card:size("original-800x600.webp",800,600),hero:{filename:null}}};
 assert.deepEqual(verifiedDerivativeNames(existing,entry,900,600),[{name:"original-400x300.webp",bytes:50},{name:"original-800x600.webp",bytes:50}]);
 for(const bad of [{...existing,width:899},{...existing,sizes:{...existing.sizes,card:size("unowned.webp",800,600)}},{...existing,sizes:{...existing.sizes,hero:size("original-1920x1080.webp",1920,1080)}},{...existing,sizes:{...existing.sizes,extra:size("extra.webp",10,10)}}])assert.equal(verifiedDerivativeNames(bad,entry,900,600),undefined);
 const query=restoreCollisionWhere(7,["original.webp","original-400x300.webp"]);assert.deepEqual(query.and?.[0],{id:{not_equals:7}});assert.equal(query.and?.[1].or?.length,4);assert(query.and?.[1].or?.some(x=>Object.hasOwn(x,"sizes.hero.filename")));
});
