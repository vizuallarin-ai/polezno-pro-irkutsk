import assert from "node:assert/strict";
import {promises as fs} from "node:fs";
import path from "node:path";
import {chromium} from "playwright";
const base=new URL(process.env.SOURCE_CARDS_QA_BASE||"");
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&base.pathname==="/"&&/^31\d{2}$/.test(base.port),"Disposable loopback preview required");
const sha=process.env.SOURCE_CARDS_QA_SHA,out=process.env.SOURCE_CARDS_QA_OUT;
assert(/^[a-f0-9]{40}$/.test(sha||""));assert(out&&out.includes("Artifacts"),"Explicit artifact path required");
const route=process.env.SOURCE_CARDS_QA_ROUTE_SLUG,excursion=process.env.SOURCE_CARDS_QA_EXCURSION_SLUG,article=process.env.SOURCE_CARDS_QA_ARTICLE_SLUG,category=process.env.SOURCE_CARDS_QA_ARTICLE_CATEGORY;
for(const s of [route,excursion,article,category])assert(typeof s==="string"&&/^[a-z0-9-]+$/.test(s),"Explicit published fixture slugs required");
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.EDGE_BINARY||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",args:["--disable-gpu"]});
const proofs=[];const origin=base.origin;
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});
 await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const health=await page.request.get(origin+"/api/health");assert.equal(health.status(),200);const h=await health.json();assert.equal(h.commitSha,sha);assert.equal(h.database,"up");
 async function commonCard(kind,href){
  const card=page.locator(`article[data-editorial-card][data-card-kind="${kind}"]`).filter({has:page.locator(`a[href^="${href}"]`)}).first();
  await card.waitFor({timeout:20000});return card;
 }
 async function capture(relative,kind,href,width,label){
  await page.setViewportSize({width,height:width>=768?1000:844});
  const response=await page.goto(origin+relative,{waitUntil:"domcontentloaded"});assert.equal(response?.status(),200);
  const card=await commonCard(kind,href);await card.scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
  const metrics=await card.evaluate(el=>{
   const art=el.querySelector("[data-home-media]"),r=art.getBoundingClientRect();
   return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,width:el.clientWidth,scroll:el.scrollWidth,ratio:r.width/r.height,
    objectFits:[...art.querySelectorAll("img")].map(i=>getComputedStyle(i).objectFit),
    title:el.querySelector("h2,h3")?.textContent||"",radius:getComputedStyle(el).borderRadius,
    actions:[...el.querySelectorAll("a")].map(a=>({href:a.getAttribute("href"),height:a.getBoundingClientRect().height}))};
  });
  assert(metrics.documentWidth<=width+2,"page overflow "+relative+" @"+width);assert(metrics.scroll<=metrics.width+1,"card overflow");
  assert(Math.abs(metrics.ratio-16/9)<.06,"shared media frame must be16:9");
  assert(metrics.objectFits.every(fit=>fit==="contain"),"no cover/stretch on source cards");
  assert(metrics.actions.some(a=>a.href?.startsWith(href)&&a.height>=43),"explicit native action must remain accessible");
  const marker=process.env.SOURCE_CARDS_QA_PRIVATE_MARKER;if(marker)assert(!(await page.content()).includes(marker),"private marker leaked");
  await page.screenshot({path:path.join(out,label+"-"+width+".png")});
  proofs.push({relative,kind,...metrics});
  return card;
 }
 for(const width of [1440,768,390,320]){
  const routeCard=await capture("/map","route","/map/"+route,width,"route");
  const tourCard=await commonCard("excursion","/excursions/"+excursion);await tourCard.scrollIntoViewIfNeeded();
  assert.equal(await tourCard.locator("[data-home-media]").evaluate(el=>Math.round(el.getBoundingClientRect().width/el.getBoundingClientRect().height*100)) ,178);
  await page.screenshot({path:path.join(out,"excursion-"+width+".png")});
  if(process.env.SOURCE_CARDS_QA_RECOMMENDED_ROUTE==="1")assert.match(await routeCard.innerText(),/Рекомендуем/);
  if(process.env.SOURCE_CARDS_QA_PRICE)assert((await tourCard.innerText()).includes(process.env.SOURCE_CARDS_QA_PRICE));
  await capture("/explore/"+category,"article","/explore/"+article,width,"article-category");
 }
 // Featured list is checked when the article is explicitly a featured fixture.
 if(process.env.SOURCE_CARDS_QA_FEATURED==="1")await capture("/explore","article","/explore/"+article,1440,"article-featured");
 // Home comparison is explicit: only require a source actually eligible for
 // the home freshness policy, never seed fake home placement in this QA.
 if(process.env.SOURCE_CARDS_QA_HOME_HREF){
  const kind=process.env.SOURCE_CARDS_QA_HOME_KIND;assert(["route","article"].includes(kind));
  await capture("/",kind,process.env.SOURCE_CARDS_QA_HOME_HREF,1440,"home-common");
 }
 await fs.writeFile(path.join(out,"source-cards-browser-proof.json"),JSON.stringify({sha,proofs},null,2));
 console.log("SOURCE_EDITORIAL_CARDS_BROWSER_PASS",sha,proofs.length);
}finally{await browser.close();}
