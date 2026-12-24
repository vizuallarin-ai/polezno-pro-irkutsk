import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getPayload } from "payload";
import config from "../payload.config.ts";
import { POST as submitLead } from "../app/api/public/leads/route.ts";
import { GET as getInbox, POST as ackInbox } from "../app/api/admin/owner-inbox/route.ts";
import pg from "pg";
const dbName="irkportal_phase15_rel20261224125200ab1101";
const dbUrl=new URL(process.env.DATABASE_URL);
assert.equal(dbUrl.pathname,"/"+dbName);
assert.equal(dbUrl.hostname,"127.0.0.1");
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.EMAIL_TO);
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
assert.equal((await db.query("SELECT current_database() AS name")).rows[0].name,dbName);
assert.equal((await db.query("SELECT count(*)::int AS count FROM users")).rows[0].count,0);
const p=await getPayload({config});
const passwd="Local-fake-notification-fixture-20261224!";
const sessions={};
try {
 for(const [role,id] of [["admin","owner"],["editor","editor"],["developer","developer"]]){
  const email=id+"-owner-inbox@example.invalid";
  await p.create({collection:"users",data:{email,password:passwd,role,name:"Synthetic "+id},overrideAccess:true,context:{bypassDeleteGuards:true}});
  const login=await p.login({collection:"users",data:{email,password:passwd}});
  assert(login.token);
  sessions[id]=login.token;
 }
 const origin="http://127.0.0.1:3171";
 const request=(path,method="GET",token,body)=>new NextRequest(origin+path,{method,headers:{...(token?{Authorization:"JWT "+token}:{}),...(body?{"Content-Type":"application/json",Origin:origin}:{}),referer:origin+"/events"},...(body?{body:JSON.stringify(body)}:{})});
 const event={name:"Synthetic event",contact:"synthetic@example.invalid",email:"synthetic@example.invalid",requestType:"event_interest",sourceType:"event",source:"event",sourceBlock:"event-cta",message:"Synthetic event request",consentAccepted:true,_formStartedAt:Date.now()-4000};
 const submit=await submitLead(request("/api/public/leads","POST",undefined,event));
 assert.equal(submit.status,200,await submit.clone().text());
 const {id}=await submit.json();
 assert(Number.isSafeInteger(id));
 assert.equal((await db.query("SELECT count(*)::int AS count FROM leads WHERE id=$1",[id])).rows[0].count,1);
 assert.equal((await db.query("SELECT count(*)::int AS count FROM owner_lead_inbox WHERE lead_id=$1",[id])).rows[0].count,1);
 for(const [id,token] of [["anonymous",undefined],["editor",sessions.editor],["developer",sessions.developer]]){
  const res=await getInbox(request("/api/admin/owner-inbox","GET",token)); assert.equal(res.status,403,id+" access");
  const ack=await ackInbox(request("/api/admin/owner-inbox","POST",token,{leadId:1})); assert.equal(ack.status,403,id+" write");
 }
 const owner=await getInbox(request("/api/admin/owner-inbox","GET",sessions.owner));
 assert.equal(owner.status,200,await owner.clone().text());
 assert.match(owner.headers.get("cache-control"),/no-store/);
 const inbox=await owner.json();
 assert.equal(inbox.unread,1); assert.equal(inbox.events.length,1); assert.equal(inbox.events[0].href,"/admin/collections/leads/"+id);
 assert(!JSON.stringify(inbox).includes("synthetic@example.invalid"));
 for(let i=0;i<2;i++){const res=await ackInbox(request("/api/admin/owner-inbox","POST",sessions.owner,{leadId:id}));assert.equal(res.status,200,await res.clone().text());}
 const after=await getInbox(request("/api/admin/owner-inbox","GET",sessions.owner)); assert.equal((await after.json()).unread,0);
 await p.update({collection:"leads",id,data:{status:"declined"},overrideAccess:true});
 assert.equal((await db.query("SELECT count(*)::int AS count FROM owner_lead_inbox WHERE lead_id=$1",[id])).rows[0].count,1);
 console.log("OWNER_INBOX_HANDLER_E2E_PASS: actual public lead handler, Payload authentication, owner GET/ACK, editor/developer/anonymous deny, no PII, same event on decline");
} finally { await db.end(); }
process.exit();
