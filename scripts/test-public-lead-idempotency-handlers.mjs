import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {NextRequest} from "next/server";
const dbName="irkportal_phase15_rel20261224201500c10002";
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);
assert.equal(process.env.RESEND_API_KEY,"synthetic-intake-mail-sink");
assert.equal(process.env.EMAIL_TO,"sink@example.invalid");
assert(!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const mail=[];
globalThis.fetch=async(input,opts)=>{
 const v=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
 assert.equal(v.hostname,"api.resend.com","External fetch blocked");const sentBody=opts?.body??(input instanceof Request?await input.clone().text():"");assert(String(sentBody).includes("sink@example.invalid"));mail.push(String(sentBody));return new Response(JSON.stringify({id:"synthetic"}),{status:200,headers:{"Content-Type":"application/json"}});
};
const {getPayload}=await import("payload");
const {default:config}=await import("../payload.config.ts");
const {POST}=await import("../app/api/public/leads/route.ts");
const {intakeIdentity}=await import("../lib/leads/public-intake-idempotency.ts");
const db=new pg.Client({connectionString:url.href});await db.connect();
const p=await getPayload({config});const origin="http://127.0.0.1:3179",referer=origin+"/events";
const main={name:"Synthetic intake",contact:"private-intake-marker@example.invalid",email:"private-intake-marker@example.invalid",preferredContactMethod:"email",requestType:"event_interest",sourceType:"event",source:"event",message:"private-intake-message-marker",consentAccepted:true};
let ip=1;
async function submit(body,token){
 const res=await POST(new NextRequest(origin+"/api/public/leads",{method:"POST",headers:{"Content-Type":"application/json",referer,"x-forwarded-for":"192.0.2."+ip++,...(token!==null?{"Idempotency-Key":token}:{})},body:JSON.stringify(body)}));
 const data=await res.json();assert(!JSON.stringify(data).includes("private-intake"));if(token)assert(!JSON.stringify(data).includes(token));return [res.status,data];
}
async function counts(){const {rows}=await db.query("SELECT (SELECT count(*)::int FROM leads) AS leads,(SELECT count(*)::int FROM owner_lead_inbox) AS inbox,(SELECT count(*)::int FROM public_lead_intake) AS ledger");return rows[0];}
async function expectPair(body,token=randomUUID()){
 const results=await Promise.all([submit(body,token),submit(body,token)]);
 assert.deepEqual(results.map(r=>r[0]),[200,200]);assert.equal(results[0][1].id,results[1][1].id);assert.deepEqual(results.map(r=>r[1].idempotency).sort(),["created","replayed"]);return results[0][1].id;
}
try{
 assert.deepEqual(await counts(),{leads:0,inbox:0,ledger:0});
 const owner=await p.create({collection:"users",data:{name:"Synthetic owner",email:"intake-owner@example.invalid",password:"Synthetic-intake-only-20261224!",role:"admin"},overrideAccess:true,context:{bypassDeleteGuards:true}});
 await p.updateGlobal({slug:"site-settings",data:{leadSettings:{leadNotificationEnabled:true}},overrideAccess:true});
 const first=randomUUID(),id=await expectPair(main,first);
 assert.deepEqual(await counts(),{leads:1,inbox:1,ledger:1});
 assert.equal(mail.length,1);
 const replay=await submit(main,first);assert.deepEqual(replay,[200,{ok:true,id,idempotency:"replayed"}]);assert.equal(mail.length,1);
 assert.equal((await submit({...main,message:"changed body"},first))[0],409);
 assert.equal((await submit(main,"bad-token"))[0],400);
 const second=await expectPair(main);assert.notEqual(second,id);assert.deepEqual(await counts(),{leads:2,inbox:2,ledger:2});assert.equal(mail.length,2);
 // Verify failure/retry when safety gate detects disabled trigger BEFORE create.
 const retryToken=randomUUID(),before=await counts();
 await db.query("ALTER TABLE public.leads DISABLE TRIGGER public_lead_intake_on_insert");
 try{assert.equal((await submit(main,retryToken))[0],503);assert.deepEqual(await counts(),before);}
 finally{await db.query("ALTER TABLE public.leads ENABLE TRIGGER public_lead_intake_on_insert");}
 const retried=await submit(main,retryToken);assert.equal(retried[0],200);assert.equal(retried[1].idempotency,"created");assert.deepEqual(await counts(),{leads:3,inbox:3,ledger:3});assert.equal(mail.length,3);
 // Ledger primary key protects direct inserts even outside application advisory lock.
 const identity=intakeIdentity(first,main,referer);
 await assert.rejects(db.query("INSERT INTO leads(name, public_submission_key,public_submission_fingerprint) VALUES('Synthetic raw', $1,$2)",[identity.key,identity.fingerprint]),e=>e.code==="23505");
 assert.deepEqual(await counts(),{leads:3,inbox:3,ledger:3});
 // Database transaction rollback rolls back lead, ledger and owner notification.
 const roll=intakeIdentity(randomUUID(),main,referer);
 await db.query("BEGIN");
 await db.query("INSERT INTO leads(name,public_submission_key,public_submission_fingerprint) VALUES('Synthetic rollback',$1,$2)",[roll.key,roll.fingerprint]);
 assert.deepEqual(await counts(),{leads:4,inbox:4,ledger:4});await db.query("ROLLBACK");assert.deepEqual(await counts(),{leads:3,inbox:3,ledger:3});
 // All specialist branches share the same persistence gate.
 const base={name:"Synthetic specialist",contact:"private-intake-marker@example.invalid",email:"private-intake-marker@example.invalid",consentAccepted:true,message:"private-intake-message-marker"};
 await expectPair({...base,source:"business",sourceType:"business",company:"Synthetic company",taskType:"partner_program"});
 await expectPair({...base,source:"ar_postcards",sourceType:"ar_postcard_preorder",arPostcardSlug:"fixture",arPostcardTitle:"Synthetic AR",personalDataConsent:true,quantity:1});
 await expectPair({...base,source:"souvenirs",sourceType:"product_order",productSlug:"fixture",productTitle:"Synthetic product",personalDataConsent:true,quantity:1});
 await expectPair({...base,source:"souvenirs",sourceType:"maker_placement",craftType:"ceramics",shortDescription:"Synthetic maker description",placementConsent:true,advertisingConsent:true,personalDataConsent:true});
 await expectPair({...base,contact:undefined,source:"contacts",requestType:"general_contact"});
 assert.deepEqual(await counts(),{leads:8,inbox:8,ledger:8});
 assert.equal(mail.length,8);
 // Browser legacy caller still accepted, without falsely claiming idempotence.
 const l1=await submit(main,null),l2=await submit(main,null);assert.equal(l1[1].idempotency,"legacy");assert.equal(l2[1].idempotency,"legacy");assert.notEqual(l1[1].id,l2[1].id);
 assert.deepEqual(await counts(),{leads:10,inbox:10,ledger:8});assert.equal(mail.length,10);
 assert(mail.every(v=>!v.includes("private-intake")&&!v.includes(first)));
 // Native admin identity cannot read or rewrite metadata.
 const viewed=await p.findByID({collection:"leads",id,overrideAccess:false,user:owner});
 assert(!Object.hasOwn(viewed,"publicSubmissionKey"));assert(!Object.hasOwn(viewed,"publicSubmissionFingerprint"));
 await p.update({collection:"leads",id,data:{adminComment:"Synthetic owner edit",publicSubmissionKey:"a".repeat(64)},overrideAccess:false,user:owner});
 const {rows}=await db.query("SELECT public_submission_key FROM leads WHERE id=$1",[id]);assert.equal(rows[0].public_submission_key,identity.key);
 // Deletion deliberately invalidates this logical submission (ledger tombstone).
 await db.query("DELETE FROM leads WHERE id=$1",[id]);
 assert.equal((await submit(main,first))[0],410);
 assert.deepEqual(await counts(),{leads:9,inbox:9,ledger:8});assert.equal(mail.length,10);
 console.log("PUBLIC_INTAKE_HANDLER_PASS: six real POST branches, concurrent replay, same-key mismatch, separate tokens, failure/retry, raw unique+rollback, legacy, hidden immutable fields, tombstone, exactly one inbox and fake notification per created lead; no PII in responses/sink");
}finally{await db.end();}
process.exit();

