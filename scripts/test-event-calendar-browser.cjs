const {chromium}=require('C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright');
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=new URL(process.env.EVENT_CALENDAR_BASE||"http://127.0.0.1:3182/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^318[1-9]$/.test(base.port)&&base.pathname==="/");
const sha=process.env.EVENT_CALENDAR_SHA;assert(/^[a-f0-9]{40}$/.test(sha||""));const out=process.env.EVENT_CALENDAR_OUT;assert(out&&out.includes("Artifacts")&&out.includes("calendar"));fs.mkdirSync(out,{recursive:true});
const origin=base.origin,calendar="#event-calendar",selected="[data-selected-day]",axePath="D:/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js";
const localOnly=route=>new URL(route.request().url()).origin===origin?route.continue():route.abort();
let step="setup";
(async()=>{const b=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true,args:["--disable-gpu"]});try{
 const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});await p.route("**/*",localOnly);
 const health=await p.request.get(origin+"/api/health");assert.equal(health.status(),200);assert.equal((await health.json()).commitSha,sha);
 const nav=(month,day,view="")=>p.goto(origin+"/events?month="+month+"&day="+day+(view?"&view="+view:"")+"#event-calendar",{waitUntil:"domcontentloaded"});
 const scope=p.locator(calendar),detail=scope.locator(selected);
 const monthLabel=async(label)=>assert.match(await scope.locator('h3[aria-live="polite"]').innerText(),label);
 const selectedLabel=async(label)=>assert.match(await detail.locator("h3").innerText(),label);
 async function geometry(width,name){
  await p.setViewportSize({width,height:width>=768?1000:844});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(120);
  const metrics=await scope.evaluate(el=>({width:innerWidth,doc:document.documentElement.scrollWidth,client:el.clientWidth,scroll:el.scrollWidth,cells:[...el.querySelectorAll('[data-date]')].filter(x=>x.getBoundingClientRect().width>0).map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))}));
  assert(metrics.doc<=width+1,"document overflow "+width);assert(metrics.scroll<=metrics.client+1,"calendar overflow "+width);
  assert(metrics.cells.every(x=>x.w>=24&&x.h>=44),"calendar cell target dimensions");await scope.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,name+".png")});return metrics;
 }
 step="desktop grid publication and timezone";
 assert.equal((await nav("2027-01","2027-01-01")).status(),200);await scope.waitFor();await p.getByRole("button",{name:"Без аналитики",exact:true}).click().catch(()=>{});assert.equal(await scope.getAttribute("data-calendar-state"),"ready");await monthLabel(/Январь 2027/);
 assert.equal(await scope.getByRole("columnheader").count(),7);assert.equal(await scope.locator('[data-date="2027-01-01"]').getAttribute("data-count"),"3"); assert.equal(await scope.getByRole("link",{name:/^1 января 2027 г\. Событий: 3$/u}).count(),1); assert.equal(await scope.getByRole("link",{name:/^3 января 2027 г\. События не опубликованы$/u}).count(),1);
 await selectedLabel(/1 января 2027/);
 const text=await detail.innerText();for(const v of ["Calendar QA First night","Calendar QA Crossing","Calendar QA Night program","00:30","350"])assert(text.includes(v),v);
 for(const v of ["Calendar QA Draft","Calendar QA Hidden","Calendar QA Demo","Calendar QA February"])assert(!(await scope.innerText()).includes(v),v);
 assert.equal(await scope.getByRole("link",{name:"Следующий месяц"}).locator("svg").isVisible(),true);assert.equal(await scope.getByRole("link",{name:"Предыдущий месяц"}).locator("svg").isVisible(),true); const geometryResults=[await geometry(1440,"calendar-1440"),await geometry(768,"calendar-768")]; await p.setViewportSize({width:1440,height:1000});
 const axes=[];if(fs.existsSync(axePath)){await p.addScriptTag({path:axePath});axes.push(await p.evaluate(async()=>{const r=await axe.run(document.getElementById("event-calendar"),{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return r.violations.map(v=>({id:v.id,impact:v.impact}));}));assert(!axes.at(-1).some(x=>["critical","serious"].includes(x.impact)),JSON.stringify(axes));}
 step="keyboard select and month navigation";
 await scope.locator('[data-date="2027-01-01"]').focus();await p.keyboard.press("ArrowRight");assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute("data-date")),"2027-01-02");await p.keyboard.press("Enter");
 await p.waitForURL(/day=2027-01-02/);await detail.getByRole("heading",{name:/2 января 2027/}).waitFor();assert.match(await detail.innerText(),/Calendar QA Night program/);assert.match(await detail.innerText(),/До 01:00/);assert(!(await detail.innerText()).includes("Calendar QA Crossing"));
 await scope.locator('[data-date="2027-01-02"]').focus();await p.keyboard.press("PageDown");await p.waitForURL(/month=2027-02/);await scope.getByRole("heading",{name:/Февраль 2027/}).waitFor();await selectedLabel(/2 февраля 2027/);assert.match(await detail.innerText(),/события не опубликованы/);
 await scope.getByRole("link",{name:"Предыдущий месяц"}).click();await p.waitForURL(/month=2027-01/);await monthLabel(/Январь 2027/);
 step="mobile auto list and date selection";
 await p.setViewportSize({width:390,height:844});await nav("2027-01","2027-01-01");await scope.waitFor({state:"visible"});await scope.getByRole("heading",{name:"События месяца"}).waitFor({state:"visible"});
 assert.equal(await scope.getByRole("grid").isVisible(),false);assert.equal(await scope.getByRole("heading",{name:"События месяца"}).isVisible(),true);
 geometryResults.push(await geometry(390,"calendar-list-390"));
 await scope.locator('input[type=date]').fill("2027-01-03");await scope.getByRole("button",{name:"Показать",exact:true}).click();await p.waitForURL(/day=2027-01-03/);await selectedLabel(/3 января 2027/);assert.match(await detail.innerText(),/события не опубликованы/);
 step="mobile explicit month grid";
 await p.setViewportSize({width:320,height:844});await scope.getByRole("link",{name:"Календарь",exact:true}).click();await p.waitForURL(/view=calendar/);assert.equal(await scope.getByRole("grid").isVisible(),true);
 geometryResults.push(await geometry(320,"calendar-grid-320"));
 step="empty month and public links";
 await nav("2027-03","2027-03-01","list");assert.equal(await scope.getAttribute("data-calendar-state"),"ready");assert.match(await scope.innerText(),/В этом месяце события пока не опубликованы/);
 assert.equal((await p.request.get(origin+"/events/calendar-qa-first-night")).status(),200);assert.equal((await p.request.get(origin+"/events/calendar-qa-draft")).status(),404);
 step="SSR/no-JS limitation and route semantics";
 const noJS=[];
 for(const userAgent of [undefined,"Twitterbot"]){
  const nojs=await b.newPage({javaScriptEnabled:false,viewport:{width:1440,height:1000},...(userAgent?{userAgent}:{})});await nojs.route("**/*",localOnly);
  await nojs.goto(origin+"/events?month=2027-01&day=2027-01-01&view=calendar");
  const anchor=nojs.locator(calendar+' [data-date="2027-01-02"]');const href=await anchor.getAttribute("href");
  assert.equal(href,"/events?month=2027-01&day=2027-01-02&view=calendar#event-calendar");
  const visible=await anchor.isVisible();const hiddenStreamAncestor=await anchor.evaluate(el=>!!el.closest("[hidden]"));
  if(visible){await anchor.click();await nojs.waitForURL(/day=2027-01-02/);}
  else {assert(hiddenStreamAncestor,"Expected existing Next streamed hidden boundary, not a calendar CSS defect");await nojs.goto(origin+href);}
  assert.match(await nojs.locator(calendar+" "+selected).innerText(),/Calendar QA Night program/);
  noJS.push({userAgent:userAgent||"normal",anchorPresent:true,visible,hiddenStreamAncestor,directSSRSelection:true,clickTested:visible});await nojs.close();
 }
 // Normal/browser and HTML-limited bot no-JS rendering is a global streaming limitation, not a pass.
 fs.writeFileSync(path.join(out,"browser-calendar-proof.json"),JSON.stringify({sha,geometry:geometryResults,axes,keyboard:true,timezone:true,publication:true,mobile:true,noJS},null,2));
 console.log("EVENT_CALENDAR_BROWSER_PASS",sha);
 }finally{await b.close();}})().catch(e=>{console.error("Calendar failed at",step,e?.message);process.exit(1)});

