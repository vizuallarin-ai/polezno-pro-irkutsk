/** DEV16 isolated synthetic fixture and read-only report assertions. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {getGeoCalendarReadiness} from "../lib/admin/geo-calendar-readiness.ts";
const env=process.env,expected=env.DEV16_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(env.DEV16_ALLOW_FIXTURE,expected);assert.match(env.DEV16_PRIVATE_DIR||"",/\/admin-b1-dev16-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV16_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM places) places,(SELECT count(*)::int FROM routes) routes,(SELECT count(*)::int FROM events) events,(SELECT count(*)::int FROM partners) partners")).rows[0],{users:0,places:0,routes:0,events:0,partners:0});
const p=await getPayload({config});
try{
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const users={};
 for(const role of ["admin","editor","developer","coordinator"])users[role]={...(await create("users",{email:"dev16-"+role+"@example.invalid",password:"Synthetic-dev16-local-only-20261225!",role},{context:{bypassDeleteGuards:true}})),collection:"users"};
 const place=(name,lat,lng)=>create("places",{title:"DEV16 "+name,slug:"dev16-"+name.toLowerCase(),coordinates:{lat,lng},description:"Synthetic place"});
 const valid=await place("Valid",52.123456,104.234567),invalid=await place("Invalid",91,104),zero=await place("Zero",0,0);
 const partner=(name,data)=>create("partners",{name:"DEV16 "+name,status:"draft",...data});
 const missing=await partner("Missing",{}),partial=await partner("Partial",{latitude:52.28}),stampZero=await partner("Zero Stamp",{latitude:0,longitude:0}),stampValid=await partner("Valid Stamp",{latitude:52.29,longitude:104.28});
 for(let i=0;i<27;i++)await partner("Synthetic pager "+(i+1),{});
 const route=await create("routes",{title:"DEV16 Route",slug:"dev16-route",category:"history",status:"draft",description:"Synthetic route",routePoints:[
  {title:"First",lat:52.123456,lng:104.234567,order:1,published:true},
  {title:"Second",lat:52.29,lng:104.29,order:2,published:true},
  {title:"Invalid",lat:91,lng:104,order:3,published:true},
  {title:"Zero",lat:0,lng:0,order:4,published:false}],
  routeGeometry:{activeSource:"manual",status:"needs_review",manualGeometry:{type:"LineString",coordinates:[[104.2,52.2],[999,99]]},providerRawResponse:{marker:"DEV16-PROVIDER-PRIVATE-MARKER"},pointsFingerprint:"old"}});
 const event=(name,startDate,endDate)=>create("events",{title:"DEV16 "+name,slug:"dev16-"+name.toLowerCase(),status:"published",category:"culture",venue:"Synthetic venue",description:"Synthetic event",startDate,...(endDate?{endDate}:{})});
 const reversed=await event("Reversed","2027-01-03T10:00:00+08:00","2027-01-03T09:00:00+08:00");
 const stale=await event("Stale","2026-12-01T10:00:00+08:00","2026-12-01T11:00:00+08:00");
 const noEnd=await event("NoEnd","2026-12-01T10:00:00+08:00");
 // Deliberately simulate the persisted old flag after an event elapsed.
 // Exact disposable handshake/empty fixture verified above; no live update.
 assert.equal((await db.query("UPDATE events SET is_past=false WHERE id=$1",[stale.id])).rowCount,1);
 const now=new Date("2026-12-25T02:30:00+08:00");
 const get=(u,collection,id=null,page=1)=>getGeoCalendarReadiness(p,u,{collection,id,page},now);
 for(const role of ["admin","editor","developer"]){
  const u=users[role],places=await get(u,"places");assert.equal(places.state,"complete");
  assert.deepEqual(places.items.map(i=>i.coordinates),["valid-range","invalid","zero-pair"]);
  assert(!JSON.stringify(places).includes("52.123456"));
  const partners=await get(u,"partners");assert.equal(partners.state,"limited");assert.equal(partners.total,31);assert.equal(partners.hasNext,true);
  assert.deepEqual(partners.items.slice(0,4).map(i=>i.coordinates),["missing","partial","zero-pair","valid-range"]);
  const page2=await get(u,"partners",null,2);assert.equal(page2.items.length,1);assert.equal(page2.hasNext,false);
  const routes=await get(u,"routes",route.id),r=routes.items[0].route;
  assert.equal(routes.state,"complete");assert.equal(r.pointStates.invalid,1);assert.equal(r.pointStates["zero-pair"],1);assert.equal(r.nativeInvalid,1);assert.equal(r.nativeValid,2);
  assert.equal(r.configuredSource,"manual");assert.equal(r.geometryShape,"invalid");assert.equal(r.resolvedSource,"fallback");assert.equal(r.fingerprint,"matches");
  assert(!JSON.stringify(routes).includes("DEV16-PROVIDER-PRIVATE-MARKER"));assert(!JSON.stringify(routes).includes("52.123456"));
  const events=await get(u,"events");assert.equal(events.state,"complete");
  assert.equal(events.items.find(i=>Number(i.id)===reversed.id).calendar.interval,"reversed");
  assert.equal(events.items.find(i=>Number(i.id)===stale.id).calendar.pastFlag,"stale");
  assert.equal(events.items.find(i=>Number(i.id)===noEnd.id).calendar.timeState,"start-passed-no-end");
  for(const item of [...places.items,...partners.items,...routes.items,...events.items])assert.equal(item.editHref===null,role==="developer");
 }
 await assert.rejects(get(users.coordinator,"places"),/Forbidden/);
 const fault=new Proxy(p,{get(t,k){if(k==="find")return ()=>{throw Error("Intentional synthetic read failure")};const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 const unavailable=await getGeoCalendarReadiness(fault,users.admin,{collection:"events",page:1,id:null},now);
 assert.equal(unavailable.state,"unavailable");assert.equal(unavailable.total,null);
 assert.equal((await get(users.admin,"events")).state,"complete");
 writeFileSync(env.DEV16_PRIVATE_DIR+"/fixture.json",JSON.stringify({valid:valid.id,invalid:invalid.id,zero:zero.id,missing:missing.id,partial:partial.id,stampZero:stampZero.id,stampValid:stampValid.id,route:route.id,reversed:reversed.id,stale:stale.id,noEnd:noEnd.id}),{mode:0o600});
 console.log("DEV16 native synthetic coordinate states, actual paging, route shape/provenance, persisted stale flag and reversed interval, private roles and intentional unavailable read/restoration PASS.");
}finally{await p.destroy();await db.end();}

