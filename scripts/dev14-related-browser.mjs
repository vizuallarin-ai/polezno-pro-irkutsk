import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {chromium} from "playwright";

const base=new URL(process.env.DEV14_BASE_URL),sha=process.env.DEV14_EXPECTED_SHA;
assert.equal(base.origin,"http://127.0.0.1:3207");assert.equal((await fetch(base.origin+"/api/health").then(r=>r.json())).commitSha,sha);
const ids=JSON.parse(readFileSync(process.env.DEV14_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true}),out=process.env.DEV14_SCREENSHOTS;
mkdirSync(out,{recursive:true});
try{
 for(const [role,width] of [["admin",1440],["editor",768],["developer",390],["admin",320],["coordinator",390],["anonymous",390]]){
  const c=await b.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role!=="anonymous")assert.equal((await c.request.post(base.origin+"/api/users/login",{data:{email:"dev14-"+role+"@example.invalid",password:"Synthetic-dev14-local-only-20261225!"}})).status(),200);
  const api=base.origin+"/api/admin/related-content?collection=places&id="+ids.edition;
  const r=await c.request.get(api),page=await c.newPage();
  if(role==="anonymous"||role==="coordinator"){
   assert.equal(r.status(),role==="anonymous"?401:403);
   await page.goto(base.origin+"/admin/related-content?collection=places&id="+ids.edition);
   if(role==="anonymous")await page.waitForURL(/\/admin\/login/);else await page.getByRole("heading",{name:"Доступ ограничен"}).waitFor();
   await c.close();continue;
  }
  assert.equal(r.status(),200);assert.match(r.headers()["cache-control"],/private.*no-store/);assert.match(r.headers()["x-robots-tag"],/noindex/);
  const result=(await r.json()).result;assert.equal(result.state,"complete",JSON.stringify(result.scopes));
  assert.equal(result.placeSelection,"edition-selected-only"); assert.equal(result.homeScope,role==="editor"?"not-permitted":"included");
  assert(result.edges.some(e=>e.other?.collection==="articles"&&e.view==="latest"));
  assert(result.edges.some(e=>e.meaning==="edition-selection"));
  assert(!JSON.stringify(result).includes("example.invalid"));
  assert.equal((await c.request.get(base.origin+"/api/admin/related-content?collection=users&id=1")).status(),400);
  const list=await c.request.get(base.origin+"/api/admin/related-content?collection=places&q="+ids.edition); assert.equal(list.status(),200); const matches=(await list.json()).result.records;assert.equal(matches.length,1);assert.equal(Number(matches[0].ref.id),ids.edition); assert.equal((await c.request.get(base.origin+"/api/admin/related-content?collection=places&id=999999")).status(),404); const root=await c.request.get(base.origin+"/api/admin/related-content?collection=routes&id="+ids.route);
  assert.equal(root.status(),200);
  assert((await root.json()).result.edges.some(e=>e.other?.collection==="events"&&e.record.status==="hidden"));
  await page.goto(base.origin+"/admin/related-content?collection=places&q="+ids.edition); await page.getByRole("link",{name:"DEV14 Edition place (#"+ids.edition+")"}).click();
  await page.locator('[data-related-state="complete"]').waitFor();await page.getByRole("heading",{name:"DEV14 Edition place"}).waitFor(); await page.getByText("Связь в черновике не означает, что она опубликована.").waitFor(); if(role==="editor"){assert.equal(await page.getByRole("heading",{name:"Подборки главной"}).count(),0);await page.getByText("Подборки главной доступны только владельцу и разработчику.").waitFor();}else await page.getByRole("heading",{name:"Подборки главной"}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.addScriptTag({path:"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js"}); const a=await page.locator("[data-dev14]").evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));assert.equal(a.length,0,JSON.stringify(a));
  await page.screenshot({path:out+"/related-"+role+"-"+width+".png",fullPage:true});
  await c.close();
 }
 console.log("DEV14 real browser 4 widths/3 authorized roles, anon/coordinator denied, scoped axe, typed link and draft/hidden parity PASS");
}finally{await b.close();}

