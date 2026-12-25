import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {chromium} from "playwright";
const base=new URL(process.env.DEV17_BASE_URL),sha=process.env.DEV17_EXPECTED_SHA;
assert.equal(base.origin,"http://127.0.0.1:3216");assert.equal((await fetch(base.origin+"/api/health").then(r=>r.json())).commitSha,sha);
const ids=JSON.parse(readFileSync(process.env.DEV17_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true}),out=process.env.DEV17_SCREENSHOTS;mkdirSync(out,{recursive:true});
try{
 for(const [role,width] of [["admin",1440],["editor",768],["developer",390],["admin",320],["coordinator",390],["anonymous",390]]){
  const c=await b.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role!=="anonymous")assert.equal((await c.request.post(base.origin+"/api/users/login",{data:{email:"dev17-"+role+"@example.invalid",password:"Synthetic-dev17-local-only-20261225!"}})).status(),200);
  const api=base.origin+"/api/admin/passport-readiness",r=await c.request.get(api),page=await c.newPage();
  if(role==="anonymous"||role==="coordinator"){
   assert.equal(r.status(),role==="anonymous"?401:403);await page.goto(base.origin+"/admin/passport-readiness");
   if(role==="anonymous")await page.waitForURL(/\/admin\/login/);else await page.getByRole("heading",{name:"Доступ ограничен"}).waitFor();
   await c.close();continue;
  }
  assert.equal(r.status(),200);assert.match(r.headers()["cache-control"],/private.*no-store/);assert.match(r.headers()["x-robots-tag"],/noindex/);
  const report=(await r.json()).report;assert.equal(report.state,"complete",JSON.stringify(report));assert.equal(report.completePublishedSet,true);
  const p=report.points.find(x=>Number(x.id)===ids.point),n=report.points.find(x=>Number(x.id)===ids.noEdition),h=report.points.find(x=>Number(x.id)===ids.hidden);
  assert.equal(p.facts.find(f=>f.key==="address").state,"verified");assert.equal(p.facts.find(f=>f.key==="openingHours").state,"outdated");assert.equal(p.facts.find(f=>f.key==="stampConditions").state,"unverified");
  assert.equal(n.status,"published");assert.equal(n.selection.edition,"none");assert.equal(n.selection.coordinates,"zero-pair");assert.equal(h.stampMedia,"private");assert.equal(h.status,"hidden");
  assert.equal(report.editions.find(e=>e.key==="project").media.visibleByExistingGate,0);
  assert.equal(report.editions.find(e=>e.key==="child").completeness.rulesRecorded,false);
  assert([...report.points,...report.editions].every(i=>(i.editHref===null)===(role==="developer")));
  const all=JSON.stringify(report);for(const marker of ["DEV17-PRIVATE-ADDRESS","52.123456","DEV17-PRIVATE-CONTACT","DEV17-PRIVATE-NOTE","DEV17-PRIVATE-SOURCE","DEV17-PRIVATE-COMMENT","DEV17-PRIVATE-MEDIA-LINK","DEV17-PRIVATE-PURCHASE","dev17-private-file","example.invalid"])assert(!all.includes(marker),marker);
  assert.equal((await c.request.get(api+"?city=other")).status(),400);
  const filter=await (await c.request.get(api+"?id="+ids.hidden)).json();assert.equal(filter.report.points.length,1);assert.equal(Number(filter.report.points[0].id),ids.hidden);
  await page.goto(base.origin+"/admin/passport-readiness");
  await page.getByRole("heading",{name:"Готовность паспорта и точек"}).waitFor();await page.locator('[data-passport-state="complete"]').waitFor();
  const point=page.locator('[data-stamp-point="'+ids.point+'"]'),hidden=page.locator('[data-stamp-point="'+ids.hidden+'"]'),none=page.locator('[data-stamp-point="'+ids.noEdition+'"]');
  assert.match(await point.innerText(),/подтверждено: 1/);assert.match(await point.innerText(),/на повторную проверку: 1/);const details=point.locator("details");assert.equal(await details.getAttribute("open"),null);await point.screenshot({path:out+"/point-compact-"+role+"-"+width+".png"});await details.locator("summary").focus();await page.keyboard.press("Enter");assert.equal(await details.getAttribute("open"),"");assert.match(await point.innerText(),/Подтверждён текущий факт/);assert.match(await point.innerText(),/Требуется повторная проверка/);
  assert.match(await none.innerText(),/Версии не выбраны/);assert.match(await none.innerText(),/Пара 0,0 требует проверки/);
  assert.match(await hidden.innerText(),/Скрыто в CMS/);assert.match(await hidden.innerText(),/Закрытый файл/);
  assert.equal(await point.getByRole("link",{name:"Открыть исходную точку"}).count(),role==="developer"?0:1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.addScriptTag({path:"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js"});
  const errors=await page.locator("[data-dev17-18]").evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
  assert.equal(errors.length,0,JSON.stringify(errors));
  await page.screenshot({path:out+"/passport-"+role+"-"+width+".png"});await page.locator('[data-passport-edition="adult"]').screenshot({path:out+"/edition-"+role+"-"+width+".png"});await point.screenshot({path:out+"/point-"+role+"-"+width+".png"});await hidden.screenshot({path:out+"/hidden-"+role+"-"+width+".png"});
  await point.getByRole("link",{name:"Открыть факт"}).first().click();await page.getByRole("heading",{name:"Проверка фактов"}).waitFor();assert.equal(new URL(page.url()).searchParams.get("target"),"partners");
  await c.close();
 }
 console.log("DEV17/18 actual private browser: four widths, scoped axe, roles, no raw source/actor, current/due/changed facts, edition and hidden/zero states, DEV09 deep-link PASS");
}finally{await b.close();}
