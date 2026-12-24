/** Read-only DEV-05 acceptance against an isolated exact local candidate.
 * Supply disposable QA accounts through environment: DEV05_OWNER_EMAIL/PASSWORD,
 * DEV05_EDITOR_EMAIL/PASSWORD, DEV05_DEVELOPER_EMAIL/PASSWORD.
 * No invitation, user creation, saved text, draft, publish or media write. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base=new URL(process.env.DEV05_BASE_URL||"http://127.0.0.1:3158");
const expected=process.env.DEV05_EXPECTED_SHA;
assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname)&&base.protocol==="http:"&&!base.username&&!base.password&&base.pathname==="/"&&!base.search&&!base.hash,"Loopback candidate only");
assert.match(expected||"",/^[a-f0-9]{40}$/,"Exact expected candidate SHA required");
const health=await fetch(new URL("/api/health",base),{redirect:"error"}).then(r=>r.json());
assert.equal(health.commitSha,expected);assert.equal(health.database,"up");assert.equal(health.worktreeDirty,false);assert.equal(health.identityComplete,true);
const report={sha:expected,anonymous:false,roles:[]};
function noStore(headers){assert.match(headers["cache-control"]||"",/private.*no-store/i);assert.match(headers["x-robots-tag"]||"",/noindex/i)}
const anon=await fetch(new URL("/api/admin/page-fields",base),{redirect:"manual"});assert.equal(anon.status,401);const body=await anon.json();assert.equal(body.fields,undefined);noStore(Object.fromEntries(anon.headers));report.anonymous=true;
const browser=await chromium.launch({headless:true,...(process.env.DEV05_BROWSER_EXECUTABLE?{executablePath:process.env.DEV05_BROWSER_EXECUTABLE}:{})});
try{
 for(const [role,prefix] of [["admin","OWNER"],["editor","EDITOR"],["developer","DEVELOPER"]]){
  const email=process.env[`DEV05_${prefix}_EMAIL`],password=process.env[`DEV05_${prefix}_PASSWORD`];assert.ok(email&&password,`Missing disposable ${role} fixture`);
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  try{
   const login=await context.request.post(new URL("/api/users/login",base).href,{data:{email,password},maxRedirects:0});assert.equal(login.status(),200,`Login failed for ${role}`);
   const loginData=await login.json();assert.ok(loginData?.user?.role===role&&loginData.user.collection==="users",`Fixture role mismatch: ${role}`);
   const response=await context.request.get(new URL("/api/admin/page-fields",base).href,{maxRedirects:0});assert.equal(response.status(),200);noStore(response.headers());
   const data=await response.json();const fields=data.fields;assert.ok(data.ok&&Array.isArray(fields));assert.equal(fields.filter(f=>f.owner.slug==="public-headings").length,341);assert.equal(fields.filter(f=>f.state==="inactive").length,13);
   assert.ok(!JSON.stringify(fields).match(/submittedBy(?:Name|Email|Contact)|leadNotificationEmail|providerRawResponse|"default":|"value":|"password":/i));
   assert.equal(fields.some(f=>f.owner.slug==="navigation"),role!=="editor");assert.equal(fields.some(f=>f.owner.slug==="places"),true);assert.equal(fields.length,role==="editor"?497:552);
   const target=fields.find(f=>f.id==="home_hero_title");assert.equal(target.edit,"/admin/globals/public-headings");assert.ok(target.locations.some(l=>l.routeTemplate==="/"&&l.anchor==="hero-title"));
   const page=await context.newPage();await page.goto(new URL(target.edit,base).href);await page.getByText("Место на сайте: /#hero-title.",{exact:false}).first().waitFor({timeout:30000});
   await page.goto(new URL("/",base).href);const heading=page.locator('[data-content-key="home_hero_title"]');await heading.waitFor();assert.ok((await heading.textContent()).trim());
   assert.equal(await page.locator("[data-page-field-registry]").count(),0); // no owner metadata embedded in public DOM
   if(role==="admin"){
    const special=fields.find(f=>f.id==="contact_chrome_24");assert.equal(special.state,"registered");assert.equal(special.locations.length,4);
    for(const location of special.locations){await page.goto(new URL(location.routeTemplate,base).href);await page.locator("[data-content-key=contact_chrome_24]").waitFor();}
   }
   report.roles.push({role,fields:fields.length,adminLocationHint:true,publicSlot:true});await page.close();
  }finally{await context.close();}
 }
}finally{await browser.close()}
console.log(JSON.stringify(report));
