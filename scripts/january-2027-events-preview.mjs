/** Native import of six owner-supplied events into isolated local preview only. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const e=process.env,expected=e.EVENT_POSTER_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);assert.equal(e.EVENT_POSTER_ALLOW_FIXTURE,expected);
assert.match(e.EVENT_POSTER_FIXTURE_ROLE||"",/^phase15_builder_/);
assert(!e.RESEND_API_KEY&&!e.SMTP_HOST&&!e.REVALIDATE_SECRET&&!e.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(e.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(e.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,e.EVENT_POSTER_FIXTURE_ROLE);assert(!h.isSuperuser);
const source="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/Event-Media-20261225";
const data=JSON.parse(readFileSync("docs/owner-content/january-2027-events.json","utf8"));
assert.equal(data.events.length,6);assert.equal(new Set(data.events.map(x=>x.slug)).size,6);
const sha=b=>createHash("sha256").update(b).digest("hex");
const inputs=data.events.map(x=>{const bytes=readFileSync(source+"/"+x.filename);assert.equal(bytes.length,x.bytes);assert.equal(sha(bytes),x.sha256);return {x,bytes}});
const p=await getPayload({config});
const fields=(x,id,status)=>({title:x.title,subtitle:x.subtitle,slug:x.slug,category:x.category,status,startDate:x.startDate,endDate:x.endDate,venue:x.venue,address:x.address,price:x.price,description:x.description,fullDescription:x.fullDescription,showFullDescription:true,hasApplicationForm:true,ticketUrl:null,coverImage:id});
const normalize=(v)=>v??null;
function assertExisting(row,x,id){
 const expected=fields(x,id,row.status);assert(["draft","published"].includes(row.status));
 for(const key of Object.keys(expected)){
  if(key==="startDate"||key==="endDate")assert.equal(new Date(row[key]).toISOString(),new Date(expected[key]).toISOString(),key);
  else assert.deepEqual(normalize(row[key]),normalize(expected[key]),key);
 }
}
try{
 const ownSlugs=data.events.map(x=>x.slug);
 const legacy=await p.count({collection:"events",where:{and:[{hasApplicationForm:{equals:true}},{slug:{not_in:ownSlugs}}]},overrideAccess:true});
 assert.equal(legacy.totalDocs,0,"Existing unrelated legacy opt-ins must be reviewed; no activation");
 // Before creating anything, inspect all six identities and reject collisions.
 const existing=[];
 for(const {x,bytes} of inputs){
  const found=await p.find({collection:"media",where:{ownerMediaId:{equals:x.ownerMediaId}},limit:2,depth:0,overrideAccess:true});assert(found.docs.length<=1);
  const media=found.docs[0];const filename=x.slug+".jpeg";
  if(media){assert.equal(media.filename,filename);assert.equal(media.visibility,"public");assert.equal(media.mimeType,"image/jpeg");assert.equal(sha(readFileSync(resolve(e.PAYLOAD_ROOT||process.cwd(),"public/media",filename))),x.sha256);}
  else {const collision=await p.count({collection:"media",where:{filename:{equals:filename}},overrideAccess:true});assert.equal(collision.totalDocs,0,"Media filename collision");}
  const rows=await p.find({collection:"events",where:{slug:{equals:x.slug}},limit:2,depth:0,overrideAccess:true});assert(rows.docs.length<=1);
  if(rows.docs[0]){assert(media,"Existing event without exact Media");assertExisting(rows.docs[0],x,media.id);}
  existing.push({x,bytes,filename,media,row:rows.docs[0]});
 }
 const staged=[];
 for(const item of existing){
  const {x,bytes,filename}=item;
  const media=item.media||await p.create({collection:"media",data:{alt:x.alt,visibility:"public",ownerMediaId:x.ownerMediaId,sourceReference:"Owner-supplied January 2027 poster SHA256 "+x.sha256,caption:"Афиша предоставлена владельцем проекта"},depth:0,overrideAccess:true,file:{data:bytes,name:filename,mimetype:"image/jpeg",size:bytes.length}});
  assert.equal(sha(readFileSync(resolve(e.PAYLOAD_ROOT||process.cwd(),"public/media",filename))),x.sha256);
  const row=item.row||await p.create({collection:"events",data:fields(x,media.id,"draft"),depth:0,overrideAccess:true});
  assertExisting(row,x,media.id);staged.push({x,media,row});
 }
 // This explicit mode publishes only the six verified rows in isolated local preview, never live.
 if(e.EVENT_POSTER_LOCAL_PUBLISH===expected){
  for(const item of staged)if(item.row.status==="draft")await p.update({collection:"events",id:item.row.id,data:{status:"published"},depth:0,overrideAccess:true});
 }
 const out=[];
 for(const {x,media,row} of staged){const final=await p.findByID({collection:"events",id:row.id,depth:0,overrideAccess:true});assertExisting(final,x,media.id);out.push({slug:x.slug,eventId:row.id,mediaId:media.id,status:final.status,sha256:x.sha256,startDate:final.startDate,endDate:final.endDate,venue:final.venue,price:final.price});}
 console.log(JSON.stringify({status:"NATIVE_EVENT_POSTERS_PASS",database:expected,legacyOptInCount:legacy.totalDocs,events:out,noExternalContact:true},null,2));
}finally{await p.destroy()}
