/** Synthetic DEV12 integration after test-editor-task-db has seeded a private QA database. */
import assert from "node:assert/strict";
import pg from "pg";
import {getPayload} from "payload";
import {NextRequest} from "next/server";
import {listEditorialSignals} from "../lib/admin/editorial-signals.ts";
import {irkutskDay,irkutskMidnight,addCalendarDays} from "../lib/events/calendar.ts";
const dbName=process.env.TASK_QA_DB,u=new URL(process.env.DATABASE_URL||"");
assert.match(dbName||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);
assert.equal(u.hostname,"127.0.0.1");assert.equal(u.pathname,"/"+dbName);assert.match(u.username,/^phase15_builder_/);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const origin=new URL(process.env.NEXT_PUBLIC_SERVER_URL||"");assert.equal(origin.hostname,"127.0.0.1");assert.match(origin.port,/^32\d\d$/);
globalThis.fetch=async()=>{throw Error("External fetch prohibited for synthetic signals gate");};
const {default:config}=await import("../payload.config.ts");
const taskApi=await import("../app/api/admin/editor-tasks/route.ts");
const factApi=await import("../app/api/admin/fact-evidence/route.ts");
const db=new pg.Client({connectionString:u.href});await db.connect();
const payload=await getPayload({config}),users={},tokens={};const password="Synthetic-editor-task-local-20261225!";
const req=(method,role,params={},body,endpoint="editor-tasks")=>new NextRequest(origin.origin+"/api/admin/"+endpoint+"?"+new URLSearchParams(params),{
 method,headers:{...(tokens[role]?{Authorization:"JWT "+tokens[role]}:{}),...(body?{"Content-Type":"application/json",Origin:origin.origin}:{})},...(body?{body:JSON.stringify(body)}:{})
});
const GET=(role,params)=>taskApi.GET(req("GET",role,params));
const POST=(role,body)=>taskApi.POST(req("POST",role,{},body));
async function ok(r){r=await r;const x=await r.json();assert.equal(r.status,200,JSON.stringify(x));return x;}
async function signal(role){const r=await GET(role,{mode:"signals"});assert.match(r.headers.get("cache-control"),/private.*no-store/u);assert.equal(r.headers.get("x-robots-tag"),"noindex, nofollow");const dto=await ok(r);assert.equal(new Set(dto.records.map(x=>x.key)).size,dto.records.length);
 for(const x of dto.records)assert.deepEqual(Object.keys(x).sort(),["key","revision","source","reason","subject","state","href","dueAt","dueLocalDate"].sort());
 assert(!JSON.stringify(dto).includes("Synthetic private"));assert(!JSON.stringify(dto).includes("example.invalid"));return dto;}
const key=(id)=>"task:"+id,find=(s,k)=>s.records.find(x=>x.key===k);
const task=async(id)=>(await ok(GET("admin",{mode:"detail",id}))).task;
const move=async(id,nextState,note=null)=>ok(POST("admin",{action:"transition",id,baseRevision:(await task(id)).revision,nextState,note}));
const assign=async(id,assignee,date=null)=>ok(POST("admin",{action:"plan",id,baseRevision:(await task(id)).revision,assignedTo:assignee,priority:"normal",dueDate:date,note:"Synthetic signal reassignment"}));
const fact=async(id)=>ok(factApi.GET(req("GET","editor",{mode:"detail",target:"events",targetId:String(id),fieldKey:"price"},undefined,"fact-evidence")));
const review=async(f,checkedDate)=>ok(factApi.POST(req("POST","editor",{},{...f.ref,baseRevision:f.revision,claimToken:f.claimToken,state:"verified",sourceKind:"official",sourceUrl:"https://example.invalid/synthetic-source",sourceNote:"Synthetic private evidence note",checkedDate,nextReviewDate:null,comment:"Synthetic check"},"fact-evidence")));
const counts=async()=> (await db.query("SELECT (SELECT count(*)::int FROM editor_tasks) t,(SELECT count(*)::int FROM editor_task_audit) ta,(SELECT count(*)::int FROM fact_evidence) f,(SELECT count(*)::int FROM fact_evidence_audit) fa,(SELECT count(*)::int FROM owner_lead_inbox) i")).rows[0];
try{
 assert.equal((await db.query("SELECT current_database() name")).rows[0].name,dbName);
 for(const role of ["admin","editor","other","developer","coordinator"]){
  const email="task-"+role+"@example.invalid";const doc=(await payload.find({collection:"users",overrideAccess:true,where:{email:{equals:email}},limit:1})).docs[0];assert(doc);users[role]={...doc,collection:"users"};tokens[role]=(await payload.login({collection:"users",data:{email,password}})).token;
 }
 await payload.update({collection:"users",id:users.other.id,overrideAccess:false,user:users.admin,data:{role:"editor"}});
 tokens.other=(await payload.login({collection:"users",data:{email:"task-other@example.invalid",password}})).token;
 assert.equal((await GET("coordinator",{mode:"signals"})).status,403);assert.equal((await GET("anon",{mode:"signals"})).status,403);
 assert.equal((await GET("admin",{mode:"signals",cityId:"moscow"})).status,400);
 const pre=await counts(),first=await signal("admin"),second=await signal("admin");
 assert.deepEqual(first.records,second.records);assert.equal(first.total,second.total);assert.deepEqual(await counts(),pre);
 assert.deepEqual((await signal("developer")).records,first.records);
 const event=(await payload.find({collection:"events",overrideAccess:true,where:{slug:{equals:"task-qa-browser"}},limit:1})).docs[0];assert(event);
 let f=await fact(event.id);assert(f.evidence.dueKey);let fk=f.evidence.dueKey;assert(find(first,fk));assert(find(await signal("editor"),fk));assert(find(await signal("other"),fk));
 const generated=await ok(POST("editor",{action:"generate_fact",dueKey:fk}));const tk=key(generated.id);
 assert(find(await signal("admin"),tk));assert(find(await signal("editor"),tk));assert(!find(await signal("other"),tk));assert(!find(await signal("other"),fk));assert(!find(await signal("admin"),fk));
 await assign(generated.id,users.other.id,addCalendarDays(irkutskDay(new Date()),-1));
 assert(!find(await signal("editor"),tk));assert.equal(find(await signal("other"),tk).reason,"overdue");assert.equal(find(await signal("admin"),tk).reason,"overdue");
 await payload.update({collection:"users",id:users.other.id,overrideAccess:false,user:users.admin,data:{role:"coordinator"}});
 assert.equal((await GET("other",{mode:"signals"})).status,403);
 await assign(generated.id,users.editor.id,null);
 assert(find(await signal("editor"),tk));assert.equal(find(await signal("editor"),tk).reason,"assigned");
 // Native change invalidates exact cause, without automatic task creation.
 await payload.update({collection:"events",id:event.id,overrideAccess:false,user:users.editor,data:{price:"625"}});
 const beforeRead=await counts();f=await fact(event.id);assert.notEqual(f.evidence.dueKey,fk);fk=f.evidence.dueKey;
 assert(!find(await signal("admin"),tk));assert(find(await signal("admin"),fk));assert.deepEqual(await counts(),beforeRead);
 const replacement=await ok(POST("editor",{action:"generate_fact",dueKey:fk}));
 assert(!find(await signal("admin"),fk));assert(find(await signal("admin"),key(replacement.id)));assert.equal((await task(generated.id)).state,"cancelled");
 await move(replacement.id,"cancelled","Synthetic cancel; fact remains unverified");assert(!find(await signal("admin"),key(replacement.id)));assert(find(await signal("admin"),fk));
 // Independent fact verification closes the fact signal and controlled future expiry restores it.
 await review(f,irkutskDay(new Date()));f=await fact(event.id);assert.equal(f.evidence.state,"verified");assert(!find(await signal("admin"),fk));
 const dueDate=f.evidence.nextReviewDate,at=Date.parse(irkutskMidnight(dueDate));
 const actor={id:users.admin.id,role:"admin"};const dueKey="fact-evidence:"+f.evidence.id+":"+f.evidence.revision;
 assert(!find(await listEditorialSignals(db,actor,new Date(at-1)),dueKey));assert(find(await listEditorialSignals(db,actor,new Date(at)),dueKey));
 // Manual task can move assigned→ready_review→done, independent of publication.
 const work=await ok(POST("admin",{action:"create",target:"events",targetId:event.id,taskKind:"update",reason:"Synthetic private manual signal",assignedTo:users.editor.id,priority:"normal",dueDate:null}));
 assert.equal(find(await signal("editor"),key(work.id)).reason,"assigned");
 await move(work.id,"in_progress");await move(work.id,"ready_review");assert.equal(find(await signal("admin"),key(work.id)).reason,"ready_review");
 await move(work.id,"done","Synthetic workflow accepted; no publication");assert(!find(await signal("admin"),key(work.id)));
 // Accurate bounded total; terminal cancellation closes each extra task; no new task from refresh.
 const created=[];for(let i=0;i<9;i++)created.push((await ok(POST("admin",{action:"create",target:"events",targetId:event.id,taskKind:"link",reason:"Synthetic cap test "+i,assignedTo:null,priority:"normal",dueDate:null}))).id);
 const bounded=await signal("admin");assert(bounded.total>=9&&bounded.records.length===8);for(const id of created)await move(id,"cancelled","Synthetic cap fixture cleanup");
 // Leave browser with a new current due fact and one current task, no actual delivery.
 await payload.update({collection:"events",id:event.id,overrideAccess:false,user:users.editor,data:{price:"725"}});f=await fact(event.id);assert(find(await signal("admin"),f.evidence.dueKey));
 assert.equal((await payload.findByID({collection:"events",id:event.id,overrideAccess:false})).status,"published");
 console.log("EDITORIAL_SIGNALS_DB_PASS",JSON.stringify({dbName,synthetic:true,stableRead:true,readNoWrites:true,scope:true,revocation:true,dedupTransfer:true,staleNewRevision:true,cancelTransfer:true,verifiedClosure:true,irkutskExpiry:true,readyReview:true,terminalClosed:true,boundedTotal:true,privateDto:true,publicationUnchanged:true,browserFactKey:f.evidence.dueKey}));
}finally{await db.end().catch(()=>{});}
process.exit();