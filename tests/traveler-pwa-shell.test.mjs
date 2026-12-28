import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source=readFileSync(new URL("../public/my/sw.js",import.meta.url),"utf8");
const origin="https://example.invalid",path="/my/offline.html";
const version="irkportal:traveler-shell:v1",oldVersion="irkportal:traveler-shell:v0";
const fakeResponse=(overrides={})=>({ok:true,redirected:false,url:origin+path,headers:new Headers({"content-type":"text/html"}),...overrides});
function harness(){
 const listeners=new Map(),stores=new Map([[oldVersion,new Map([["old",{}]])],["owner-inbox",new Map([["do-not-touch",{}]])],["unrelated",new Map()]]);
 const logs={fetch:[],put:[],delete:[],skip:0,claim:0};
 let network=async()=>fakeResponse(),storageAvailable=true;
 const caches={
  async open(name){if(!storageAvailable)throw Error("storage");if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return {async match(key){return store.get(key)},async put(key,response){logs.put.push([name,key]);store.set(key,response)}};},
  async keys(){return [...stores.keys()]},
  async delete(name){logs.delete.push(name);return stores.delete(name)}
 };
 const self={location:{origin},addEventListener:(name,fn)=>listeners.set(name,fn),skipWaiting:async()=>{logs.skip++},clients:{claim:async()=>{logs.claim++}}};
 vm.runInNewContext(source,{self,URL,Response,caches,fetch:(...args)=>{logs.fetch.push(args);return network(...args)}});
 function dispatch(name,props={}){
  let promise=null;const e={...props,waitUntil(p){promise=p},respondWith(p){promise=p}};listeners.get(name)(e);return promise;
 }
 return {dispatch,stores,logs,setNetwork(fn){network=fn},disableStorage(){storageAvailable=false}};
}
function request(url="/my",overrides={}){
 return {url:new URL(url,origin).href,method:"GET",mode:"navigate",destination:"document",headers:new Headers(),...overrides};
}
test("manifest has stable traveler-only identity, canonical start, real PNGs and Apple icon",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../public/my/manifest.webmanifest",import.meta.url),"utf8"));
 assert.equal(manifest.id,"/my");assert.equal(manifest.scope,"/my");assert.equal(manifest.start_url,"/my");assert.equal(manifest.display,"standalone");
 const assets=[...manifest.icons,{src:"/my/apple-icon.png",sizes:"180x180",type:"image/png"}];
 assert.deepEqual(manifest.icons.map(i=>[i.sizes,i.purpose]),[["192x192","any"],["512x512","any"],["512x512","maskable"]]);
 for(const {src,sizes,type} of assets){assert(src.startsWith("/my/"));assert.equal(type,"image/png");const b=readFileSync(new URL("../public"+src,import.meta.url));assert.equal(b.subarray(1,4).toString(),"PNG");const [w,h]=sizes.split("x").map(Number);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);}
 assert.deepEqual(readFileSync(new URL("../public/my/apple-icon.png",import.meta.url)),readFileSync(new URL("../app/apple-icon.png",import.meta.url)));
});
test("only neutral offline static asset is installed; update waits and previous cache survives failure",async()=>{
 const h=harness();h.setNetwork(async()=>fakeResponse({ok:false}));await assert.rejects(h.dispatch("install"));assert(h.stores.has(oldVersion));assert.equal(h.logs.put.length,0);assert.equal(h.logs.skip,0);
 h.setNetwork(async()=>fakeResponse());await h.dispatch("install");assert.deepEqual(h.logs.put,[[version,path]]);const [u,opts]=h.logs.fetch.at(-1);assert.equal(u,path);assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");assert.equal(opts.cache,"reload");assert.equal(h.logs.skip,0);
 assert(h.stores.has(oldVersion));await h.dispatch("activate");assert.deepEqual(h.logs.delete,[oldVersion]);assert(h.stores.has("owner-inbox"));assert(h.stores.has("unrelated"));assert(h.stores.has(version));assert.equal(h.logs.claim,1);
});
test("only exact canonical GET document navigation is intercepted, no API/RSC/media/cache bleed",()=>{
 const h=harness();const negatives=[
  request("/"),request("/my/"),request("/my-other"),request("/my?tab=saved"),request("/my/offline.html"),request("/my/updates/"),request("/my/updates-other"),request("/my/updates?token=private"),request("/my/updates?type=routes&type=events"),request("/my/updates?cursor=../../x"),request("/my/updates?topic=other"),request("/my/updates?view=wrong"),request("/my/places/"),request("/my/routes/qa-route?secret=x"),request("/my/routes?page=0"),request("/my/places?page=1&page=2"),request("/my/places/qa/x"),request("/my/routes/qa%2Froute"),request("/my/articles/qa-story?token=private"),request("/my/photos?publishedDay=bad"),request("/my/photos?publishedDay=2026-12-27&author=x"),request("/my/press?unknown=1"),
  request("/my/manifest.webmanifest"),request("/owner-control/inbox"),request("/admin"),request("/api/public/traveler-catalog"),
  request("/api/public/leads",{method:"POST"}),request("/my",{method:"POST"}),request("/my",{destination:"script",mode:"cors"}),
  request("/my",{headers:new Headers({RSC:"1"})}),request("/my",{headers:new Headers({"Next-Router-Prefetch":"1"})}),
  request("/my",{headers:new Headers({"Next-Router-State-Tree":"x"})}),request("/my",{destination:"iframe"}),
  request("/media/a.webp"),request("https://tiles.example.invalid/a"),request("https://different.invalid/my"),
 ];
 for(const req of negatives)assert.equal(h.dispatch("fetch",{request:req}),null,req.url);
 assert.equal(h.logs.fetch.length,0);assert.equal(h.logs.put.length,0);
});
test("native archive supports only exact internal public filter navigation, never caches live HTML",async()=>{
 const h=harness();const live={status:200};h.setNetwork(async()=>live);
 for(const url of ["/my/updates","/my/updates?type=routes&topic=history","/my/updates?type=events&view=announced","/my/updates?cursor=YWJjZA","/my/places","/my/routes?page=2","/my/places/qa-place","/my/routes/qa-route","/my/places/"+encodeURIComponent("старый_адрес"),"/my/articles/qa-story","/my/events/qa-event","/my/photos/qa-photo","/my/photos?publishedDay=2026-12-27","/my/press"]){
  const req=request(url);assert.equal(await h.dispatch("fetch",{request:req}),live,url);
  assert.equal(h.logs.fetch.at(-1)[1].cache,"no-store");
 }
 assert.equal(h.logs.put.length,0);
 const offline=fakeResponse();h.setNetwork(async()=>offline);await h.dispatch("install");
 h.setNetwork(async()=>{throw Error("network")});assert.equal(await h.dispatch("fetch",{request:request("/my/updates?type=routes")}),offline);
});
test("network-first live response is never cached and server errors are not mistaken for offline",async()=>{
 const h=harness();const live={status:200,privateHtml:true};h.setNetwork(async()=>live);const req=request();assert.equal(await h.dispatch("fetch",{request:req}),live);assert.equal(h.logs.fetch[0][0],req);assert.equal(h.logs.fetch[0][1].cache,"no-store");assert.equal(h.logs.put.length,0);
 const serverError={status:503};h.setNetwork(async()=>serverError);assert.equal(await h.dispatch("fetch",{request:req}),serverError);assert.equal(h.logs.put.length,0);
});
test("network failure serves only offline asset, with neutral fallback if cache lost/unavailable",async()=>{
 const h=harness();const offline=fakeResponse();h.setNetwork(async()=>offline);await h.dispatch("install");h.setNetwork(async()=>{throw Error("network")});assert.equal(await h.dispatch("fetch",{request:request()}),offline);assert.deepEqual(h.logs.put,[[version,path]]);
 h.disableStorage();const r=await h.dispatch("fetch",{request:request()});assert.equal(r.status,503);assert.match(await r.text(),/Нет связи/u);
});
test("activation message is accepted only from exact same-origin traveler window",async()=>{
 const h=harness(),data={kind:"traveler-activate-update"};
 for(const source of [{type:"window",url:origin+"/admin"},{type:"window",url:origin+"/my-other"},{type:"window",url:origin+"/my?foo=1"},{type:"window",url:"https://external.invalid/my"},{type:"worker",url:origin+"/my"},null])assert.equal(h.dispatch("message",{source,data}),null);
 assert.equal(h.dispatch("message",{source:{type:"window",url:origin+"/my"},data:{kind:"owner-badge-clear"}}),null);
 assert.equal(h.logs.skip,0);await h.dispatch("message",{source:{type:"window",url:origin+"/my"},data});assert.equal(h.logs.skip,1);
});
test("offline document is self contained, does not imply offline route or request external resources",()=>{
 const html=readFileSync(new URL("../public/my/offline.html",import.meta.url),"utf8");
 assert.match(html,/Нет связи/u);assert.match(html,/href="\/my">Вернуться в Мой Иркутск/u);assert.match(html,/Маршруты и места сейчас недоступны/u);
 assert(!/<script\b|<img\b|<iframe\b|https?:\/\//iu.test(html));
});
