const {chromium}=require('C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright');
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=new URL(process.env.FACT_QA_BASE||"http://127.0.0.1:3190/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^31[0-9][0-9]$/.test(base.port)&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const sha=process.env.FACT_QA_SHA,allow=process.env.FACT_QA_WRITE,out=process.env.FACT_QA_OUT;
assert.match(sha||"",/^[a-f0-9]{40}$/);assert.equal(allow,sha);assert(out&&out.includes("Artifacts")&&/fact/i.test(out));fs.mkdirSync(out,{recursive:true});
const origin=base.origin;
const url=(p)=>origin+p;
const password="Synthetic-fact-evidence-local-20261224!";
(async()=>{const browser=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true,args:["--disable-gpu"]});
 const contexts=[];
 try{
  async function context(role){const c=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:"reduce"});contexts.push(c);await c.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   if(role){const login=await c.request.post(url("/api/users/login"),{data:{email:"fact-"+role+"@example.invalid",password}});assert.equal(login.status(),200);assert.equal((await login.json()).user.role,role);}
   return c;
  }
  const owner=await context("admin"),editor=await context("editor"),developer=await context("developer"),coordinator=await context("coordinator"),anon=await context();
  const health=await owner.request.get(url("/api/health"));assert.equal(health.status(),200);assert.equal((await health.json()).commitSha,sha);
  const p=await owner.newPage();await p.goto(url("/admin"),{waitUntil:"domcontentloaded"});await p.getByRole("link",{name:"Проверка фактов",exact:true}).click();
  await p.waitForURL(/\/admin\/fact-evidence/);await p.getByRole("heading",{name:"Проверка фактов",exact:true}).waitFor();
  await p.getByLabel("Поиск по названию").fill("Fact QA Browser fixture");await p.getByRole("button",{name:"Найти записи"}).click();
  await p.getByRole("combobox",{name:"Запись",exact:true}).locator("option",{hasText:"Fact QA Browser fixture"}).waitFor({state:"attached"});
  const selected=await p.getByRole("combobox",{name:"Запись",exact:true}).locator("option",{hasText:"Fact QA Browser fixture"}).getAttribute("value");
  await p.getByRole("combobox",{name:"Запись",exact:true}).selectOption(selected);await p.getByRole("combobox",{name:"Факт / поле",exact:true}).selectOption("price");
  await p.getByRole("button",{name:"Открыть факт"}).click();await p.locator("[data-fact-state=unverified]").waitFor();
  await p.getByRole("combobox",{name:"Состояние",exact:true}).selectOption("verified"); await p.getByRole("button",{name:"Сохранить проверку"}).click(); await p.getByRole("alert").filter({hasText:"Неверные данные проверки."}).waitFor(); assert.equal(await p.locator("[data-fact-state=unverified]").count(),1); await p.getByRole("combobox",{name:"Тип источника",exact:true}).selectOption("official");
  await p.getByLabel("Ссылка на источник (http/https)").fill("https://example.invalid/fact");const check=p.getByLabel("Дата фактической проверки");await check.fill(await check.getAttribute("max"));
  await p.getByLabel("Пояснение к источнику").fill("Synthetic browser private evidence");await p.getByLabel("Редакционный комментарий").fill("Synthetic browser check");
  await p.getByRole("button",{name:"Сохранить проверку"}).click();await p.locator("[data-fact-state=verified]").waitFor();await p.getByRole("status").filter({hasText:"Проверка сохранена в журнале."}).waitFor();
  const detail=url("/api/admin/fact-evidence?"+new URLSearchParams({mode:"detail",target:"events",targetId:selected,fieldKey:"price"}));
  const beforeNative=await (await owner.request.get(detail)).json();
  await p.getByLabel("Поиск по названию").focus();await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement?.textContent?.trim()),"Найти записи");
  await p.getByRole("combobox",{name:"Состояние",exact:true}).focus();await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement?.labels?.[0]?.firstChild?.textContent?.trim()),"Тип источника");
  const axePath="D:/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js";
  assert(fs.existsSync(axePath),"Required accessibility test library unavailable");
  await p.addScriptTag({path:axePath});
  const axes=await p.evaluate(async()=>{const root=[...document.querySelectorAll("h1")].find(h=>h.textContent==="Проверка фактов").parentElement.parentElement;const r=await axe.run(root,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)}));});
  assert(!axes.some(x=>["critical","serious"].includes(x.impact)),JSON.stringify(axes));
  const geometry=[];for(const width of [1440,768,390,320]){await p.setViewportSize({width,height:1000});await p.evaluate(()=>document.fonts.ready);await p.getByRole("heading",{name:"Fact QA Browser fixture",exact:true}).scrollIntoViewIfNeeded();const g=await p.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,form:[...document.querySelectorAll("form")].map(f=>({width:f.clientWidth,scroll:f.scrollWidth}))}));assert(g.document<=width+1&&g.form.every(f=>f.scroll<=f.width+1),JSON.stringify(g));geometry.push(g);await p.screenshot({path:path.join(out,"fact-evidence-"+width+".png")});}

  for(const [role,c] of [["owner",owner],["editor",editor],["developer",developer]]){const r=await c.request.get(detail);assert.equal(r.status(),200,role);assert.equal((await r.json()).evidence.state,"verified");assert.match(r.headers()["cache-control"],/private.*no-store/i);}
  for(const c of [coordinator,anon])assert.equal((await c.request.get(detail)).status(),403);
  const dev=await developer.newPage();await dev.goto(url("/admin/fact-evidence"));await dev.getByText("Технический доступ: только чтение.",{exact:true}).waitFor();assert.equal(await dev.getByRole("button",{name:"Сохранить проверку"}).count(),0);
  const denied=await coordinator.newPage();await denied.goto(url("/admin/fact-evidence"));assert.equal(await denied.getByRole("heading",{name:"Проверка фактов",exact:true}).count(),0);
  const native=await editor.request.patch(url("/api/events/"+selected),{headers:{origin,"content-type":"application/json"},data:{price:beforeNative.claim.value==="600"?"700":"600"}});assert.equal(native.status(),200);
  const invalidated=await (await editor.request.get(detail)).json();assert.equal(invalidated.evidence.state,"unverified");assert.equal(invalidated.evidence.checkedBy,null);assert.notEqual(invalidated.claim.value,beforeNative.claim.value);
  await p.getByRole("button",{name:"Показать факты"}).click(); const dueRow=p.locator("li").filter({hasText:"События · #"+selected+" · Стоимость"}); await dueRow.waitFor(); await dueRow.getByRole("button",{name:"Открыть для проверки"}).click(); await p.locator("[data-fact-state=unverified]").waitFor(); await p.setViewportSize({width:320,height:1000}); await p.screenshot({path:path.join(out,"fact-evidence-320-full.png"),fullPage:true});
  const raw=await anon.request.get(url("/api/events/"+selected));assert.equal(raw.status(),200);assert(!(await raw.text()).includes("Synthetic browser private evidence"));
  assert.notEqual((await anon.request.get(url("/api/fact-evidence"))).status(),200);
  fs.writeFileSync(path.join(out,"browser-fact-evidence-proof.json"),JSON.stringify({sha,geometry,axes,keyboard:true,errorAlert:true,successStatus:true,ownerUI:true,editorNativeUpdate:true,developerReadOnly:true,coordinatorAnonDenied:true,privateNotesNotPublic:true},null,2));
  console.log("FACT_EVIDENCE_BROWSER_PASS",sha);
 }finally{await Promise.all(contexts.map(c=>c.close().catch(()=>{})));await browser.close();}
})().catch(err=>{console.error(err?.message||err);process.exit(1)});
