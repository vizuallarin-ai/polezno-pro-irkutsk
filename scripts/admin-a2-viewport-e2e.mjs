import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
const base=new URL(process.env.DEV06_BASE_URL||"http://127.0.0.1:3172");
const sha=process.env.DEV06_EXPECTED_SHA;
assert.ok(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&!base.username&&!base.password&&base.pathname==="/"&&!base.search&&!base.hash);
assert.match(sha||"",/^[a-f0-9]{40}$/);
const health=await fetch(new URL("/api/health",base)).then(r=>r.json());
assert.equal(health.commitSha,sha);assert.equal(health.database,"up");assert.equal(health.identityComplete,true);assert.equal(health.worktreeDirty,false);
const browser=await chromium.launch({headless:true});
const out=process.env.DEV06_SCREENSHOTS;
if(out)await fs.mkdir(out,{recursive:true});
const rows=[];
try{
 const anon=await browser.newContext();const ap=await anon.newPage();await ap.goto(new URL("/admin/page-preview",base).href);
 assert.match(ap.url(),/\/admin\/login/);assert.equal(await ap.locator("[data-dev06]").count(),0);await anon.close();
 for(const role of ["OWNER","EDITOR","DEVELOPER"]){
  const email=process.env["DEV06_"+role+"_EMAIL"],password=process.env["DEV06_"+role+"_PASSWORD"];assert.ok(email&&password);
  const c=await browser.newContext({viewport:{width:1440,height:1000}});
  const rejected=[];
  await c.route("**/*",route=>{const u=new URL(route.request().url());if(u.origin!==base.origin){rejected.push(u.origin);return route.abort();}return route.continue();});
  const login=await c.request.post(new URL("/api/users/login",base).href,{data:{email,password}});
  assert.equal(login.status(),200);
  const page=await c.newPage();await page.goto(new URL("/admin",base).href);
  await page.getByRole("link",{name:/Предпросмотр сайта/}).click();
  await page.locator("[data-dev06]").waitFor();
  assert.match(page.url(),/\/admin\/page-preview/);
  const frame=page.locator("iframe");
  assert.equal(await frame.getAttribute("sandbox"),"allow-same-origin");
  await page.locator("#preview-field").selectOption("home_hero_title");
  await page.getByRole("status").filter({hasText:"Выбранное поле выделено"}).waitFor();
  assert.equal(await page.locator("[data-selected-field] a").getAttribute("href"),"/admin/globals/public-headings");
  assert.equal(await frame.getAttribute("src"),"/");
  for(const size of [1440,390,320]){
   await page.setViewportSize({width:size,height:1000});
   await page.locator("button[data-width='"+size+"']").click();
   await page.waitForFunction(w=>document.querySelector("iframe")?.contentWindow?.innerWidth===w,size);
   assert.equal(await page.locator("button[data-width='"+size+"']").getAttribute("aria-pressed"),"true");
   const fit=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);
   assert.ok(fit,role+" horizontal overflow "+size);
   if(out&&role==="OWNER")await page.screenshot({path:path.join(out,"preview-"+size+".png"),fullPage:true});
   rows.push({role,width:size,fit,slot:true});
  }
  await page.locator("#preview-page").selectOption("unavailable");
  assert.equal(await page.locator("iframe").count(),0);
  await page.locator("#preview-search").fill("articles:title");
  await page.locator("#preview-field").selectOption("articles:title");
  assert.equal(await page.locator("[data-selected-field] a").getAttribute("href"),"/admin/collections/articles");
  if(role==="EDITOR"){
   await page.locator("#preview-search").fill("site-settings:authorPhoto");
   assert.equal(await page.locator("[data-selected-field]").count(),0);
  }
  await c.close();
 }
}finally{await browser.close();}
console.log(JSON.stringify({sha,anonymous:true,rows}));
