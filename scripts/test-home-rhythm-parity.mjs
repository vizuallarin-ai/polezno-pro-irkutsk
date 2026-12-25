/** Only the exact local preview; add the independently read owner-public IRcity
 * entry and temporarily hide synthetic route/article home placement for visual parity. */
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const db="irkportal_phase15_rel20261225185000a32350",e=process.env;
assert.equal(e.HOME_RHYTHM_QA_DB,db);assert.equal(e.HOME_RHYTHM_ALLOW_FIXTURE,db);assertDisposableDatabaseUrl(e.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(e.DATABASE_URL);assert.equal(h.currentDatabase,db);assert(!h.isSuperuser);
assert(!e.RESEND_API_KEY&&!e.SMTP_HOST&&!e.REVALIDATE_SECRET&&!e.OWNER_PUSH_DELIVERY_ENABLED);
const folder="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/product-evolution/HOME_EDITORIAL_RHYTHM";
const proofFile=folder+"/visual-parity-placement.json",mode=e.HOME_RHYTHM_PARITY_MODE;assert(["hide","restore"].includes(mode));
const c=new pg.Client({connectionString:e.DATABASE_URL});await c.connect();
const p=await getPayload({config});
try{
 if(mode==="hide"){
  const ir=JSON.parse(readFileSync(folder+"/ircity-public-read.json","utf8"));
  assert.equal(ir.source,"public /press GET");assert.equal(ir.url,"https://ircity.ru/text/gorod/2026/12/21/76846604/");assert.equal(ir.publishedAt,"2026-12-21");assert(ir.title&&ir.description&&ir.outlet);
  const project=(await p.find({collection:"passport-pages",where:{key:{equals:"project"}},limit:1,depth:0,overrideAccess:true})).docs[0];
  const existing=project.mediaCoverage||[];assert.equal(existing.length,2);
  const mark=(await p.find({collection:"media",where:{filename:{equals:"combo-qa-ircity_logo.png"}},limit:1,depth:0,overrideAccess:true})).docs[0];
  assert(mark?.visibility==="public");
  assert.equal(createHash("sha256").update(readFileSync(e.PAYLOAD_ROOT+"/public/media/"+mark.filename)).digest("hex"),"e9647691433a36889b164d5f2395a7a01dc888b410ed4009bb44a75cea4b2005");
  await p.update({collection:"passport-pages",id:project.id,data:{mediaCoverage:[...existing,{outlet:ir.outlet,title:ir.title,description:ir.description,publishedAt:ir.publishedAt,url:ir.url,type:"article",topic:"passport",status:"published",sourceMark:mark.id}]},depth:0,overrideAccess:true});
  // Only isolated preview placement, no source content or publication status changed.
  const before={routes:(await c.query("SELECT id,freshness_mode FROM routes WHERE status='published'")).rows,articles:(await c.query("SELECT id,freshness_mode FROM articles WHERE status='published'")).rows};
  writeFileSync(proofFile,JSON.stringify({database:db,before,ircitySource:ir.source},null,2));
  await c.query("UPDATE public.routes SET freshness_mode='hidden' WHERE status='published'");
  await c.query("UPDATE public.articles SET freshness_mode='hidden' WHERE status='published'");
 }else{
  const saved=JSON.parse(readFileSync(proofFile,"utf8"));assert.equal(saved.database,db);
  for(const [table,rows] of Object.entries(saved.before))for(const r of rows){
   assert(["routes","articles"].includes(table));assert(["auto","hidden","pinned"].includes(r.freshness_mode)||r.freshness_mode===null);
   await c.query("UPDATE public."+table+" SET freshness_mode=$1 WHERE id=$2",[r.freshness_mode,r.id]);
  }
 }
 const users=await p.count({collection:"users",overrideAccess:true}),leads=await p.count({collection:"leads",overrideAccess:true});assert.equal(users.totalDocs,0);assert.equal(leads.totalDocs,0);
 console.log("HOME_RHYTHM_PARITY_PASS",mode,db);
}finally{await c.end();await p.destroy();}
