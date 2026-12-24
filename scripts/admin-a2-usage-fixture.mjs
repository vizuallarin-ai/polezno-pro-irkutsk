/** Disposable DEV-07 fixture. No source/production rows or outward delivery. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {getPayload,createLocalReq} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const env=process.env;
assert.match(env.DEV07_FIXTURE_DB||"",/^irkportal_phase15_rel[0-9]{14}[a-f0-9]{6}$/);
assert.equal(env.DEV07_ALLOW_FIXTURE,env.DEV07_FIXTURE_DB);
assert.match(env.DEV07_FIXTURE_ROLE||"",/^phase15_builder_[a-z0-9_]+$/);
assert.equal(env.PAYLOAD_ROOT,process.cwd());
assert.match(process.cwd(),/\/admin-a2-combined-[a-f0-9]{8}$/);
assert.match(env.A1_PRIVATE_DIR||"",/\/admin-a2-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.LEAD_NOTIFY_EMAIL&&!env.EMAIL_TO);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);
assert.equal(h.currentDatabase,env.DEV07_FIXTURE_DB);assert.equal(h.currentUser,env.DEV07_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const p=await getPayload({config});
try{
 const users=await p.find({collection:"users",where:{email:{equals:"a1-developer@example.invalid"}},limit:1,depth:0,overrideAccess:true});
 const developer=users.docs[0];assert.equal(developer?.role,"developer");
 const req=await createLocalReq({user:developer},p);
 for(const collection of ["media","articles","photos"]){const rows=await p.find({collection,limit:1,depth:0,overrideAccess:false,user:developer,req});assert.equal(rows.totalDocs,0,collection+" must be empty");}
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:false,user:developer,req,depth:0,...opts});
 const bytes=await sharp({create:{width:320,height:240,channels:3,background:{r:36,g:105,b:76}}}).png().toBuffer();
 const upload=(name,alt,visibility,crop)=>create("media",{alt,visibility,...(crop?{editorialCrop:crop}:{})},{file:{data:bytes,mimetype:"image/png",name,size:bytes.length}});
 const crop={v:1,desktop:{x:42,y:61,zoom:1.3},mobile:{x:55,y:45,zoom:1.7}};
 const image=await upload("dev07-river-picture.png","DEV07 River picture","public",crop);
 const privateImage=await upload("dev07-private-picture.png","DEV07 Private picture","private");
 const unused=await upload("dev07-unused-picture.png","DEV07 Unused picture","public");
 const base={subtitle:"Synthetic editorial fixture",excerpt:"Only an isolated synthetic record.",category:"history"};
 const article=await create("articles",{...base,title:"DEV07 River story",slug:"dev07-river-story",status:"published",coverImage:image.id,isFeatured:true});
 const draft=await create("articles",{...base,title:"DEV07 Draft story",slug:"dev07-draft-story",status:"draft",coverImage:image.id},{draft:true});
 let privateArticle=null;
 try {privateArticle=await create("articles",{...base,title:"DEV07 Private cover story",slug:"dev07-private-cover-story",status:"published",coverImage:privateImage.id});}
 catch(e){if(!/ValidationError|Forbidden/.test(String(e?.name)))throw e;}
 const photo=await create("photos",{title:"DEV07 River photo",slug:"dev07-river-photo",status:"published",moderationStatus:"approved",image:image.id,description:"Synthetic photo only",category:"details",photoType:"detail",rightsType:"own_photo",permissionConfirmed:true,isHomeHero:true});
 await p.updateGlobal({slug:"site-settings",data:{authorPhoto:image.id},overrideAccess:false,user:developer,req,depth:0});
 writeFileSync(path.join(env.A1_PRIVATE_DIR,"dev07-fixture.json"),JSON.stringify({media:image.id,privateMedia:privateImage.id,unusedMedia:unused.id,article:article.id,draft:draft.id,privateArticle:privateArticle?.id||null,photo:photo.id}),{mode:0o600});
 console.log("DEV07 synthetic fixture created: 3 media, published/draft article, approved photo, author relation. No external delivery.");
}finally{await p.destroy();}
