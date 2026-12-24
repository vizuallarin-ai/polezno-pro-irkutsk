import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
const base=new URL(process.env.OWNER_VISUAL_BASE||"http://127.0.0.1:3176");
assert.equal(base.href,"http://127.0.0.1:3176/");
const sha=process.env.OWNER_VISUAL_SHA;
assert.match(sha||"",/^[a-f0-9]{40}$/);
const creds=JSON.parse(await fs.readFile(process.env.OWNER_VISUAL_CREDENTIALS,"utf8"));
const out=process.env.OWNER_VISUAL_SCREENSHOTS;
assert(out&&out.includes("OWNER_CONTROL_VISUAL"));await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const report={sha,geometry:[],roles:[],badge:false};
const localRoute=route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort();
try{
 const anon=await browser.newContext();await anon.route("**/*",localRoute);
 const health=await anon.request.get(base+"api/health");assert.equal(health.status(),200);
 const identity=await health.json();assert.equal(identity.commitSha,sha);assert.equal(identity.database,"up");assert.equal(identity.identityComplete,true);assert.equal(identity.worktreeDirty,false);
 assert.equal((await anon.request.get(base+"api/admin/owner-inbox")).status(),403);
 assert.equal((await anon.request.get(base+"api/admin/owner-push")).status(),403);
 const anonPage=await anon.newPage();await anonPage.goto(base+"owner-control/inbox");await anonPage.waitForURL(/\/admin\/login/);await anonPage.close();
 const ids=[];
 if(process.env.OWNER_VISUAL_REUSE_SUBMISSION==="1"){ const existing=await browser.newContext();const a=creds.owner;const login=await existing.request.post(base+"api/users/login",{data:{email:a.email,password:a.password}});assert.equal(login.status(),200);const inbox=await (await existing.request.get(base+"api/admin/owner-inbox")).json();assert.equal(inbox.unread,2);ids.push(...inbox.events.map(e=>e.leadId));assert.equal(ids.length,2);await existing.close(); } else for(let i=0;i<2;i++){
  const result=await anon.request.post(base+"api/public/leads",{headers:{referer:base+"events"},data:{name:"Synthetic visual event "+i,contact:"visual-"+i+"@example.invalid",email:"visual-"+i+"@example.invalid",requestType:"event_interest",sourceType:"event",source:"event",sourceBlock:"event-cta",message:"Synthetic event request",consentAccepted:true,_formStartedAt:Date.now()-4000}});
  assert.equal(result.status(),200,await result.text());ids.push((await result.json()).id);
 }
 await anon.close();
 for(const role of ["editor","developer","owner"]){
  const c=await browser.newContext({viewport:{width:1440,height:1000}});await c.route("**/*",localRoute);
  const a=creds[role];assert(a&&a.email.endsWith("@example.invalid"));
  const login=await c.request.post(base+"api/users/login",{data:{email:a.email,password:a.password}});assert.equal(login.status(),200);
  const inbox=await c.request.get(base+"api/admin/owner-inbox");const push=await c.request.get(base+"api/admin/owner-push");
  const page=await c.newPage();
  await page.goto(base+"admin");await page.waitForFunction(()=>document.querySelectorAll("[data-today-workspace]").length===1);await page.locator("[data-today-workspace]:visible").waitFor({timeout:30000});
  const roleExpected=role==="owner"?"admin":role;assert.equal(await page.locator("[data-today-workspace]:visible").getAttribute("data-role"),roleExpected);
  assert.equal(await page.getByRole("link",{name:/Предпросмотр сайта/}).count(),1);
  assert.equal(await page.locator("a[href='/owner-control/inbox']").count(),role==="owner"?1:0);
  assert.equal(await page.locator("[data-owner-install-offer]").count(),role==="owner"?1:0);
  assert.equal(await page.locator("a[href='/owner-control/inbox#install']").count(),role==="owner"?1:0);
  if(role!=="owner"){
   assert.equal(inbox.status(),403);assert.equal(push.status(),403);
   await page.goto(base+"owner-control/inbox");await page.waitForURL(/\/admin(?:\/login)?(?:\?.*)?$/);assert.equal(await page.locator("[data-owner-unread]").count(),0);report.roles.push({role,denied:true,today:true,preview:true});await c.close();continue;
  }
  assert.equal(inbox.status(),200);assert.equal((await inbox.json()).unread,2);
  assert.equal(push.status(),200);assert.deepEqual(await push.json(),{enabled:false});
  const ack=await c.request.post(base+"api/admin/owner-inbox",{headers:{origin:base.origin},data:{leadId:ids[0]}});assert.equal(ack.status(),200);
  const shell=await page.goto(base+"owner-control/inbox");assert.equal(shell.status(),200);assert.match(shell.headers()["cache-control"],/no-store/);
  await page.locator('[data-owner-unread="1"]').waitFor();await page.getByRole("region",{name:"Непрочитанные",exact:true}).waitFor();await page.getByRole("region",{name:"Прочитанные",exact:true}).waitFor();
  assert.equal(await page.getByText("Push пока недоступен.",{exact:false}).count(),1);
  await page.locator("#install").waitFor();
  await page.evaluate(()=>{
    window.ownerInstallPromptCalls=0;
    const event=new Event("beforeinstallprompt",{cancelable:true});
    Object.defineProperties(event,{
      prompt:{value:async()=>{window.ownerInstallPromptCalls++;}},
      userChoice:{value:Promise.resolve({outcome:"dismissed"})}
    });
    window.dispatchEvent(event);
  });
  const install=page.getByRole("button",{name:"Установить приложение",exact:true});
  await install.waitFor();
  assert.equal(await page.evaluate(()=>window.ownerInstallPromptCalls),0);
  await install.click();
  await page.getByText("Установка отменена.",{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>window.ownerInstallPromptCalls),1);
  assert.equal(await install.count(),0);
  assert.equal(await page.getByRole("button",{name:"Разрешить уведомления"}).count(),0);
  assert(!await page.content().then(s=>s.includes("@example.invalid")));
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:width>=1000?1000:844});await page.evaluate(()=>document.fonts.ready);
   const fit=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
   const targets=await page.evaluate(()=>[...document.querySelectorAll("main button, main a")].filter(x=>x.getBoundingClientRect().width>0).map(x=>({text:(x.textContent||"").trim(),h:Math.round(x.getBoundingClientRect().height)})));
   assert(fit,"overflow "+width);assert(targets.every(x=>x.h>=44),"touch targets "+JSON.stringify(targets));
   await page.screenshot({path:path.join(out,"owner-control-"+width+".png"),fullPage:true});
   report.geometry.push({width,fit,touchTargets:targets.length,minHeight:Math.min(...targets.map(t=>t.h))});
  }
  await page.getByRole("button",{name:/Обновить/}).click();await page.locator('[data-owner-unread="1"]').waitFor();
  const badgePage=await c.newPage();
  await badgePage.addInitScript(()=>{window.badgeCalls=[];const m=window.matchMedia.bind(window);window.matchMedia=q=>q==="(display-mode: standalone)"?{matches:true,media:q,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return true}}:m(q);Object.defineProperty(navigator,"setAppBadge",{value:async count=>window.badgeCalls.push(count)});Object.defineProperty(navigator,"clearAppBadge",{value:async()=>window.badgeCalls.push("clear")});});
  await badgePage.goto(base+"owner-control/inbox");await badgePage.locator('[data-owner-unread="1"]').waitFor();await badgePage.waitForFunction(()=>window.badgeCalls.includes(1));
  await badgePage.getByRole("region",{name:"Непрочитанные",exact:true}).getByRole("button",{name:"Прочитано",exact:true}).click();
  await badgePage.locator('[data-owner-unread="0"]').waitFor();await badgePage.waitForFunction(()=>window.badgeCalls.at(-1)==="clear");
  const registrations=await badgePage.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname));
  assert(registrations.includes("/owner-control/"));assert.deepEqual(await badgePage.evaluate(()=>caches.keys()),[]);
  report.badge=true;report.roles.push({role,today:true,preview:true,privateShell:true});
  await c.close();
 }
}finally{await browser.close();}
console.log(JSON.stringify(report));
