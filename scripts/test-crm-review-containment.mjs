/** DEV21 containment only: actual local Payload, fake Resend sink, disposable DB. */
import assert from "node:assert/strict";
import pg from "pg";
import {writeFileSync} from "node:fs";
import {getPayload} from "payload";
const env=process.env, dbName="irkportal_phase15_rel20261225040000c12101", roleName="phase15_builder_dev21_c12101";
assert.equal(env.DEV21_ALLOW_FIXTURE,dbName);assert.match(env.DEV21_PRIVATE_DIR||"",/\/admin-c1-dev21-private-[a-f0-9]{8}$/);const url=new URL(env.DATABASE_URL);assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);assert.equal(url.username,roleName);
assert.equal(env.RESEND_API_KEY,"synthetic-dev21-fake-sink");assert.ok(!env.OWNER_PUSH_DELIVERY_ENABLED&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET);
const calls=[];globalThis.fetch=async(input,opts)=>{
 const target=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
 assert.equal(target.hostname,"api.resend.com","blocked unexpected network");
 const raw=opts?.body??(input instanceof Request?await input.clone().text():"{}");calls.push({path:target.pathname,body:JSON.parse(String(raw))});
 return new Response(JSON.stringify({id:"synthetic-dev21-fake"}),{status:200,headers:{"Content-Type":"application/json"}});
};
const {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake}=await import("../lib/build-database-guard.ts");assertDisposableDatabaseUrl(env.DATABASE_URL);const check=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);assert.equal(check.currentDatabase,dbName);assert.equal(check.currentUser,roleName);assert.equal(check.isSuperuser,false);
const {default:config}=await import("../payload.config.ts"),{sendLeadNotification}=await import("../lib/lead-notification.ts");
const p=await getPayload({config}),db=new pg.Client({connectionString:url.href});await db.connect();
const actors={};let count=0;
try{
 // Earlier C1 regression may seed 5 users and 2 solely synthetic declined requests. No source rows were copied.
 const start=(await db.query("SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM leads) leads")).rows[0];assert(start.users===0&&start.leads===0||start.users===5&&start.leads===2);
 for(const role of ["admin","developer","editor"]){const user=await p.create({collection:"users",data:{name:"Synthetic DEV21 "+role,email:`dev21-${role}@example.invalid`,password:"Synthetic-dev21-local-only-20261225!",role},depth:0,overrideAccess:true,context:{bypassDeleteGuards:true}});actors[role]={id:user.id,role,collection:"users"};}
 const positive=await sendLeadNotification({leadId:"dev21-positive-owner-alert",trustedRecipient:"owner-sink@example.invalid"},{env:{RESEND_API_KEY:"synthetic-dev21-fake-sink",EMAIL_FROM:"sender@example.invalid",EMAIL_TO:"owner-sink@example.invalid"}});assert.equal(positive.status,"sent");assert.equal(calls.length,1);assert.equal(calls[0].path,"/emails");assert.match(JSON.stringify(calls[0].body),/dev21-positive-owner-alert/);calls.length=0;
 const create=async(label,status,consent,user=actors.admin)=>{const lead=await p.create({collection:"leads",data:{name:"DEV21-FAKE-CLIENT-"+label,email:`dev21-client-${label}@example.invalid`,status,...(consent===undefined?{}:{consentAccepted:consent})},depth:0,user,overrideAccess:false});assert.equal(lead.status,status);assert.equal(lead.email,`dev21-client-${label}@example.invalid`);count++;return lead;};
 const update=async(id,status,user=actors.admin)=>{const lead=await p.update({collection:"leads",id,data:{status},depth:0,user,overrideAccess:false});assert.equal(lead.status,status);const stored=(await db.query("SELECT status::text FROM public.leads WHERE id=$1",[id])).rows[0];assert.equal(stored.status,status);count++;return lead;};
 for(const [label,consent] of [["accepted",true],["refused",false],["unknown",undefined]]){
  const lead=await create(label,"new",consent);for(const status of ["in_progress","replied","booked","closed","closed","in_progress","closed"])await update(lead.id,status);
  assert.equal((await p.findByID({collection:"leads",id:lead.id,depth:0,overrideAccess:true})).status,"closed");
  await create("direct-closed-"+label,"closed",consent);
 }
 const dev=await create("developer","new",true,actors.developer);await update(dev.id,"closed",actors.developer);
 const refused=await create("decline","new",true);await update(refused.id,"declined");const spam=await create("spam","new",true);await update(spam.id,"spam");
 await assert.rejects(p.update({collection:"leads",id:dev.id,data:{status:"closed"},user:actors.editor,overrideAccess:false}));
 await assert.rejects(p.update({collection:"leads",id:dev.id,data:{status:"closed"},overrideAccess:false}));
 assert.equal(calls.length,0,"No client review mail/provider call may occur on closure, reclosure, refusal, spam or consent variant");
 const inbox=(await db.query("SELECT count(*)::int n FROM owner_lead_inbox WHERE lead_id=$1 AND owner_id=$2",[dev.id,actors.admin.id])).rows[0].n;assert.equal(inbox,1,"new lead owner inbox event remains intact");
 const browserLead=await create("browser","booked",false);assert.equal(calls.length,0);writeFileSync(env.DEV21_PRIVATE_DIR+"/browser-fixture.json",JSON.stringify({leadId:browserLead.id}),{mode:0o600});
 console.log(JSON.stringify({candidate:env.GIT_COMMIT_SHA,actualPayloadWrites:count,consentVariants:3,closeRepeatReopenReclose:true,directClosedCreate:true,declineSpam:true,ownerDeveloperAccessRetained:true,editorAnonDenied:true,ownerAlertFakePositive:true,ownerInboxRetained:true,reviewProviderCalls:0,syntheticOnly:true}));
}finally{await db.end();await p.destroy();}
