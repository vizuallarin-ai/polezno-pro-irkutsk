import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync,existsSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("public/my/sw.js"),origin="https://example.invalid";
function harness({scope=origin+"/my",storage="ready"}={}) {
  const handlers=new Map(),names=new Set(["irkportal:traveler-shell:v1","irkportal:traveler-shell:v0","irkportal:owner-shell:v1","owner-inbox","irkportal:traveler-other:v1","unrelated"]);
  const calls={skip:0,unregister:0,delete:[]};
  const self={location:{origin},registration:{scope,async unregister(){calls.unregister++;return true;}},async skipWaiting(){calls.skip++;},addEventListener(name,fn){handlers.set(name,fn);}};
  const caches={async keys(){if(storage==="denied")throw Error("denied");return [...names]},async delete(name){calls.delete.push(name);if(storage==="delete-denied")throw Error("delete denied");return names.delete(name);}};
  vm.runInNewContext(source,{self,URL,caches,Promise,Error});
  function dispatch(name){let work;handlers.get(name)({waitUntil(p){work=p}});return work;}
  return {calls,handlers,names,dispatch};
}
test("exact scope retirement skips waiting and unregisters only self after removing traveler shell caches",async()=>{
  const h=harness();await h.dispatch("install");assert.equal(h.calls.skip,1);assert.equal(h.calls.unregister,0);
  await h.dispatch("activate");assert.equal(h.calls.unregister,1);assert.deepEqual(h.calls.delete,["irkportal:traveler-shell:v1","irkportal:traveler-shell:v0"]);
  assert.deepEqual([...h.names],["irkportal:owner-shell:v1","owner-inbox","irkportal:traveler-other:v1","unrelated"]);
  assert.deepEqual([...h.handlers.keys()],["install","activate"]);
});
test("wrong scope cannot delete or unregister even if install/activate is attempted",async()=>{
  for(const scope of [origin+"/",origin+"/my/",origin+"/my-other",origin+"/owner-control", "https://other.invalid/my"]){
    const h=harness({scope});await assert.rejects(h.dispatch("install"),/scope/);await assert.rejects(h.dispatch("activate"),/scope/);
    assert.deepEqual(h.calls,{skip:0,unregister:0,delete:[]});assert.equal(h.names.size,6);
  }
});
test("storage failure still retires only this worker, no destructive fallback",async()=>{
  for(const storage of ["denied","delete-denied"]){const h=harness({storage});await h.dispatch("install");await h.dispatch("activate");assert.equal(h.calls.unregister,1);assert.equal(h.names.size,6);assert(h.calls.delete.every(x=>x.startsWith("irkportal:traveler-shell:")));}
});
test("compatibility stage ships only the exact script endpoint and no page registration or manifest",()=>{
  const config=read("next.config.ts"),page=read("app/(traveler)/my/page.tsx"),layout=read("app/(traveler)/layout.tsx");
  assert.match(config,/source: "\/my\/sw.js", headers: \[\s*\{ key: "Service-Worker-Allowed", value: "\/my"/);
  assert.match(config,/value: "no-cache, no-store, must-revalidate"/);assert.match(config,/application\/javascript; charset=utf-8/);
  assert.match(config,/source: "\/owner-control\/:path\*", headers: \[\{ key: "Cache-Control", value: "private, no-store, max-age=0"/);
  assert.doesNotMatch(page+layout,/TravelerInstall|serviceWorker\.register|manifest:/);
  assert(!existsSync(new URL("../public/my/manifest.webmanifest",import.meta.url)));
  assert(!existsSync(new URL("../public/my/offline.html",import.meta.url)));
  assert.doesNotMatch(source,/\bfetch\(|\.navigate\(|clients\.claim\(|localStorage\.|sessionStorage\.|getRegistrations\(|addEventListener\(["'](?:fetch|message|push|notificationclick|sync)["']/);
});
