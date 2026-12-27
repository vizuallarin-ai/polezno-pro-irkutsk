/** DEV11 synthetic local fixture: guarded exact disposable DB only. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import sharp from "sharp";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const env=process.env,expected=env.DEV11_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
assert.equal(env.DEV11_ALLOW_FIXTURE,expected);assert.match(env.DEV11_PRIVATE_DIR||"",/\/admin-a3-dev11-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV11_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
const {rows}=await db.query("SELECT (SELECT count(*)::int FROM media) media,(SELECT count(*)::int FROM photos) photos,(SELECT count(*)::int FROM articles) articles,(SELECT count(*)::int FROM places) places");
assert.deepEqual(rows[0],{media:0,photos:0,articles:0,places:0});await db.end();
const p=await getPayload({config});
try{
 const bytes=await sharp({create:{width:320,height:240,channels:3,background:{r:42,g:110,b:88}}}).png().toBuffer();
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const addMedia=(name,visibility="public")=>create("media",{alt:"DEV11 "+name,visibility,sourceReference:"DEV11-PRIVATE-SOURCE-PATH:"+name},{file:{data:bytes,name:name+".png",mimetype:"image/png",size:bytes.length}});
 const [ready,unknown,cross,mediaOnly,privateFile,conflict,globalFile]=await Promise.all([
  addMedia("rights-ready"),addMedia("rights-unknown"),addMedia("rights-cross"),addMedia("rights-media-only"),
  addMedia("DEV11-PRIVATE-FILENAME","private"),addMedia("rights-conflict"),addMedia("rights-global"),
 ]);
 const published={category:"details",photoType:"modern",status:"published",moderationStatus:"approved",rightsType:"own_photo",
  permissionConfirmed:true,authorName:"DEV11 Synthetic author",sourceName:"DEV11 Synthetic archive",sourceUrl:"https://example.invalid/DEV11-PRIVATE-SOURCE-URL"};
 const addPhoto=(slug,image,extra={})=>create("photos",{...published,title:"DEV11 "+slug,slug,image:image.id,description:"Synthetic only",...extra});
 await addPhoto("rights-ready",ready);
 await addPhoto("rights-unknown",unknown,{status:"draft",moderationStatus:"pending",rightsType:"unknown",permissionConfirmed:false});
 await addPhoto("rights-cross",cross,{rightsType:"licensed",licenseText:"CC BY 4.0",sourceUrl:"https://example.com/synthetic-rights-cross"});
 await addPhoto("rights-private",privateFile,{status:"draft",moderationStatus:"pending",photoType:"user_submitted",rightsType:"user_permission",permissionConfirmed:false,submittedByEmail:"DEV11-PRIVATE-SUBMITTER@example.invalid"});
 await addPhoto("rights-conflict-a",conflict);
 await addPhoto("rights-conflict-b",conflict,{authorName:"DEV11 Different author"});
 const article=await create("articles",{title:"DEV11 Article live",subtitle:"Synthetic",excerpt:"Synthetic",category:"history",slug:"rights-article",status:"published",coverImage:cross.id});
 await p.update({collection:"articles",id:article.id,draft:true,data:{coverImage:mediaOnly.id,status:"draft"},overrideAccess:true,depth:0});
 await create("places",{title:"DEV11 repeated reference",slug:"rights-place",coordinates:{lat:52.28,lng:104.28},photos:[{image:cross.id},{image:cross.id}],description:"Synthetic"});
 await p.updateGlobal({slug:"site-settings",data:{authorPhoto:globalFile.id},overrideAccess:true,depth:0});
 writeFileSync(env.DEV11_PRIVATE_DIR+"/fixture.json",JSON.stringify({
  ready:ready.id,unknown:unknown.id,cross:cross.id,mediaOnly:mediaOnly.id,privateFile:privateFile.id,conflict:conflict.id,globalFile:globalFile.id,article:article.id}),{mode:0o600});
 console.log("DEV11 synthetic media rights fixture created: 7 assets, real Photos rights, shared use, published and latest draft article, duplicates, conflicting evidence, private file, global scope.");
}finally{await p.destroy();}
