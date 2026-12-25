/** Synthetic-only, guarded local Passport story/press fixture. No source attachment substitutes. */
import assert from "node:assert/strict";
import sharp from "sharp";
import pg from "pg";
import { getPayload } from "payload";
import config from "../payload.config.ts";
import { assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake } from "../lib/build-database-guard.ts";
const env=process.env,expected=env.PASSPORT_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
assert.equal(env.PASSPORT_ALLOW_FIXTURE,expected);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.PASSPORT_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
try{ const r=await db.query("SELECT count(*)::int AS n FROM media WHERE filename LIKE 'passport-qa-%'");
 assert.equal(r.rows[0].n,0,"Do not reseed"); }finally{await db.end();}
const p=await getPayload({config});
try{
 const create=async(i,visibility="public")=>{
  const bytes=await sharp({create:{width:320,height:180,channels:3,background:{r:40+i*38,g:65+i*22,b:120+i*18}}}).png().toBuffer();
  return p.create({collection:"media",data:{alt:"Синтетический тестовый образец "+i,visibility,sourceReference:"PASSPORT-QA-PRIVATE-SOURCE"},overrideAccess:true,depth:0,file:{data:bytes,name:"passport-qa-"+i+".png",mimetype:"image/png",size:bytes.length}});
 };
 const [a,b,c,hidden]=await Promise.all([create(1),create(2),create(3),create(4,"private")]);
 const pages={};
 for(const key of ["project","adult","child"]){
  const found=await p.find({collection:"passport-pages",where:{key:{equals:key}},depth:0,draft:false,limit:2,overrideAccess:true});
  assert.ok(found.docs.length<=1);
  pages[key]=found.docs[0]||await p.create({collection:"passport-pages",data:{key,title:"QA synthetic "+key,status:"published"},draft:false,overrideAccess:true});
 }
 const gallery=[{image:a.id,caption:"Синтетический образец 1 – не исходный паспорт",fit:"contain",x:50,y:50,zoom:1},{image:b.id,caption:"Синтетический образец 2",fit:"cover",x:20,y:80,zoom:1.5},{image:c.id,caption:"Синтетический образец 3",fit:"contain",x:50,y:50,zoom:1},{image:hidden.id,caption:"PASSPORT-QA-PRIVATE-DO-NOT-EXPOSE",fit:"contain"}];
 await p.update({collection:"passport-pages",id:pages.adult.id,data:{status:"published",gallery},depth:0,draft:false,overrideAccess:true});
 await p.update({collection:"passport-pages",id:pages.child.id,data:{status:"published",heroImage:a.id,purchaseText:"PASSPORT-QA-CHILD-MUST-NOT-SHOW"},depth:0,draft:false,overrideAccess:true});
 const row=(n,topic,status="published",image=a.id,sourceMark=b.id)=>({outlet:"QA синтетическое СМИ "+n,title:"QA синтетическая публикация "+n,description:"Тестовый материал, не реальное СМИ.",publishedAt:"2026-12-"+String(10+n).padStart(2,"0"),url:"https://example.invalid/qa-press-"+n,type:"article",status,image,sourceMark,topic});
 const press=[row(1,"passport"),row(2,"passport"),row(3,"passport"),row(4,"passport"),row(5,"project","published",hidden.id,hidden.id),row(6,null),row(7,"passport","draft")];
 await p.update({collection:"passport-pages",id:pages.project.id,data:{status:"published",mediaCoverageEnabled:true,mediaCoverage:[...(pages.project.mediaCoverage||[]),...press]},depth:0,draft:false,overrideAccess:true});
 console.log(JSON.stringify({fixture:"passport-story-press",database:expected,adult:pages.adult.id,child:pages.child.id,project:pages.project.id,synthetic:[a.id,b.id,c.id,hidden.id],gallery:4,press:7,noExternalContact:true}));
}finally{await p.destroy()}
