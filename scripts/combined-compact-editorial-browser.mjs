/** One read-only exact local browser acceptance gate for compact nav + text-led cards. */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
const base=new URL(process.env.COMBINED_UI_BASE||"http://127.0.0.1:3240/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^32\d\d$/.test(base.port)&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const sha=process.env.COMBINED_UI_SHA;
assert.match(sha||"",/^[a-f0-9]{40}$/);
const out=process.env.COMBINED_UI_OUT;assert(out&&path.isAbsolute(out)&&out.includes("Artifacts"));
const health=await fetch(new URL("api/health",base),{redirect:"error"});assert(health.ok);
const id=await health.json();assert.equal(id.commitSha,sha);assert.equal(id.identityComplete,true);assert.equal(id.worktreeDirty,false);assert.equal(id.database,"up");
const here=path.dirname(fileURLToPath(import.meta.url));
const browserEnv={...process.env};
if(process.platform==="win32"){
 browserEnv.COMBINED_PLAYWRIGHT_MODULE??="C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright";
 browserEnv.COMBINED_BROWSER_EXECUTABLE??="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
}
const cases=[
 ["navigation","compact-nav-browser-e2e.mjs",{NAV_BASE_URL:base.href,NAV_EXPECTED_SHA:sha,NAV_SCREENSHOTS:path.join(out,"navigation")}],
 ["editorial-cards","test-home-rhythm-browser.cjs",{HOME_RHYTHM_BASE:base.href,HOME_RHYTHM_SHA:sha,HOME_RHYTHM_OUT:path.join(out,"editorial-cards")}],
];
for(const [name,script,env] of cases){
 await mkdir(path.join(out,name),{recursive:true});
 const result=spawnSync(process.execPath,[path.join(here,script)],{env:{...browserEnv,...env},stdio:"inherit"});
 assert.equal(result.status,0,name+" browser acceptance failed");
}
console.log(JSON.stringify({status:"COMBINED_UI_BROWSER_PASS",exactSha:sha,base:base.origin,suites:cases.map(c=>c[0])}));