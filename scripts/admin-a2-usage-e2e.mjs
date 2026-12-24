import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright";
const base=new URL(process.env.DEV07_BASE_URL||"http://127.0.0.1:3173");
const sha=process.env.DEV07_EXPECTED_SHA;
assert.ok(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&!base.username&&!base.password&&base.pathname==="/"&&!base.search&&!base.hash);
assert.match(sha||"",/^[a-f0-9]{40}$/);
const ids=JSON.parse(await readFile(process.env.DEV07_FIXTURE_IDS,"utf8"));
for(const k of ["media","privateMedia","unusedMedia","article","draft","photo"])assert.ok(Number.isSafeInteger(ids[k])&&ids[k]>0);
const health=await fetch(new URL("/api/health",base)).then(r=>r.json());assert.equal(health.commitSha,sha);assert.equal(health.database,"up");assert.equal(health.worktreeDirty,false);
const api=(field,record,q)=>new URL("/api/admin/page-fields/records?"+new URLSearchParams({field,...(record?{record:String(record)}:{}),...(q?{q}:{})}),base).href;
const anon=await fetch(api("articles:title",ids.article));assert.equal(anon.status,401);assert.match(anon.headers.get("cache-control"),/private.*no-store/i);
const browser=await chromium.launch({headless:true});const rows=[];
const out=process.env.DEV07_SCREENSHOTS;if(out)await mkdir(out,{recursive:true});
try{
 for(const role of ["OWNER","EDITOR","DEVELOPER"]){
  const email=process.env["DEV07_"+role+"_EMAIL"],password=process.env["DEV07_"+role+"_PASSWORD"];assert.ok(email&&password);
  const c=await browser.newContext({viewport:{width:1440,height:1000}});
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  const login=await c.request.post(new URL("/api/users/login",base).href,{data:{email,password}});assert.equal(login.status(),200);
  const get=async(field,id,status=200)=>{const response=await c.request.get(api(field,id));assert.equal(response.status(),status,field+" record "+id);assert.match(response.headers()["cache-control"],/private.*no-store/i);return response.json();};
  const list=await get("media:editorialCrop");assert.ok(list.records.some(r=>r.id===String(ids.media)));assert.ok(!list.records.some(r=>r.id===String(ids.privateMedia)));
  await get("media:editorialCrop",ids.privateMedia,404);
  await get("site-settings:authorPhoto",null,404);
  const art=(await get("articles:title",ids.article)).detail;assert.equal(art.previewHref,"/explore/dev07-river-story");assert.equal(art.editHref,"/admin/collections/articles/"+ids.article);assert.equal(art.readiness,"verified-public");
  const draft=(await get("articles:title",ids.draft)).detail;assert.equal(draft.previewHref,undefined);assert.equal(draft.editHref,"/admin/collections/articles/"+ids.draft);
  if(ids.privateArticle){const blocked=(await get("articles:title",ids.privateArticle)).detail;assert.equal(blocked.previewHref,undefined);}
  const photo=(await get("photos:image",ids.photo)).detail;assert.equal(photo.previewHref,"/explore/photos/dev07-river-photo");
  const media=(await get("media:editorialCrop",ids.media)).detail;assert.equal(media.media.usageStatus,"checked");assert.equal(media.media.crop,"configured");assert.equal(media.media.file,"public-ready");assert.equal(media.editHref,"/admin/collections/media/"+ids.media);
  assert.ok(media.media.uses.some(u=>u.href==="/explore/dev07-river-story"&&u.crop==="supported"));
  assert.ok(media.media.uses.some(u=>u.href==="/explore/photos/dev07-river-photo"&&u.crop==="original"&&u.rights==="confirmed-photo"));
  assert.ok(media.media.uses.some(u=>u.href==="/explore/photos"&&u.crop==="supported"));
  assert.ok(media.media.uses.some(u=>u.href==="/"&&u.rights==="confirmed-photo"));
  assert.equal(media.media.uses.some(u=>u.editHref==="/admin/globals/site-settings"),role!=="EDITOR");
  assert.doesNotMatch(JSON.stringify(media),/ownerMediaId|sourceReference|private-picture|submittedBy|leadNotificationEmail|"url":/i);
  const unused=(await get("media:editorialCrop",ids.unusedMedia)).detail;assert.equal(unused.media.usageStatus,"checked");assert.equal(unused.media.uses.length,0);assert.equal(unused.media.partial,true);
  if(role==="OWNER"){
   const page=await c.newPage();await page.goto(new URL("/admin/page-preview",base).href);
   await page.locator("[data-dev06]").waitFor();await page.locator("#preview-page").selectOption("unavailable");await page.locator("#preview-search").fill("articles:title");await page.locator("#preview-field").selectOption("articles:title");
   await page.locator("#record-id").selectOption(String(ids.article));await page.locator("[data-record-id='"+ids.article+"']").waitFor();
   await page.getByRole("button",{name:"Предпросмотр записи"}).click();await page.locator("iframe").waitFor();
   assert.equal(await page.locator("iframe").getAttribute("src"),"/explore/dev07-river-story");
   const articleFrame=page.frameLocator("iframe");await articleFrame.getByRole("heading",{name:"DEV07 River story"}).waitFor();
   await page.locator("#preview-search").fill("media:editorialCrop");await page.locator("#preview-field").selectOption("media:editorialCrop");
   await page.locator("#record-id").selectOption(String(ids.media));await page.locator("[data-record-id='"+ids.media+"']").waitFor();
   await page.getByRole("button",{name:"Предпросмотр места"}).first().click();await page.locator("iframe").waitFor();
   for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:1000});await page.locator("button[data-width='"+width+"']").click();
    const fit=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);assert.ok(fit,"overflow "+width);
    if(width===1440)assert.equal(await page.locator("section[aria-label=\x27Предпросмотр опубликованной страницы\x27]").evaluate(el=>getComputedStyle(el).position),"sticky");
    if(width<1000){await page.getByRole("button",{name:"Предпросмотр места"}).first().click();await page.waitForFunction(()=>document.querySelector("[data-preview-width]")?.closest("section")?.getBoundingClientRect().top<innerHeight*0.75);await page.getByRole("button",{name:/К списку полей/}).waitFor();}
    await page.locator("[data-preview-ready=true]").waitFor();
    if(out)await page.screenshot({path:path.join(out,"record-usage-"+width+".png"),fullPage:true});
   }
   await page.close();
  }
  rows.push({role,published:true,draftBlocked:true,privateMediaBlocked:true,privateArticleBlocked:true,uses:media.media.uses.length});
  await c.close();
 }

 if(process.env.DEV07_REQUIRE_COORDINATOR==="1"){
  assert.ok(process.env.DEV07_COORDINATOR_EMAIL&&process.env.DEV07_COORDINATOR_PASSWORD,"coordinator fixture required for integrated gate");
  const c=await browser.newContext({viewport:{width:1440,height:1000}});
  const login=await c.request.post(new URL("/api/users/login",base).href,{data:{email:process.env.DEV07_COORDINATOR_EMAIL,password:process.env.DEV07_COORDINATOR_PASSWORD}});
  assert.equal(login.status(),200);assert.equal((await login.json()).user.role,"coordinator");
  for(const endpoint of [new URL("/api/admin/page-fields",base).href,api("articles:title",ids.article),api("media:editorialCrop")]){
   const r=await c.request.get(endpoint);assert.equal(r.status(),403);const body=await r.json();assert.equal(body.fields,undefined);assert.equal(body.records,undefined);assert.equal(body.detail,undefined);assert.match(r.headers()["cache-control"],/private.*no-store/i);
  }
  const page=await c.newPage();await page.goto(new URL("/admin/page-preview",base).href);
  await page.getByRole("heading",{name:"Доступ ограничен"}).waitFor();assert.equal(await page.locator("[data-dev06]").count(),0);
  await page.goto(new URL("/admin",base).href);await page.getByRole("heading",{name:"Сегодня"}).waitFor();
  assert.equal(await page.getByRole("link",{name:/Предпросмотр сайта/}).count(),0);
  assert.equal(await page.locator("[data-owner-install-offer]").count(),0);
  rows.push({role:"COORDINATOR",registryDenied:true,recordsDenied:true,previewDenied:true,ownerInstallHidden:true});
  await c.close();
 }
}finally{await browser.close();}
console.log(JSON.stringify({sha,anonymous:true,rows}));
