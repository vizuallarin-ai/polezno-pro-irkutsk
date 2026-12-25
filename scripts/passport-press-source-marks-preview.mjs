/** Guarded local-only supplied press source marks. Preserves original bytes and existing publication rows. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const e=process.env,expected=e.PASSPORT_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);assert.equal(e.PASSPORT_ALLOW_FIXTURE,expected);
assert(!e.RESEND_API_KEY&&!e.SMTP_HOST&&!e.REVALIDATE_SECRET&&!e.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(e.DATABASE_URL);const h=await verifyRuntimeDatabaseHandshake(e.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,e.PASSPORT_FIXTURE_ROLE);assert(!h.isSuperuser);
const input=JSON.parse(readFileSync("docs/owner-content/passport-press-source-marks.json","utf8"));
const folder="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/Passport-Media-20261225";
const originals=input.marks.map(x=>{const b=readFileSync(folder+"/"+x.filename);assert.equal(b.length,x.bytes);assert.equal(createHash("sha256").update(b).digest("hex"),x.sha256);return b});
const p=await getPayload({config});
try{
 const r=await p.find({collection:"passport-pages",where:{key:{equals:"project"}},depth:0,limit:2,draft:false,overrideAccess:true});assert.equal(r.docs.length,1);const project=r.docs[0],rows=project.mediaCoverage;
 const uploads=[];
 for(let i=0;i<input.marks.length;i++){
  const x=input.marks[i];assert.equal(rows.filter(row=>row.url===x.articleUrl).length,1);
  const old=await p.find({collection:"media",where:{ownerMediaId:{equals:x.ownerMediaId}},limit:2,depth:0,overrideAccess:true});assert.equal(old.docs.length,0,"Logo already imported; no duplicate retry");
  uploads.push(await p.create({collection:"media",data:{alt:x.alt,visibility:"public",ownerMediaId:x.ownerMediaId,caption:"Логотип источника, предоставлен владельцем проекта",sourceReference:x.articleUrl},depth:0,overrideAccess:true,file:{data:originals[i],name:x.filename,mimetype:x.mimeType,size:originals[i].length}}));
 }
 await p.update({collection:"passport-pages",id:project.id,data:{mediaCoverage:rows.map(row=>{const i=input.marks.findIndex(x=>x.articleUrl===row.url);return i<0?row:{...row,sourceMark:uploads[i].id}})},depth:0,overrideAccess:true,draft:false});
 const v=await p.findByID({collection:"passport-pages",id:project.id,depth:0,overrideAccess:true});
 assert.equal(v.mediaCoverage.length,rows.length);for(let i=0;i<input.marks.length;i++){
  const x=input.marks[i],prior=rows.find(y=>y.url===x.articleUrl),next=v.mediaCoverage.find(y=>y.url===x.articleUrl);assert.equal(next.sourceMark,uploads[i].id);
  for(const field of ["url","outlet","title","description","publishedAt","status","topic","image"])assert.deepEqual(next[field]??null,prior[field]??null);
 }
 console.log(JSON.stringify({status:"SUPPLIED_SOURCE_MARKS_PASS",database:expected,logos:uploads.map((m,i)=>({id:m.id,articleUrl:input.marks[i].articleUrl,sha256:input.marks[i].sha256})),nativeRowsPreserved:true}));
}finally{await p.destroy()}
