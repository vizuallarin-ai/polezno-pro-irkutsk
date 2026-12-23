/**
 * Compare the normal public entry point of an exact local release with a known-good
 * local runtime using the same QA database. GET/HEAD only. No draft mode, credentials,
 * external hosts, CMS writes or submissions. Checks all URLs in the runtime sitemap.
 */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {writeFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const opts=Object.fromEntries(process.argv.slice(2).map(v=>{const i=v.indexOf("=");return [v.slice(2,i),v.slice(i+1)];}));
function local(raw){const u=new URL(raw);assert(u.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(u.hostname)&&u.pathname==="/"&&!u.username&&!u.password&&!u.search&&!u.hash,"Loopback HTTP origin only");return u.origin;}
const source=local(opts.reference||"http://127.0.0.1:3153"),target=local(opts.base||"http://127.0.0.1:3156");assert.notEqual(source,target);
const get=async url=>{const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(60000)});assert(r.ok,`HTTP ${r.status} for local request`);return r;};
const identity=await (await get(target+"/api/health")).json();assert.equal(identity.app,"up");assert.equal(identity.database,"up");assert.match(identity.commitSha,/^[0-9a-f]{40}$/);if(opts.sha)assert.equal(identity.commitSha,opts.sha);
const xml=await (await get(source+"/sitemap.xml")).text();const paths=[...new Set(["/","/about","/explore","/map","/passport","/about/guides","/events","/ar-postcards","/souvenirs",...Array.from(xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g),m=>new URL(m[1].trim()).pathname)])];
assert(paths.length>9,"Runtime reference has no published inventory");
const {chromium}=require(process.env.QA_PLAYWRIGHT_PATH||"playwright");const browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM_PATH||undefined,headless:true});
const rows=[],errors=[];const gates=["/explore/photos/qa-unknown-publication-12345","/events/qa-unknown-publication-12345","/souvenirs/qa-unknown-publication-12345","/ar-postcards/qa-unknown-publication-12345","/souvenirs/makers/qa-unknown-publication-12345"];
async function read(origin,path){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});try{
  await page.route("**/*",route=>{const r=route.request(),u=new URL(r.url());return u.origin===origin&&["GET","HEAD"].includes(r.method())?route.continue():route.abort();});
  const response=await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:60000});
  if(response.status()!==200)return {code:response.status()};
  await page.locator("main h1").first().waitFor({timeout:30000});
  return {code:response.status(),...await page.evaluate(()=>{const m=document.querySelector("main");const links=[...new Set([...m.querySelectorAll("a[href]")].map(a=>new URL(a.href)).filter(u=>u.origin===location.origin).map(u=>u.pathname))].sort();
  return {title:m.querySelector("h1").innerText.replace(/\s+/gu," ").trim(),links,stories:m.querySelectorAll('[aria-labelledby="home-stories"] article').length,images:m.querySelectorAll("img").length};})};
 }finally{await page.close();}
}
const checkpoint=(complete=false)=>{if(opts.out)writeFileSync(opts.out,JSON.stringify({commit:identity.commitSha,reference:source,target,expected:paths.length,complete,rows,errors},null,2));};
try{for(const path of paths){
 try{const before=await read(source,path),after=await read(target,path);assert.equal(before.code,200);assert.equal(after.code,200);const missing=before.links.filter(l=>!after.links.includes(l));const pass=before.title===after.title&&!missing.length&&after.stories>=before.stories&&after.images>=before.images;rows.push({path,pass,missing,referenceImages:before.images,releaseImages:after.images});if(!pass)errors.push({path,reason:"Reference content missing"});}
 catch(e){errors.push({path,reason:String(e).slice(0,200)});}
  checkpoint();
 }
 for(const path of gates){const response=await fetch(target+path,{redirect:"error",signal:AbortSignal.timeout(60000)});if(response.status!==404){errors.push({path,reason:"Unpublished fixture did not return HTTP 404",status:response.status});}rows.push({path,expected404:true,status:response.status});}
}finally{await browser.close();}
const result={commit:identity.commitSha,reference:source,target,expected:paths.length,rows,errors};
checkpoint(true);
console.log(JSON.stringify({commit:result.commit,paths:paths.length,unknown:gates.length,errors}));if(errors.length)process.exitCode=1;
