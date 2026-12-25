import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {chromium} from "playwright";
const base=new URL(process.env.DEV15_BASE_URL),sha=process.env.DEV15_EXPECTED_SHA;
assert.equal(base.origin,"http://127.0.0.1:3209");assert.equal((await fetch(base.origin+"/api/health").then(r=>r.json())).commitSha,sha);
const ids=JSON.parse(readFileSync(process.env.DEV15_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true}),out=process.env.DEV15_SCREENSHOTS;mkdirSync(out,{recursive:true});
try{
 for(const [role,width] of [["admin",1440],["editor",768],["developer",390],["admin",320],["coordinator",390],["anonymous",390]]){
  const c=await b.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role!=="anonymous")assert.equal((await c.request.post(base.origin+"/api/users/login",{data:{email:"dev15-"+role+"@example.invalid",password:"Synthetic-dev15-local-only-20261225!"}})).status(),200);
  const api=base.origin+"/api/admin/curated-readiness",r=await c.request.get(api),page=await c.newPage();
  if(role==="anonymous"||role==="coordinator"){
   assert.equal(r.status(),role==="anonymous"?401:403);await page.goto(base.origin+"/admin/curated-readiness");
   if(role==="anonymous")await page.waitForURL(/\/admin\/login/);else await page.getByRole("heading",{name:"Доступ ограничен"}).waitFor();
   await c.close();continue;
  }
  assert.equal(r.status(),200);assert.match(r.headers()["cache-control"],/private.*no-store/);assert.match(r.headers()["x-robots-tag"],/noindex/);
  const report=(await r.json()).report;assert.equal(report.state,"complete",JSON.stringify(report.groups));
  assert.equal(report.groups.some(g=>g.source==="home"),role!=="editor");
  assert.equal(report.homeScope,role==="editor"?"not-permitted":"included");
  const adult=report.groups.find(g=>g.key==="passport:adult");
  assert.deepEqual(adult.selectors.find(s=>s.target==="places").items.map(i=>[Number(i.ref.id),i.state]),[[ids.edition,"edition-only"],[ids.place,"catalog-present"]]);
  assert.equal(adult.selectors.find(s=>s.target==="routes").items[0].state,"not-in-catalog");
  assert(!JSON.stringify(report).includes("example.invalid"));
  if(role==="developer")assert(report.groups.every(g=>g.editHref===null));
  assert.equal((await c.request.get(api+"?city=other")).status(),400);
  await page.goto(base.origin+"/admin/curated-readiness");
  await page.locator('[data-curation-state="complete"]').waitFor();await page.getByRole("heading",{name:"Готовность подборок"}).waitFor();
  const card=page.locator('[data-curation-group="passport:adult"]');await card.getByText("DEV15 Edition Place").waitFor();
  assert.equal(await card.getByText("DEV15 Hidden Route").count(),1);
  assert.match(await card.innerText(),/Выбрано в опубликованном издании/); await card.getByText("Скрыто",{exact:true}).waitFor(); await card.getByText("Маршруты · Связей: 1",{exact:true}).waitFor(); const nav=page.getByRole("navigation",{name:"Подборки для проверки"}); await nav.getByRole("link",{name:"Взрослый паспорт"}).click(); assert.equal(new URL(page.url()).hash,"#passport:adult");
  assert.equal(await card.getByRole("link",{name:"Открыть исходные настройки"}).count(),role==="developer"?0:1);
  if(role==="editor"){assert.equal(await page.locator('[data-curation-group^="home:"]').count(),0);await page.getByText("Подборки главной доступны только владельцу и разработчику.").waitFor();}
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.addScriptTag({path:"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js"});
  const errors=await page.locator("[data-dev15]").evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
  assert.equal(errors.length,0,JSON.stringify(errors));
  await page.evaluate(()=>window.scrollTo(0,0)); await page.screenshot({path:out+"/curated-"+role+"-"+width+".png"});await card.screenshot({path:out+"/passport-"+role+"-"+width+".png"});
  await card.getByRole("link",{name:"Проверить связи"}).first().click();await page.locator("[data-dev14]").waitFor();
  await c.close();
 }
 console.log("DEV15 partial private readiness real browser: 4 widths, roles, exact order, hidden and edition-only, no public data, ACL native links, DEV14 deep-link, scoped axe PASS");
}finally{await b.close();}
