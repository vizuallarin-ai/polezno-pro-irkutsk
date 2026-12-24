#!/usr/bin/env node
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const playwrightModule = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(playwrightModule ? pathToFileURL(playwrightModule).href : "playwright");
const base = new URL(process.env.CONSENT_QA_URL || "http://127.0.0.1:3168");
assert(["127.0.0.1", "localhost"].includes(base.hostname), "QA must target a local site");
const evidence = process.env.CONSENT_QA_DIR || ".qa/consent";
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE, headless: true, args: ["--disable-background-networking", "--disable-sync", "--disable-extensions"] });
const report = [];
const consentKey = "irkportal-analytics-consent";
const cases = new Set((process.env.CONSENT_QA_CASES || "geometry,decisions,forms").split(","));
const widths = new Set((process.env.CONSENT_QA_WIDTHS || "1440,768,390,320").split(",").map(Number));
async function record(item){report.push(item);await writeFile(path.join(evidence,"result.json"),JSON.stringify(report,null,2));console.log("CHECK",JSON.stringify(item));}
const dock = p => p.locator("#analytics-consent-banner");
const settings = p => p.locator("#analytics-preferences");
const yes = p => dock(p).getByRole("button", { name: "Разрешить", exact: true });
const no = p => dock(p).getByRole("button", { name: "Без аналитики", exact: true });
async function waitReady(p,url) {
  const r=await p.goto(new URL(url,base).href,{waitUntil:"domcontentloaded",timeout:120000});
  assert.equal(r?.status(),200);
  await settings(p).waitFor({state:"visible",timeout:45000});
  await p.waitForTimeout(300);
}
async function waitVisible(p, loc, timeout=10000){await loc.waitFor({state:"visible",timeout});}
async function noBanner(p){await dock(p).waitFor({state:"detached",timeout:10000});}
async function choice(p){return p.evaluate(key=>localStorage.getItem(key),consentKey)}
async function localContext(width,height=900,reducedMotion="no-preference"){
  const c=await browser.newContext({viewport:{width,height},reducedMotion,serviceWorkers:"block"});let tagRequests=0,unexpectedAnalytics=0;
  await c.addInitScript(()=>{window.__consentQA={goals:[],events:[]};document.addEventListener("irkportal:analytics",e=>window.__consentQA.events.push(e.detail));});
  await c.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin===base.origin)return route.continue();
    if(url.hostname==="mc.yandex.ru"&&url.pathname==="/metrika/tag.js"){
      tagRequests++;
      return route.fulfill({contentType:"application/javascript",body:`(()=>{const q=window.ym?.a||[]; window.__consentQA.goals.push(...q);window.ym=(...args)=>window.__consentQA.goals.push(args)})()`});
    }
    if(/^mc\.yandex\./.test(url.hostname))unexpectedAnalytics++;
    return route.abort();
  });
  return {c,stats:()=>({tagRequests,unexpectedAnalytics})};
}
async function shot(p,n){await p.screenshot({path:path.join(evidence,n+".png")})}
try {
  if (cases.has("geometry")) for(const [w,h] of [[1440,900],[768,900],[390,844],[320,568]].filter(([w])=>widths.has(w))) {
    const {c,stats}=await localContext(w,h);
    const p=await c.newPage();
    await waitReady(p,"/events");await waitVisible(p,dock(p));await p.waitForTimeout(450);
    assert.equal(await choice(p),null);assert.equal(stats().tagRequests,0);assert.equal(stats().unexpectedAnalytics,0);assert.equal(await p.locator("#irkportal-metrika-script").count(),0);
    const metric=await dock(p).evaluate(el=>{
      const r=el.getBoundingClientRect(),s=getComputedStyle(el),b=[...el.querySelectorAll("button")].map(e=>{
        const q=e.getBoundingClientRect();const st=getComputedStyle(e);
        const hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
        return {height:q.height,width:q.width,bg:st.backgroundColor,weight:st.fontWeight,clickable:hit===e||e.contains(hit)}
      });
      return {box:[r.left,r.top,r.right,r.bottom],blur:s.backdropFilter,shadow:s.boxShadow,buttons:b,viewport:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth-innerWidth,space:parseFloat(document.documentElement.style.getPropertyValue("--analytics-dock-space"))};
    });
    assert.ok(metric.box[0]>=0&&metric.box[2]<=w&&metric.box[1]>=0&&metric.box[3]<=h,"banner fits viewport");
    assert.ok(metric.buttons.every(x=>x.height>=44&&x.clickable),"equal, accessible click targets");assert.equal(metric.buttons[0].bg,metric.buttons[1].bg);assert.equal(metric.buttons[0].weight,metric.buttons[1].weight);assert.equal(metric.overflow,0);
    assert.ok(metric.blur.includes("blur"),"glass blur active");assert.notEqual(metric.shadow,"none");
    assert.ok(metric.space>=metric.box[3]-metric.box[1]+8,"scroll space reserved");
    assert.equal(await p.evaluate(()=>document.activeElement?.tagName),"BODY","initial notice does not steal focus");
    await shot(p,"events-"+w);
    if((w===390||w===320) && !process.env.CONSENT_QA_SKIP_UTILITIES) {
      await waitReady(p,"/");await waitVisible(p,dock(p));await p.evaluate(()=>scrollTo(0,innerHeight*1.6));await p.waitForTimeout(500);
      const collision=await p.evaluate(()=>{
        const panel=document.querySelector("#analytics-consent-banner").getBoundingClientRect();
        return [...document.querySelectorAll(".sh-floating-contact-button,.sh-scroll-to-top")].filter(e=>!e.closest("[inert]")&&getComputedStyle(e).pointerEvents!=="none").map(e=>{const r=e.getBoundingClientRect();return {selector:e.className,x:r.x,y:r.y,collision:r.left<panel.right&&r.right>panel.left&&r.top<panel.bottom&&r.bottom>panel.top}})
      });
      assert.ok(collision.every(x=>!x.collision));await shot(p,"home-utilities-"+w);
      await record({width:w,collision});
    }
    await no(p).click();await noBanner(p);assert.equal(await choice(p),"no");assert.equal(stats().tagRequests,0);
    await p.reload({waitUntil:"domcontentloaded"});await settings(p).waitFor();await noBanner(p);
    assert.equal(await choice(p),"no");assert.equal(stats().tagRequests,0);
    await record({width:w,metric,rejectPersisted:true,stats:stats()});
    await c.close();
  }
  if(cases.has("decisions")) {
    const {c,stats}=await localContext(390,844,"reduce");const p=await c.newPage();
    await waitReady(p,"/events");await waitVisible(p,dock(p));
    assert.equal(await dock(p).evaluate(e=>getComputedStyle(e).animationName),"none","reduced-motion disabled");
    await settings(p).scrollIntoViewIfNeeded();await settings(p).focus();await settings(p).press("Enter");
    await p.waitForFunction(()=>document.activeElement?.id==="analytics-consent-banner");
    await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute("href")),"/privacy");
    await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement?.textContent),"Разрешить");
    await p.keyboard.press("Escape");await noBanner(p);assert.equal(await choice(p),null);assert.equal(stats().tagRequests,0);
    await p.waitForFunction(()=>document.activeElement?.id==="analytics-preferences");
    await settings(p).press("Enter");await waitVisible(p,dock(p));
    await p.getByRole("button",{name:"Разрешить",exact:true}).click();
    await noBanner(p);await p.waitForFunction(()=>document.getElementById("irkportal-metrika-script")&&window.__consentQA.goals.some(g=>g[1]==="init"));
    assert.equal(await choice(p),"yes");assert.equal(stats().tagRequests,1);
    const before=await p.evaluate(()=>window.__consentQA.goals);assert.ok(before.some(x=>x[1]==="hit"));
    await waitReady(p,"/explore");await noBanner(p);
    await p.waitForFunction(()=>window.__consentQA.goals.some(g=>g[1]==="hit"));
    assert.equal(await choice(p),"yes");assert.equal(stats().tagRequests,2);
    const other=await c.newPage();await waitReady(other,"/events");await noBanner(other);await other.waitForFunction(()=>document.getElementById("irkportal-metrika-script"));
    const priorUrl=p.url();
    await settings(other).scrollIntoViewIfNeeded();await settings(other).click();await waitVisible(other,dock(other));
    assert.ok(await dock(other).getByText(/Сейчас аналитика разрешена/).count());
    await Promise.all([other.waitForEvent("framenavigated"),no(other).click()]);
    await other.waitForLoadState("domcontentloaded");await settings(other).waitFor();await noBanner(other);
    await p.waitForFunction(key=>localStorage.getItem(key)==="no"&&!document.getElementById("irkportal-metrika-script"),consentKey);
    await other.waitForFunction(()=>!document.getElementById("irkportal-metrika-script"));
    assert.equal(p.url(),priorUrl);assert.equal(await choice(other),"no");
    const approvedStats=stats();await other.reload({waitUntil:"domcontentloaded"});await settings(other).waitFor();await noBanner(other);assert.deepEqual(stats(),approvedStats);
    await settings(other).scrollIntoViewIfNeeded();await settings(other).click();await waitVisible(other,dock(other));await shot(other,"preferences-after-revoke");
    await record({grant:true,grantPersisted:true,revoke:true,crossTabRevoke:true,keyboard:true,reducedMotion:true,stats:stats()});
    await c.close();
  }
  if(cases.has("forms")) {
    const {c,stats}=await localContext(390,844);const p=await c.newPage();
    await waitReady(p,"/contact");
    const field=p.locator("[data-action-form] input:not([type=hidden])").first();
    await field.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));await field.focus();await noBanner(p);await p.waitForTimeout(300);
    assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute("data-analytics-dock")),false);
    assert.equal(await choice(p),null);assert.equal(stats().tagRequests,0);
    assert.ok(await field.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===e||e.contains(hit)}));
    await shot(p,"contact-no-obstruction");
    await waitReady(p,"/privacy#analytics-preferences");const target=settings(p);assert.equal(await target.count(),1);
    await target.scrollIntoViewIfNeeded();await target.click();await waitVisible(p,dock(p));assert.equal(await dock(p).getByRole("link",{name:"Политика конфиденциальности"}).getAttribute("href"),"/privacy");
    await record({formUnobstructed:true,privacyAnchor:true,stats:stats()});
    await c.close();
  }
  console.log("Consent browser QA PASS",JSON.stringify(report));
} finally {
  await writeFile(path.join(evidence,"result.json"),JSON.stringify(report,null,2));
  await browser.close();
}

