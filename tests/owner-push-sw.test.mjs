import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../public/owner-control/sw.js",import.meta.url),"utf8");
function worker({ok=true,unread=3,subscribed=true,active=true}={}){
 const listeners=new Map(),notices=[],badges=[],urls=[],requests=[];
 const self={location:{origin:"https://site.example.invalid"},addEventListener:(name,fn)=>listeners.set(name,fn),
 registration:{showNotification:async(...a)=>notices.push(a),pushManager:{getSubscription:async()=>subscribed?{endpoint:"https://fcm.googleapis.com/fake-worker"}:null}},clients:{matchAll:async()=>[],openWindow:async url=>urls.push(url),claim:async()=>{}},skipWaiting(){}};
 const context={self,URL,fetch:async(url,options)=>{requests.push([url,options]);return {ok,json:async()=>url==="/api/admin/owner-push"?{active}:{unread}};},
 navigator:{setAppBadge:async n=>badges.push(n),clearAppBadge:async()=>badges.push("clear")}};
 vm.runInNewContext(code,context);
 const dispatch=async(name,event={})=>{let done;listeners.get(name)({...event,waitUntil:p=>{done=p;}});await done;};
 return {dispatch,notices,badges,urls,requests,listeners};
}
test("push ignores untrusted payload, generic notification, fixed count-only authenticated fetch",async()=>{
 const w=worker();await w.dispatch("push",{data:{json(){return {name:"synthetic@example.invalid",url:"https://evil.example.invalid",count:999};}}});
 const [title,options]=w.notices[0];
 assert.match(title,/ИркПортал/);assert(!JSON.stringify(options).includes("synthetic@example.invalid"));
 assert.equal(options.data.path,"/owner-control/inbox");
 assert.equal(w.requests[0][0],"/api/admin/owner-push");assert.equal(w.requests[0][1].method,"POST");assert.deepEqual(JSON.parse(w.requests[0][1].body),{action:"status",endpoint:"https://fcm.googleapis.com/fake-worker"});assert.equal(w.requests[1][0],"/api/admin/owner-inbox?countOnly=1");assert.equal(w.requests[0][1].cache,"no-store");
 assert.equal(w.requests[0][1].credentials,"same-origin");
 assert.deepEqual(w.badges,[3]);assert.equal(w.listeners.has("fetch"),false);
});
test("unauthorized or zero count clears badge; click ignores arbitrary target",async()=>{
 const w=worker({ok:false});await w.dispatch("push");assert.deepEqual(w.badges,["clear"]);assert.equal(w.notices.length,0);
 await w.dispatch("notificationclick",{notification:{data:{path:"https://evil.example.invalid"},close(){}}});
 assert.deepEqual(w.urls,["https://site.example.invalid/owner-control/inbox"]);
 const zero=worker({unread:0});await zero.dispatch("push");assert.deepEqual(zero.badges,["clear"]);assert.equal(zero.notices.length,0);
});
test("private admin reconciliation rechecks current authenticated session; clear ignores client-supplied count",async()=>{
 const client={url:"https://site.example.invalid/admin"};
 const w=worker();await w.dispatch("message",{source:client,data:{kind:"owner-badge-reconcile",count:99}});assert.deepEqual(w.badges,[3]);
 await w.dispatch("message",{source:client,data:{kind:"owner-badge-clear"}});assert.deepEqual(w.badges,[3,"clear"]);
 const denied=worker({ok:false});await denied.dispatch("message",{source:{url:"https://site.example.invalid/admin/login"},data:{kind:"owner-badge-reconcile"}});assert.deepEqual(denied.badges,["clear"]);
 const different=worker({unread:7});await different.dispatch("message",{source:client,data:{kind:"owner-badge-reconcile"}});assert.deepEqual(different.badges,[7]);
 const publicPage=worker();await publicPage.dispatch("message",{source:{url:"https://site.example.invalid/explore"},data:{kind:"owner-badge-clear"}});assert.deepEqual(publicPage.badges,[]);
 const other=worker();await other.dispatch("message",{source:{url:"https://evil.example.invalid/admin"},data:{kind:"owner-badge-reconcile"}});assert.deepEqual(other.requests,[]);
});
test("in-flight generic push after local subscription revoke cannot restore badge",async()=>{
 const w=worker({subscribed:false});await w.dispatch("push");assert.equal(w.notices.length,0);assert.deepEqual(w.badges,["clear"]);assert.deepEqual(w.requests,[]);
});
test("revoked server endpoint or stale session cannot display a generic notification",async()=>{
 const revoked=worker({active:false});await revoked.dispatch("push");assert.equal(revoked.notices.length,0);assert.deepEqual(revoked.badges,["clear"]);assert.equal(revoked.requests.length,1);
 const denied=worker({ok:false});await denied.dispatch("push");assert.equal(denied.notices.length,0);assert.deepEqual(denied.badges,["clear"]);
});