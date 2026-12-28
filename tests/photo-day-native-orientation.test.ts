import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,symlink,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import sharp from "sharp";
import {readPhotoDayGeometry,verifiedNativeGeometry,type PhotoDayNativeMetadata} from "../lib/home-freshness/photo-day-geometry.server";
import {projectPhotoDay} from "../lib/home-freshness/photo-day";
import {photoDayVisualMode} from "../lib/photo-day-card-framing";
import type {PhotoDoc} from "../lib/photo-adapter";

const day="2026-12-28",now=new Date("2026-12-28T04:00:00Z");
function row(id:number,w:number,h:number,filename:string,size:number,extra:Partial<PhotoDoc>={}):PhotoDoc{
 return {id,title:"Synthetic photo "+id,slug:"qa-orientation-"+id,description:"Synthetic QA only",photoType:"modern",category:"streets",status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"user_permission",publishedAt:"2026-12-27T16:01:00Z",authorName:"QA Author",sourceName:"QA Source",
 image:{id:100+id,url:"/api/media/file/"+filename,filename,visibility:"public",width:w,height:h,mimeType:"image/jpeg",filesize:size},...extra} as PhotoDoc;
}
test("geometry proof requires exact orientation, MIME, single image and matching CMS raw or oriented dimensions",()=>{
 const m={width:1600,height:900,orientation:6,autoOrient:{width:900,height:1600},format:"jpeg",pages:1} satisfies PhotoDayNativeMetadata;
 assert.deepEqual(verifiedNativeGeometry(m,1600,900,"image/jpeg"),{width:900,height:1600});
 assert.deepEqual(verifiedNativeGeometry(m,900,1600,"image/jpeg"),{width:900,height:1600});
 assert.equal(verifiedNativeGeometry(m,1600,901,"image/jpeg"),undefined);
 assert.equal(verifiedNativeGeometry({...m,orientation:1},1600,900,"image/jpeg"),undefined);
 assert.equal(verifiedNativeGeometry({...m,pages:2},1600,900,"image/jpeg"),undefined);
 assert.equal(verifiedNativeGeometry({...m,orientation:9},1600,900,"image/jpeg"),undefined);
 assert.equal(verifiedNativeGeometry(m,1600,900,"image/png"),undefined);
});
test("raw claimed 16:9 alone does not permit a visual; stale or forged binding denied",()=>{
 const d=row(1,1600,900,"raw.jpg",100);
 const result=projectPhotoDay(day,[d],true,now);
 assert.equal(result.photos.length,1);assert.equal(result.card?.media,undefined);
 const wrong=new Map([[1,{mediaId:999,imageSrc:"/api/media/file/raw.jpg",width:1600,height:900}]]);
 assert.equal(projectPhotoDay(day,[d],true,now,wrong).card?.media,undefined);
 const wrongURL=new Map([[1,{mediaId:101,imageSrc:"/api/media/file/other.jpg",width:1600,height:900}]]);
 assert.equal(projectPhotoDay(day,[d],true,now,wrongURL).card?.media,undefined);
});
test("actual JPEG EXIF orientations, missing/corrupt/mismatched/symlink bytes fail closed while album preserved",{skip:process.platform!=="linux"},async()=>{
 const root=await mkdtemp(path.join(tmpdir(),"photo-day-orientation-"));const env=process.env.PAYLOAD_ROOT;
 try{
  process.env.PAYLOAD_ROOT=root;const dir=path.join(root,"public","media");await mkdir(dir,{recursive:true});
  async function jpg(name:string,w:number,h:number,orientation=1){const bytes=await sharp({create:{width:w,height:h,channels:3,background:"red"}}).jpeg().withMetadata({orientation}).toBuffer();await writeFile(path.join(dir,name),bytes);return bytes;}
  const tall=await jpg("raw-wide.jpg",1600,900,6),wide=await jpg("raw-tall.jpg",900,1600,6),normal=await jpg("normal.jpg",1600,900);
  const crop=await jpg("crop.jpg",1200,1600,6);
  await symlink(path.join(dir,"normal.jpg"),path.join(dir,"symlink.jpg"));
  const broken=Buffer.from("not an image");await writeFile(path.join(dir,"broken.jpg"),broken);
  const a=row(1,1600,900,"raw-wide.jpg",tall.length),b=row(2,900,1600,"raw-tall.jpg",wide.length);
  const c=row(3,1200,1600,"crop.jpg",crop.length,{rightsType:"own_photo"});
  const bad=[row(4,1600,900,"symlink.jpg",normal.length),row(5,1600,900,"missing.jpg",normal.length),
   row(6,1600,900,"broken.jpg",broken.length),row(7,1601,900,"normal.jpg",normal.length),
   row(8,1600,900,"normal.jpg",normal.length+1),row(9,1600,900,"normal.jpg",normal.length,{status:"draft"}),
   row(10,1600,900,"normal.jpg",normal.length,{image:{id:110,url:"/api/media/file/normal.jpg",filename:"normal.jpg",visibility:"private",width:1600,height:900,mimeType:"image/jpeg",filesize:normal.length}})];
  const proofs=await readPhotoDayGeometry([a,b,c,...bad],day,now);
  assert.deepEqual([...proofs.keys()],[1,2,3]);assert.equal(proofs.get(1)?.width,900);assert.equal(proofs.get(2)?.width,1600);
  assert.equal(projectPhotoDay(day,[a],true,now,proofs).card?.media,undefined);
  const original=projectPhotoDay(day,[b],true,now,proofs);assert.equal(photoDayVisualMode(original.card?.media),"original");assert.equal(original.card?.media?.width,1600);assert.equal(original.photos[0].originalImageUrl,"/api/media/file/raw-tall.jpg");
  const covered=projectPhotoDay(day,[c],true,now,proofs);assert.equal(photoDayVisualMode(covered.card?.media),"cover");
  for(const d of bad)assert.equal(projectPhotoDay(day,[d],true,now,proofs).card?.media,undefined);
  assert.deepEqual(await readFile(path.join(dir,"raw-wide.jpg")),tall);assert.deepEqual(await readFile(path.join(dir,"raw-tall.jpg")),wide);assert.deepEqual(await readFile(path.join(dir,"crop.jpg")),crop);
 }finally{if(env===undefined)delete process.env.PAYLOAD_ROOT;else process.env.PAYLOAD_ROOT=env;await rm(root,{recursive:true,force:true});}
});

test("same day cover stays deterministic when native descriptors are reused across independent reads",async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),"qa-photo-repeat-"));const previous=process.env.PAYLOAD_ROOT;
 try{
  const media=path.join(dir,"public","media");await mkdir(media,{recursive:true});process.env.PAYLOAD_ROOT=dir;
  const a=await sharp({create:{width:1600,height:920,channels:3,background:"#566677"}}).jpeg().toBuffer();
  const b=await sharp({create:{width:1920,height:1080,channels:3,background:"#778899"}}).jpeg().toBuffer();
  await writeFile(path.join(media,"crop.jpg"),a);await writeFile(path.join(media,"original.jpg"),b);
  const rows=[row(1,1600,920,"crop.jpg",a.length,{rightsType:"licensed",licenseText:"CC BY 4.0",sourceUrl:"https://example.com/fixture"}),row(2,1920,1080,"original.jpg",b.length,{category:"people"})];
  for(let i=0;i<5;i++){
   const proof=await readPhotoDayGeometry(rows,day,now);
   assert.deepEqual(proof.get(1),{mediaId:101,imageSrc:"/api/media/file/crop.jpg",width:1600,height:920});
   assert.deepEqual(proof.get(2),{mediaId:102,imageSrc:"/api/media/file/original.jpg",width:1920,height:1080});
   const projected=projectPhotoDay(day,rows,true,now,proof);
   assert.equal(projected.card?.media?.id,101);assert.equal(photoDayVisualMode(projected.card?.media),"cover");
  }
  assert.deepEqual(await readFile(path.join(media,"crop.jpg")),a);assert.deepEqual(await readFile(path.join(media,"original.jpg")),b);
 }finally{if(previous===undefined)delete process.env.PAYLOAD_ROOT;else process.env.PAYLOAD_ROOT=previous;await rm(dir,{recursive:true,force:true});}
});
