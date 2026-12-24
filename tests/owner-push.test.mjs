import test from "node:test";
import assert from "node:assert/strict";
import {normalizePushEndpoint, validatePushSubscription, ownerPushConfig} from "../lib/owner-push-config.mjs";
import {classifyDeliveryError, deliveryTopic, GENERIC_PUSH_PAYLOAD} from "../lib/owner-push-delivery.mjs";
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
 assert(ownerPushConfig({OWNER_PUSH_ENABLED:"true",OWNER_PUSH_VAPID_PUBLIC_KEY:pub,OWNER_PUSH_VAPID_PRIVATE_KEY:Buffer.alloc(32,7).toString("base64url"),OWNER_PUSH_VAPID_SUBJECT:"mailto:synthetic@example.invalid"}));
 assert.equal(GENERIC_PUSH_PAYLOAD,'{"kind":"lead-inbox"}');
});
test("retry classification and stable coalescing topics",()=>{
 assert.equal(classifyDeliveryError({statusCode:410}),"gone");assert.equal(classifyDeliveryError({statusCode:429}),"temporary");assert.equal(classifyDeliveryError({statusCode:503}),"temporary");assert.equal(classifyDeliveryError({}),"temporary");assert.equal(classifyDeliveryError({statusCode:400}),"permanent");
 assert.match(deliveryTopic({lead_id:1,subscription_id:2}),/^[A-Za-z0-9_-]{32}$/);
 assert.equal(deliveryTopic({lead_id:1,subscription_id:2}),deliveryTopic({lead_id:1,subscription_id:2}));
 assert.notEqual(deliveryTopic({lead_id:1,subscription_id:2}),deliveryTopic({lead_id:2,subscription_id:2}));
});
