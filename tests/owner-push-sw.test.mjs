import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../public/owner-control/sw.js",import.meta.url),"utf8");
function worker({ok=true,unread=3}={}){
 const listeners=new Map(),notices=[],badges=[],urls=[],requests=[];
 const self={location:{origin:"https://site.example.invalid"},addEventListener:(name,fn)=>listeners.set(name,fn),
 registration:{showNotification:async(...a)=>notices.push(a)},clients:{matchAll:async()=>[],openWindow:async url=>urls.push(url),claim:async()=>{}},skipWaiting(){}};
 const context={self,URL,fetch:async(url,options)=>{requests.push([url,options]);return {ok,json:async()=>({unread})};},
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
 assert.equal(w.requests[0][0],"/api/admin/owner-inbox?countOnly=1");assert.equal(w.requests[0][1].cache,"no-store");
 assert.equal(w.requests[0][1].credentials,"same-origin");
 assert.deepEqual(w.badges,[3]);assert.equal(w.listeners.has("fetch"),false);
});
test("unauthorized or zero count clears badge; click ignores arbitrary target",async()=>{
 const w=worker({ok:false});await w.dispatch("push");assert.deepEqual(w.badges,["clear"]);
 await w.dispatch("notificationclick",{notification:{data:{path:"https://evil.example.invalid"},close(){}}});
 assert.deepEqual(w.urls,["https://site.example.invalid/owner-control/inbox"]);
 const zero=worker({unread:0});await zero.dispatch("push");assert.deepEqual(zero.badges,["clear"]);
});
