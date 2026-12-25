import assert from "node:assert/strict";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {getRelatedView} from "../lib/admin/city-related-view.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {readFileSync} from "node:fs";
const expected=process.env.DEV14_FIXTURE_DB;
assert.equal(expected,"irkportal_phase15_rel20261225015500da1401");
assertDisposableDatabaseUrl(process.env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(process.env.DATABASE_URL);assert.equal(h.currentDatabase,expected);assert.equal(h.isSuperuser,false);
const p=await getPayload({config});
try{
 const ids=JSON.parse(readFileSync(process.env.DEV14_PRIVATE_DIR+"/fixture.json","utf8"));
 const doc=(await p.find({collection:"users",overrideAccess:true,where:{email:{equals:"dev14-admin@example.invalid"}},limit:1})).docs[0];assert(doc);
 const user={...doc,collection:"users"};
 const actualFind=p.find.bind(p);
 const fake=new Proxy(p,{get(t,k){if(k==="find")return args=>{if(args.collection==="events")throw new Error("Intentional scoped read fault on synthetic fixture");return actualFind(args)};const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v;}});
 const result=await getRelatedView(fake,user,"routes",ids.route);
 assert.equal(result.state,"limited");
 assert(result.scopes.some(s=>s.source==="events"&&s.state==="unavailable"));
 assert(result.edges.some(e=>e.other?.collection==="articles"));
 assert(!result.edges.some(e=>e.other?.collection==="events"));
 const restored=await getRelatedView(p,user,"routes",ids.route);
 assert.equal(restored.state,"complete");assert(restored.edges.some(e=>e.other?.collection==="events"));
 console.log("DEV14 deliberate scoped read failure returns limited with actual successful edges retained; restored query returns real event. No persisted data or ACL changes.");
}finally{await p.destroy();}
