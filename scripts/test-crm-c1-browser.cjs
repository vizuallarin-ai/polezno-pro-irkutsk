const {chromium}=require('C:/Users/vizua/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=new URL(process.env.C1_BASE||"http://127.0.0.1:3178/");
assert.equal(base.origin,"http://127.0.0.1:3178");assert.equal(base.pathname,"/");
const sha=process.env.C1_SHA;assert(/^[a-f0-9]{40}$/.test(sha||""));
const actor=process.env.C1_COORDINATOR;assert(["coordinator","other"].includes(actor));
const out=process.env.C1_OUT;assert(out&&out.includes("Artifacts")&&out.includes("C1"));fs.mkdirSync(out,{recursive:true});
const origin=base.origin;const pass="Synthetic-c1-local-20261224!";
const endpoint=origin+"/api/admin/coordinator-crm";
const localOnly=route=>new URL(route.request().url()).origin===origin?route.continue():route.abort();
let step="setup";
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu']});try{
 const p=await b.newPage();await p.route("**/*",localOnly);
 const health=await p.request.get(origin+"/api/health");assert.equal(health.status(),200);const h=await health.json();assert.equal(h.commitSha,sha);assert.equal(h.database,"up");
 step="public fresh event-interest submission";
 const fresh=await p.request.post(origin+"/api/public/leads",{data:{name:"Synthetic C1 browser event",contact:"c1-browser@example.invalid",email:"c1-browser@example.invalid",preferredContactMethod:"email",requestType:"event_interest",sourceType:"event",source:"event",message:"Synthetic browser request",consentAccepted:true}});assert.equal(fresh.status(),200);const {id}=await fresh.json();assert(Number.isSafeInteger(id));await p.close();
 async function login(user){
  const page=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});await page.route("**/*",localOnly);
  await page.goto(origin+"/admin",{waitUntil:"domcontentloaded"});
  await page.locator('input[name=email]').waitFor({timeout:20000});await page.locator('input[name=email]').fill(user+"-c1-fixture@example.invalid");
  await page.locator('input[name=password]').fill(pass);await page.locator('button[type=submit]').first().click();
  return page;
 }
 step="coordinator native dashboard";
 const coord=await login(actor);
 const work=coord.locator('[data-crm-workspace]');await work.waitFor({timeout:35000});
 assert.equal(await coord.locator("[data-owner-install-offer]").count(),0);
 const q=work.locator('li').filter({hasText:"№"+id}).first();await q.locator('button').waitFor();assert(!(await q.innerText()).includes("Synthetic C1 browser event"));assert(!(await q.innerText()).includes("c1-browser@example.invalid"));
 assert.equal((await coord.request.get(origin+"/api/leads")).status(),403);assert.equal((await coord.request.get(origin+"/api/users")).status(),403);assert.equal((await coord.request.get(origin+"/api/admin/owner-inbox")).status(),403);assert.equal((await coord.request.get(endpoint+"?leadId="+id)).status(),404);
 const widths=[];for(const width of [1440,390,320]){
  await coord.setViewportSize({width,height:width>=768?1000:844});await coord.evaluate(()=>document.fonts.ready);await coord.waitForTimeout(150);
  const dimensions=await work.evaluate(el=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth,workspace:el.clientWidth,scroll:el.scrollWidth,small:[...el.querySelectorAll('button')].filter(x=>x.getBoundingClientRect().height>0&&x.getBoundingClientRect().height<43.5).length}));
  assert(dimensions.documentWidth<=width+1,"coordinator document overflow");assert(dimensions.scroll<=dimensions.workspace+1,"coordinator workspace overflow");assert.equal(dimensions.small,0);widths.push(dimensions);
  if(width!==320)await coord.screenshot({path:path.join(out,"coordinator-"+width+".png")});
 }
 step="coordinator claim / follow-up";
 await coord.setViewportSize({width:390,height:844});await q.getByRole('button',{name:"Взять в работу"}).click();
 await work.locator('article').getByText("c1-browser@example.invalid",{exact:false}).first().waitFor({timeout:20000});
 const future=new Date(Date.now()+86400000);const local=new Date(future.getTime()-future.getTimezoneOffset()*60000).toISOString().slice(0,16);
 await work.locator('input[type=datetime-local]').fill(local);await work.getByRole('button',{name:"Сохранить"}).click();
 await work.getByText("Назначен контакт",{exact:false}).first().waitFor({timeout:20000});
 const d=await (await coord.request.get(endpoint+"?leadId="+id)).json();assert.deepEqual(d.history.map(x=>x.kind),["follow_up","claim"]);
 await coord.screenshot({path:path.join(out,"coordinator-detail-390.png")});
 step="owner sees same history";
 const owner=await login("owner");const ow=owner.locator('[data-crm-workspace]');await ow.waitFor({timeout:35000});
 assert.equal(await owner.locator("[data-owner-install-offer]").count(),1);
 const oq=ow.locator('li').filter({hasText:"№"+id}).first();await oq.getByRole('button',{name:"Карточка"}).click();await ow.getByText("Назначен контакт",{exact:false}).first().waitFor({timeout:20000});await ow.getByText("Принята в работу",{exact:false}).first().waitFor();
 const od=await (await owner.request.get(endpoint+"?leadId="+id)).json();assert.deepEqual(od.history,d.history);
 await owner.screenshot({path:path.join(out,"owner-1440.png")});await owner.setViewportSize({width:390,height:844});await owner.screenshot({path:path.join(out,"owner-390.png")});
 step="editor CRM denied";
 const editor=await login("editor");await editor.locator('[data-today-workspace]').waitFor({timeout:35000});assert.equal(await editor.locator('[data-crm-workspace]').count(),0);
 assert.equal((await editor.request.get(endpoint)).status(),403);assert.equal((await editor.request.get(endpoint+"?leadId="+id)).status(),403);
 step="coordinator identity/logout";
 const account=await coord.goto(origin+"/admin/account",{waitUntil:"domcontentloaded"});assert.equal(account.status(),200);
 const logout=await coord.request.post(origin+"/api/users/logout");assert.equal(logout.status(),200);assert.equal((await coord.request.get(endpoint)).status(),403);
 fs.writeFileSync(path.join(out,"browser-proof.json"),JSON.stringify({sha,leadId:id,roles:["coordinator","admin","editor"],widths,claimFollowup:true,ownerHistory:true,editorDenied:true,logoutDenied:true},null,2));
 console.log("CRM_C1_BROWSER_PASS",sha,id);
 }finally{await b.close();}})().catch(e=>{console.error("C1 failed at",step,e?.message);process.exit(1)});
