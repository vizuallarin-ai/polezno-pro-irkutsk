import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getPayload } from "payload";
import config from "../payload.config.ts";
import { GET,POST,DELETE } from "../app/api/admin/owner-push/route.ts";
import pg from "pg";
const dbName="irkportal_phase15_rel20261224130500ab1102";
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const db=new pg.Client({connectionString:url.href});await db.connect();
assert.equal((await db.query("SELECT count(*)::int count FROM users")).rows[0].count,0);
const p=await getPayload({config}), sessions={}, actors={};
try{
 for(const [role,id] of [["admin","owner"],["admin","owner2"],["editor","editor"],["developer","developer"]]){
  const email=id+"-push-fixture@example.invalid",password="Synthetic-push-local-20261224!";
  actors[id]=await p.create({collection:"users",data:{email,password,role,name:"Synthetic "+id},overrideAccess:true,context:{bypassDeleteGuards:true}});
  sessions[id]=(await p.login({collection:"users",data:{email,password}})).token;
 }
 const origin="http://127.0.0.1:3175";process.env.NEXT_PUBLIC_SERVER_URL=origin;
 const req=(method,token,body,customOrigin=origin)=>new NextRequest(origin+"/api/admin/owner-push",{method,headers:{...(token?{Authorization:"JWT "+token}:{}),...(body?{"Content-Type":"application/json",Origin:customOrigin}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const pub=Buffer.concat([Buffer.from([4]),Buffer.alloc(64,5)]).toString("base64url"),auth=Buffer.alloc(16,6).toString("base64url");
 const fake={endpoint:"https://fcm.googleapis.com/fake-owner-fixture",keys:{auth,p256dh:pub}};
 delete process.env.OWNER_PUSH_ENABLED;
 const disabled=await GET(req("GET",sessions.owner));assert.equal(disabled.status,200);assert.deepEqual(await disabled.json(),{enabled:false});
 assert.equal((await POST(req("POST",sessions.owner,fake))).status,503);
 process.env.OWNER_PUSH_ENABLED="true";process.env.OWNER_PUSH_VAPID_PUBLIC_KEY=pub;process.env.OWNER_PUSH_VAPID_PRIVATE_KEY=Buffer.alloc(32,7).toString("base64url");process.env.OWNER_PUSH_VAPID_SUBJECT="mailto:synthetic@example.invalid";
 process.env.OWNER_PUSH_OWNER_ID=String(actors.owner.id);
 const check={action:"status",endpoint:fake.endpoint};
 assert.deepEqual(await (await POST(req("POST",sessions.owner,check))).json(),{active:false});
 const status=await GET(req("GET",sessions.owner));assert.deepEqual(await status.json(),{enabled:true,publicKey:pub});assert.match(status.headers.get("cache-control"),/no-store/);
 for(const token of [undefined,sessions.editor,sessions.developer]){
  assert.equal((await GET(req("GET",token))).status,403);
  assert.equal((await POST(req("POST",token,fake))).status,403);
  assert.equal((await DELETE(req("DELETE",token,{endpoint:fake.endpoint}))).status,403);
 }
 assert.equal((await POST(req("POST",sessions.owner,fake,"https://wrong.example.invalid"))).status,403);
 assert.equal((await POST(req("POST",sessions.owner,{...fake,endpoint:"https://127.0.0.1/private"}))).status,400);
 for(let i=0;i<2;i++)assert.equal((await POST(req("POST",sessions.owner,fake))).status,200);
 assert.equal((await db.query("SELECT count(*)::int count FROM owner_push_subscriptions")).rows[0].count,1);
 assert.deepEqual(await (await POST(req("POST",sessions.owner,check))).json(),{active:true});
 assert.equal((await POST(req("POST",sessions.owner,{...fake,endpoint:"https://fcm.googleapis.com/second-device-fixture"}))).status,409);
 assert.equal((await POST(req("POST",sessions.owner2,check))).status,403);
 assert.deepEqual(await (await GET(req("GET",sessions.owner2))).json(),{enabled:false});
 assert.equal((await POST(req("POST",sessions.owner2,fake))).status,403);
 assert.equal((await POST(req("POST",sessions.owner2,{...fake,endpoint:"https://fcm.googleapis.com/other-owner-fixture"}))).status,403);
 assert.equal((await DELETE(req("DELETE",sessions.owner2,{endpoint:fake.endpoint}))).status,200);
 assert.equal((await db.query("SELECT count(*)::int count FROM owner_push_subscriptions WHERE endpoint IS NOT NULL")).rows[0].count,1);
 await p.create({collection:"leads",data:{name:"Synthetic push lead",status:"new"},overrideAccess:true});
 assert.equal((await db.query("SELECT count(*)::int count FROM owner_push_deliveries WHERE state='pending'")).rows[0].count,1);
 for(let i=0;i<2;i++)assert.equal((await DELETE(req("DELETE",sessions.owner,{endpoint:fake.endpoint}))).status,200);
 assert.equal((await db.query("SELECT count(*)::int count FROM owner_push_subscriptions WHERE endpoint IS NULL AND p256dh IS NULL AND auth IS NULL AND revoked_at IS NOT NULL")).rows[0].count,1);
 assert.equal((await db.query("SELECT count(*)::int count FROM owner_push_deliveries WHERE state='cancelled'")).rows[0].count,1);
 assert.deepEqual(await (await POST(req("POST",sessions.owner,check))).json(),{active:false});
 console.log("OWNER_PUSH_HANDLER_PASS: disabled default; owner-only opt-in/revoke, no SSRF/cross-origin, cross-owner denied, idempotent subscribe/revoke, secrets removed, queued delivery cancelled");
}finally{await db.end();}
process.exit();
