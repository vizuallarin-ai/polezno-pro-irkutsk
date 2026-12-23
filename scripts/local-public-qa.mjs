/**
 * Read-only production-build acceptance on a loopback QA instance.
 * npm run qa:public:local -- --base=http://127.0.0.1:3155 --mode=perf|axe
 * Fresh browser context per observation. HTTP browser cache is disabled by routing;
 * warm each server page/image cache before measurement. Never sends a lead.
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.QA_PLAYWRIGHT_PATH || "playwright");
const opts = Object.fromEntries(process.argv.slice(2).map(x => { const i=x.indexOf("="); return [x.slice(2,i),x.slice(i+1)]; }));
const base = new URL(opts.base || "http://127.0.0.1:3155");
assert.ok(base.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(base.hostname) && !base.username && !base.password && base.pathname==="/" && !base.search && !base.hash, "Local HTTP origin required");
const mode=opts.mode || "perf", out=opts.out; assert.ok(["perf","axe"].includes(mode));
const health=await fetch(new URL("/api/health",base),{redirect:"error"}); assert.ok(health.ok);
const identity=await health.json(); assert.equal(identity.app,"up"); assert.equal(identity.database,"up");
assert.ok(/^[0-9a-f]{40}$/i.test(identity.commitSha),"Exact build identity required");
if(opts.sha) assert.equal(identity.commitSha,opts.sha);
const core=["/","/map","/explore/mauritanskii-zamok-irkutsk-muzei"];
const routes=mode==="perf"?core:[...core,"/business","/contact","/explore","/passport","/excursions/irkutskaya-neklassika-chast-1"];
const report={mode,commit:identity.commitSha,method:"warm server, fresh browser context, DPR 1, same-origin GET/HEAD only",measurements:[]};
const save=()=>{if(out)writeFileSync(out,JSON.stringify(report,null,2));};
const browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM_PATH||undefined,headless:true});
report.browser=browser.version();
try {
 for(const w of [390,1440]) for(const path of routes) for(const n of (mode==="perf"?[-1,0,1,2]:[0])) {
  const page=await browser.newPage({viewport:{width:w,height:w===390?844:900},isMobile:w===390,hasTouch:w===390,deviceScaleFactor:1,serviceWorkers:"block"});
  try {
   await page.route("**/*",route=>{const r=route.request(); return new URL(r.url()).origin===base.origin&&["GET","HEAD"].includes(r.method())?route.continue():route.abort();});
   await page.addInitScript(()=>{window.__qa={lcp:0,elem:null,cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries()){window.__qa.lcp=Math.round(e.startTime);window.__qa.elem=e.element?.tagName??null;}}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__qa.cls+=e.value;}).observe({type:"layout-shift",buffered:true});});
   assert.equal((await page.goto(new URL(path,base).href,{waitUntil:"load",timeout:60000})).status(),200);
   await page.locator("main h1").waitFor(); await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(1000);
   if(mode==="perf"){
    const v=await page.evaluate(()=>{const nav=performance.getEntriesByType("navigation")[0];const r=performance.getEntriesByType("resource");const scripts=r.filter(x=>new URL(x.name).pathname.endsWith(".js"));return{...window.__qa,ttfb:Math.round(nav.responseStart-nav.requestStart),jsBytes:scripts.reduce((a,x)=>a+x.transferSize,0),jsDecodedBytes:scripts.reduce((a,x)=>a+x.decodedBodySize,0),jsCount:scripts.length,headline:!!document.querySelector("main h1"),loadedImages:[...document.querySelectorAll("main img")].filter(x=>x.complete&&x.naturalWidth>0).length};});
    assert.ok(v.lcp>0 && v.headline && v.loadedImages>0,"Reject shell/fallback/failed-media samples");
    if(n>=0) report.measurements.push({w,path,n,...v});
   }else{
    await page.addScriptTag({path:process.env.QA_AXE_PATH || require.resolve("axe-core/axe.min.js")});
    const result=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","best-practice"]}});return{version:r.testEngine.version,passes:r.passes.length,incomplete:r.incomplete.length,violations:r.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,nodes:v.nodes.map(n=>n.target)}))};});
    report.measurements.push({w,path,...result});
   }
   save();
  }finally{await page.close();}
 }
}finally{await browser.close();save();}
if(mode==="perf"){
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 report.medians=[...new Set(report.measurements.map(x=>x.w+" "+x.path))].map(k=>{const rows=report.measurements.filter(x=>x.w+" "+x.path===k);return {w:rows[0].w,path:rows[0].path,...Object.fromEntries(["lcp","cls","ttfb","jsBytes","jsDecodedBytes","jsCount"].map(v=>[v,median(rows.map(r=>r[v]))]))}});
}else{report.serious=report.measurements.reduce((n,r)=>n+r.violations.filter(v=>["serious","critical"].includes(v.impact)).reduce((n,x)=>n+x.count,0),0);}
save(); console.log(JSON.stringify({commit:report.commit,samples:report.measurements.length,medians:report.medians,serious:report.serious}));
if(mode==="axe" && report.serious>0)process.exitCode=2;
