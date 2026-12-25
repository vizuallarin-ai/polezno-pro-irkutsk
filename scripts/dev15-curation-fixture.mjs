/** DEV15 isolated only; no real records, no publishing outside synthetic fixture. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {getCuratedReadiness} from "../lib/admin/curated-readiness.ts";
const env=process.env,expected=env.DEV15_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(env.DEV15_ALLOW_FIXTURE,expected);assert.match(env.DEV15_PRIVATE_DIR||"",/\/admin-b1-dev15-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV15_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM places) places,(SELECT count(*)::int FROM routes) routes,(SELECT count(*)::int FROM articles) articles,(SELECT count(*)::int FROM passport_pages) passports")).rows[0],{users:0,places:0,routes:0,articles:0,passports:0});await db.end();
const p=await getPayload({config});
try{
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const users={};
 for(const role of ["admin","editor","developer","coordinator"])users[role]={...(await create("users",{email:"dev15-"+role+"@example.invalid",password:"Synthetic-dev15-local-only-20261225!",role},{context:{bypassDeleteGuards:true}})),collection:"users"};
 const place=await create("places",{title:"DEV15 Standalone Place",slug:"dev15-standalone-place",coordinates:{lat:52.28,lng:104.28},address:"Synthetic address",description:"Synthetic place"});
 const edition=await create("places",{title:"DEV15 Edition Place",slug:"dev15-edition-place",coordinates:{lat:52.29,lng:104.29},description:"Synthetic edition place"});
 const hidden=await create("routes",{title:"DEV15 Hidden Route",slug:"dev15-hidden-route",category:"history",status:"hidden",description:"Synthetic route"});
 assert.equal(place.id,hidden.id,"typed numeric collision fixture");
 const live=await create("articles",{title:"DEV15 Live Article",subtitle:"Synthetic",excerpt:"Synthetic",category:"history",slug:"dev15-live-article",status:"published",relatedPlaces:[place.id]});
 await p.updateGlobal({slug:"site-settings",data:{homeContent:{scenarios:{guest:{relatedArticles:[live.id]}},sections:{places:[place.id]}}},overrideAccess:true,depth:0});
 for(const key of ["project","adult"])await create("passport-pages",{key,status:"published",title:"DEV15 Synthetic "+key,summary:"Synthetic passport fixture",places:key==="adult"?[edition.id,place.id]:[],routes:key==="adult"?[hidden.id]:[],articles:key==="adult"?[live.id]:[]});
 const incomplete=await getCuratedReadiness(p,users.admin);
 assert(incomplete.groups.some(g=>g.key==="passport:child"&&g.recordId===null&&g.scope==="complete"));
 assert(!incomplete.groups.flatMap(g=>g.selectors.flatMap(s=>s.items)).some(i=>i.state==="edition-only"),"No edition-only attestation without complete published Passport set");
 const child=await create("passport-pages",{key:"child",status:"published",title:"DEV15 Synthetic child",summary:"Synthetic passport fixture"});
 for(const role of ["admin","editor","developer"]){
  const report=await getCuratedReadiness(p,users[role]);assert.equal(report.state,"complete",JSON.stringify(report.groups));
  const adult=report.groups.find(g=>g.key==="passport:adult");
  const places=adult.selectors.find(s=>s.target==="places");
  assert.deepEqual(places.items.map(i=>[Number(i.ref.id),i.state]),[[edition.id,"edition-only"],[place.id,"catalog-present"]],"Preserve selection order");
  assert.equal(adult.selectors.find(s=>s.target==="routes").items[0].state,"not-in-catalog");
  assert.equal(adult.selectors.find(s=>s.target==="articles").items[0].state,"catalog-present");
  assert.equal(report.groups.some(g=>g.source==="home"),role!=="editor");
  assert.equal(report.homeScope,role==="editor"?"not-permitted":"included");
  if(role==="developer")assert(report.groups.every(g=>g.editHref===null));
  else assert(adult.editHref);
  if(role==="admin")assert(report.groups.find(g=>g.key==="home:places").editHref);
 }
 await assert.rejects(getCuratedReadiness(p,users.coordinator),/Forbidden/);
 const actualFind=p.find.bind(p);
 const fault=new Proxy(p,{get(t,k){if(k==="find")return args=>{if(args.collection==="routes")throw Error("Intentional scoped read fault on synthetic fixture");return actualFind(args)};const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 const partial=await getCuratedReadiness(fault,users.admin);assert.equal(partial.state,"limited");
 assert.equal(partial.groups.find(g=>g.key==="passport:adult").selectors.find(s=>s.target==="routes").items[0].state,"unknown");
 assert.equal(partial.groups.find(g=>g.key==="passport:adult").selectors.find(s=>s.target==="places").items[0].state,"edition-only");
 const filtered=new Proxy(p,{get(t,k){if(k==="find")return async args=>{const r=await actualFind(args);return args.collection==="places"?{...r,docs:r.docs.filter(d=>d.id!==edition.id)}:r};const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 const readMissing=await getCuratedReadiness(filtered,users.admin);
 assert.equal(readMissing.groups.find(g=>g.key==="passport:adult").selectors.find(s=>s.target==="places").items[0].state,"unresolved");
 const restored=await getCuratedReadiness(p,users.admin);assert.equal(restored.state,"complete");
 assert.equal(restored.groups.find(g=>g.key==="passport:adult").selectors.find(s=>s.target==="places").items[0].state,"edition-only");
 writeFileSync(env.DEV15_PRIVATE_DIR+"/fixture.json",JSON.stringify({place:place.id,edition:edition.id,hidden:hidden.id,article:live.id,child:child.id}),{mode:0o600});
 console.log("DEV15 native actual selected order, missing edition, hidden target, published catalogue, edition-only, role links and simulated scoped read fault/missing target/restoration PASS.");
}finally{await p.destroy();}

