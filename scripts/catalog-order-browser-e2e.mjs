import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,mkdir} from "node:fs/promises";
const base=new URL("http://127.0.0.1:3234/");
const sha=process.env.CATALOG_EXPECTED_SHA;
assert.match(sha||"",/^[a-f0-9]{40}$/);
assert.equal(process.env.CATALOG_ALLOW_WRITE,sha);
const health=await fetch(new URL("api/health",base)).then(r=>r.json());
assert.equal(health.commitSha,sha);assert.equal(health.worktreeDirty,false);assert.equal(health.identityComplete,true);assert.equal(health.database,"up");
const ids=JSON.parse(await readFile("catalog-fixture-ids.json","utf8"));
const password=process.env.CATALOG_USER_PASSWORD;assert.ok(password);
const screenshotDir=process.env.CATALOG_SCREENSHOTS; if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
const browser=await chromium.launch({headless:true});
const contexts=[];
const temporaryPublished=[];
try {
 async function session(role,options={}){
  const c=await browser.newContext({viewport:{width:1440,height:1000},...options});contexts.push(c);
  await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(role){const response=await c.request.post(new URL("api/users/login",base).href,{data:{email:"catalog-"+role+"@example.invalid",password}});assert.equal(response.status(),200);assert.equal((await response.json()).user.role,role);}
  return c;
 }
 const owner=await session("admin"),editor=await session("editor"),developer=await session("developer"),coordinator=await session("coordinator"),anon=await session();
 async function list(c,collection){
  const r=await c.request.get(new URL("api/"+collection+"?sort=_order&depth=0&limit=100",base).href);assert.equal(r.status(),200);return (await r.json()).docs;
 }
 async function read(c,collection,id){
  const r=await c.request.get(new URL("api/"+collection+"/"+id+"?depth=0",base).href);assert.equal(r.status(),200);return r.json();
 }
 async function reorder(c,collection,source,target,direction="less"){
  return c.request.post(new URL("api/reorder",base).href,{headers:{origin:base.origin},data:{collectionSlug:collection,docsToMove:[source.id],newKeyWillBe:direction,orderableFieldName:"_order",target:{id:target.id,key:target._order}}});
 }
 async function waitOrder(c,collection,expected){
  for(let i=0;i<60;i++){const docs=await list(c,collection);if(JSON.stringify(docs.slice(0,expected.length).map(x=>x.id))===JSON.stringify(expected))return docs;await new Promise(r=>setTimeout(r,300));}
  throw Error("Order not persisted "+collection+" "+JSON.stringify(expected));
 }
 function invariant(doc){const {_order,recommended,updatedAt,...rest}=doc;return rest;}
 const rBefore=await list(owner,"routes"),eBefore=await list(owner,"excursions");
 assert.deepEqual(rBefore.slice(0,4).map(x=>x.id),ids.routes);
 assert.deepEqual(eBefore.slice(0,4).map(x=>x.id),ids.excursions);
 for(const c of [anon,coordinator]) assert([401,403].includes((await reorder(c,"routes",rBefore[0],rBefore[1],"greater")).status()));
 // Mouse drag in stock collection list (the actual admin entry).
 const page=await owner.newPage();await page.goto(new URL("admin/collections/routes",base).href);
 const rows=page.locator("tbody tr").filter({has:page.locator(".cell-_dragHandle")});
 await rows.first().waitFor({timeout:30000});
 const drag=rows.nth(0).locator(".cell-_dragHandle > div"), target=rows.nth(1).locator(".cell-_dragHandle > div");
 const from=await drag.boundingBox(),to=await target.boundingBox();assert(from&&to);
 await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(from.x+from.width/2,from.y+from.height/2+10,{steps:3});await page.mouse.move(from.x+from.width/2,to.y+to.height/2,{steps:15});await page.mouse.up();
 await waitOrder(owner,"routes",[ids.routes[1],ids.routes[0],ids.routes[2]]);
 assert.deepEqual(invariant(await read(owner,"routes",ids.routes[0])),invariant(rBefore[0]),"route move changed unrelated work");
 await page.reload();await rows.first().waitFor();assert((await rows.first().innerText()).includes(rBefore[1].title));
 if(screenshotDir)await page.screenshot({path:screenshotDir+"/admin-routes-reordered.png",fullPage:true});
 // Keyboard drag in another actual native collection list.
 const ep=await editor.newPage();await ep.goto(new URL("admin/collections/excursions",base).href);
 const erows=ep.locator("tbody tr").filter({has:ep.locator(".cell-_dragHandle")});await erows.first().waitFor({timeout:30000});
 const handle=erows.nth(1).locator(".cell-_dragHandle > div");await handle.focus();await ep.keyboard.press("Space");await ep.waitForTimeout(350);await ep.keyboard.press("ArrowUp");await ep.waitForTimeout(350);await ep.keyboard.press("Space");
 await waitOrder(editor,"excursions",[ids.excursions[1],ids.excursions[0],ids.excursions[2]]);
 assert.deepEqual(invariant(await read(editor,"excursions",ids.excursions[1])),invariant(eBefore[1]),"tour move changed unrelated work");
 if(screenshotDir)await ep.screenshot({path:screenshotDir+"/admin-excursions-keyboard.png",fullPage:true});
 // Real mobile touch drag via Chromium touch events, then return to expected rank.
 const touch=await session("editor",{viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const touchPage=await touch.newPage();await touchPage.goto(new URL("admin/collections/excursions",base).href);
 const touchRows=touchPage.locator("tbody tr").filter({has:touchPage.locator(".cell-_dragHandle")});await touchRows.first().waitFor({timeout:30000});
 const touchFrom=touchRows.nth(1).locator(".cell-_dragHandle > div"),touchTo=touchRows.nth(2).locator(".cell-_dragHandle > div");
 await touchFrom.scrollIntoViewIfNeeded();
 const tf=await touchFrom.boundingBox(),tt=await touchTo.boundingBox();assert(tf&&tt);
 const cdp=await touch.newCDPSession(touchPage);
 const x=tf.x+tf.width/2,y=tf.y+tf.height/2,endY=tt.y+tt.height/2;
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});await touchPage.waitForTimeout(300);
 for(let n=1;n<=10;n++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y+(endY-y)*n/10}]});await touchPage.waitForTimeout(30);}
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 const touched=await waitOrder(editor,"excursions",[ids.excursions[1],ids.excursions[2],ids.excursions[0]]);
 if(screenshotDir)await touchPage.screenshot({path:screenshotDir+"/admin-excursions-touch.png",fullPage:true});
 assert.equal((await reorder(developer,"excursions",touched[2],touched[1])).status(),200);
 await waitOrder(developer,"excursions",[ids.excursions[1],ids.excursions[0],ids.excursions[2]]);
 // Authorized developer writes native reorder (normal API with ACL).
 const rr=await list(developer,"routes");assert.equal((await reorder(developer,"routes",rr[2],rr[0])).status(),200);await waitOrder(developer,"routes",[ids.routes[2],ids.routes[1],ids.routes[0]]);
 const invalid=await developer.request.patch(new URL("api/routes/"+ids.routes[0],base).href,{data:{_order:"bogus!"}});assert.equal(invalid.status(),400);
 // Recommendation field through stock admin edit form.
 await page.goto(new URL("admin/collections/routes/"+ids.routes[2],base).href);
 const checkbox=page.locator('input[name="recommended"]');await checkbox.waitFor({timeout:30000,state:"attached"});await checkbox.check({force:true});
 const save=page.locator("#action-save");await save.click();await page.waitForTimeout(1000);
 let record;for(let i=0;i<40;i++){record=await read(owner,"routes",ids.routes[2]);if(record.recommended===true)break;await page.waitForTimeout(250);}
 assert.equal(record.recommended,true);
 assert.equal((await read(owner,"routes",ids.routes[1])).recommended,false);
 const tour=await editor.request.patch(new URL("api/excursions/"+ids.excursions[1],base).href,{data:{recommended:true}});assert.equal(tour.status(),200);
 assert.equal((await read(owner,"excursions",ids.excursions[1])).isFeatured,true);
 // Native version restore must not restore an old order.
 const versions=await owner.request.get(new URL("api/routes/versions?limit=100&sort=createdAt&where[parent][equals]="+ids.routes[2],base).href);
 assert.equal(versions.status(),200);const history=(await versions.json()).docs;assert(history.length>=2);
 const current=await read(owner,"routes",ids.routes[2]);const old=history.find(v=>v.version?._order!==current._order);assert(old);
 const restore=await owner.request.post(new URL("api/routes/versions/"+old.id,base).href,{headers:{origin:base.origin}});assert.equal(restore.status(),200);
 const restored=await read(owner,"routes",ids.routes[2]);assert.equal(restored._order,current._order);assert.equal(restored.recommended,old.version.recommended);
 // Restore visible recommendation for public screenshot after version test.
 assert.equal((await owner.request.patch(new URL("api/routes/"+ids.routes[2],base).href,{data:{recommended:true}})).status(),200);
 // Both actual private-cover fixtures were archived before the build; publish temporarily
 // to prove the corrected public readers reject them even if recommended.
 for(const [collection,slug] of [["routes","catalog-private-route"],["excursions","catalog-private-tour"]]){
  const doc=(await list(owner,collection)).find(x=>x.slug===slug);assert(doc&&doc.status==="archived");
  const r=await owner.request.patch(new URL("api/"+collection+"/"+doc.id,base).href,{data:{status:"published",recommended:true}});assert.equal(r.status(),200);
  temporaryPublished.push([owner,collection,doc.id]);
 }
 assert.equal((await anon.request.get(new URL("excursions/catalog-private-tour",base).href)).status(),404);
 const publicMap=await anon.request.get(new URL("api/public/routes",base).href);assert.equal(publicMap.status(),200);
 const publicMapRows=await publicMap.json();assert.deepEqual(publicMapRows.map(x=>x.slug),["catalog-route-3","catalog-route-2","catalog-route-1"]);
 const expected=["catalog-route-3","catalog-route-2","catalog-route-1","catalog-excursion-2","catalog-excursion-1","catalog-excursion-3"];
 for(const width of [1440,390,320]){
  const publicPage=await anon.newPage();await publicPage.setViewportSize({width,height:1000});await publicPage.goto(new URL("map",base).href);
  const cards=publicPage.locator("article[data-editorial-card][data-card-kind=route],article[data-editorial-card][data-card-kind=excursion]");await cards.first().waitFor({timeout:30000});
  const slugs=await cards.locator("h2 a").evaluateAll(links=>links.map(a=>new URL(a.href).pathname.split("/").pop()));assert.deepEqual(slugs,expected);
  assert.equal(await cards.filter({hasText:"Рекомендуем"}).count(),2);
  assert.equal(await cards.filter({hasText:"Популярное"}).count(),0);
  assert(await publicPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"public horizontal overflow "+width);
  if(screenshotDir)await publicPage.screenshot({path:screenshotDir+"/public-catalog-"+width+".png",fullPage:true});
  const search=publicPage.getByRole("searchbox");await search.fill("Речной");await publicPage.waitForTimeout(200);
  assert.deepEqual(await cards.locator("h2 a").evaluateAll(links=>links.map(a=>new URL(a.href).pathname.split("/").pop())),expected.slice(0,3));await publicPage.close();
 }
 console.log("PASS native mouse, keyboard, touch, REST roles, geometry, versions, recommendation, public order, filter and widths");
} finally {for(const [c,collection,id] of temporaryPublished) {const r=await c.request.patch(new URL("api/"+collection+"/"+id,base).href,{data:{status:"archived"}});assert.equal(r.status(),200);} await Promise.all(contexts.map(c=>c.close()));await browser.close();}