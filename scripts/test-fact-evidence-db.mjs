/** Real Payload and HTTP-handler synthetic gate, never production. */
import assert from "node:assert/strict";
import pg from "pg";
import {NextRequest} from "next/server";
import {getPayload} from "payload";
import {drizzle} from "drizzle-orm/node-postgres";
import {down} from "../payload/migrations/20261224_210000_fact_evidence.ts";
import {irkutskDay,addCalendarDays} from "../lib/events/calendar.ts";
const dbName=process.env.FACT_QA_DB,url=new URL(process.env.DATABASE_URL||"");
assert.match(dbName||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);assert.match(url.username,/^phase15_builder_/);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const origin=new URL(process.env.NEXT_PUBLIC_SERVER_URL||"");assert.equal(origin.protocol,"http:");assert.equal(origin.hostname,"127.0.0.1");assert.match(origin.port,/^31\d\d$/);
globalThis.fetch=async()=>{throw Error("External fetch prohibited for synthetic FactEvidence gate");};
const {default:config}=await import("../payload.config.ts");
const {GET,POST}=await import("../app/api/admin/fact-evidence/route.ts");
const db=new pg.Client({connectionString:url.href});await db.connect();
const p=await getPayload({config}),users={},tokens={};
const PASSWORD="Synthetic-fact-evidence-local-20261224!";
const req=(method,role,params={},body,customOrigin=origin.origin)=>new NextRequest(origin.origin+"/api/admin/fact-evidence?"+new URLSearchParams(params),{
 method,headers:{...(tokens[role]?{Authorization:"JWT "+tokens[role]}:{}),...(body?{"Content-Type":"application/json",Origin:customOrigin}:{})},...(body?{body:JSON.stringify(body)}:{})
});
const get=(role,params)=>GET(req("GET",role,params));
const post=(role,body,customOrigin)=>POST(req("POST",role,{},body,customOrigin));
const detailParams=(id,fieldKey)=>({mode:"detail",target:"events",targetId:String(id),fieldKey});
async function detail(role,id,field){const r=await get(role,detailParams(id,field));assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/private.*no-store/u);assert.equal(r.headers.get("x-robots-tag"),"noindex, nofollow");return r.json();}
const checked=irkutskDay(new Date());
const review=(d,overrides={})=>({...d.ref,baseRevision:d.revision,claimToken:d.claimToken,state:"verified",sourceKind:"official",sourceUrl:"https://example.invalid/calendar",sourceNote:"Synthetic private evidence note",checkedDate:checked,nextReviewDate:null,comment:"Synthetic private reviewer comment",...overrides});
try{
 assert.equal((await db.query("SELECT current_database() name,(SELECT count(*)::int FROM users) u,(SELECT count(*)::int FROM events) e,(SELECT count(*)::int FROM fact_evidence) f")).rows[0].name,dbName);
 assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) u,(SELECT count(*)::int FROM events) e,(SELECT count(*)::int FROM fact_evidence) f")).rows[0],{u:0,e:0,f:0});
 // Empty rollback is reversible inside a transaction, no ledger mutation.
 await db.query("BEGIN");try{await down({db:drizzle(db)});assert.equal((await db.query("SELECT to_regclass('public.fact_evidence') name")).rows[0].name,null);}finally{await db.query("ROLLBACK");}
 for(const role of ["admin","editor","developer","coordinator"]){
  const email="fact-"+role+"@example.invalid";
  const user=await p.create({collection:"users",overrideAccess:true,context:{bypassDeleteGuards:true},data:{email,password:PASSWORD,role,name:"Fact QA "+role}});
  const login=await p.login({collection:"users",data:{email,password:PASSWORD}});assert.ok(login.token);
  users[role]={...user,collection:"users"};tokens[role]=login.token;
 }
 const event=await p.create({collection:"events",overrideAccess:true,data:{title:"Fact QA Published event",slug:"fact-qa-event",status:"published",category:"culture",venue:"Synthetic venue",address:"Synthetic address",description:"Synthetic QA event only",startDate:"2027-01-03T02:00:00Z",endDate:"2027-01-03T04:00:00Z",price:"350"}});
 const id=event.id;
 assert.equal((await get("anonymous",detailParams(id,"price"))).status,403);
 assert.equal((await get("coordinator",detailParams(id,"price"))).status,403);
 assert.equal((await get("editor",{mode:"targets",target:"leads"})).status,400);
 assert.equal((await get("admin",detailParams(id,"isPast"))).status,400);
 const listing=await get("editor",{mode:"targets",target:"events",q:"Fact QA"});assert.equal(listing.status,200);assert.equal((await listing.json()).total,1);
 let price=await detail("editor",id,"price"),venue=await detail("admin",id,"venue");
 assert.equal(price.revision,0);assert.deepEqual(price.claim,{value:"350"});assert.equal(price.evidence,null);
 assert.equal((await post("developer",review(price))).status,403);
 assert.equal((await post("coordinator",review(price))).status,403);
 assert.equal((await post("anonymous",review(price))).status,403);
 assert.equal((await post("editor",review(price),"https://example.invalid")).status,403);
 assert.equal((await post("editor",review(price,{actorId:123}))).status,400);
 assert.equal((await post("editor",review(price,{cityId:"moscow"}))).status,400);
 assert.equal((await post("editor",review(price,{sourceUrl:"javascript:alert(1)"}))).status,400);
 assert.equal((await post("editor",review(price,{checkedDate:null}))).status,400);
 assert.equal((await post("editor",review(price))).status,200);
 assert.equal((await post("admin",review(venue))).status,200);
 price=await detail("developer",id,"price");venue=await detail("admin",id,"venue");
 assert.equal(price.evidence.state,"verified");assert.equal(price.evidence.checkedBy,users.editor.id);assert.equal(venue.evidence.checkedBy,users.admin.id);
 assert.equal(price.evidence.revision,1);assert.equal(venue.evidence.revision,1);
 // Exactly the hash, not the content value, is stored in the ledger.
 const stored=(await db.query("SELECT to_jsonb(fact_evidence) AS row FROM fact_evidence WHERE field_key='price'")).rows[0].row;
 assert.match(stored.claim_hash,/^[a-f0-9]{64}$/);assert.equal(Object.hasOwn(stored,"claim_value"),false);
 const oldToken=price.claimToken,oldRevision=price.revision;
 await p.update({collection:"events",id,data:{description:"Unrelated synthetic edit"},overrideAccess:false,user:users.editor});
 assert.equal((await detail("editor",id,"price")).revision,oldRevision);
 await p.update({collection:"events",id,data:{price:"450"},overrideAccess:false,user:users.editor});
 price=await detail("editor",id,"price");venue=await detail("admin",id,"venue");
 assert.equal(price.evidence.state,"unverified");assert.equal(price.evidence.checkedBy,null);assert.equal(price.evidence.sourceNote,null);assert.equal(price.revision,2);
 assert.equal(venue.revision,1);assert.equal(venue.evidence.state,"verified");
 assert.equal((await post("editor",review(price,{baseRevision:oldRevision,claimToken:oldToken}))).status,409);
 await p.update({collection:"events",id,data:{price:"350"},overrideAccess:false,user:users.editor});
 price=await detail("editor",id,"price");assert.equal(price.claimToken,oldToken);assert.equal(price.revision,3);assert.equal(price.evidence.state,"unverified");
 assert.equal(price.history[0].action,"claim_changed");assert.equal(price.history[0].actor_id,null);
 const concurrent=await Promise.all([post("admin",review(price,{comment:"Synthetic concurrency A"})),post("editor",review(price,{comment:"Synthetic concurrency B"}))]);
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 price=await detail("admin",id,"price");assert.equal(price.revision,4);assert.equal(price.history.length,4);assert.equal(price.evidence.state,"verified");
 // Mark a historical check as due, repeated read yields one deterministic review key.
 assert.equal((await post("editor",review(price,{checkedDate:addCalendarDays(checked,-20)}))).status,200);
 price=await detail("editor",id,"price");assert.equal(price.evidence.state,"outdated");assert.equal(price.evidence.storedState,"verified");
 const due1=await (await get("editor",{mode:"due"})).json(),due2=await (await get("editor",{mode:"due"})).json();
 assert.equal(due1.total,1);assert.equal(due2.total,1);assert.equal(due1.records[0].dedupKey,due2.records[0].dedupKey);
 assert.equal((await get("coordinator",{mode:"due"})).status,403);
 // Private source notes are not attached to any public Payload event or generic FactEvidence collection.
 const publicEvent=await p.findByID({collection:"events",id,overrideAccess:false,depth:0});assert(!JSON.stringify(publicEvent).includes("Synthetic private evidence note"));assert(!Object.hasOwn(publicEvent,"factEvidence"));
 // Tombstone, using native Payload deletion after archive, must retain history but not allow re-verification.
 await p.update({collection:"events",id,data:{status:"archived"},overrideAccess:false,user:users.developer});
 await p.delete({collection:"events",id,overrideAccess:false,user:users.developer});
 const tomb=await detail("editor",id,"price");assert.equal(tomb.targetExists,false);assert.equal(tomb.evidence.targetDeleted,true);assert.equal(tomb.claimToken,null);assert.equal(tomb.evidence.state,"unverified");
 assert.equal((await post("editor",review(price))).status,404);
 assert.equal(tomb.history[0].action,"target_deleted");
 await assert.rejects(db.query("UPDATE public.fact_evidence_audit SET action='reviewed'"),/immutable/u);
 await assert.rejects(async()=>down({db:drizzle(db)}),/Fact evidence has reviews|Failed query/u);
 // New public fixture for runtime browser testing; current facts stay unverified until explicitly reviewed there.
 const browser=await p.create({collection:"events",overrideAccess:true,data:{title:"Fact QA Browser fixture",slug:"fact-qa-browser",status:"published",category:"culture",venue:"Synthetic QA hall",address:"Synthetic QA street",description:"Synthetic browser fixture only",startDate:"2027-02-01T04:00:00Z",price:"500"}});
 console.log("FACT_EVIDENCE_DB_PASS",JSON.stringify({dbName,synthetic:true,browserEventId:browser.id,emptyRollback:true,roleDenials:true,nativeEdit:true,unrelatedPreserved:true,editRestoreUnverified:true,concurrentOne:true,dueDedup:true,tombstone:true,immutableAudit:true,privateNotes:true}));
}finally{await db.end().catch(()=>{});}
process.exit();
