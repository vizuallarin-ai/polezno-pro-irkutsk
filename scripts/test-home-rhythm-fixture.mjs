/** Copy only the prior isolated public QA fixture into this new disposable schema.
 * No users, leads, private table rows, unpublished content or raw private media source. */
import assert from "node:assert/strict";
import {readFileSync,existsSync,copyFileSync,mkdirSync} from "node:fs";
import {basename,resolve} from "node:path";
import {createHash} from "node:crypto";
import pg from "pg";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const e=process.env,srcDb="irkportal_phase15_rel20261225164700f14003",dstDb="irkportal_phase15_rel20261225185000a32350";
assert.equal(e.HOME_RHYTHM_QA_DB,dstDb);assert.equal(e.HOME_RHYTHM_ALLOW_FIXTURE,dstDb);
assert.equal(e.HOME_RHYTHM_QA_ROLE,"phase15_builder_nf_f14003");
assert(!e.RESEND_API_KEY&&!e.SMTP_HOST&&!e.REVALIDATE_SECRET&&!e.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(e.DATABASE_URL);assertDisposableDatabaseUrl(e.HOME_RHYTHM_SOURCE_URL);
for(const [url,db] of [[e.DATABASE_URL,dstDb],[e.HOME_RHYTHM_SOURCE_URL,srcDb]]){
 const h=await verifyRuntimeDatabaseHandshake(url);assert.equal(h.currentDatabase,db);assert.equal(h.currentUser,e.HOME_RHYTHM_QA_ROLE);assert(!h.isSuperuser);
}
const src=new pg.Client({connectionString:e.HOME_RHYTHM_SOURCE_URL}),dst=new pg.Client({connectionString:e.DATABASE_URL});
await src.connect();await dst.connect();
const sourceRoot="/root/.cache/irkportal-closeout-tools/nf-combined-e2be88b/public/media",destRoot=resolve(e.PAYLOAD_ROOT,"public/media");
assert(e.PAYLOAD_ROOT.endsWith("/home-rhythm-4314ee0"));mkdirSync(destRoot,{recursive:true});
const safe=(s)=>{assert(/^[a-z_][a-z0-9_]*$/u.test(s));return '"'+s+'"';};
const sets={},proof={};
const ids=(name)=>sets[name]??[];
const inSet=(column,name)=>ids(name).length?column+" IN ("+ids(name).map(x=>Number(x)).join(",")+")":"false";
function permittedRefs(row,fields){return fields.every(([key,table])=>row[key]==null||ids(table).includes(row[key]));}
async function copy(table,where="true",check=()=>true,columns=null){
 const cols=(await dst.query("SELECT column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",[table])).rows;
 assert(cols.length);
 const allowed=columns??cols.map(c=>c.column_name);
 const selection=allowed.map(safe).join(",");
 const rows=(await src.query("SELECT "+selection+" FROM public."+safe(table)+" WHERE "+where)).rows.filter(check);
 const keys=[];
 for(const raw of rows){
  const row={...raw};for(const key of ["source_reference","submitted_by_contact","submitted_by_email","reviewed_by","freshness_changed_by"])if(Object.hasOwn(row,key))row[key]=null;
  const values=allowed.map(k=>cols.find(c=>c.column_name===k)?.data_type?.startsWith("json")&&row[k]!=null?JSON.stringify(row[k]):row[k]);
  await dst.query("INSERT INTO public."+safe(table)+"("+selection+") VALUES("+values.map((_,i)=>"$"+(i+1)).join(",")+")",values);
  if(typeof row.id==="number")keys.push(row.id);
  if(table==="media")for(const key of ["filename","sizes_card_filename","sizes_thumbnail_filename","sizes_hero_filename"]){
   const f=row[key];if(!f)continue;assert.equal(basename(f),f);assert(!f.includes("\\"));
   const from=resolve(sourceRoot,f),to=resolve(destRoot,f);assert(from.startsWith(sourceRoot+"/")&&to.startsWith(destRoot+"/"));
   if(existsSync(from))copyFileSync(from,to);else assert.notEqual(key,"filename","Original media missing");
  }
 }
 sets[table]=keys;proof[table]=rows.length;
 const seq=await dst.query("SELECT pg_get_serial_sequence($1,'id') AS seq",["public."+table]);
 if(seq.rows[0]?.seq&&keys.length)await dst.query("SELECT setval($1::regclass,$2,true)",[seq.rows[0].seq,Math.max(...keys)]);
}
try{
 await src.query("BEGIN READ ONLY");await dst.query("BEGIN");
 const baseline=await dst.query("SELECT (SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM leads) AS leads,(SELECT count(*)::int FROM events) AS events");
 assert.deepEqual(baseline.rows[0],{users:0,leads:0,events:0});
 await copy("media","visibility='public'");
 await copy("places","id IN (SELECT places_id FROM public.site_settings_rels WHERE places_id IS NOT NULL UNION SELECT r.places_id FROM public.passport_pages_rels r JOIN public.passport_pages p ON p.id=r.parent_id WHERE p.status='published' AND r.places_id IS NOT NULL)");
 await copy("places_photos",inSet("_parent_id","places"),r=>permittedRefs(r,[["image_id","media"]]));
 await copy("places_tags",inSet("_parent_id","places"));
 await copy("routes","status='published' AND guide_id IS NULL",r=>permittedRefs(r,[["cover_id","media"],["seo_image_id","media"],["audio_guide_id","media"],["pdf_guide_id","media"]]));
 await copy("routes_route_points",inSet("_parent_id","routes"),r=>permittedRefs(r,[["image_id","media"]]));
 await copy("routes_schedule",inSet("_parent_id","routes"));await copy("routes_tags",inSet("_parent_id","routes"));
 await copy("articles","status='published' AND _status='published' AND related_excursion_id IS NULL",r=>permittedRefs(r,[["cover_image_id","media"],["seo_image_id","media"],["related_route_id","routes"]]));
 await copy("articles_rels",inSet("parent_id","articles"),r=>permittedRefs(r,[["places_id","places"]]));
 await copy("articles_tags",inSet("_parent_id","articles"));
 await copy("events","status='published' AND related_excursion_id IS NULL",r=>permittedRefs(r,[["cover_image_id","media"],["seo_image_id","media"],["related_route_id","routes"]]));
 assert.equal(proof.events,6);
 await copy("photos","status='published' AND moderation_status='approved' AND permission_confirmed=true",r=>permittedRefs(r,[["image_id","media"],["seo_image_id","media"]])&&r.paired_photo_id==null);
 await copy("photos_rels",inSet("parent_id","photos"),r=>permittedRefs(r,[["articles_id","articles"],["routes_id","routes"]]));
 await copy("passport_pages","status='published'",r=>permittedRefs(r,[["hero_image_id","media"]]));
 assert.equal(proof.passport_pages,3);
 await copy("passport_pages_gallery",inSet("_parent_id","passport_pages"),r=>permittedRefs(r,[["image_id","media"]]));
 await copy("passport_pages_rels",inSet("parent_id","passport_pages"),r=>permittedRefs(r,[["places_id","places"],["articles_id","articles"],["routes_id","routes"]]));
 // Narrow public author/feature settings only, not notification, contact, private records or account data.
 await copy("site_settings","true",r=>permittedRefs(r,[["author_photo_id","media"]]),["id","project_name","author_name","author_role","author_short_text","author_photo_id","home_freshness_enabled","created_at","updated_at"]);
 await copy("site_settings_rels",inSet("parent_id","site_settings"),r=>permittedRefs(r,[["places_id","places"],["articles_id","articles"],["routes_id","routes"]])&&r.excursions_id==null);
 await dst.query("COMMIT");await src.query("COMMIT");
} catch(err){await dst.query("ROLLBACK");await src.query("ROLLBACK");throw err;}finally{await src.end();await dst.end();}
const {getPayload}=await import("payload");const {default:config}=await import("../payload.config.ts");const p=await getPayload({config});
try{
 const folder="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/Passport-Media-20261225";
 const approvedPhoto=readFileSync(folder+"/image4.png");assert.equal(createHash("sha256").update(approvedPhoto).digest("hex"),"6cbbec2c3ab03bcf926df1025caa50c74072f448ae8ec1a0a79b239e2d503f35");
 const photo=await p.create({collection:"media",overrideAccess:true,depth:0,data:{alt:"Алёна с паспортом путешественника",visibility:"public",ownerMediaId:"home-rhythm-agency-owner-photo",caption:"Материал предоставлен владельцем проекта"},file:{data:approvedPhoto,name:"home-rhythm-agency-owner-photo.png",size:approvedPhoto.length,mimetype:"image/png"}});
 const input=JSON.parse(readFileSync("docs/owner-content/passport-story-press-input.json","utf8"));
 const project=(await p.find({collection:"passport-pages",where:{key:{equals:"project"}},limit:1,depth:0,overrideAccess:true})).docs[0];
 assert(project&&project.status==="published");
 async function mark(filename,sha){
  const file=(await p.find({collection:"media",where:{filename:{equals:filename}},limit:1,depth:0,overrideAccess:true})).docs[0];
  assert(file&&file.visibility==="public");assert.equal(createHash("sha256").update(readFileSync(destRoot+"/"+filename)).digest("hex"),sha);return file.id;
 }
 const yandex=await mark("combo-qa-yandex.jpg","695e9c81c1d225718496bac4bc9d25200a756091f282ef4ad99c865e1e56798d");
 const agency=await mark("combo-qa-image6.png","13657cd8967cd9b5c79799f885b1af1af3bd03299ddb16480b7812ae55abf5a2");
 const rows=input.press.slice(1).map((x,i)=>({outlet:x.outlet,title:x.title,description:x.description,publishedAt:x.publishedAt,type:"article",status:"published",topic:"passport",url:x.url,image:i===1?photo.id:null,sourceMark:i===1?agency:yandex}));
 await p.update({collection:"passport-pages",id:project.id,data:{mediaCoverageEnabled:true,mediaCoverage:rows},depth:0,overrideAccess:true});
 const settings=await p.findGlobal({slug:"site-settings",depth:1,overrideAccess:true});
 assert(settings.homeFreshnessEnabled===true&&typeof settings.authorPhoto==="object"&&settings.authorPhoto?.visibility==="public");
 const countUsers=await p.count({collection:"users",overrideAccess:true}),countLeads=await p.count({collection:"leads",overrideAccess:true});
 assert.equal(countUsers.totalDocs,0);assert.equal(countLeads.totalDocs,0);
 console.log("HOME_RHYTHM_FIXTURE_PASS",JSON.stringify({db:dstDb,proof,actualOwnerPress:2,approvedOwnerEvents:6,authorPublic:true,users:0,leads:0}));
}finally{await p.destroy();}
