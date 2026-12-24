/** Local disposable synthetic DEV08 write and visible verification gate. Never point at a real site. */
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir} from "node:fs/promises";
import path from "node:path";
const base=new URL(process.env.DEV08_BASE_URL||"http://127.0.0.1:3181");
const sha=process.env.DEV08_EXPECTED_SHA;
assert.ok(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&!base.username&&!base.password&&base.pathname==="/"&&!base.search&&!base.hash&&Number(base.port)>=3180);
assert.match(sha||"",/^[a-f0-9]{40}$/);assert.equal(process.env.DEV08_ALLOW_SYNTHETIC_WRITE,sha);
const health=await fetch(new URL("/api/health",base)).then(r=>r.json());assert.equal(health.commitSha,sha);assert.equal(health.database,"up");assert.equal(health.worktreeDirty,false);assert.equal(health.identityComplete,true);
const endpoint=new URL("/api/admin/page-fields/heading",base).href;
const getURL=field=>endpoint+"?"+new URLSearchParams({field});
const native=new URL("/api/globals/public-headings",base).href;
const title="home_hero_title",subtitle="home_hero_subtitle";
const browser=await chromium.launch({headless:true});
const contexts=[];
try{
 async function login(role){
  const email=process.env["DEV08_"+role+"_EMAIL"],password=process.env["DEV08_"+role+"_PASSWORD"];
  assert.ok(email&&password&&email.endsWith(".invalid"),"Disposable role fixture required "+role);
  const c=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(c);
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  const r=await c.request.post(new URL("/api/users/login",base).href,{data:{email,password}});
  assert.equal(r.status(),200);assert.equal((await r.json()).user.role,role==="OWNER"?"admin":role.toLowerCase());return c;
 }
 async function snap(c,field){const r=await c.request.get(getURL(field));assert.equal(r.status(),200);assert.match(r.headers()["cache-control"],/private.*no-store/i);return (await r.json()).snapshot;}
 async function save(c,field,expected,value,origin=base.origin){return c.request.patch(endpoint,{headers:{origin,"content-type":"application/json"},data:{field,expected,value}});}
 const owner=await login("OWNER"),editor=await login("EDITOR"),developer=await login("DEVELOPER"),coordinator=await login("COORDINATOR");
 const anon=await browser.newContext();contexts.push(anon);await anon.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());assert.equal((await anon.request.get(getURL(title))).status(),401);
 if(process.env.DEV08_SCREENSHOTS)await mkdir(process.env.DEV08_SCREENSHOTS,{recursive:true});
 const original=await snap(owner,title),originalSubtitle=await snap(editor,subtitle);
 assert.equal((await save(anon,title,original.version,"blocked")).status(),401);
 assert.equal((await coordinator.request.get(getURL(title))).status(),403);
 assert.ok([401,403].includes((await coordinator.request.post(native,{headers:{origin:base.origin,"content-type":"application/json"},data:{[title]:"blocked native"}})).status()));
 assert.ok([401,403].includes((await coordinator.request.get(native+"/versions?limit=1")).status()));
 assert.equal((await save(coordinator,title,original.version,"blocked")).status(),403);
 assert.equal((await save(owner,title,original.version,"blocked","https://example.invalid")).status(),403);
 assert.equal((await owner.request.get(getURL("articles:title"))).status(),404);
 assert.equal((await owner.request.get(getURL("site-settings:authorPhoto"))).status(),404);
 assert.equal((await owner.request.patch(endpoint,{headers:{origin:base.origin,"content-type":"application/json"},data:{field:title,expected:original.version,value:"x",extra:true}})).status(),400);
 const one="DEV08 First line\nDEV08 Second line",two="DEV08 Independent subtitle";
 const writes=await Promise.all([save(owner,title,original.version,one.replace("\n","\r\n")),save(editor,subtitle,originalSubtitle.version,two)]);
 if(writes[0].status()===409&&!(await writes[0].json()).snapshot)writes[0]=await save(owner,title,original.version,one);
 if(writes[1].status()===409&&!(await writes[1].json()).snapshot)writes[1]=await save(editor,subtitle,originalSubtitle.version,two);
 assert.equal(writes[0].status(),200);assert.equal(writes[1].status(),200);
 const a=await snap(owner,title),b=await snap(editor,subtitle);assert.equal(a.value,one);assert.equal(b.value,two);
 const versions=await owner.request.get(native+"/versions?limit=20&sort=-updatedAt");assert.equal(versions.status(),200);
 const versionRows=(await versions.json()).docs;const restore=versionRows.find(v=>v.version?.[title]===one&&v.version?.[subtitle]===two);
 assert.ok(restore?.id,"Native version contains independent saved fields");
 const contenders=await Promise.all([save(owner,title,a.version,"DEV08 Concurrent A"),save(editor,title,a.version,"DEV08 Concurrent B")]);
 const accepted=contenders.filter(r=>r.status()===200),rejected=contenders.filter(r=>r.status()===409);
 assert.equal(accepted.length,1);assert.equal(rejected.length,1);
 let conflict=await rejected[0].json();
 if(!conflict.snapshot){const retry=await save(developer,title,a.version,"blocked stale retry");assert.equal(retry.status(),409);conflict=await retry.json();}
 assert.ok(conflict.snapshot);assert.notEqual(conflict.snapshot.version,a.version);assert.equal((await snap(owner,subtitle)).value,two);
 const previous=await snap(owner,title);
 const beforeNoOp=(await (await owner.request.get(native+"/versions?limit=25")).json()).docs.map(v=>v.id);
 const unchanged=await save(owner,title,previous.version,previous.value);assert.equal(unchanged.status(),200);assert.equal((await unchanged.json()).changed,false);
 const afterNoOp=(await (await owner.request.get(native+"/versions?limit=25")).json()).docs.map(v=>v.id);assert.deepEqual(afterNoOp,beforeNoOp);
 const nativeUpdate=await editor.request.post(native,{headers:{origin:base.origin,"content-type":"application/json"},data:{[subtitle]:"DEV08 native partial"}});
 assert.equal(nativeUpdate.status(),200);assert.equal((await snap(owner,title)).value,previous.value);assert.equal((await snap(owner,subtitle)).value,"DEV08 native partial");

const browserRows=[];
 async function verifyVisible(page,size,text){
  await page.getByRole("status").filter({hasText:"Сохранённый текст подтверждён на опубликованной странице."}).waitFor({timeout:30000});
  const frame=page.frames().find(f=>f.parentFrame()&&new URL(f.url()).pathname==="/");assert.ok(frame);
  await frame.waitForFunction(w=>window.innerWidth===w,size);
  const heading=frame.locator('[data-content-key="home_hero_title"]').first();
  assert.equal(await heading.textContent(),text);assert.ok(await heading.isVisible());
  if(size<=390)await page.waitForFunction(()=>{const box=document.querySelector("[data-preview-width]")?.getBoundingClientRect();return !!box&&box.top<window.innerHeight&&box.bottom>0;});
  assert.ok(await frame.evaluate(()=>{try{void parent.document.title;return false;}catch{return true;}}));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),"Outer viewport has horizontal overflow "+size);
  // A separate public navigation without admin session proves visible cache invalidation.
  const publicPage=await anon.newPage();await publicPage.goto(new URL("/",base).href);
  assert.equal(await publicPage.locator('[data-content-key="home_hero_title"]').first().textContent(),text);
  await publicPage.close();
 }
 for(const [role,c,size] of [["owner",owner,1440],["editor",editor,390],["developer",developer,320]]){
  const page=await c.newPage();await page.setViewportSize({width:size,height:1000});
  await page.goto(new URL("/admin/page-preview",base).href);await page.locator("[data-dev06]").waitFor();
  await page.locator("button[data-width='"+size+"']").click();
  await page.locator("#preview-field").selectOption(title);
  const section=page.locator("[data-heading-editor="+title+"]");await section.waitFor();
  const textarea=section.locator("#heading-value");await textarea.waitFor();
  const initial=await snap(c,title);assert.equal(await textarea.inputValue(),initial.value);
  const submit=section.getByRole("button",{name:"Сохранить опубликованный текст"});
  const text="DEV08 "+role+" "+size+" first line\nDEV08 "+role+" second line";
  await textarea.fill(text);
  // One stale UI transaction must preserve the draft and require an explicit rebase.
  if(role==="owner"){
   const remote=await save(developer,title,initial.version,"DEV08 External writer");
   assert.equal(remote.status(),200);
   await submit.click();
   const conflict=section.locator("pre");
   await conflict.waitFor();assert.equal(await conflict.textContent(),"DEV08 External writer");
   assert.equal(await textarea.inputValue(),text);assert.equal(await submit.isDisabled(),true);
   if(process.env.DEV08_SCREENSHOTS)await page.screenshot({path:path.join(process.env.DEV08_SCREENSHOTS,"heading-conflict-1440.png"),fullPage:true});
   await section.getByRole("button",{name:"Оставить мой вариант после сравнения"}).click();
   assert.equal(await textarea.inputValue(),text);
  }
  await submit.click();await verifyVisible(page,size,text);
  const saved=await snap(c,title);assert.equal(saved.value,text);
  if(process.env.DEV08_SCREENSHOTS)await page.screenshot({path:path.join(process.env.DEV08_SCREENSHOTS,"heading-saved-"+size+".png"),fullPage:true});
  browserRows.push({role,width:size,visibleHash:true,publicRender:true,horizontalFit:true});await page.close();
 }
 // Existing native whole-global restoration path; only on this disposable fixture.
 const restored=await owner.request.post(native+"/versions/"+encodeURIComponent(String(restore.id)),{headers:{origin:base.origin}});
 assert.equal(restored.status(),200);assert.equal((await snap(owner,title)).value,one);assert.equal((await snap(owner,subtitle)).value,two);
 // Retention: append 26 distinct, valid versions and verify the configured 25-version cap.
 for(let i=0;i<26;i++){
  const current=await snap(developer,subtitle);
  const result=await save(developer,subtitle,current.version,"DEV08 retention "+i);assert.equal(result.status(),200);
 }
 const finalVersions=await owner.request.get(native+"/versions?limit=100");assert.equal(finalVersions.status(),200);
 const retained=await finalVersions.json();assert.equal(retained.totalDocs,25);assert.equal(retained.docs.length,25);
 assert.equal((await snap(owner,title)).value,one);assert.equal((await snap(owner,subtitle)).value,"DEV08 retention 25");
 const current=await snap(developer,subtitle);const reset=await save(developer,subtitle,current.version," \r\n ");assert.equal(reset.status(),200);
 assert.equal((await snap(owner,subtitle)).value,originalSubtitle.defaultValue);
 console.log(JSON.stringify({sha,anonymousDenied:true,coordinatorDenied:true,crossOriginDenied:true,lf:true,independentFields:true,staleConflict:true,noOp:true,nativePartial:true,nativeVersionRestore:true,retention25:true,visibleHash:true,browserRows}));
}finally{for(const c of contexts)await c.close();await browser.close();}
