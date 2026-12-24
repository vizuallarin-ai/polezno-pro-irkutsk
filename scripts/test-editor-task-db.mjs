/** Real Payload + NextRequest synthetic DEV10 gate; never production. */
import assert from "node:assert/strict";
import pg from "pg";
import {NextRequest} from "next/server";
import {getPayload} from "payload";
import {drizzle} from "drizzle-orm/node-postgres";
import {down} from "../payload/migrations/20261225_000100_editor_tasks.ts";
import {irkutskDay,addCalendarDays} from "../lib/events/calendar.ts";
const dbName=process.env.TASK_QA_DB,url=new URL(process.env.DATABASE_URL||"");
assert.match(dbName||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);assert.match(url.username,/^phase15_builder_/);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const origin=new URL(process.env.NEXT_PUBLIC_SERVER_URL||"");assert.equal(origin.protocol,"http:");assert.equal(origin.hostname,"127.0.0.1");assert.match(origin.port,/^3[12]\d\d$/);
globalThis.fetch=async()=>{throw Error("External fetch prohibited for synthetic EditorTask gate");};
const {default:config}=await import("../payload.config.ts");
const {GET,POST}=await import("../app/api/admin/editor-tasks/route.ts");
const factApi=await import("../app/api/admin/fact-evidence/route.ts");
const db=new pg.Client({connectionString:url.href});await db.connect();const payload=await getPayload({config}),users={},tokens={};
const PASSWORD="Synthetic-editor-task-local-20261225!";
const req=(method,role,params={},body,customOrigin=origin.origin,endpoint="editor-tasks")=>new NextRequest(origin.origin+"/api/admin/"+endpoint+"?"+new URLSearchParams(params),{
 method,headers:{...(tokens[role]?{Authorization:"JWT "+tokens[role]}:{}),...(body?{"Content-Type":"application/json",Origin:customOrigin}:{})},...(body?{body:JSON.stringify(body)}:{})
});
const get=(role,params)=>GET(req("GET",role,params));
const post=(role,body,customOrigin)=>POST(req("POST",role,{},body,customOrigin));
const checked=irkutskDay(new Date());
async function ok(response){const r=await response;const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;}
async function task(role,id){const r=await get(role,{mode:"detail",id});assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/private.*no-store/u);assert.equal(r.headers.get("x-robots-tag"),"noindex, nofollow");return (await r.json()).task;}
async function transition(role,id,nextState,note=null){const d=await task(role,id);return post(role,{action:"transition",id,baseRevision:d.revision,nextState,note});}
async function factDetail(id,field){return ok(factApi.GET(req("GET","editor",{mode:"detail",target:"events",targetId:String(id),fieldKey:field},undefined,undefined,"fact-evidence")));}
async function reviewFact(d,checkedDate){return ok(factApi.POST(req("POST","editor",{},{
 ...d.ref,baseRevision:d.revision,claimToken:d.claimToken,state:"verified",sourceKind:"official",sourceUrl:"https://example.invalid/synthetic-fact",sourceNote:"Synthetic task QA source",checkedDate,nextReviewDate:null,comment:"Synthetic check"
},undefined,"fact-evidence")));}
try{
 assert.equal((await db.query("SELECT current_database() name")).rows[0].name,dbName);
 assert.deepEqual((await db.query("SELECT (SELECT count(*)::int FROM users) u,(SELECT count(*)::int FROM editor_tasks) t,(SELECT count(*)::int FROM articles) a,(SELECT count(*)::int FROM events) e")).rows[0],{u:0,t:0,a:0,e:1});
 await db.query("BEGIN");try{await down({db:drizzle(db)});assert.equal((await db.query("SELECT to_regclass('public.editor_tasks') name")).rows[0].name,null);}finally{await db.query("ROLLBACK");}
 for(const [key,role] of [["admin","admin"],["editor","editor"],["other","editor"],["developer","developer"],["coordinator","coordinator"]]){
  const email="task-"+key+"@example.invalid";const doc=await payload.create({collection:"users",overrideAccess:true,context:{bypassDeleteGuards:true},data:{email,password:PASSWORD,role,name:key==="other"?("  "+"\t"+"A".repeat(90)+"\n  "):"Task QA "+key}});
  users[key]={...doc,collection:"users"};tokens[key]=(await payload.login({collection:"users",data:{email,password:PASSWORD}})).token;
 }
 assert.equal((await ok(get("admin",{mode:"list"}))).total,0);
 assert.equal((await get("anonymous",{mode:"list"})).status,403);
 assert.equal((await get("coordinator",{mode:"list"})).status,403);
 assert.equal((await get("editor",{mode:"staff"})).status,403);assert.equal((await get("developer",{mode:"staff"})).status,403);
 const staff=await ok(get("admin",{mode:"staff"}));assert.equal(staff.staff.length,3);assert.equal(staff.staff.find(r=>r.id===users.editor.id).name,"Task QA editor");assert.equal(staff.staff.find(r=>r.id===users.other.id).name,"A".repeat(80));assert(staff.staff.every(r=>Object.keys(r).every(k=>["id","role","name"].includes(k))));
 const fixture=await payload.find({collection:"events",overrideAccess:true,where:{slug:{equals:"task-qa-preexisting"}},limit:1}); assert.equal(fixture.totalDocs,1); const event=fixture.docs[0]; assert.equal(event.price,"300"); assert.equal(event.description,"Synthetic pre-existing migration fixture");
 const manual={action:"create",target:"events",targetId:event.id,taskKind:"update",reason:"Synthetic private task reason",assignedTo:users.editor.id,priority:"high",dueDate:checked};
 assert.equal((await post("developer",manual)).status,403);assert.equal((await post("coordinator",manual)).status,403);assert.equal((await post("anonymous",manual)).status,403);
 assert.equal((await post("admin",manual,"https://example.invalid")).status,403);
 assert.equal((await post("admin",{...manual,cityId:"moscow"})).status,400);
 assert.equal((await post("admin",{...manual,target:"leads"})).status,400);
 assert.equal((await post("admin",{...manual,assignedTo:users.coordinator.id})).status,400);
 assert.equal((await post("editor",{...manual,assignedTo:users.other.id})).status,403);
 const [one,two]=await Promise.all([ok(post("admin",manual)),ok(post("admin",manual))]);assert.equal(one.id,two.id);assert.equal([one.dedup,two.dedup].filter(Boolean).length,1);
 let row=await task("editor",one.id);assert.equal(row.assignedTo,users.editor.id);assert.equal((await get("other",{mode:"detail",id:one.id})).status,404);
 assert.equal((await post("editor",{action:"plan",id:one.id,baseRevision:row.revision,assignedTo:users.other.id,priority:"normal",dueDate:checked})).status,403);
 await ok(post("admin",{action:"plan",id:one.id,baseRevision:row.revision,assignedTo:users.other.id,priority:"high",dueDate:checked,note:"Synthetic reassignment"}));
 assert.equal((await get("editor",{mode:"detail",id:one.id})).status,404);row=await task("other",one.id);
 await payload.update({collection:"users",id:users.other.id,overrideAccess:false,user:users.admin,data:{role:"coordinator"}});
 assert.equal((await get("other",{mode:"detail",id:one.id})).status,403);
 await ok(post("admin",{action:"plan",id:one.id,baseRevision:row.revision,assignedTo:users.editor.id,priority:"normal",dueDate:checked,note:"Synthetic owner reassign"}));
 assert.equal((await task("editor",one.id)).assignedTo,users.editor.id);
 // Create task first, then native draft, attach saved ID and capture actual version.
 const created=await ok(post("editor",{action:"create",target:"articles",targetId:null,taskKind:"create",reason:"Synthetic new article",priority:"normal",dueDate:checked}));
 assert.equal((await task("editor",created.id)).nativeHref,"/admin/collections/articles/create");
 await ok(transition("editor",created.id,"in_progress"));
 assert.equal((await transition("editor",created.id,"ready_review")).status,409);
 const article=await payload.create({collection:"articles",draft:true,overrideAccess:true,data:{title:"Task QA draft article",excerpt:"Synthetic draft only",slug:"task-qa-draft",category:"history",status:"draft",_status:"draft"}});
 row=await task("editor",created.id);
 await ok(post("editor",{action:"attach",id:created.id,baseRevision:row.revision,targetId:article.id,note:"Native draft saved"}));
 await ok(transition("editor",created.id,"ready_review"));row=await task("admin",created.id);
 assert(row.reviewVersionId>0&&row.reviewVersionHref.includes("/versions/"));assert.equal(row.reviewStale,false);
 const firstVersion=row.reviewVersionId;
 assert.equal((await transition("editor",created.id,"done","Cannot self-review")).status,403);
 await payload.update({collection:"articles",id:article.id,draft:true,overrideAccess:false,user:users.editor,data:{title:"Task QA changed draft"}});
 row=await task("admin",created.id);assert.equal(row.reviewStale,true);
 assert.equal((await transition("admin",created.id,"done","Stale approval refused")).status,409);
 assert.equal((await transition("admin",created.id,"needs_changes")).status,409);
 await ok(transition("admin",created.id,"needs_changes","Native revision changed; review again"));
 await ok(transition("editor",created.id,"in_progress"));await ok(transition("editor",created.id,"ready_review"));
 row=await task("admin",created.id);assert.notEqual(row.reviewVersionId,firstVersion);assert.equal(row.reviewStale,false);
 await ok(transition("admin",created.id,"done","Reviewed the current saved draft only"));assert.equal((await task("admin",created.id)).state,"done");
 const nativeArticle=await payload.findByID({collection:"articles",id:article.id,draft:true,overrideAccess:true});
 assert.equal(nativeArticle.status,"draft");assert.equal(nativeArticle._status,"draft");
 assert.equal((await transition("admin",created.id,"cancelled","Terminal refused")).status,409);
 // Due fact created from DEV09 verification, never from an invented claim.
 let f=await factDetail(event.id,"price");await reviewFact(f,addCalendarDays(checked,-20));f=await factDetail(event.id,"price");assert.equal(f.evidence.state,"outdated");
 const key=f.evidence.dueKey;
 const generated=await Promise.all([ok(post("admin",{action:"generate_fact",dueKey:key})),ok(post("admin",{action:"generate_fact",dueKey:key}))]);
 assert.equal(generated[0].id,generated[1].id);assert.equal(generated.filter(x=>x.dedup).length,1);
 let due=await task("admin",generated[0].id);assert.equal(due.factRelation.state,"pending");
 assert.equal((await post("editor",{action:"generate_fact",dueKey:key})).status,409);
 // Native price change revises actual evidence, manual new generation cancels obsolete active cause.
 await payload.update({collection:"events",id:event.id,overrideAccess:false,user:users.editor,data:{price:"350"}});
 f=await factDetail(event.id,"price");assert.equal(f.evidence.state,"unverified");
 assert.equal((await post("admin",{action:"generate_fact",dueKey:key})).status,409);
 const next=await ok(post("admin",{action:"generate_fact",dueKey:f.evidence.dueKey}));
 assert.notEqual(next.id,due.id);assert.equal((await task("admin",due.id)).state,"cancelled");
 assert.equal((await ok(get("admin",{mode:"detail",id:due.id}))).history[0].action,"superseded");
 assert.equal((await db.query("SELECT count(*)::int n FROM editor_tasks WHERE fact_evidence_id=$1 AND active_key IS NOT NULL",[f.evidence.id])).rows[0].n,1);
 await ok(transition("admin",next.id,"in_progress"));await ok(transition("admin",next.id,"ready_review"));
 assert.equal((await transition("admin",next.id,"done","No new fact proof")).status,409);
 await reviewFact(f,checked);f=await factDetail(event.id,"price");assert.equal(f.evidence.state,"verified");
 assert.equal((await task("admin",next.id)).factRelation.state,"resolved");
 await ok(transition("admin",next.id,"done","Fact separately checked in evidence ledger"));
 assert.equal((await task("admin",next.id)).state,"done");assert.equal((await factDetail(event.id,"price")).evidence.state,"verified");
 const publicEvent=await payload.findByID({collection:"events",id:event.id,overrideAccess:false});assert.equal(publicEvent.status,"published");assert(!JSON.stringify(publicEvent).includes("Synthetic private task reason"));
 await assert.rejects(db.query("UPDATE public.editor_task_audit SET action='noted'"),/immutable/u);
 await assert.rejects(async()=>down({db:drizzle(db)}),/Editor tasks exist|Failed query/u);
 // Dedicated runtime browser material and outstanding due evidence.
 const browser=await payload.create({collection:"events",overrideAccess:true,data:{title:"Task QA Browser fixture",slug:"task-qa-browser",status:"published",category:"culture",venue:"Synthetic hall",startDate:"2027-03-01T04:00:00Z",price:"500"}});
 let browserFact=await factDetail(browser.id,"price");await reviewFact(browserFact,addCalendarDays(checked,-20));
 console.log("EDITOR_TASK_DB_PASS",JSON.stringify({dbName,synthetic:true,browserEventId:browser.id,emptyDown:true,nonemptyDownRefused:true,roleDenials:true,reassignRoleRevocation:true,createAttach:true,savedDraftVersion:true,staleRevisionRefused:true,reviewNoPublish:true,concurrentManualDedup:true,concurrentDueDedup:true,supersededCancel:true,factCompletionRequiresEvidence:true,immutableAudit:true,privateReasonNotPublic:true}));
}finally{await db.end().catch(()=>{});}
process.exit();
