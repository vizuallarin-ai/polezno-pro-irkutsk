import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoDocToPublicPhoto, type PhotoDoc } from "../lib/photo-adapter";
import { projectNativePhoto } from "../lib/photo-native-projection.server";
import { preparePhotoReplacement, assertReviewedReplacementPublication, assertNewMediaUploadIdentity } from "../payload/hooks/photo-replacement-rights";
import manifest from "../docs/owner-content/licensed-city-media/manifest.json";
import { getPhotoLicenseHref } from "../lib/photo-license";

const entry = manifest.photos.find(x=>x.modification&&x.sourceTitle&&getPhotoLicenseHref(x.licenseText??x.license??manifest.license));
assert(entry);
const media={id:1,ownerMediaId:entry.id,filename:entry.filename,url:"/api/media/file/"+entry.filename,visibility:"public"};
const native={id:1,slug:entry.id,title:"City photo",category:"streets",photoType:"modern",status:"published",moderationStatus:"approved",permissionConfirmed:true,
 rightsType:"licensed",authorName:entry.author,sourceName:"Wikimedia Commons",sourceUrl:entry.sourcePage,licenseText:entry.licenseText??entry.license??manifest.license,image:media} satisfies PhotoDoc;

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
 for(const data of [{title:"new title"},{image:1},{image:"1"},{image:{id:1}},{image:{id:1},status:"published",authorName:"Edited credit"}]){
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
 assert.doesNotThrow(()=>assertReviewedReplacementPublication({status:"published",permissionConfirmed:true,moderationStatus:"approved",rightsType:"licensed",licenseText:"CC BY 4.0",sourceUrl:"https://commons.wikimedia.org/wiki/File:New.jpg"},changed,"update"));
});

test("upload replacement via nonprivileged update rejected before filesystem generation, existing local repair scope and metadata updates unchanged",()=>{
 const file={name:"new.webp"};
 assert.throws(()=>assertNewMediaUploadIdentity("update",false,file));
 assert.throws(()=>assertNewMediaUploadIdentity("update",undefined,file));
 assert.doesNotThrow(()=>assertNewMediaUploadIdentity("update",true,file));
 assert.doesNotThrow(()=>assertNewMediaUploadIdentity("update",false,undefined));
 assert.doesNotThrow(()=>assertNewMediaUploadIdentity("create",false,file));
 const source=readFileSync(new URL("../payload/collections/Media.ts",import.meta.url),"utf8");
 assert.match(source,/beforeOperation:[\s\S]*assertNewMediaUploadIdentity\(operation, overrideAccess, req.file\)/);
});
