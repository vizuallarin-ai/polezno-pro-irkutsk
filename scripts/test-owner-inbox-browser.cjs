const { chromium }=require('C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright');
const assert=require("node:assert/strict");
const origin="http://127.0.0.1:3174";
const password="Local-fake-notification-fixture-20261224!";
const pause=(n)=>new Promise(r=>setTimeout(r,n));
(async()=>{
 const browser=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true,args:["--disable-gpu"]});
 try {
  const anonymous=await browser.newContext();
  await anonymous.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const health=await anonymous.request.get(origin+"/api/health",{timeout:180000});
  assert.equal(health.status(),200);
  assert.equal((await health.json()).database,"up");
  assert.equal((await anonymous.request.get(origin+"/api/admin/owner-inbox",{timeout:180000})).status(),403);
  const event={name:"Synthetic browser event",contact:"synthetic-browser@example.invalid",email:"synthetic-browser@example.invalid",requestType:"event_interest",sourceType:"event",source:"event",sourceBlock:"event-cta",message:"Synthetic event browser request",consentAccepted:true,_formStartedAt:Date.now()-4000};
  const submitted=await anonymous.request.post(origin+"/api/public/leads",{data:event,headers:{referer:origin+"/events"},timeout:180000});
  assert.equal(submitted.status(),200,await submitted.text());
  const leadId=(await submitted.json()).id;
  await anonymous.close();
  for(const role of ["editor","developer","owner"]){
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"allow"});
   await context.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   const login=await context.request.post(origin+"/api/users/login",{data:{email:role+"-owner-inbox@example.invalid",password},timeout:180000});
   assert.equal(login.status(),200);
   const get=await context.request.get(origin+"/api/admin/owner-inbox",{timeout:180000});
   if(role!=="owner"){assert.equal(get.status(),403);const reject=await context.request.post(origin+"/api/admin/owner-inbox",{headers:{origin},data:{leadId}});assert.equal(reject.status(),403);await context.close();continue;}
   assert.equal(get.status(),200);assert.equal((await get.json()).unread,1);
   const page=await context.newPage();
   await page.addInitScript(()=>{window.badgeCalls=[];const m=window.matchMedia.bind(window);window.matchMedia=q=>q==="(display-mode: standalone)"?{matches:true,media:q,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return true}}:m(q);Object.defineProperty(navigator,"setAppBadge",{value:async count=>window.badgeCalls.push(count)});Object.defineProperty(navigator,"clearAppBadge",{value:async()=>window.badgeCalls.push("clear")});});
   const shell=await page.goto(origin+"/owner-control/inbox",{waitUntil:"domcontentloaded",timeout:180000});
   assert.equal(shell.status(),200);
   assert.match(shell.headers()["cache-control"],/no-store/);
   await page.getByRole("heading",{name:"Уведомления о заявках (1 новых)"}).waitFor({timeout:180000});
   assert.equal(await page.locator('a[href="/admin/collections/leads/'+leadId+'"]').count(),1);
   assert(!await page.content().then(s=>s.includes("synthetic-browser@example.invalid")));
   const manifestHref=await page.locator('link[rel="manifest"]').getAttribute("href");assert.equal(manifestHref,"/owner-control/manifest.webmanifest");
   const manifest=await (await context.request.get(origin+manifestHref)).json();assert.equal(manifest.scope,"/owner-control/");assert.equal(manifest.start_url,"/owner-control/inbox");
   await page.waitForFunction(()=>window.badgeCalls.includes(1),{timeout:30000});
   await page.getByRole("button",{name:"Отметить прочитанным"}).click();
   await page.getByRole("heading",{name:"Уведомления о заявках (0 новых)"}).waitFor({timeout:30000});
   await page.waitForFunction(()=>window.badgeCalls.at(-1)==="clear",{timeout:30000});
   const registration=await page.evaluate(async()=>{for(let i=0;i<30;i++){const rs=await navigator.serviceWorker.getRegistrations();const scoped=rs.find(r=>new URL(r.scope).pathname==="/owner-control/");if(scoped)return {scope:scoped.scope,caches:await caches.keys()};await new Promise(r=>setTimeout(r,200));}return null;});
   assert(registration);assert.equal(new URL(registration.scope).pathname,"/owner-control/");assert.deepEqual(registration.caches,[]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
   await page.screenshot({path:"D:/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224-owner-390.png",fullPage:true});
   await context.close();
  }
  console.log("OWNER_INBOX_HTTP_BROWSER_PASS: actual REST lead, role auth/denies, owner shell, no-store, scope, mocked badging, real ack, no private cache");
 }finally{await browser.close();}
})().catch(err=>{console.error(err.message);process.exit(1)});
