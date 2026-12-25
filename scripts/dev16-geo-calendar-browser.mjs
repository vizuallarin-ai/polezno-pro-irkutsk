import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {chromium} from "playwright";
const base=new URL(process.env.DEV16_BASE_URL),sha=process.env.DEV16_EXPECTED_SHA;
assert.equal(base.origin,"http://127.0.0.1:3211");assert.equal((await fetch(base.origin+"/api/health").then(r=>r.json())).commitSha,sha);
const ids=JSON.parse(readFileSync(process.env.DEV16_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true}),out=process.env.DEV16_SCREENSHOTS;mkdirSync(out,{recursive:true});
try{
 for(const [role,width,collection] of [["admin",1440,"routes"],["editor",768,"partners"],["developer",390,"places"],["admin",320,"events"],["coordinator",390,"places"],["anonymous",390,"places"]]){
  const c=await b.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role!=="anonymous")assert.equal((await c.request.post(base.origin+"/api/users/login",{data:{email:"dev16-"+role+"@example.invalid",password:"Synthetic-dev16-local-only-20261225!"}})).status(),200);
  const api=base.origin+"/api/admin/geo-calendar-readiness",r=await c.request.get(api),page=await c.newPage();
  if(role==="anonymous"||role==="coordinator"){
   assert.equal(r.status(),role==="anonymous"?401:403);await page.goto(base.origin+"/admin/geo-calendar-readiness");
   if(role==="anonymous")await page.waitForURL(/\/admin\/login/);else await page.getByRole("heading",{name:"Доступ ограничен"}).waitFor();
   await c.close();continue;
  }
  assert.equal(r.status(),200);assert.match(r.headers()["cache-control"],/private.*no-store/);assert.match(r.headers()["x-robots-tag"],/noindex/);
  const places=(await r.json()).report;
  assert.deepEqual(places.items.map(i=>i.coordinates),["valid-range","invalid","zero-pair"]);
  assert(!JSON.stringify(places).includes("52.123456"));
  const partners=(await (await c.request.get(api+"?collection=partners")).json()).report;
  assert.equal(partners.state,"limited");assert.equal(partners.total,31);assert.equal(partners.hasNext,true);
  assert.deepEqual(partners.items.slice(0,4).map(i=>i.coordinates),["missing","partial","zero-pair","valid-range"]);
  const route=(await (await c.request.get(api+"?collection=routes&id="+ids.route)).json()).report.items[0].route;
  assert.equal(route.pointStates.invalid,1);assert.equal(route.nativeInvalid,1);assert.equal(route.configuredSource,"manual");assert.equal(route.geometryShape,"invalid");assert.equal(route.geometryShapeBasis,"configured");assert.equal(route.resolvedSource,"fallback");
  assert(!JSON.stringify(route).includes("DEV16-PROVIDER-PRIVATE-MARKER"));assert(!JSON.stringify(route).includes("52.123456"));
  const events=(await (await c.request.get(api+"?collection=events")).json()).report;
  const stale=events.items.find(i=>Number(i.id)===ids.stale).calendar;assert.equal(stale.pastFlag,"stale");assert.equal(stale.startLocalTime,"10:00");assert.equal(stale.endLocalTime,"11:00");assert.equal(stale.storedIsPast,false);assert.equal(stale.derivedIsPast,true);assert.equal(events.items.find(i=>Number(i.id)===ids.reversed).calendar.interval,"reversed");
  assert([...places.items,...partners.items,...events.items].every(i=>(i.editHref===null)===(role==="developer")));
  assert.equal((await c.request.get(api+"?collection=leads")).status(),400);
  await page.goto(base.origin+"/admin/geo-calendar-readiness");
  await page.getByRole("heading",{name:"Геоданные и календарь"}).waitFor();
  await page.getByLabel("Тип записи").selectOption(collection);await page.getByRole("button",{name:"Проверить"}).click();
  await page.waitForURL(/collection=/);
  await page.locator('[data-geo-state]').waitFor();
  const targetId=collection==="routes"?ids.route:collection==="partners"?ids.partial:collection==="events"?ids.stale:ids.zero;
  const card=page.locator('[data-geo-record="'+targetId+'"]');await card.waitFor();
  const text=await card.innerText();
  assert.match(text,collection==="routes"?/Некорректная форма/:collection==="partners"?/Заполнена только одна координата/:collection==="events"?/Сохранённый признак расходится/:/Пара 0,0 требует проверки/);
  if(collection==="routes")assert.match(text,/Форма настроенной линии/);if(collection==="events"){assert.match(text,/Сохранено: нет; по времени: да/);assert.match(text,/10:00/);assert.match(text,/11:00/);}assert.equal(await card.getByRole("link",{name:"Открыть исходную запись"}).count(),role==="developer"?0:1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.addScriptTag({path:"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js"});
  const errors=await page.locator("[data-dev16]").evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
  assert.equal(errors.length,0,JSON.stringify(errors));
  await page.screenshot({path:out+"/geo-"+role+"-"+width+".png"});await card.screenshot({path:out+"/card-"+role+"-"+width+".png"});
  if(collection==="partners"){await page.getByRole("link",{name:"Дальше"}).click();await page.waitForURL(/page=2/);assert.equal(await page.locator("[data-geo-record]").count(),1);}
  await c.close();
 }
 console.log("DEV16 actual private browser: four widths, scoped axe, role/DTO gates, actual form and paging, native diagnostic labels PASS");
}finally{await b.close();}
