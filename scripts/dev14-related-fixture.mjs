/** DEV14 isolated relationship acceptance fixture; never run against live data. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {getRelatedView} from "../lib/admin/city-related-view.ts";
const env=process.env,expected=env.DEV14_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(env.DEV14_ALLOW_FIXTURE,expected);assert.match(env.DEV14_PRIVATE_DIR||"",/\/admin-b1-dev14-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV14_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM places) places,(SELECT count(*)::int FROM routes) routes,(SELECT count(*)::int FROM articles) articles,(SELECT count(*)::int FROM events) events")).rows[0],{users:0,places:0,routes:0,articles:0,events:0});
await db.end();
const p=await getPayload({config});
try{
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const users={};
 for(const role of ["admin","editor","developer","coordinator"])users[role]={...(await create("users",{email:"dev14-"+role+"@example.invalid",password:"Synthetic-dev14-local-only-20261225!",role},{context:{bypassDeleteGuards:true}})),collection:"users"};
 const place=await create("places",{title:"DEV14 Selected place",slug:"dev14-selected-place",coordinates:{lat:52.28,lng:104.28},address:"Synthetic test address",description:"Synthetic test place"});
 const edition=await create("places",{title:"DEV14 Edition place",slug:"dev14-edition-place",coordinates:{lat:52.29,lng:104.29},description:"Synthetic edition place"});
 const route=await create("routes",{title:"DEV14 Route",slug:"dev14-route",category:"history",status:"draft",description:"Synthetic route"});
 assert.equal(place.id,route.id,"typed numeric collision fixture");
 const live=await create("articles",{title:"DEV14 Live article",subtitle:"Synthetic",excerpt:"Synthetic",category:"history",slug:"dev14-live-article",status:"published",relatedPlaces:[place.id],relatedRoute:route.id});
 await p.update({collection:"articles",id:live.id,draft:true,data:{status:"draft",relatedPlaces:[edition.id]},overrideAccess:true,depth:0});
 const event=await create("events",{title:"DEV14 Hidden event",slug:"dev14-hidden-event",status:"hidden",category:"culture",venue:"Synthetic venue",description:"Synthetic event",startDate:"2027-01-01T10:00:00Z",relatedRoute:route.id});
 await p.updateGlobal({slug:"site-settings",data:{homeContent:{sections:{places:[place.id]}}},overrideAccess:true,depth:0});
 for(const key of ["project","adult","child"])await create("passport-pages",{key,status:"published",title:"DEV14 Synthetic "+key,summary:"Synthetic passport fixture",places:key==="adult"?[edition.id]:[]});
 const ids={place:place.id,edition:edition.id,route:route.id,article:live.id,event:event.id};
 for(const role of ["admin","editor","developer"]){
  const u=users[role],view=await getRelatedView(p,u,"routes",route.id);
  assert(view.root);assert.equal(view.state,"complete",JSON.stringify(view.scopes));
  assert(view.edges.some(e=>e.direction==="incoming"&&e.other?.collection==="events"&&Number(e.other.id)===event.id&&e.record.status==="hidden"));
  assert(view.edges.some(e=>e.direction==="incoming"&&e.other?.collection==="articles"&&Number(e.other.id)===live.id));
  const selected=await getRelatedView(p,u,"places",place.id);
  assert(selected.edges.some(e=>e.direction==="incoming"&&e.other?.collection==="articles"&&e.view==="current"));
  assert(!selected.edges.some(e=>e.direction==="incoming"&&e.other?.collection==="events"),"typed collision must not create place edge");
  assert.equal(selected.edges.some(e=>e.direction==="global"),role!=="editor");
  const e=await getRelatedView(p,u,"places",edition.id);
  assert(e.edges.some(v=>v.direction==="incoming"&&v.other?.collection==="articles"&&v.view==="latest"),JSON.stringify(e));
  assert(e.edges.some(v=>v.direction==="incoming"&&v.meaning==="edition-selection"));
  assert.equal(e.placeSelection,"edition-selected-only",JSON.stringify(e));
 }
 await assert.rejects(getRelatedView(p,users.coordinator,"routes",route.id),/Forbidden/);
 writeFileSync(env.DEV14_PRIVATE_DIR+"/fixture.json",JSON.stringify(ids),{mode:0o600});
 console.log("DEV14 real synthetic native links, hidden event, typed collision, live/latest, edition selection and role scope PASS.");
}finally{await p.destroy();}

