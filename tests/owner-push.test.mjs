import test from "node:test";
import assert from "node:assert/strict";
import {normalizePushEndpoint, validatePushSubscription, ownerPushAuthorized, ownerPushConfig, ownerPushOrigin, ownerPushPilotId} from "../lib/owner-push-config.mjs";
import {classifyDeliveryError, deliveryTopic, drainOwnerPush, GENERIC_PUSH_PAYLOAD} from "../lib/owner-push-delivery.mjs";
const pub=Buffer.concat([Buffer.from([4]),Buffer.alloc(64,5)]).toString("base64url");
const auth=Buffer.alloc(16,6).toString("base64url");
test("push subscription rejects SSRF and malformed keys",()=>{
 for(const bad of ["http://fcm.googleapis.com/x","https://127.0.0.1/x","https://fcm.googleapis.com.evil.example/x","https://user@fcm.googleapis.com/x","https://fcm.googleapis.com:444/x","https://fcm.googleapis.com/x#token","https://fcm.googleapis.com/","https://example.invalid/x","https://notify.windows.com.evil.example/x","https://evilnotify.windows.com/x"]){
  assert.equal(normalizePushEndpoint(bad),null,bad);
 }
 for(const host of ["fcm.googleapis.com","web.push.apple.com","updates.push.services.mozilla.com","wns2-fake.notify.windows.com"])assert(normalizePushEndpoint("https://"+host+"/fake"));
 assert.equal(validatePushSubscription({endpoint:"https://fcm.googleapis.com/fake",keys:{auth,p256dh:"junk"}}),null);
 assert.deepEqual(validatePushSubscription({endpoint:"https://fcm.googleapis.com/fake",keys:{auth,p256dh:pub}}),{endpoint:"https://fcm.googleapis.com/fake",keys:{auth,p256dh:pub}});
});
test("configuration disabled by default, fake keys test only; never leak private key to push",()=>{
 assert.equal(ownerPushConfig({}),null);
 assert.equal(ownerPushConfig({OWNER_PUSH_ENABLED:"true"}),null);
  const fixture={OWNER_PUSH_ENABLED:"true",OWNER_PUSH_VAPID_PUBLIC_KEY:pub,OWNER_PUSH_VAPID_PRIVATE_KEY:Buffer.alloc(32,7).toString("base64url"),OWNER_PUSH_VAPID_SUBJECT:"mailto:synthetic@example.invalid"};
 for(const invalid of [undefined,"","0","01","-1","1,2","1 2","2147483648","1e1"," 1","1.0"])assert.equal(ownerPushConfig({...fixture,OWNER_PUSH_OWNER_ID:invalid}),null);
 assert.equal(ownerPushPilotId("2147483647"),2147483647);
 const cfg=ownerPushConfig({...fixture,OWNER_PUSH_OWNER_ID:"123"});assert(cfg);assert.equal(cfg.ownerId,123);
 assert(ownerPushAuthorized(cfg,123));assert(!ownerPushAuthorized(cfg,124));assert(!ownerPushAuthorized(cfg,"123"));assert(!ownerPushAuthorized(null,123));
 assert.equal(GENERIC_PUSH_PAYLOAD,'{"kind":"lead-inbox"}');
});
test("retry classification and stable coalescing topics",()=>{
 assert.equal(classifyDeliveryError({statusCode:410}),"gone");assert.equal(classifyDeliveryError({statusCode:429}),"temporary");assert.equal(classifyDeliveryError({statusCode:503}),"temporary");assert.equal(classifyDeliveryError({}),"temporary");assert.equal(classifyDeliveryError({statusCode:400}),"permanent");
 assert.match(deliveryTopic({lead_id:1,subscription_id:2}),/^[A-Za-z0-9_-]{32}$/);
 assert.equal(deliveryTopic({lead_id:1,subscription_id:2}),deliveryTopic({lead_id:1,subscription_id:2}));
 assert.notEqual(deliveryTopic({lead_id:1,subscription_id:2}),deliveryTopic({lead_id:2,subscription_id:2}));
});

test("dispatch has no implicit all-owner fallback, and rejects any unexpected claim before provider",async()=>{
 let queries=0,sends=0;
 const db={query:async(sql,args)=>{queries++;assert(sql.includes("ANY(")||sql.includes("attempts >= 4"));if(sql.includes("SKIP LOCKED")){assert.deepEqual(args[1],[123]);return {rows:[{lead_id:1,owner_id:124,subscription_id:2,attempts:1}]}}return {rows:[]}}};
 const provider=async()=>{sends++};
 for(const scope of [undefined,[],[0],[1,1],["123"],[2147483648]])assert.deepEqual(await drainOwnerPush(db,provider,{allowedOwnerIds:scope}),{processed:0});
 assert.equal(queries,0);await assert.rejects(()=>drainOwnerPush(db,provider,{allowedOwnerIds:[123]}),/eligibility mismatch/);assert.equal(sends,0);
});
test("dispatch filters cancel/claim/revalidate by the same explicit owner and sends generic payload only",async()=>{
 const scope=[123];let claim=0;let sends=0;
 const row={lead_id:9,owner_id:123,subscription_id:7,attempts:1};
 const db={query:async(sql,args)=>{
  if(sql.includes("NOT(d.owner_id=ANY")){assert.deepEqual(args,[scope]);return {rows:[]};}
  if(sql.includes("attempts >= 4"))return {rows:[]};
  if(sql.includes("SKIP LOCKED")){assert.match(sql,/d\.owner_id=ANY\(\$2::int\[\]\)/);assert.deepEqual(args[1],scope);return {rows:claim++===0?[row]:[]};}
  if(sql.includes("s.endpoint,s.p256dh,s.auth")){assert.match(sql,/d\.owner_id=ANY\(\$5::int\[\]\)/);assert.match(sql,/d\.lease_until>now\(\)/);assert.deepEqual(args[4],scope);return {rows:[{endpoint:"https://fcm.googleapis.com/fixture",p256dh:pub,auth}]};}
  assert(sql.includes("SET state=$5"));assert.match(sql,/lease_until>now\(\)/);assert.equal(args[1],123);assert.equal(args[4],"sent");return {rows:[]};
 }};
 const provider=async(sub,payload)=>{assert.equal(sub.endpoint,"https://fcm.googleapis.com/fixture");assert.equal(payload,GENERIC_PUSH_PAYLOAD);sends++};
 assert.deepEqual(await drainOwnerPush(db,provider,{allowedOwnerIds:scope}),{processed:1});assert.equal(sends,1);
});

test("explicit canonical origin required; request-derived fallback is forbidden",()=>{
 for(const bad of [undefined,"","http://example.invalid","https://user:pw@example.invalid","https://example.invalid/private","https://example.invalid/?q=x","https://example.invalid/#fragment"])assert.equal(ownerPushOrigin(bad),null);
 assert.equal(ownerPushOrigin("https://example.invalid/"),"https://example.invalid");
 assert.equal(ownerPushOrigin("http://127.0.0.1:3175"),"http://127.0.0.1:3175");
});