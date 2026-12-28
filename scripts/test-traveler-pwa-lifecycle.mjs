/** Browser lifecycle contract on an ephemeral loopback static harness.
 * Not a Next build, not a real device installation. No external requests. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";

const root=new URL("../",import.meta.url);
const sw=readFileSync(new URL("public/my/sw.js",root),"utf8");
const offline=readFileSync(new URL("public/my/offline.html",root),"utf8");
const ownerSw=readFileSync(new URL("public/owner-control/sw.js",root),"utf8");
let version=1,failNetwork=false,liveRequests=0;
const server=createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  res.setHeader("Cache-Control","no-store");
  if(url.pathname==="/my/sw.js"){
    res.setHeader("Content-Type","application/javascript");res.setHeader("Service-Worker-Allowed","/my");
    return res.end(version===1?sw:sw.replace('CACHE_PREFIX + "v1"','CACHE_PREFIX + "v2"'));
  }
  if(url.pathname==="/owner-control/sw.js"){res.setHeader("Content-Type","application/javascript");return res.end(ownerSw);}
  if(url.pathname==="/my/offline.html"){res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(offline);}
  if(url.pathname==="/my"){
    liveRequests++;
    if(failNetwork){res.destroy();return;}
  }
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.end("<!doctype html><main>"+(url.pathname==="/my"?"LIVE_TRAVELER":url.pathname)+"</main>");
});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({serviceWorkers:"allow"});
 await context.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const guest=await context.newPage();await guest.goto(origin+"/my");
 await guest.evaluate(async()=>{
  localStorage.setItem("irkportal:guest-saved:v1","synthetic-browser-fixture");
  await caches.open("owner-sentinel");await caches.open("unrelated-sentinel");
  await navigator.serviceWorker.register("/my/sw.js",{scope:"/my",updateViaCache:"none"});
 });
 await guest.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/my/sw.js"));
 const scope=await guest.evaluate(async()=> (await navigator.serviceWorker.getRegistration("/my")).scope);assert.equal(scope,origin+"/my");
 const items=await guest.evaluate(async()=> (await (await caches.open("irkportal:traveler-shell:v1")).keys()).map(r=>new URL(r.url).pathname));assert.deepEqual(items,["/my/offline.html"]);
 const owner=await context.newPage();await owner.goto(origin+"/owner-control/inbox");
 await owner.evaluate(async()=>{await navigator.serviceWorker.register("/owner-control/sw.js",{scope:"/owner-control/"});});
 await owner.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/owner-control/sw.js"));
 const unrelated=await context.newPage();await unrelated.goto(origin+"/");assert.equal(await unrelated.evaluate(()=>navigator.serviceWorker.controller),null);
 const before=liveRequests;await guest.reload();assert((await guest.locator("main").innerText()).includes("LIVE_TRAVELER"));assert(liveRequests>before);
 failNetwork=true;await guest.reload();await guest.getByRole("heading",{name:"Нет связи"}).waitFor();assert(await guest.getByRole("link",{name:"Попробовать снова"}).isVisible());
 assert.equal(await guest.evaluate(()=>localStorage.getItem("irkportal:guest-saved:v1")),"synthetic-browser-fixture");
 failNetwork=false;await guest.getByRole("link",{name:"Попробовать снова"}).click();await guest.getByText("LIVE_TRAVELER").waitFor();
 const second=await context.newPage();await second.goto(origin+"/my");await second.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/my/sw.js"));
 version=2;await guest.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration("/my")).update();});
 await guest.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration("/my")).waiting);
 const beforeUpdate=await guest.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration("/my");return {active:reg.active.state,waiting:reg.waiting.state,caches:await caches.keys()}});
 assert.equal(beforeUpdate.active,"activated");assert.equal(beforeUpdate.waiting,"installed");assert(beforeUpdate.caches.includes("irkportal:traveler-shell:v1")&&beforeUpdate.caches.includes("irkportal:traveler-shell:v2"));
 // Message from another same-origin, non-traveler window must not activate.
 await unrelated.evaluate(async()=>{(await navigator.serviceWorker.getRegistration("/my")).waiting.postMessage({kind:"traveler-activate-update"});});await unrelated.waitForTimeout(250);
 assert(await guest.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration("/my")).waiting));
 await guest.evaluate(async()=>{(await navigator.serviceWorker.getRegistration("/my")).waiting.postMessage({kind:"traveler-activate-update"});});
 await guest.waitForFunction(async()=>{const reg=await navigator.serviceWorker.getRegistration("/my");return reg.active?.state==="activated"&&!reg.waiting&&!(await caches.keys()).includes("irkportal:traveler-shell:v1");});
 const final=await guest.evaluate(async()=>({cacheNames:await caches.keys(),saved:localStorage.getItem("irkportal:guest-saved:v1"),controller:navigator.serviceWorker.controller?.scriptURL}));
 assert(final.cacheNames.includes("irkportal:traveler-shell:v2"));assert(final.cacheNames.includes("owner-sentinel"));assert(final.cacheNames.includes("unrelated-sentinel"));assert.equal(final.saved,"synthetic-browser-fixture");assert.equal(final.controller,origin+"/my/sw.js");
 assert.equal(await owner.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),origin+"/owner-control/sw.js");
 assert.equal(await second.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),origin+"/my/sw.js");
 console.log(JSON.stringify({status:"PASS",staticLoopbackHarness:true,actualBrowserWorker:true,exactScope:true,onlyOfflineCache:true,networkFirst:true,offlineRetry:true,waitingUpdate:true,wrongWindowDenied:true,oldTravelerCacheDeleted:true,ownerPreserved:true,guestStoragePreserved:true,notPhysicalInstall:true}));
 await context.close();
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
