/** DEV13/P1 diagnostic only. Never production, no real records/downloads. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import sharp from "sharp";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const env=process.env,expected=env.DEV13_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(env.DEV13_ALLOW_FIXTURE,expected);assert.match(env.DEV13_PRIVATE_DIR||"",/\/admin-b1-dev13-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV13_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM media) media,(SELECT count(*)::int FROM places) places,(SELECT count(*)::int FROM passport_pages) passport,(SELECT count(*)::int FROM users) users")).rows[0],{media:0,places:0,passport:0,users:0});await db.end();
const p=await getPayload({config});
try{
 const bytes=await sharp({create:{width:320,height:240,channels:3,background:{r:42,g:110,b:88}}}).png().toBuffer();
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const addMedia=(name,data)=>create("media",data,{file:{data:bytes,name:name+".png",mimetype:"image/png",size:bytes.length}});
 const privateMedia=await addMedia("dev13-private-media-marker",{alt:"DEV13-PRIVATE-MEDIA-ALT",caption:"DEV13-PRIVATE-MEDIA-CAPTION",visibility:"private",sourceReference:"DEV13-PRIVATE-FILE-REF"});
 const safeMedia=await addMedia("dev13-public-credit-marker",{alt:"DEV13-PUBLIC-MEDIA-ALT",caption:"Synthetic credit · DEV13 Author · CC BY 4.0",visibility:"public",sourceReference:"https://example.invalid/dev13-credit"});
 const rawSource=await addMedia("dev13-public-rawsource-marker",{alt:"Synthetic public hero",caption:"Synthetic credit · DEV13 Author · CC BY 4.0",visibility:"public",sourceReference:"C:\\synthetic\\DEV13-LOCAL-SOURCE-MARKER"});
 const selected=await create("places",{title:"DEV13 Selected place",slug:"dev13-selected-place",coordinates:{lat:52.28,lng:104.28},address:"Synthetic test address",description:"Synthetic test place",photos:[{image:privateMedia.id},{image:safeMedia.id}]});
 const editionOnly=await create("places",{title:"DEV13 Edition only place",slug:"dev13-edition-only-place",coordinates:{lat:52.29,lng:104.29},address:"Synthetic edition text",description:"Synthetic edition-only place",photos:[{image:safeMedia.id}]});
 await p.updateGlobal({slug:"site-settings",data:{homeContent:{sections:{places:[selected.id]}}},overrideAccess:true,depth:0});
 for(const key of ["project","adult","child"])await create("passport-pages",{key,status:"published",title:"DEV13 Synthetic "+key,summary:"Synthetic passport fixture",heroImage:key==="project"?rawSource.id:safeMedia.id,places:key==="adult"?[selected.id,editionOnly.id]:[]});
 writeFileSync(env.DEV13_PRIVATE_DIR+"/fixture.json",JSON.stringify({
  privateMedia:privateMedia.id,safeMedia:safeMedia.id,rawSource:rawSource.id,selected:selected.id,editionOnly:editionOnly.id,
  privateMarkers:["dev13-private-media-marker","DEV13-PRIVATE-MEDIA-ALT","DEV13-PRIVATE-MEDIA-CAPTION"],
  publicMarker:"dev13-public-credit-marker",safeCredit:"https://example.invalid/dev13-credit",rawMarker:"DEV13-LOCAL-SOURCE-MARKER"}),{mode:0o600});
 console.log("DEV13 synthetic place/passport/public-private media fixture created; no real records.");
}finally{await p.destroy();}
