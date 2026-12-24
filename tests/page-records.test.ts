import test from "node:test";
import assert from "node:assert/strict";
import type {Payload} from "payload";
import {getPageField,getAdminPageFields,resolvePageFieldTarget} from "@/lib/admin/page-field-registry";
import {buildPagePreviewModel} from "@/lib/admin/page-preview";
import {collectionField,displayRecord,numericId,photoRightsConfirmed,mediaFileState,publicMediaRefsReady,exactRecordHref,listPageRecords,getPageRecord} from "@/lib/admin/page-records";
const owner={id:1,collection:"users",role:"admin" as const};
const editor={id:2,collection:"users",role:"editor" as const};
const article=getPageField("articles:title")!;
const media=getPageField("media:editorialCrop")!;
const publicImg={id:33,visibility:"public",url:"/media/picture.webp",filename:"picture.webp",mimeType:"image/webp",width:800,height:600};

test("selection requires real staff principal and registered collection field; IDs cannot be paths",()=>{
 assert.equal(collectionField(null,article.id),null);
 assert.equal(collectionField({...owner,collection:"travelers"},article.id),null);
 assert.equal(collectionField(editor,"site-settings:authorPhoto"),null);
 assert.equal(collectionField(owner,"home_hero_title"),null);
 assert.equal(collectionField(editor,article.id)?.id,article.id);
 for(const id of ["../admin","1/2","0","01","9999999999999999","1?x=y",0,-1])assert.equal(numericId(id),null);
 assert.equal(numericId("42"),42);
});
test("private files and incomplete metadata fail closed; crop state is existing media JSON only",()=>{
 assert.equal(displayRecord("media",{id:1,visibility:"private",filename:"secret",sourceReference:"private"}),null);
 assert.deepEqual(mediaFileState(publicImg),{file:"public-ready",crop:"default"});
 assert.deepEqual(mediaFileState({...publicImg,editorialCrop:{v:1,desktop:{x:50,y:50,zoom:1.1}}}),{file:"public-ready",crop:"configured"});
 assert.equal(mediaFileState({...publicImg,editorialCrop:{v:1,desktop:{x:999,y:50,zoom:1}}}).crop,"invalid");
 assert.equal(mediaFileState({...publicImg,visibility:"private"}).file,"incomplete");
 assert.equal(mediaFileState({...publicImg,url:"//external.example/file"}).file,"incomplete");
 assert.equal(mediaFileState({...publicImg,mimeType:"video/mp4"}).crop,"not-supported");
 assert.equal(photoRightsConfirmed({permissionConfirmed:true,rightsType:"unknown"}),false);
 assert.equal(photoRightsConfirmed({permissionConfirmed:true,rightsType:"licensed"}),true);
});
test("all relevant own media refs must be public, hydrated and not merely numeric placeholders",()=>{
 assert.equal(publicMediaRefsReady("photos",{image:publicImg}),true);
 assert.equal(publicMediaRefsReady("photos",{image:33}),false);
 assert.equal(publicMediaRefsReady("photos",{image:{...publicImg,visibility:"private"}}),false);
 assert.equal(publicMediaRefsReady("photos",{}),false);
 assert.equal(publicMediaRefsReady("articles",{coverImage:null,seo:{image:publicImg}}),true);
 assert.equal(publicMediaRefsReady("articles",{coverImage:null},{coverImage:33}),false);
 assert.equal(publicMediaRefsReady("articles",{coverImage:publicImg},{coverImage:33}),true);
 assert.equal(publicMediaRefsReady("articles",{coverImage:publicImg,seo:{image:{...publicImg,visibility:"private"}}}),false);
 assert.equal(publicMediaRefsReady("routes",{routePoints:[{image:33}]}),false);
 assert.equal(publicMediaRefsReady("products",{gallery:[{image:publicImg},{image:33}]}),false);
});
test("exact record route uses only matching dynamic surface with canonical publication",()=>{
 const record={collection:"articles" as const,id:5,slug:"valid-story",status:"published",_status:"published",publicReady:true};
 assert.equal(exactRecordHref(owner,article,record),"/explore/valid-story");
 assert.equal(exactRecordHref(owner,article,{...record,slug:"photos"}),undefined);
 assert.equal(exactRecordHref(owner,article,{...record,publicReady:false}),undefined);
 assert.equal(exactRecordHref(owner,article,{...record,_status:"draft"}),undefined);
 assert.equal(exactRecordHref(owner,media,record),undefined);
});
test("list uses actual staff ACL, only minimal fields, bounds and public media filter",async()=>{
 const calls:unknown[]=[];
 const payload={find:async(args:unknown)=>{calls.push(args);return {docs:[{id:33,filename:"photo.webp",visibility:"public",ownerMediaId:"secret",sourceReference:"private"},{id:34,filename:"secret",visibility:"private"}],totalDocs:1,hasNextPage:false};}} as unknown as Payload;
 const result=await listPageRecords(payload,editor,media,"photo",1);
 const args=calls[0] as Record<string,unknown>;
 assert.equal(args.overrideAccess,false);assert.equal(args.user,editor);assert.equal(args.collection,"media");assert.equal(args.limit,20);
 assert.deepEqual(args.where,{and:[{visibility:{equals:"public"}},{or:[{filename:{contains:"photo"}},{alt:{contains:"photo"}}]}]});
 assert.deepEqual(result.records,[{id:"33",label:"photo.webp",status:"check-required"}]);
 assert.doesNotMatch(JSON.stringify(result),/ownerMediaId|sourceReference|secret/);
});
test("draft exact record has native edit only; private file and unauthorized selection are never exposed",async()=>{
 const calls:unknown[]=[];
 const payload={find:async(args:unknown)=>{calls.push(args);return {docs:[{id:5,title:"Draft",slug:"valid-story",status:"draft",_status:"draft",privateNote:"do not expose"}]};}} as unknown as Payload;
 const d=await getPageRecord(payload,editor,article,5);
 assert.equal(d?.editHref,"/admin/collections/articles/5");assert.equal(d?.readiness,"not-published");assert.equal(d?.previewHref,undefined);
 assert.equal(calls.length,1);assert.equal((calls[0] as Record<string,unknown>).overrideAccess,false);assert.doesNotMatch(JSON.stringify(d),/privateNote/);
 const protectedField=getPageField("site-settings:authorPhoto")!;
 await assert.rejects(getPageRecord(payload,editor,protectedField,5));
 assert.equal(calls.length,1);
 const bad={find:async()=>({docs:[{id:5,visibility:"private",filename:"secret"}]})} as unknown as Payload;
 assert.equal(await getPageRecord(bad,editor,media,5),null);
});

test("verification failure keeps ACL-authorized edit link but never fabricates preview/zero uses",async()=>{
 let call=0;
 const articleDb={find:async()=>{if(call++===0)return {docs:[{id:5,title:"Published",slug:"valid-story",status:"published",_status:"published"}]};throw Error("unavailable");}} as unknown as Payload;
 const a=await getPageRecord(articleDb,editor,article,5);
 assert.equal(a?.readiness,"not-verified");assert.equal(a?.editHref,"/admin/collections/articles/5");assert.equal(a?.previewHref,undefined);
 let n=0;
 const mediaDb={find:async()=>{if(n++===0)return {docs:[publicImg]};throw Error("unavailable");}} as unknown as Payload;
 const m=await getPageRecord(mediaDb,editor,media,33);
 assert.equal(m?.media?.usageStatus,"unavailable");assert.equal(m?.editHref,"/admin/collections/media/33");assert.deepEqual(m?.media?.uses,[]);
});

test("coordinator role is explicitly excluded from registry, preview model and record reads",async()=>{
 const coordinator={id:4,collection:"users",role:"coordinator" as const};
 assert.equal(getAdminPageFields(coordinator),null);
 assert.equal(resolvePageFieldTarget(coordinator,article.id),null);
 assert.equal(buildPagePreviewModel(coordinator),null);
 assert.equal(collectionField(coordinator,article.id),null);
 let reads=0;
 const payload={find:async()=>{reads++;throw Error("must not query");}} as unknown as Payload;
 await assert.rejects(listPageRecords(payload,coordinator,article,"",1));
 await assert.rejects(getPageRecord(payload,coordinator,article,5));
 assert.equal(reads,0);
});
