/** Local authorized user assets only, hash-pinned after visual confirmation. No production execution. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const env=process.env,expected=env.PASSPORT_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
assert.equal(env.PASSPORT_ALLOW_FIXTURE,expected);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.PASSPORT_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const folder="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/Passport-Media-20261225";
const hashes=["30a8d870ddb7e1089fd2135e9fba9a720387db859f107c1f8ddf5d1dd89d0e7c","f3906d8cfb1776471643b3c043a0f6db3011265355163b51d1ef7cb4a0e326e6","1a1a42d03225b1a018cac35ad944a7933b7dd4419215b59b4bf959589753c887","6cbbec2c3ab03bcf926df1025caa50c74072f448ae8ec1a0a79b239e2d503f35","e946c9f580b5f07df144d6d864384a0f429857e2a34a98f411b9a3a8f5d8e3f3","13657cd8967cd9b5c79799f885b1af1af3bd03299ddb16480b7812ae55abf5a2"];
const alt=["Обложка паспорта путешественника","Развороты паспорта путешественника","Иллюстративные примеры печатей","Алёна с паспортом путешественника","Паспорт путешественника в руке","Агентство по туризму Иркутской области"];
const input=JSON.parse(readFileSync("docs/owner-content/passport-story-press-input.json","utf8"));
const bytes=hashes.map((expected,i)=>{const b=readFileSync(folder+"/image"+(i+1)+".png");assert.equal(createHash("sha256").update(b).digest("hex"),expected);return b});
const p=await getPayload({config});
try{
 const list=await p.find({collection:"media",where:{ownerMediaId:{like:"passport-user-20261225-"}},limit:20,depth:0,overrideAccess:true});
 assert.equal(list.docs.length,0,"Owner assets already imported, no retry");
 const uploads=[];
 for(let i=0;i<bytes.length;i++)uploads.push(await p.create({collection:"media",data:{alt:alt[i],visibility:i===4?"private":"public",ownerMediaId:"passport-user-20261225-"+(i+1),caption:i>=3?"Материал публикации Агентства по туризму Иркутской области, предоставлен владельцем проекта":"Материал предоставлен владельцем проекта",...(i>=3?{sourceReference:"https://max.ru/id3808212643_gos/AaKm9QjtMdk"}:{})},depth:0,overrideAccess:true,file:{data:bytes[i],name:"passport-user-20261225-"+(i+1)+".png",size:bytes[i].length,mimetype:"image/png"}}));
 const pages={};
 for(const key of ["project","adult","child"]){const result=await p.find({collection:"passport-pages",where:{key:{equals:key}},limit:2,depth:0,overrideAccess:true,draft:false});assert.equal(result.docs.length,1);pages[key]=result.docs[0]}
 const gallery=input.gallery.map((row,i)=>({image:uploads[i].id,caption:row.caption,fit:"contain",x:50,y:50,zoom:1}));
 await p.update({collection:"passport-pages",id:pages.adult.id,data:{gallery,status:"published"},depth:0,draft:false,overrideAccess:true});
 const rows=(pages.project.mediaCoverage||[]).filter(row=>!String(row.outlet||"").startsWith("QA синтетическое СМИ")&&!String(row.outlet||"").startsWith("QA LEGACY"));
 for(let i=0;i<input.press.length;i++){
  const item=input.press[i],existing=rows.findIndex(row=>row.url===item.url);
  if(i===0){if(existing>=0)rows[existing]={...rows[existing],topic:"passport"};else rows.push({outlet:"ИрСити",title:"В Иркутске разработали паспорт путешественника",description:"О новом способе знакомства с городом и коллекционировании дизайнерских печатей.",publishedAt:"2026-12-21",type:"article",status:"published",topic:"passport",url:item.url});continue;}
  const record={outlet:item.outlet,title:item.title,description:item.description,publishedAt:item.publishedAt,type:"article",status:"published",topic:"passport",url:item.url,image:i===2?uploads[3].id:null,sourceMark:i===2?uploads[5].id:null};
  if(existing>=0)rows[existing]={...rows[existing],...record};else rows.push(record);
 }
 await p.update({collection:"passport-pages",id:pages.project.id,data:{status:"published",mediaCoverageEnabled:true,mediaCoverage:rows},depth:0,draft:false,overrideAccess:true});
 console.log(JSON.stringify({mode:"authorized-local-preview",assetHashes:hashes,assetIds:uploads.map(x=>x.id),project:pages.project.id,adult:pages.adult.id,sourceBytesUnchanged:true}));
}finally{await p.destroy()}
