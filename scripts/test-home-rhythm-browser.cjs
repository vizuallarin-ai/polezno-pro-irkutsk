const {chromium}=require(process.env.COMBINED_PLAYWRIGHT_MODULE||(process.platform==="win32"?"C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright":"playwright"));
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=new URL(process.env.HOME_RHYTHM_BASE||"http://127.0.0.1:3235/");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&/^32\d\d$/.test(base.port)&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const sha=process.env.HOME_RHYTHM_SHA,out=process.env.HOME_RHYTHM_OUT;assert.match(sha||"",/^[a-f0-9]{40}$/);assert(out&&out.includes("Artifacts"));fs.mkdirSync(out,{recursive:true});
const origin=base.origin,url=p=>origin+p,feed="[data-home-freshness]",cards="[data-editorial-card]",track="#home-freshness-track",axePath=process.env.COMBINED_AXE_PATH||(process.platform==="win32"?"D:/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js":"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js");
const norm=x=>String(x??"").replace(/\s+/gu," ").trim();
const imageCheck=async locator=>{await locator.evaluate(async el=>{for(const img of el.querySelectorAll("img")){img.loading="eager";await img.decode();}});};
const isText=k=>k==="event"||k==="press";
const visibleMetric=async card=>card.evaluate(c=>{
 const m=c.querySelector("[data-home-media]"),b=c.getBoundingClientRect(),q=m?.getBoundingClientRect(),a=c.querySelector("[data-card-action]"),aRect=a?.getBoundingClientRect(),mark=c.querySelector("[data-press-source-mark]"),markRect=mark?.getBoundingClientRect();
 return {kind:c.dataset.cardKind,layout:c.dataset.cardLayout,width:b.width,height:b.height,left:b.left,right:b.right,top:b.top,bottom:b.bottom,scroll:c.scrollWidth,client:c.clientWidth,ratio:q?q.width/q.height:null,media:m?.dataset.homeMedia||null,
 imageFits:m?[...m.querySelectorAll("img")].map(i=>({fit:getComputedStyle(i).objectFit,w:i.naturalWidth,h:i.naturalHeight})):[],
 figureCount:c.querySelectorAll("figure").length,posterImageCount:c.querySelectorAll("img:not([data-press-source-mark] img)").length,sourceMark:markRect?{width:markRect.width,height:markRect.height}:null,
 title:c.querySelector("h2,h3")?.textContent,summary:c.querySelector('[class*="homeSummary"]')?.textContent||"",schedule:c.querySelector("[data-editorial-schedule]")?.textContent||"",text:c.textContent,
 action:aRect?{href:a.getAttribute("href"),left:aRect.left,bottom:aRect.bottom,height:aRect.height,bg:getComputedStyle(a).backgroundColor,decoration:getComputedStyle(a).textDecorationLine}:null,actions:[...c.querySelectorAll("[data-card-action]")].map(link=>({type:link.dataset.cardAction,href:link.getAttribute("href"),bottom:link.getBoundingClientRect().bottom,height:link.getBoundingClientRect().height})),actionGroupBottom:Math.max(...[...c.querySelectorAll("[data-card-action]")].map(link=>link.getBoundingClientRect().bottom)),
 copyLeft:(()=>{const n=c.querySelector('[class*="homeCopy"]');return n.getBoundingClientRect().left+parseFloat(getComputedStyle(n).paddingLeft)})()};
});
function checkCard(m){
 assert(m.scroll<=m.client+1,"card overflow");assert(m.action&&m.action.height>=43&&m.action.decoration==="none","native button");
 assert.equal(m.action.bg,"rgb(28, 114, 153)");assert(Math.abs(m.action.left-m.copyLeft)<=1,"button left alignment");
 if(isText(m.kind)){
  assert.equal(m.layout,"text");assert.equal(m.media,null);assert.equal(m.figureCount,0);assert.equal(m.posterImageCount,0);
  if(m.kind==="press"){assert(m.sourceMark&&m.sourceMark.width>=40&&m.sourceMark.width<=48);assert(!/Источник публикации|Опубликовано:/u.test(m.text))}
  if(m.kind==="event")assert(m.schedule.trim(),"event native time missing");
 }else{
  assert.equal(m.layout,"visual");assert(Math.abs(m.ratio-16/9)<.03);assert(m.imageFits.every(i=>i.fit==="contain"&&i.w>0&&i.h>0));
 }
}
(async()=>{const browser=await chromium.launch({...(process.env.COMBINED_BROWSER_EXECUTABLE?{executablePath:process.env.COMBINED_BROWSER_EXECUTABLE}:process.platform==="win32"?{executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"}:{}),headless:true,args:["--disable-gpu"]});try{
 const p=await browser.newPage({viewport:{width:1300,height:1000},reducedMotion:"reduce"});
 await p.route("**/*",route=>new URL(route.request().url()).origin===origin&&["GET","HEAD"].includes(route.request().method())?route.continue():route.abort());
 const health=await p.request.get(url("/api/health"));assert.equal(health.status(),200);const identity=await health.json();assert.equal(identity.commitSha,sha);assert.equal(identity.database,"up");
 const go=async href=>{assert.equal((await p.goto(url(href),{waitUntil:"domcontentloaded"})).status(),200);await p.evaluate(()=>document.fonts.ready)};
 await go("/");const root=p.locator(feed);await root.waitFor();const author=p.locator('section[aria-labelledby="author-heading"]');await author.waitFor();
 assert(await p.evaluate(()=>{const a=document.querySelector("#author-heading"),s=document.querySelector("#scenarios"),f=document.querySelector("[data-home-freshness]");return Boolean(a.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING)&&Boolean(s.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_FOLLOWING)}));
 assert.equal(await root.getByRole("link",{name:"Смотреть всё"}).count(),1);assert.equal(await root.getByRole("link",{name:"Смотреть всё"}).getAttribute("href"),"/updates");
 assert.equal(await p.locator("#scenarios").locator('[class*="scenarioLinks"]').count(),0);
 const actual=await root.locator(cards).evaluateAll(els=>els.map(el=>({kind:el.dataset.cardKind,key:el.dataset.freshKey,href:el.querySelector("[data-card-action]")?.getAttribute("href"),registerHref:el.querySelector('a[href*="event-register-list"]')?.getAttribute("href")||null,important:el.textContent.includes("Важно"),times:[...el.querySelectorAll("time")].map(t=>({date:t.dateTime,text:t.textContent})),layout:el.dataset.cardLayout})));
 assert(actual.some(c=>c.kind==="event")&&actual.some(c=>c.kind==="press"));assert(actual.length<=8);assert(actual.length>=4,"peek/drag acceptance requires at least four native cards");
 assert(actual.filter(c=>c.important).length<=2);
 if(process.env.HOME_RHYTHM_EXPECT_PIN==="1")assert(actual[0].important,"Existing current pin retained");
 let last=Infinity,undated=false;for(const c of actual.filter(x=>!x.important)){
  const date=c.kind==="press"?c.times[0]:c.times.find(t=>/^(Опубликовано|Анонс):/u.test(t.text));
  if(date){assert(!undated,"Dated card after undated event");const ms=Date.parse(date.date);assert(ms<=last);last=ms;}
  else {assert.equal(c.kind,"event");undated=true;}
 }
 const event=actual.find(c=>c.kind==="event"),press=actual.find(c=>c.kind==="press"),route=actual.find(c=>c.kind==="route");
 assert(event.times.length>0&&press.times.length>0);assert(event.layout==="text"&&press.layout==="text");
 const geometry=[];
 for(const width of [1440,1300,768,390,320]){
  await p.setViewportSize({width,height:width>700?1000:844});await p.evaluate(()=>document.fonts.ready);
  await author.scrollIntoViewIfNeeded();await imageCheck(author);
  const ag=await author.evaluate(el=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,section:el.getBoundingClientRect().width,portrait:el.querySelector(".city-card").getBoundingClientRect().width,image:el.querySelector("img").naturalWidth,credit:el.querySelector("figcaption")?.textContent}));
  assert(ag.doc<=width&&ag.image>100&&ag.credit);assert(width>700?ag.portrait/ag.section>.32&&ag.portrait/ag.section<.48:ag.portrait/ag.section>.8);
  await author.screenshot({path:path.join(out,"author-"+width+".png")});
  await root.scrollIntoViewIfNeeded();const list=root.locator(track);await list.evaluate(el=>{el.scrollLeft=0});await imageCheck(root);
  const bounds=await root.evaluate(el=>{const sr=el.getBoundingClientRect(),t=el.querySelector("#home-freshness-track"),tr=t.getBoundingClientRect(),cs=getComputedStyle(t);return {viewport:innerWidth,doc:document.documentElement.scrollWidth,section:{left:sr.left,right:sr.right},track:{left:tr.left,right:tr.right,top:tr.top,bottom:tr.bottom},width:t.clientWidth,scrollWidth:t.scrollWidth,padLeft:parseFloat(cs.paddingLeft),padRight:parseFloat(cs.paddingRight),padBottom:parseFloat(cs.paddingBottom),scrollbar:cs.scrollbarWidth}});
  assert(bounds.doc<=width&&bounds.scrollbar==="none",JSON.stringify(bounds));
  const metrics=[];for(const c of await root.locator(cards).all()){const m=await visibleMetric(c);checkCard(m);metrics.push(m)}
  assert(metrics.length>=3,"shadow/arrow fixture expects at least three native cards");assert(Math.max(...metrics.map(m=>m.height))-Math.min(...metrics.map(m=>m.height))<2);
  const first=metrics[0];const rail=width<=600?20:width<=1000?12:0;assert(Math.abs(first.left-bounds.section.left-rail)<=1,"master-grid first card with explicit mobile control rail");
  assert(first.left-bounds.track.left>=11&&bounds.track.bottom-first.bottom>=23&&first.top-bounds.track.top>=11,JSON.stringify({first,bounds}));
  const full=metrics.filter(m=>m.left>=bounds.track.left+bounds.padLeft-1&&m.right<=bounds.track.right-bounds.padRight+1);
  if(width>=1300){assert.equal(full.length,3);const partial=metrics.filter(m=>m.left<bounds.track.right-2&&m.right>bounds.track.right+2);assert(partial.length>=1,"desktop next real partial card");}
  const edges=await root.evaluate(el=>{const shell=el.querySelector("[data-overflow]"),t=el.querySelector("#home-freshness-track"),r=t.getBoundingClientRect();const controls=[...shell.querySelectorAll("button[aria-controls=home-freshness-track]")].map(b=>({disabled:b.disabled,box:b.getBoundingClientRect().toJSON()}));return {prev:shell.dataset.prev,next:shell.dataset.next,left:shell.querySelector("[data-edge=left]")?.getBoundingClientRect().width,right:shell.querySelector("[data-edge=right]")?.getBoundingClientRect().width,controls,mid:(r.top+r.bottom)/2}});assert.equal(edges.prev,"false");assert.equal(edges.left,0);assert(edges.controls[0].disabled&&!edges.controls[1].disabled);if(width>=1300)assert(edges.right>0);assert(edges.controls.every(c=>c.box.width>=44&&c.box.height>=44&&Math.abs(c.box.y+c.box.height/2-edges.mid)<=2));
  const overlays=await root.evaluate(el=>[...el.querySelectorAll("[data-edge]")].map(n=>n.getBoundingClientRect().toJSON()).filter(b=>b.width>0));assert(overlays.every(o=>full.every(m=>o.right<=m.left+1||o.left>=m.right-1)),"edge blur overlaps a full card");
  assert(Math.max(...metrics.map(m=>m.actionGroupBottom))-Math.min(...metrics.map(m=>m.actionGroupBottom))<2,"bottom action baseline");
  geometry.push({author:ag,bounds,metrics});
  await root.screenshot({path:path.join(out,"home-feed-"+width+".png")});await p.screenshot({path:path.join(out,"home-full-"+width+".png"),fullPage:true});
  // First and last card shadows have independent scrollport padding.
  await list.evaluate(el=>{el.scrollLeft=el.scrollWidth});await p.waitForTimeout(200);
  const end=await root.evaluate(el=>{const t=el.querySelector("#home-freshness-track"),r=t.getBoundingClientRect(),last=el.querySelectorAll("[data-editorial-card]"),b=last[last.length-1].getBoundingClientRect();return {right:r.right-b.right,bottom:r.bottom-b.bottom,scrollLeft:t.scrollLeft,max:t.scrollWidth-t.clientWidth}});
  assert(end.right>=10&&end.bottom>=23&&Math.abs(end.max-end.scrollLeft)<3,JSON.stringify(end));
  const lastEdges=await root.evaluate(el=>{const shell=el.querySelector("[data-overflow]");return {left:shell.querySelector("[data-edge=left]")?.getBoundingClientRect().width,right:shell.querySelector("[data-edge=right]")?.getBoundingClientRect().width,next:shell.dataset.next,prev:shell.dataset.prev}});assert(lastEdges.right===0&&lastEdges.next==="false"&&lastEdges.prev==="true");if(width>=1300)assert(lastEdges.left>0);
  await root.screenshot({path:path.join(out,"home-feed-last-"+width+".png")});
 }
 await p.setViewportSize({width:1300,height:1000});const t=root.locator(track);await t.evaluate(el=>{el.scrollLeft=0});
 await root.getByRole("button",{name:"Следующий материал"}).waitFor();await root.getByRole("button",{name:"Следующий материал"}).click();
 await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);
 const moved=await t.evaluate(el=>el.scrollLeft);await p.waitForTimeout(300);assert.equal(await t.evaluate(el=>el.scrollLeft),moved);
 await root.getByRole("button",{name:"Предыдущий материал"}).click();await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft<3);
 await t.focus();await p.keyboard.press("ArrowRight");await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);
 // Actual desktop mouse drag beginning on a real CTA must not navigate;
 // reverse drag snaps back, and an ordinary subsequent click still navigates.
 await t.evaluate(el=>{el.scrollLeft=0});await root.scrollIntoViewIfNeeded();await p.waitForTimeout(200);
 const cta=root.locator(cards).nth(1).locator("[data-card-action]");const cb=await cta.boundingBox();assert(cb);
 const originalURL=p.url();await p.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2);await p.mouse.down();
 await p.mouse.move(cb.x+cb.width/2-260,cb.y+cb.height/2,{steps:15});await p.mouse.up();
 await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);
 assert.equal(p.url(),originalURL,"dragging CTA navigated accidentally");
 const tb=await t.boundingBox();assert(tb);await p.mouse.move(tb.x+tb.width*.45,tb.y+tb.height/2);await p.mouse.down();await p.mouse.move(tb.x+tb.width*.45+300,tb.y+tb.height/2,{steps:15});await p.mouse.up();
 await p.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft<3);
 const firstAction=root.locator(cards).first().locator("[data-card-action]"),firstHref=await firstAction.getAttribute("href");assert(firstHref);
 await firstAction.click();await p.waitForURL(u=>u.pathname+u.search+u.hash===new URL(firstHref,base).pathname+new URL(firstHref,base).search+new URL(firstHref,base).hash);
 await go("/");await root.waitFor();
 // Actual Chromium touch simulation must retain native horizontal swipe.
 const touchContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
 const touchPage=await touchContext.newPage();await touchPage.route("**/*",route=>new URL(route.request().url()).origin===origin&&["GET","HEAD"].includes(route.request().method())?route.continue():route.abort());
 await touchPage.goto(url("/"));const touchTrack=touchPage.locator(track);await touchTrack.scrollIntoViewIfNeeded();const touchBox=await touchTrack.boundingBox();assert(touchBox);
 const touchCDP=await touchContext.newCDPSession(touchPage),sx=touchBox.x+touchBox.width*.72,sy=Math.max(50,Math.min(790,touchBox.y+Math.min(150,touchBox.height/2)));
 await touchCDP.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:sx,y:sy}]});
 for(let n=1;n<=10;n++){await touchCDP.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:sx-180*n/10,y:sy}]});await touchPage.waitForTimeout(30);}
 await touchCDP.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await touchPage.waitForFunction(()=>document.querySelector("#home-freshness-track").scrollLeft>10);
 assert.equal(new URL(touchPage.url()).pathname,"/");await touchContext.close();
 await p.addScriptTag({path:axePath});const axes=await root.evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
 assert(!axes.some(x=>["critical","serious"].includes(x.impact)),JSON.stringify(axes));
 const source=[];
 for(const width of [1440,1300,768,390,320]){
  await p.setViewportSize({width,height:width>700?1000:844});
  await go("/events");const evt=p.locator(cards).filter({has:p.locator('a[href="'+event.href+'"]')}).first();await evt.waitFor();
  const eventSource=await visibleMetric(evt);checkCard(eventSource);assert.equal(eventSource.layout,"text");assert.equal(eventSource.actions[0].type,"primary");assert.equal(eventSource.actions[0].href,event.href);assert(event.registerHref,"owner fixture registration CTA present on home");assert.equal(eventSource.actions[1]?.type,"default");assert.equal(eventSource.actions[1]?.href,event.registerHref);assert(eventSource.actions.every(a=>a.height>=43));
  await evt.scrollIntoViewIfNeeded();await evt.screenshot({path:path.join(out,"same-event-catalog-"+width+".png")});
  const pressId=decodeURIComponent(press.href.split("#")[1]);await go(press.href);const pressCard=p.locator('[id="'+pressId+'"]');await pressCard.waitFor();await imageCheck(pressCard);
  const pressSource=await visibleMetric(pressCard);checkCard(pressSource);assert.equal(pressSource.layout,"text");
  assert.equal(await pressCard.locator('a[target="_blank"][rel*="noopener"]').count(),1);assert.match(await pressCard.locator('a[target="_blank"]').getAttribute("href"),/^https:\/\//u);
  await pressCard.scrollIntoViewIfNeeded();await pressCard.screenshot({path:path.join(out,"same-press-catalog-"+width+".png")});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  source.push({width,event:eventSource,press:pressSource});
 }
 await go(event.href);await p.getByRole("heading",{level:1}).waitFor();assert.equal(await p.locator(cards).count(),0);
 const poster=p.locator('[class*="heroPoster"] img').first();await poster.waitFor();assert(await poster.evaluate(i=>i.naturalWidth>0||!!i.getAttribute("src")));
 await poster.scrollIntoViewIfNeeded();await poster.screenshot({path:path.join(out,"event-detail-poster-preserved.png")});
 await go("/updates");await p.locator(cards).first().waitFor();const updated=await p.locator(cards+'[data-card-layout="text"]').count();assert(updated>0);
 if(route){await go(route.href);await p.getByRole("heading",{level:1}).waitFor();}
 fs.writeFileSync(path.join(out,"home-rhythm-proof.json"),JSON.stringify({sha,actual,geometry,source,axes,chronology:true,ownerContent:true,authorBeforeScenario:true,scenarioBeforeFeed:true,keyboard:true,arrows:true,noAuto:true,sharedEventPressUpdates:true,registrationLinks:true,detailPosterPreserved:true,noOutgoing:true},null,2));
 console.log("TEXT_EDITORIAL_BROWSER_PASS",sha);
}finally{await browser.close()}})().catch(e=>{console.error(e?.stack||e);process.exit(1)});
