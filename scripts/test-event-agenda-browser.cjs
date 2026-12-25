/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS browser harness. */
const {chromium}=require("playwright");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=new URL(process.env.EVENT_AGENDA_BASE||"http://127.0.0.1:3205/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^3[123]\d\d$/.test(base.port)&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const sha=process.env.EVENT_AGENDA_SHA,phase=process.env.EVENT_AGENDA_PHASE||"base",out=process.env.EVENT_AGENDA_OUT;
assert.match(sha||"",/^[a-f0-9]{40}$/);assert(["base","counts"].includes(phase));assert(out&&out.includes("Artifacts")&&/agenda/i.test(out));fs.mkdirSync(out,{recursive:true});
const origin=base.origin,url=p=>origin+p,calendar="#event-calendar",agenda='[data-sh-template="events"] article';
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,"../docs/owner-content/january-2027-events.json"),"utf8")).events;
const axesPath=process.env.EVENT_AGENDA_AXE;assert(axesPath&&fs.existsSync(axesPath),"Provide local axe fixture path");
(async()=>{const b=await chromium.launch({headless:true,args:["--disable-gpu"],...(process.env.EVENT_AGENDA_BROWSER_EXECUTABLE?{executablePath:process.env.EVENT_AGENDA_BROWSER_EXECUTABLE}:{})});try{
 const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});
 await p.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const health=await p.request.get(url("/api/health"));assert.equal(health.status(),200);assert.equal((await health.json()).commitSha,sha);
 const scope=p.locator(calendar),toggle=p.locator("[data-events-mode-toggle]");
 const nav=async(href)=>{assert.equal((await p.goto(url(href),{waitUntil:"domcontentloaded"})).status(),200);};
 const settled=async()=>{await p.evaluate(()=>document.fonts.ready);};
 const getAxe=async(selector)=>{
  await p.addScriptTag({path:axesPath});
  const v=await p.locator(selector).evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>n.html)})));
  assert(!v.some(x=>["serious","critical"].includes(x.impact)),JSON.stringify(v));return v;
 };
 const geometry=[];
 if(phase==="base"){
  await nav("/events");await p.locator(agenda).first().waitFor();await toggle.waitFor();
  assert.equal(await scope.count(),0);assert.equal(await toggle.innerText(),"По календарю");assert.equal(await p.locator(agenda).count(),6);
  const expected=fixture.slice().sort((a,b)=>Date.parse(a.startDate)-Date.parse(b.startDate)).map(e=>"/events/"+e.slug);
  assert.deepEqual(await p.locator(agenda+" h3 a").evaluateAll(links=>links.map(x=>x.getAttribute("href"))),expected);
  const register=await p.locator(agenda+" a").evaluateAll(links=>links.map(x=>x.getAttribute("href")).filter(h=>h?.includes("event-register-list")));
  assert.equal(register.length,6,"Existing registration links retained; never submit");
  const open=await toggle.getAttribute("href");assert.match(open,/^\/events\?month=2027-01&day=2027-01-04&view=calendar$/);
  for(const width of [1440,768,390,320]){
   await p.setViewportSize({width,height:width>=768?1000:844});await p.evaluate(()=>window.scrollTo(0,0));await settled();
   const g=await p.locator('[data-sh-template="events"]').evaluate(el=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,heading:el.querySelector("h1").getBoundingClientRect().toJSON(),toggle:el.querySelector("[data-events-mode-toggle]").getBoundingClientRect().toJSON(),cards:[...el.querySelectorAll("article")].map(x=>({rect:x.getBoundingClientRect().toJSON(),lastButton:[...x.querySelectorAll("a.sh-button")].at(-1)?.getBoundingClientRect().toJSON(),poster:x.querySelector("img")?.getBoundingClientRect().toJSON()}))}));
   assert(g.doc<=width+1);assert(g.toggle.width>=44&&g.toggle.height>=44);assert(g.cards[0].poster.width>100);
   // Equal card and CTA bottom within each responsive row, no fixed-height clipping.
   for(const c of g.cards)for(const peer of g.cards.filter(k=>Math.abs(k.rect.top-c.rect.top)<2)){
    assert(Math.abs(c.rect.bottom-peer.rect.bottom)<2);assert(Math.abs(c.lastButton.bottom-peer.lastButton.bottom)<2);
   }
   geometry.push(g);for(const img of await p.locator(agenda+" img").all()){await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());}await p.evaluate(()=>window.scrollTo(0,0));
   await p.screenshot({path:path.join(out,"agenda-"+width+".png")});
  }
  await p.setViewportSize({width:1440,height:1000});await p.evaluate(()=>window.scrollTo(0,0));const axes=await getAxe('[data-sh-template="events"]');
  await toggle.click();await p.waitForURL(/view=calendar/);await scope.waitFor();assert.equal(await p.locator(agenda).count(),0);assert.equal(await scope.getAttribute("data-calendar-state"),"ready");assert.equal(await scope.locator('[data-date="2027-01-04"]').getAttribute("data-count"),"1");
  for(const width of [1440,768,390,320]){await p.setViewportSize({width,height:width>=768?1000:844});await p.evaluate(()=>window.scrollTo(0,0));await settled();assert.equal(await scope.getByRole("grid").isVisible(),true);await p.screenshot({path:path.join(out,"calendar-"+width+".png")});}
  // Explicit monthly list preserved independently of full poster agenda.
  await scope.getByRole("link",{name:"Список",exact:true}).click();await p.waitForURL(/view=list/);await scope.locator("#event-calendar-date").waitFor();assert.equal(await scope.getByRole("grid").isVisible(),false);
  await toggle.click();await p.waitForURL(u=>u.pathname==="/events"&&!u.search);await p.locator(agenda).first().waitFor();assert.equal(await p.locator(agenda).count(),6);assert.equal(await scope.count(),0);
  fs.writeFileSync(path.join(out,"agenda-base-proof.json"),JSON.stringify({sha,geometry,axes,exactSix:true,posterFirst:true,registrationLinks:6,nearestJanuary:true,calendarNoDuplicate:true,monthlyList:true,returnAgenda:true,noOutgoing:true},null,2));
 }else{
  await nav("/events?month=2027-02&day=2027-02-02&view=calendar");await scope.waitFor();assert.equal(await p.locator(agenda).count(),0);assert.equal(await scope.getAttribute("data-calendar-state"),"ready");
  for(const width of [1440,768,390,320]){
   await p.setViewportSize({width,height:width>=768?1000:844});await settled();
   const g=await scope.evaluate(el=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,client:el.clientWidth,scroll:el.scrollWidth,cells:[...el.querySelectorAll("[data-date]")].map(a=>{const b=a.querySelector('[class*="dayCount"]'),r=a.getBoundingClientRect(),q=b?.getBoundingClientRect();return {date:a.dataset.date,count:Number(a.dataset.count),selected:a.dataset.selected,w:r.width,h:r.height,badge:q?{w:q.width,h:q.height,right:r.right-q.right,bottom:r.bottom-q.bottom,fg:getComputedStyle(b).color,bg:getComputedStyle(b).backgroundColor}:null}})}));
   assert(g.doc<=width+1&&g.scroll<=g.client+1);
   for(const c of g.cells){assert(c.w>=24&&c.h>=44);if(c.count===0)assert.equal(c.badge,null);else{assert(c.badge&&c.badge.right>=0&&c.badge.right<=10&&c.badge.bottom>=0&&c.badge.bottom<=10);assert(c.badge.w<=c.w&&c.badge.h<=c.h);assert(c.badge.fg!==c.badge.bg);}}
   assert.equal(g.cells.find(c=>c.date==="2027-02-02").count,2);assert.equal(g.cells.find(c=>c.date==="2027-02-03").count,12);assert(g.cells.find(c=>c.date==="2027-02-02").selected==="true");
   geometry.push(g);await scope.getByRole("grid").scrollIntoViewIfNeeded();await scope.getByRole("grid").screenshot({path:path.join(out,"badge-grid-"+width+".png")});
  }
  const two=scope.locator('[data-date="2027-02-02"]'),twelve=scope.locator('[data-date="2027-02-03"]');assert.match(await two.getAttribute("data-count"),/^2$/);assert.match(await twelve.getAttribute("data-count"),/^12$/);
  await two.focus();await p.keyboard.press("ArrowRight");assert.equal(await p.evaluate(()=>document.activeElement.dataset.date),"2027-02-03");await p.keyboard.press("Enter");await p.waitForURL(/day=2027-02-03/);await scope.locator('[data-selected-day="2027-02-03"]').waitFor();assert.equal(await scope.locator('[data-selected-day="2027-02-03"] li').count(),12);
  assert.equal(await scope.getByRole("link",{name:/^3 февраля 2027.*Событий: 12$/u}).count(),1);const axes=await getAxe(calendar);
  await nav("/events?month=2027-03&day=2027-03-01&view=calendar");await scope.waitFor();assert.equal(await scope.getAttribute("data-calendar-state"),"ready");assert.equal(await scope.locator('[class*="dayCount"]').count(),0);assert.equal(await scope.locator('[data-selected-day] li').count(),0);
  fs.writeFileSync(path.join(out,"agenda-counts-proof.json"),JSON.stringify({sha,geometry,axes,keyboard:true,counts:[2,12],zeroBadgeAbsent:true,selectedContrast:true,emptyMonth:true,noOutgoing:true},null,2));
 }
 console.log("EVENT_AGENDA_BROWSER_PASS",phase,sha);
}finally{await b.close();}})().catch(e=>{console.error(e?.stack||e);process.exit(1)});
