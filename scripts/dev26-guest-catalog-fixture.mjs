/** DEV26 synthetic complete/empty/native truncation/route eligibility proof. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {publicTravelerCatalog} from "../lib/traveler/catalog.ts";
import {readPublicPlaceSelection} from "../lib/discovery.ts";
import {GET} from "../app/api/public/traveler-catalog/route.ts";
const env=process.env,expected=env.DEV26_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);assert.equal(env.DEV26_ALLOW_FIXTURE,expected);assert.match(env.DEV26_PRIVATE_DIR||"",/\/admin-d1-dev26-private-[a-f0-9]{8}$/);
assert.ok(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&!env.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,env.DEV26_FIXTURE_ROLE);assert.equal(h.isSuperuser,false);
const db=new pg.Client({connectionString:env.DATABASE_URL});await db.connect();
assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM places) places,(SELECT count(*)::int FROM routes) routes")).rows[0],{users:0,places:0,routes:0});await db.end();
const p=await getPayload({config});
try{
 const create=(collection,data,opts={})=>p.create({collection,data,overrideAccess:true,depth:0,...opts});
 const empty=await GET();assert.equal(empty.status,200);assert.deepEqual(await empty.json(),[]);
 const savedUrl=env.DATABASE_URL;delete env.DATABASE_URL;
 try{const failure=await GET();assert.equal(failure.status,503);assert.match(failure.headers.get("cache-control"),/no-store/);}finally{env.DATABASE_URL=savedUrl;}
 await create("users",{email:"dev26-admin@example.invalid",password:"Synthetic-dev26-local-only-20261225!",role:"admin"},{context:{bypassDeleteGuards:true}});
 const a=await create("places",{title:"DEV26 First Place",slug:"dev26-first-place",coordinates:{lat:52.28,lng:104.28},address:"Synthetic place",description:"Synthetic"});
 const b=await create("places",{title:"DEV26 Second Place",slug:"dev26-second-place",coordinates:{lat:52.29,lng:104.29},address:"Synthetic place",description:"Synthetic"});
 const edition=await create("places",{title:"DEV26 Edition Only",slug:"dev26-edition-only",coordinates:{lat:52.3,lng:104.3},description:"Synthetic"});
 await p.updateGlobal({slug:"site-settings",data:{homeContent:{sections:{places:[a.id,b.id]}}},overrideAccess:true,depth:0});
 for(const key of ["project","adult","child"])await create("passport-pages",{key,status:"published",title:"DEV26 Synthetic "+key,places:key==="adult"?[edition.id]:[]});
 const routeData={title:"DEV26 Published Route",slug:"dev26-published-route",category:"history",type:"free",status:"published",description:"Synthetic walking route",routePoints:[{title:"Synthetic stop",lat:52.28,lng:104.28,published:true,order:1}]};
 const route=await create("routes",routeData);assert.equal(route.id,a.id,"typed collision fixture");
 await create("routes",{title:"DEV26 Hidden Route",slug:"dev26-hidden-route",category:"history",status:"hidden",description:"Synthetic hidden route"});
 const old=await readPublicPlaceSelection(p,false),strict=await readPublicPlaceSelection(p,true);
 assert.deepEqual(old.map(x=>x.id),[a.id,b.id]);assert.deepEqual(strict.map(x=>x.id),old.map(x=>x.id));
 // Genuine native truncated query: proxy only reduces requested page size.
 const find=p.find.bind(p);
 const truncated=new Proxy(p,{get(t,k){if(k==="find")return args=>find(args.collection==="places"?{...args,limit:1}:args);const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 assert.equal((await readPublicPlaceSelection(truncated,false)).length,1);
 await assert.rejects(readPublicPlaceSelection(truncated,true),/incomplete directory/);
 const restored=await readPublicPlaceSelection(p,true);assert.equal(restored.length,2);
 const wire=await GET();assert.equal(wire.status,200);assert.match(wire.headers.get("cache-control"),/no-store/);
 const catalog=await wire.json();assert.deepEqual(catalog,[{kind:"place",id:String(a.id),title:a.title,slug:a.slug},{kind:"place",id:String(b.id),title:b.title,slug:b.slug},{kind:"route",id:String(route.id),title:route.title,slug:route.slug}]);
 assert.deepEqual(await publicTravelerCatalog(),catalog);
 assert(!JSON.stringify(catalog).includes("Edition Only"));assert(!JSON.stringify(catalog).includes("Hidden Route"));
 writeFileSync(env.DEV26_PRIVATE_DIR+"/fixture.json",JSON.stringify({a:a.id,b:b.id,route:route.id,routeData,placeTitle:a.title,placeSlug:a.slug}),{mode:0o600});
 console.log("DEV26 actual synthetic complete empty 200, no-DB 503, native truncation rejects strict guest only, exact restored selected places and published route parity PASS.");
}finally{await p.destroy();}

