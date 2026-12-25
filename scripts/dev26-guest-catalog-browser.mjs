/** DEV26 actual synthetic local browser, never production. */
import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {chromium} from "playwright";
const base=new URL(process.env.DEV26_BASE_URL),sha=process.env.DEV26_EXPECTED_SHA;
assert.equal(base.origin,"http://127.0.0.1:3217");assert.equal((await fetch(base.origin+"/api/health").then(r=>r.json())).commitSha,sha);
const ids=JSON.parse(readFileSync(process.env.DEV26_FIXTURE_IDS,"utf8"));
const b=await chromium.launch({headless:true}),out=process.env.DEV26_SCREENSHOTS;mkdirSync(out,{recursive:true});
const key="irkportal:guest-saved:v1",api="/api/public/traveler-catalog";
const guest=await b.newContext({viewport:{width:390,height:900},reducedMotion:"reduce"});
const staff=await b.newContext();
let mode="real",wire=[],requestCount=0,placeChanged=false,routeChanged=false;
const expected=[{kind:"place",id:String(ids.a)},{kind:"route",id:String(ids.route)}];
const restorePlace={title:ids.placeTitle,slug:ids.placeSlug,coordinates:{lat:52.28,lng:104.28},address:"Synthetic place",description:"Synthetic"};
async function patch(collection,id,data){const r=await staff.request.patch(base.origin+"/api/"+collection+"/"+id,{data});assert.equal(r.status(),200,await r.text());}
try{
 assert.equal((await staff.request.post(base.origin+"/api/users/login",{data:{email:"dev26-admin@example.invalid",password:"Synthetic-dev26-local-only-20261225!"}})).status(),200);
 await guest.addCookies([{name:"dev26-synthetic-cookie",value:"no-transmit",url:base.origin}]);
 await guest.route("**/*",async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base.origin)return route.abort();
  if(u.pathname!==api)return route.continue();
  requestCount++;const headers=await req.allHeaders();
  assert.equal(req.method(),"GET");assert.equal(u.search,"");assert.equal(req.postData(),null);assert(!headers.cookie?.includes("dev26-synthetic-cookie"));assert(!headers.referer);
  if(mode==="real")return route.continue();
  if(mode==="failed")return route.fulfill({status:503,json:{message:"Synthetic unavailable"}});
  if(mode==="malformed")return route.fulfill({status:200,json:{items:wire,partial:true}});
  if(mode==="duplicate")return route.fulfill({status:200,json:[...wire,wire[0]]});
  if(mode==="extra")return route.fulfill({status:200,json:[{...wire[0],unexpected:"synthetic extra"}]});
  if(mode==="oversize")return route.fulfill({status:200,json:Array.from({length:501},(_,i)=>({kind:"place",id:String(i+1),title:"Synthetic "+i,slug:"p-"+i}))});
  if(mode==="empty")return route.fulfill({status:200,json:[]});
  throw Error("Unknown synthetic intercept");
 });
 wire=await fetch(base.origin+api).then(r=>r.json());
 assert.equal(wire.length,3);assert(wire.every(x=>Object.keys(x).sort().join(",")==="id,kind,slug,title"));
 const page=await guest.newPage();
 await page.goto(base.origin+"/places/"+ids.placeSlug);
 const savePlace=page.locator('[data-traveler-save="place"]').getByRole("button",{name:"Сохранить у себя"});
 await savePlace.click();await page.locator('[data-traveler-save="place"]').getByRole("button",{name:"Сохранено у меня"}).waitFor();
 await page.goto(base.origin+"/map/"+ids.routeData.slug);
 const saveRoute=page.locator('[data-traveler-save="route"]').getByRole("button",{name:"Сохранить у себя"});
 await saveRoute.click();await page.locator('[data-traveler-save="route"]').getByRole("button",{name:"Сохранено у меня"}).waitFor();
 await page.goto(base.origin+"/my");
 const storage=async()=>JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key));
 const ready=async(title=ids.placeTitle)=>{await page.getByRole("link",{name:title,exact:true}).waitFor();await page.getByRole("link",{name:ids.routeData.title,exact:true}).waitFor();assert.deepEqual(await storage(),expected);};
 const focus=()=>page.evaluate(()=>window.dispatchEvent(new Event("focus")));
 await ready();
 for(const problem of ["failed","malformed","duplicate","extra","oversize"]){
  mode=problem;await focus();await page.getByRole("heading",{name:"Не удалось открыть каталог"}).waitFor();
  assert.equal(await page.getByText("Материал больше недоступен",{exact:true}).count(),0);
  assert.equal(await page.getByRole("link",{name:ids.placeTitle,exact:true}).count(),0);
  assert.deepEqual(await storage(),expected); if(problem==="malformed")await page.screenshot({path:out+"/my-malformed-390.png"});
  mode="real";await page.getByRole("button",{name:"Попробовать ещё раз"}).click();await ready();
 }
 mode="empty";await focus();await page.getByText("Материал больше недоступен",{exact:true}).first().waitFor();
 assert.equal(await page.getByText("Материал больше недоступен",{exact:true}).count(),2);assert.deepEqual(await storage(),expected);await page.screenshot({path:out+"/my-complete-empty-390.png"});
 mode="real";await focus();await ready();
 await guest.setOffline(true);await page.getByRole("heading",{name:"Не удалось открыть каталог"}).waitFor();assert.deepEqual(await storage(),expected);
 await guest.setOffline(false);await ready();
 // Actual mutation/restore of exact synthetic fixture, never real content.
 await patch("places",ids.a,{...restorePlace,title:"DEV26 Renamed Place",slug:"dev26-renamed-place"});placeChanged=true;
 await patch("routes",ids.route,{...ids.routeData,status:"hidden"});routeChanged=true;
 const changed=await fetch(base.origin+api).then(r=>r.json());assert(changed.some(x=>x.kind==="place"&&x.id===String(ids.a)&&x.title==="DEV26 Renamed Place"));assert(!changed.some(x=>x.kind==="route"&&x.id===String(ids.route)));
 await focus();const renamed=page.getByRole("link",{name:"DEV26 Renamed Place",exact:true});await renamed.waitFor();assert.equal(await renamed.getAttribute("href"),"/places/dev26-renamed-place");
 await page.getByText("Материал больше недоступен",{exact:true}).waitFor();assert.equal(await page.getByRole("link",{name:ids.placeTitle,exact:true}).count(),0);assert.deepEqual(await storage(),expected);await page.screenshot({path:out+"/my-actual-revalidation-390.png"});
 await patch("routes",ids.route,ids.routeData);routeChanged=false;
 await patch("places",ids.a,restorePlace);placeChanged=false;
 await focus();await ready();
 await page.addScriptTag({path:"/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/design-evolution/NIGHT2/axe.min.js"});
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  const errors=await page.locator("#saved").evaluate(async el=>(await axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.html)})));
  assert.equal(errors.length,0,JSON.stringify(errors));
  await page.screenshot({path:out+"/my-"+width+".png"});
 }
 assert(requestCount>=10);assert.deepEqual(await storage(),expected);
 const restored=await fetch(base.origin+api).then(r=>r.json());assert.deepEqual(restored,wire);
 console.log("DEV26 actual synthetic browser: actual Place/Route save typed collision, malformed/duplicate/extra/oversize/503/offline vs complete empty, refs unchanged and no cookie/referrer/query/body, actual rename/unpublish/restore, 4 widths axe PASS.");
}finally{
 // Recover original synthetic fixture even if a browser assertion fails.
 if(routeChanged)await patch("routes",ids.route,ids.routeData);
 if(placeChanged)await patch("places",ids.a,restorePlace);
 await guest.close();await staff.close();await b.close();
}
