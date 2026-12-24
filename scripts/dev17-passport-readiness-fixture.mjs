/** DEV17/18 strictly disposable synthetic readiness proof. No partner contact. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import pg from "pg";
import sharp from "sharp";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {getPassportReadiness} from "../lib/admin/passport-readiness.ts";
import {readFactEvidence,saveFactEvidence} from "../lib/admin/fact-evidence.ts";
import {irkutskDay,addCalendarDays} from "../lib/events/calendar.ts";
const env=process.env,expected=env.DEV17_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);assert.equal(env.DEV17_ALLOW_FIXTURE,expected);assert.match(env.DEV17_PRIVATE_DIR||"",/\/admin-b2-dev17-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV17_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM partners) partners,(SELECT count(*)::int FROM passport_pages) passports,(SELECT count(*)::int FROM fact_evidence) facts,(SELECT count(*)::int FROM media) media")).rows[0],{users:0,partners:0,passports:0,facts:0,media:0});
const p=await getPayload({config});
try{
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const users={};
 for(const role of ["admin","editor","developer","coordinator"])users[role]={...(await create("users",{email:"dev17-"+role+"@example.invalid",password:"Synthetic-dev17-local-only-20261225!",role},{context:{bypassDeleteGuards:true}})),collection:"users"};
 const bytes=await sharp({create:{width:200,height:200,channels:3,background:{r:42,g:110,b:88}}}).png().toBuffer();
 const upload=(name,visibility)=>create("media",{alt:"Synthetic "+name,visibility,sourceReference:"DEV17-PRIVATE-MEDIA-MARKER"},{file:{data:bytes,name:name+".png",mimetype:"image/png",size:bytes.length}});
 const publicFile=await upload("dev17-public-file","public"),privateFile=await upload("dev17-private-file","private");
 const category=await create("passport-categories",{name:"DEV17 Published category",slug:"dev17-published-category",status:"published"});
 const hiddenCategory=await create("passport-categories",{name:"DEV17 Hidden category",slug:"dev17-hidden-category",status:"hidden"});
 const point=await create("partners",{name:"DEV17 Ready Fields",status:"published",adult:true,child:true,category:category.id,address:"DEV17-PRIVATE-ADDRESS-MARKER",latitude:52.123456,longitude:104.234567,openingHours:"Synthetic hours",stampLocation:"Synthetic desk",stampConditions:"Initial synthetic conditions",benefits:"Synthetic benefit",benefitConditions:"Synthetic terms",url:"https://example.invalid/DEV17-PRIVATE-CONTACT",stampImage:publicFile.id});
 const noEdition=await create("partners",{name:"DEV17 No Edition",status:"published",adult:false,child:false,latitude:0,longitude:0});
 const hidden=await create("partners",{name:"DEV17 Hidden Point",status:"hidden",adult:true,child:false,latitude:52.28,category:hiddenCategory.id,stampImage:privateFile.id});
 const project=await create("passport-pages",{key:"project",status:"published",title:"DEV17 Synthetic project",summary:"Synthetic",mediaCoverageEnabled:false,heroImage:privateFile.id,mediaCoverage:[{outlet:"Synthetic",title:"Eligible",type:"article",url:"https://example.invalid/DEV17-PRIVATE-MEDIA-LINK",status:"published"},{outlet:"Synthetic",type:"video",url:"https://example.invalid/",status:"published"}]});
 const adult=await create("passport-pages",{key:"adult",status:"published",title:"DEV17 Synthetic adult",rules:"Synthetic rules",purchaseText:"Ask curator",purchaseUrl:"https://example.invalid/DEV17-PRIVATE-PURCHASE",heroImage:publicFile.id});
 const child=await create("passport-pages",{key:"child",status:"draft",title:"DEV17 Synthetic child"});
 const actor={id:users.admin.id,role:"admin"},now=new Date(),today=irkutskDay(now),yesterday=addCalendarDays(today,-1);
 async function verify(key,checkedDate,nextReviewDate=null){
  const detail=await readFactEvidence(db,actor,{target:"partners",targetId:point.id,fieldKey:key},now);
  await saveFactEvidence(db,actor,{...detail.ref,baseRevision:detail.revision,claimToken:detail.claimToken,state:"verified",sourceKind:"personal-confirmation",sourceUrl:"https://example.invalid/DEV17-PRIVATE-SOURCE",sourceNote:"DEV17-PRIVATE-NOTE",checkedDate,nextReviewDate,comment:"DEV17-PRIVATE-COMMENT"},now);
 }
 await verify("address",today);await verify("openingHours",yesterday,today);await verify("stampConditions",today);
 await p.update({collection:"partners",id:point.id,overrideAccess:true,depth:0,data:{stampConditions:"Changed synthetic conditions"}});
 const query={page:1,id:null};
 const partialSet=await getPassportReadiness(p,users.admin,query,now);
 assert.equal(partialSet.completePublishedSet,false);
 assert.equal(partialSet.editions.find(e=>e.key==="child").status,"draft");
 await p.update({collection:"passport-pages",id:child.id,overrideAccess:true,depth:0,data:{status:"published"}});
 for(const role of ["admin","editor","developer"]){
  const report=await getPassportReadiness(p,users[role],query,now);assert.equal(report.state,"complete",JSON.stringify(report));assert.equal(report.completePublishedSet,true);
  const a=report.points.find(v=>Number(v.id)===point.id),n=report.points.find(v=>Number(v.id)===noEdition.id),x=report.points.find(v=>Number(v.id)===hidden.id);
  assert.equal(a.selection.edition,"both");assert.equal(a.selection.coordinates,"valid-range");assert.equal(a.category,"published");assert.equal(a.stampMedia,"public-reference");
  assert.equal(n.status,"published");assert.equal(n.selection.edition,"none");assert.equal(n.selection.coordinates,"zero-pair");assert.equal(n.stampMedia,"missing");
  assert.equal(x.status,"hidden");assert.equal(x.selection.coordinates,"partial");assert.equal(x.category,"not-published");assert.equal(x.stampMedia,"private");
  const evidence=key=>a.facts.find(f=>f.key===key);
  assert.equal(evidence("address").state,"verified");assert.equal(evidence("address").checkedDate,today);
  assert.equal(evidence("openingHours").state,"outdated");assert.equal(evidence("openingHours").nextReviewDate,today);
  assert.equal(evidence("stampConditions").state,"unverified");assert.equal(evidence("stampConditions").checkedDate,null);
  assert.equal(evidence("benefits").state,"not-recorded");
  assert.equal(report.editions.find(e=>e.key==="project").heroMedia,"private");
  assert.equal(report.editions.find(e=>e.key==="project").media.visibleByExistingGate,0);
  assert.equal(report.editions.find(e=>e.key==="project").media.eligible,1);
  assert.equal(report.editions.find(e=>e.key==="adult").completeness.purchaseTextRecorded,true);
  assert.equal(report.editions.find(e=>e.key==="child").completeness.rulesRecorded,false);
  assert([...report.points,...report.editions].every(v=>(v.editHref===null)===(role==="developer")));
  const serialized=JSON.stringify(report);
  for(const marker of ["DEV17-PRIVATE-ADDRESS","52.123456","DEV17-PRIVATE-CONTACT","DEV17-PRIVATE-NOTE","DEV17-PRIVATE-SOURCE","DEV17-PRIVATE-COMMENT","DEV17-PRIVATE-MEDIA-LINK","DEV17-PRIVATE-PURCHASE","dev17-private-file","example.invalid"])assert(!serialized.includes(marker),marker);
 }
 await assert.rejects(getPassportReadiness(p,users.coordinator,query,now),/Forbidden/);
 const factsFault=await getPassportReadiness(p,users.admin,query,now,async()=>{throw Error("Intentional synthetic fact read failure")});
 assert.equal(factsFault.state,"limited");assert.equal(factsFault.factState,"unavailable");assert.equal(factsFault.points[0].facts[0].state,"unavailable");assert.equal(factsFault.points.length,3);
 const actualFind=p.find.bind(p);
 const sourceFault=new Proxy(p,{get(t,k){if(k==="find")return args=>{if(args.collection==="passport-pages")throw Error("Intentional synthetic edition read failure");return actualFind(args)};const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 const partial=await getPassportReadiness(sourceFault,users.admin,query,now);assert.equal(partial.state,"limited");assert.equal(partial.editionState,"unavailable");assert.equal(partial.completePublishedSet,null);assert.equal(partial.points.length,3);
 const restored=await getPassportReadiness(p,users.admin,query,now);assert.equal(restored.state,"complete");
 assert.equal((await p.findByID({collection:"partners",id:hidden.id,overrideAccess:true,depth:0})).status,"hidden");
 writeFileSync(env.DEV17_PRIVATE_DIR+"/fixture.json",JSON.stringify({point:point.id,noEdition:noEdition.id,hidden:hidden.id,project:project.id,adult:adult.id,child:child.id}),{mode:0o600});
 console.log("DEV17/18 synthetic native readiness, publication vs edition/coords/attachment, actual verified/due/changed DEV09 facts, roles, privacy and scoped fault/restoration PASS.");
}finally{await p.destroy();await db.end();}

