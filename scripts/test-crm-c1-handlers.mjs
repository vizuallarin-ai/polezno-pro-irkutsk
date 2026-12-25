import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {NextRequest} from "next/server";
import {getPayload} from "payload";




import {parseCrmCommand} from "../lib/leads/coordinator.ts";
import {canManageContent,canManageLeads,canManageUsers,contentDeleteAccess,staffOnlyRead,adminPanelAccess,staffPanelAdmission} from "../payload/access.ts";
const dbName=process.env.C1_FIXTURE_DB||"irkportal_phase15_rel20261224193000c10001";
assert.match(dbName,/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);
assert.equal(process.env.RESEND_API_KEY,"synthetic-c1-mail-sink");
assert(!process.env.OWNER_PUSH_DELIVERY_ENABLED&&!process.env.SMTP_HOST);
const calls=[];
globalThis.fetch=async (input,opts)=>{
 const value=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
 if(value.hostname==="api.resend.com"){const raw=opts?.body??(input instanceof Request?await input.clone().text():"{}");calls.push({path:value.pathname,body:JSON.parse(String(raw))});return new Response(JSON.stringify({id:"synthetic-test"}),{status:200,headers:{"Content-Type":"application/json"}});}
 throw Error("Unexpected fetch blocked by test sink");
};
const {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake}=await import("../lib/build-database-guard.ts");
assertDisposableDatabaseUrl(url.href);const handshake=await verifyRuntimeDatabaseHandshake(url.href);assert.equal(handshake.currentDatabase,dbName);assert.equal(handshake.isSuperuser,false);
const {default:config}=await import("../payload.config.ts");
const {GET,POST}=await import("../app/api/admin/coordinator-crm/route.ts");
const {POST:submit}=await import("../app/api/public/leads/route.ts");
const {sendLeadNotification}=await import("../lib/lead-notification.ts");
const db=new pg.Client({connectionString:url.href});await db.connect();
const p=await getPayload({config}), sessions={}, ids={};
const origin=process.env.C1_ORIGIN||"http://127.0.0.1:3178";assert(/^http:\/\/127\.0\.0\.1:(3178|3215|3218|3222)$/.test(origin));
const req=(method,token,body,query="",customOrigin=origin)=>new NextRequest(origin+"/api/admin/coordinator-crm"+query,{method,headers:{...(token?{Authorization:"JWT "+token}:{}),...(body?{"Content-Type":"application/json",Origin:customOrigin}:{})},...(body?{body:JSON.stringify(body)}:{})});
async function versionedPost(token,body,customOrigin=origin){
 let revision="0".repeat(64);
 if(token){const detail=await GET(req("GET",token,undefined,"?leadId="+body.leadId));if(detail.status===200)revision=(await detail.json()).lead.revision;else{const queue=await GET(req("GET",token));if(queue.status===200)revision=(await queue.json()).leads.find(row=>row.id===body.leadId)?.revision??revision;}}
 return POST(req("POST",token,{version:1,commandKey:randomUUID(),expectedRevision:revision,...body},"",customOrigin));
}
try{
 assert.equal((await db.query("SELECT count(*)::int n FROM users")).rows[0].n,0);
 for(const [role,id] of [["admin","owner"],["coordinator","coordinator"],["coordinator","other"],["editor","editor"],["developer","developer"]]){
  const email=id+"-c1-fixture@example.invalid",password="Synthetic-c1-local-20261224!";
  const doc=await p.create({collection:"users",data:{email,password,role,name:"Synthetic "+id},overrideAccess:true,context:{bypassDeleteGuards:true}});
  ids[id]=doc.id;sessions[id]=(await p.login({collection:"users",data:{email,password}})).token;
 }
 const args={req:{user:{role:"coordinator"}}};
 assert.equal(staffPanelAdmission(args),true);
 for(const gate of [canManageContent,canManageLeads,canManageUsers,contentDeleteAccess,staffOnlyRead,adminPanelAccess])assert.equal(await gate(args),false);
 assert.equal(parseCrmCommand({kind:"claim",leadId:1,actorId:2}),null);
 assert.equal(parseCrmCommand({kind:"follow_up",leadId:1,nextContactAt:"bad"}),null);
 // Positive control: independent owner lead notification still reaches the fake provider sink.
 const alert=await sendLeadNotification({leadId:"synthetic-c1-owner-alert",trustedRecipient:"sink@example.invalid"},{env:{RESEND_API_KEY:"synthetic-c1-mail-sink",EMAIL_FROM:"sender@example.invalid",EMAIL_TO:"sink@example.invalid"}});
 assert.equal(alert.status,"sent");assert.equal(calls.length,1);assert.equal(calls[0].path,"/emails");assert.match(JSON.stringify(calls[0].body),/synthetic-c1-owner-alert/);assert(!JSON.stringify(calls[0].body).includes("Synthetic positive control"));calls.length=0;
 async function lead(label){
  const response=await submit(new NextRequest(origin+"/api/public/leads",{method:"POST",headers:{"Content-Type":"application/json","x-forwarded-for":"127.0.0.1"},body:JSON.stringify({name:"Synthetic "+label,contact:label+"@example.invalid",email:label+"@example.invalid",preferredContactMethod:"email",requestType:"event_interest",sourceType:"event",source:"event",message:"Synthetic C1 event discussion",consentAccepted:true})}));
  assert.equal(response.status,200);const body=await response.json();assert.equal(body.ok,true);assert(Number.isSafeInteger(body.id));return body.id;
 }
 const id=await lead("first");
 assert.equal((await db.query("SELECT count(*)::int n FROM leads")).rows[0].n,1);
 assert.equal((await db.query("SELECT count(*)::int n FROM owner_lead_inbox WHERE lead_id=$1 AND owner_id=$2",[id,ids.owner])).rows[0].n,1);
 assert.equal((await db.query("SELECT request_type FROM leads WHERE id=$1",[id])).rows[0].request_type,"event_interest");
 for(const token of [undefined,sessions.editor,sessions.developer]){assert.equal((await GET(req("GET",token))).status,403);assert.equal((await versionedPost(token,{kind:"claim",leadId:id})).status,403)}
 const queue=await GET(req("GET",sessions.coordinator));assert.equal(queue.status,200);assert.match(queue.headers.get("cache-control"),/no-store/);const q=await queue.json();assert.equal(q.leads.length,1);assert.equal(q.leads[0].name,null);assert(!JSON.stringify(q).includes("first@example.invalid"));
 assert.equal((await GET(req("GET",sessions.coordinator,undefined,"?leadId="+id))).status,404);
 assert.equal((await versionedPost(sessions.coordinator,{kind:"claim",leadId:id},"https://wrong.example.invalid")).status,403);
 // Two coordinators race, exactly one wins; winner identity follows result.
 const race=await Promise.all(["coordinator","other"].map(key=>versionedPost(sessions[key],{kind:"claim",leadId:id})));
 assert.deepEqual(race.map(r=>r.status).sort(),[200,404]);
 const winner=race[0].status===200?"coordinator":"other", loser=winner==="coordinator"?"other":"coordinator";
 const win=sessions[winner];
 assert.equal((await versionedPost(win,{kind:"claim",leadId:id})).status,200);
 assert.equal((await GET(req("GET",sessions[loser],undefined,"?leadId="+id))).status,404);
 assert.equal((await versionedPost(win,{kind:"assign",leadId:id,coordinatorId:ids[loser]})).status,403);
 const date=new Date(Date.now()+86400000).toISOString();
 assert.equal((await versionedPost(win,{kind:"follow_up",leadId:id,nextContactAt:date})).status,200);
 const detail=await (await GET(req("GET",sessions.owner,undefined,"?leadId="+id))).json();
 assert.equal(detail.lead.coordinator_id,ids[winner]);assert.equal(new Date(detail.lead.next_contact_at).toISOString(),date);assert.deepEqual(detail.history.map(x=>x.kind),["follow_up","claim"]);
 await assert.rejects(db.query("UPDATE crm_lead_activity SET kind='assign' WHERE lead_id=$1",[id]),/append-only/);
 await assert.rejects(p.find({collection:"leads",overrideAccess:false,user:{id:ids.editor,role:"editor"}}));
 assert.equal((await versionedPost(win,{kind:"decline",leadId:id})).status,200);
 assert.equal((await db.query("SELECT status::text FROM leads WHERE id=$1",[id])).rows[0].status,"declined");
 const id2=await lead("second");
 assert.equal((await versionedPost(sessions.owner,{kind:"assign",leadId:id2,coordinatorId:ids.coordinator})).status,200);
 assert.equal((await versionedPost(sessions.coordinator,{kind:"withdraw",leadId:id2})).status,200);
 assert.equal((await db.query("SELECT closed_reason::text FROM leads WHERE id=$1",[id2])).rows[0].closed_reason,"plans_changed");
 assert.equal(calls.length,0,"no review request on refusal/withdrawal");
 await db.query("UPDATE users SET role='editor' WHERE id=$1",[ids[winner]]);
 assert.equal((await GET(req("GET",win))).status,403);
 console.log("CRM_C1_HANDLERS_PASS: public event intake and exactly-one owner notification; role gates; private unclaimed data; atomic concurrent claim; follow-up/owner history, append-only guard; refusal/withdrawal with positive-control mail sink and zero review sends; revoked role denied");
}finally{await db.end();}
process.exit();
