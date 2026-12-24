/** Real local DEV11 GET/browser proof, never production. */
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {mkdir} from "node:fs/promises";
import path from "node:path";
const base=new URL(process.env.DEV11_BASE_URL||"http://127.0.0.1:3193");
const sha=process.env.DEV11_EXPECTED_SHA;assert.match(sha||"",/^[a-f0-9]{40}$/);assert.equal(process.env.DEV11_ALLOW_SYNTHETIC_WRITE,sha);
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&Number(base.port)>=3193&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const health=await fetch(base.origin+"/api/health").then(r=>r.json());assert.equal(health.commitSha,sha);assert.equal(health.database,"up");assert.equal(health.identityComplete,true);assert.equal(health.worktreeDirty,false);
const ids=JSON.parse(readFileSync(process.env.DEV11_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true});
const rows=[];
try{
 async function context(role,width=1440){
  const c=await b.newContext({viewport:{width,height:1000},reducedMotion:"reduce"});await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role!=="ANON"){const email=process.env["DEV11_"+role+"_EMAIL"],password=process.env["DEV11_"+role+"_PASSWORD"];assert(email&&email.endsWith(".invalid")&&password);
   const r=await c.request.post(base.origin+"/api/users/login",{data:{email,password}});assert.equal(r.status(),200);}
  return c;
 }
 const anon=await context("ANON");
 assert.equal((await anon.request.get(base.origin+"/api/admin/media-rights")).status(),401);
 const ap=await anon.newPage();await ap.goto(base.origin+"/admin/media-rights");await ap.waitForURL(/\/admin\/login/);assert.equal(await ap.locator("[data-dev11-report]").count(),0);await anon.close();
 const coordinator=await context("COORDINATOR");
 assert.equal((await coordinator.request.get(base.origin+"/api/admin/media-rights")).status(),403);
 const cp=await coordinator.newPage();await cp.goto(base.origin+"/admin/media-rights");await cp.getByRole("heading",{name:"Доступ ограничен"}).waitFor();assert.equal(await cp.locator("[data-dev11-report]").count(),0);await coordinator.close();
 for(const [role,width] of [["OWNER",1440],["EDITOR",390],["DEVELOPER",320]]){
  const c=await context(role,width);
  const api=await c.request.get(base.origin+"/api/admin/media-rights");assert.equal(api.status(),200);
  assert.match(api.headers()["cache-control"],/private.*no-store/i);assert.match(api.headers()["x-robots-tag"],/noindex/i);
  const report=(await api.json()).report;assert.equal(report.state,"complete",JSON.stringify(report.scope));
  const row=id=>report.rows.find(r=>r.mediaId===id);
  assert.equal(row(ids.ready)?.status,"ready");
  assert.equal(row(ids.unknown)?.status,"unconfirmed");
  assert.equal(row(ids.cross)?.status,"review");assert(row(ids.cross).reasons.includes("cross-use-unverified"));
  assert.equal(row(ids.mediaOnly)?.status,"unconfirmed");
  assert.equal(row(ids.privateFile)?.status,"unconfirmed");assert.equal(row(ids.privateFile).visibility,"private");
  assert.equal(row(ids.conflict)?.status,"review");assert(row(ids.conflict).reasons.includes("evidence-disagrees"));
  assert.equal(!!row(ids.globalFile),role!=="EDITOR");
  assert(row(ids.cross).uses.some(u=>u.source==="articles"&&u.publication==="published"),JSON.stringify(row(ids.cross)));
  assert(row(ids.mediaOnly).uses.some(u=>u.source==="articles"&&u.publication==="draft"),JSON.stringify(row(ids.mediaOnly)));
  assert(row(ids.cross).uses.some(u=>u.source==="places"&&u.occurrences===2));
  assert.equal(report.summary.linkedMedia,role==="EDITOR"?6:7);
  const serialized=JSON.stringify(report);
  for(const secret of ["DEV11-PRIVATE-SOURCE-PATH","DEV11-PRIVATE-SOURCE-URL","DEV11-PRIVATE-FILENAME","DEV11-PRIVATE-SUBMITTER"])assert(!serialized.includes(secret));
  for(const bad of ["page=0","status=private"])assert.equal((await c.request.get(base.origin+"/api/admin/media-rights?"+bad)).status(),400);
  const page=await c.newPage();await page.goto(base.origin+"/admin");
  const editorial=page.locator("details").filter({has:page.locator('a[href="/admin/media-rights"]')});
  if(await editorial.count())await editorial.locator("summary").click();
  await page.getByRole("link",{name:"Права на медиа · отчёт"}).click();
  await page.locator('[data-dev11-report="complete"]').waitFor();assert.equal(await page.getByRole("heading",{name:"Права на медиа",exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  const readyCard=page.locator('[data-rights-row="media:'+ids.ready+'"]');assert.equal(await readyCard.getAttribute("data-rights-state"),"ready");
  assert.equal(await readyCard.locator('a[href="/admin/collections/media/'+ids.ready+'"]').count(),1);
  const card=page.locator('[data-rights-row="media:'+ids.cross+'"]');
  assert.match(await card.innerText(),/не подтверждают права на другие способы использования/);
  const details=card.locator("details").last();await details.locator("summary").focus();await page.keyboard.press("Enter");assert.equal(await details.getAttribute("open"),"");
  assert.match(await details.innerText(),/повторов: 2/);
  assert(!(await page.content()).includes("DEV11-PRIVATE-SUBMITTER"));
  if(process.env.DEV11_SCREENSHOTS){await mkdir(process.env.DEV11_SCREENSHOTS,{recursive:true});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(process.env.DEV11_SCREENSHOTS,"rights-"+width+".png")});await card.screenshot({path:path.join(process.env.DEV11_SCREENSHOTS,"rights-cross-"+width+".png")});}
  await page.getByRole("navigation",{name:"Статус проверки"}).getByRole("link",{name:"Нужно проверить",exact:true}).click();
  await page.waitForURL(/status=review/);await page.locator('[data-dev11-report="complete"]').waitFor();
  assert((await page.locator("[data-rights-row]").count())>=2);
  assert.equal(await page.locator('[data-rights-row]:not([data-rights-state="review"])').count(),0);
  rows.push({role,width,linkedMedia:report.summary.linkedMedia,scopeComplete:true,rightsStates:true,duplicate:true,globalScope:true});
  await c.close();
 }
 console.log(JSON.stringify({sha,anonymousDenied:true,coordinatorDenied:true,rawPrivateExcluded:true,rows}));
}finally{await b.close();}
