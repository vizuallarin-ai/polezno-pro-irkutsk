const {chromium}=require("C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=new URL(process.env.HOME_RHYTHM_BASE||"http://127.0.0.1:3235/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^32\d\d$/.test(base.port)&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const sha=process.env.HOME_RHYTHM_SHA,out=process.env.HOME_RHYTHM_OUT;assert.match(sha||"",/^[a-f0-9]{40}$/);assert(out&&out.includes("Artifacts")&&/home/i.test(out));fs.mkdirSync(out,{recursive:true});
const origin=base.origin,url=p=>origin+p,feed="[data-home-freshness]",cards="[data-editorial-card]",track="#home-freshness-track",axePath="D:/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js";
const imageCheck=async locator=>{await locator.evaluate(async el=>{for(const img of el.querySelectorAll("img")){img.loading="eager";await img.decode();}});};
(async()=>{const browser=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true,args:["--disable-gpu"]});try{
 const p=await browser.newPage({viewport:{width:1300,height:1000},reducedMotion:"reduce"});await p.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const health=await p.request.get(url("/api/health"));assert.equal(health.status(),200);assert.equal((await health.json()).commitSha,sha);
 const go=async(href)=>assert.equal((await p.goto(url(href),{waitUntil:"domcontentloaded"})).status(),200);
 await go("/");const root=p.locator(feed);await root.waitFor();const author=p.locator('section[aria-labelledby="author-heading"]');await author.waitFor();const work=p.locator("#scenarios");
 assert(await p.evaluate(()=>{const a=document.querySelector("#author-heading"),s=document.querySelector("#scenarios"),f=document.querySelector("[data-home-freshness]");return Boolean(a.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING)&&Boolean(s.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_FOLLOWING);}));
 const actual=await root.locator(cards).evaluateAll(els=>els.map(el=>({kind:el.dataset.cardKind,key:el.dataset.freshKey,href:el.querySelector(".sh-button, a[href]")?.getAttribute("href"),important:el.textContent.includes("Важно"),times:[...el.querySelectorAll("time")].map(t=>({date:t.dateTime,text:t.textContent})),media:el.querySelector("[data-home-media]")?.dataset.homeMedia})));
 assert(actual.some(c=>c.kind==="event")&&actual.some(c=>c.kind==="press")&&actual.some(c=>c.kind==="route"));assert(actual.length<=8);
 assert(actual[0].important,"Existing current pin retained");assert(actual.filter(c=>c.important).length<=2);
 let last=Infinity,undated=false;for(const c of actual.filter(x=>!x.important)){
  const date=c.times.find(t=>/^(Опубликовано|Анонс):/u.test(t.text));
  if(date){assert(!undated,"Dated card after undated event");const ms=Date.parse(date.date);assert(ms<=last);last=ms;}
  else {assert.equal(c.kind,"event");undated=true;}
 }
 const event=actual.find(c=>c.kind==="event"),press=actual.filter(c=>c.kind==="press"),route=actual.find(c=>c.kind==="route");
 assert(press.some(c=>c.media==="portrait"));assert(press.some(c=>c.media==="source"));
 assert(event.times.some(t=>/2027-01/u.test(t.date)));assert(event.times.some(t=>/^(Анонс):/u.test(t.text)),"Fixture has explicit verified announcement");
 const geometry=[];
 for(const width of [1300,1440,390,320]){
  await p.setViewportSize({width,height:width>700?1000:844});await p.evaluate(()=>document.fonts.ready);
  await author.scrollIntoViewIfNeeded();await imageCheck(author);
  const ag=await author.evaluate(el=>({width:innerWidth,doc:document.documentElement.scrollWidth,section:el.getBoundingClientRect().toJSON(),portrait:el.querySelector(".city-card").getBoundingClientRect().toJSON(),image:el.querySelector("img").naturalWidth,credit:el.querySelector("figcaption")?.textContent}));
  assert(ag.doc<=width+1,"document overflow "+JSON.stringify(ag));assert(ag.image>100);assert(ag.credit&&ag.credit.trim());
  if(width>=700)assert(ag.portrait.width/ag.section.width>.32&&ag.portrait.width/ag.section.width<.48,JSON.stringify(ag));
  else assert(ag.portrait.width/ag.section.width>.8,JSON.stringify(ag));
  await author.screenshot({path:path.join(out,"author-"+width+".png")});
  await root.scrollIntoViewIfNeeded();await root.locator(track).evaluate(el=>el.scrollLeft=0);await imageCheck(root);
  const fg=await root.evaluate(el=>{
   const t=el.querySelector("#home-freshness-track"),r=t.getBoundingClientRect();
   return {viewport:innerWidth,doc:document.documentElement.scrollWidth,trackWidth:t.clientWidth,trackScroll:t.scrollWidth,scrollbar:getComputedStyle(t).scrollbarWidth,
    cards:[...el.querySelectorAll("[data-editorial-card]")].map(c=>{const m=c.querySelector("[data-home-media]"),b=c.getBoundingClientRect(),q=m.getBoundingClientRect(),act=c.querySelector("a:last-child");return {kind:c.dataset.cardKind,visible:b.left>=r.left-1&&b.right<=r.right+1,width:b.width,height:b.height,ratio:q.width/q.height,media:m.dataset.homeMedia,imageFits:[...m.querySelectorAll("img")].filter(i=>!i.closest("[data-press-source-mark]")).map(i=>({fit:getComputedStyle(i).objectFit,w:i.naturalWidth,h:i.naturalHeight})),action:act?.getBoundingClientRect().bottom};})};
  });
  assert(fg.doc<=width+1&&fg.scrollbar==="none",JSON.stringify(fg));assert(fg.cards.every(c=>Math.abs(c.ratio-16/9)<.02));assert(fg.cards.every(c=>c.imageFits.every(i=>i.fit==="contain"&&i.w>0&&i.h>0)));assert(Math.max(...fg.cards.map(c=>c.height))-Math.min(...fg.cards.map(c=>c.height))<2);
  if(width>=1300)assert.equal(fg.cards.filter(c=>c.visible).length,3);
  geometry.push({author:ag,feed:fg});
  await root.screenshot({path:path.join(out,"home-feed-"+width+".png")});
  if(width===1300){
   const agency=root.locator(cards).filter({has:root.locator('[data-home-media="portrait"]')}); // screenshot actual media combination by explicit native scroll
   const portrait=root.locator('[data-home-media="portrait"]').first();await portrait.scrollIntoViewIfNeeded();
   await root.screenshot({path:path.join(out,"home-press-portrait-1300.png")});
  }
 }
 await p.setViewportSize({width:1300,height:1000});await root.locator(track).evaluate(el=>el.scrollLeft=0);await root.getByRole("button",{name:"Следующий материал"}).waitFor();const t=root.locator(track);
 await root.getByRole("button",{name:"Следующий материал"}).click();await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);const moved=await t.evaluate(el=>el.scrollLeft);await p.waitForTimeout(300);assert.equal(await t.evaluate(el=>el.scrollLeft),moved);
 await root.getByRole("button",{name:"Предыдущий материал"}).click();await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft<3);
 await t.focus();await p.keyboard.press("ArrowRight");await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);
 await p.addScriptTag({path:axePath});const axes=await root.evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
 assert(!axes.some(x=>["critical","serious"].includes(x.impact)),JSON.stringify(axes));
 // Same actual event and press entries, same card ratio/typography, native links.
 const eventHref=event.href;assert.match(eventHref,/^\/events\//);
 await go("/events");const evt=p.locator(cards).filter({has:p.locator('a[href="'+eventHref+'"]')}).first();await evt.waitFor();assert.equal(await p.locator(cards).count(),6);assert.equal(await p.locator('a[href*="event-register-list"]').count(),6);
 await imageCheck(evt);await evt.scrollIntoViewIfNeeded();await evt.screenshot({path:path.join(out,"same-event-catalog-1300.png")});
 const compare=await evt.evaluate(el=>{const m=el.querySelector("[data-home-media]").getBoundingClientRect();return {ratio:m.width/m.height,fit:getComputedStyle(el.querySelector("img")).objectFit,title:getComputedStyle(el.querySelector("h3")).fontSize};});assert(Math.abs(compare.ratio-16/9)<.02&&compare.fit==="contain");
 await go(eventHref);await p.getByRole("heading",{level:1}).waitFor();assert.equal(await p.locator(cards).count(),0); // detail remains separate
 const pressHref=press.find(c=>c.media==="portrait").href;assert.match(pressHref,/^\/press#/);await go(pressHref);
 const pressId=decodeURIComponent(pressHref.split("#")[1]),pressCard=p.locator('[id="'+pressId+'"]');await pressCard.waitFor();assert(await pressCard.locator("[data-editorial-card]").count()||await pressCard.getAttribute("data-editorial-card")!==null);
 assert.equal(await pressCard.locator('a[target="_blank"]').count(),1);assert.match(await pressCard.locator('a[target="_blank"]').getAttribute("href"),/^https:\/\/max\.ru\//);
 await imageCheck(pressCard);await pressCard.scrollIntoViewIfNeeded();await pressCard.screenshot({path:path.join(out,"same-press-catalog-1300.png")});
 await go("/updates");await p.locator(cards).first().waitFor();assert(await p.locator(cards).count()>0);
 await go(route.href);await p.getByRole("heading",{level:1}).waitFor();
 fs.writeFileSync(path.join(out,"home-rhythm-proof.json"),JSON.stringify({sha,actual,geometry,axes,chronology:true,ownerContent:true,authorBeforeScenario:true,scenarioBeforeFeed:true,keyboard:true,arrows:true,noAuto:true,sharedEventPressUpdates:true,registrationLinks:true,routeJourney:true,noOutgoing:true},null,2));
 console.log("HOME_RHYTHM_BROWSER_PASS",sha);
}finally{await browser.close();}})().catch(e=>{console.error(e?.stack||e);process.exit(1)});
