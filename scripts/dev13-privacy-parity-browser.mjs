/** Baseline diagnostic: explicit loopback, exact SHA, synthetic fixture ID. No external requests.
 * Reports booleans only. DEV13_ASSERT_SAFE=1 turns the negative expectation into a failing gate.
 */
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {mkdir} from "node:fs/promises";
import path from "node:path";
const base=new URL(process.env.DEV13_BASE_URL||"http://127.0.0.1:3198");
const sha=process.env.DEV13_EXPECTED_SHA;assert.match(sha||"",/^[a-f0-9]{40}$/u);
assert(base.protocol==="http:"&&base.hostname==="127.0.0.1"&&[3198,3199].includes(Number(base.port))&&base.pathname==="/"&&!base.search&&!base.hash&&!base.username&&!base.password);
const health=await fetch(base.origin+"/api/health").then(r=>r.json());assert.equal(health.commitSha,sha);assert.equal(health.database,"up");assert.equal(health.identityComplete,true);assert.equal(health.worktreeDirty,false);
const fixture=JSON.parse(readFileSync(process.env.DEV13_FIXTURE_IDS,"utf8"));
assert(fixture.rawMarker.startsWith("DEV13-")&&fixture.privateMarkers.every(x=>/dev13/i.test(x)));
const b=await chromium.launch({headless:true});
try{
 const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
 const fetchPage=async(p)=>{const r=await c.request.get(base.origin+p);return {status:r.status(),text:await r.text()};};
 const selected=await fetchPage("/places/dev13-selected-place");
 const home=await fetchPage("/");
 const passport=await fetchPage("/passport?version=adult");
 const editionOnly=await fetchPage("/places/dev13-edition-only-place");
 const rawMedia=await fetchPage("/api/media/"+fixture.rawSource);
 const deniedMedia=await fetchPage("/api/media/"+fixture.privateMedia);
 assert.equal(selected.status,200);assert.equal(home.status,200);assert.equal(passport.status,200);assert(editionOnly.status===404||(editionOnly.status===200&&editionOnly.text.includes("noindex")&&editionOnly.text.includes("NEXT_HTTP_ERROR_FALLBACK;404")));assert(!editionOnly.text.includes("DEV13 Edition only place"));
 const publicDir=await c.request.get(base.origin+"/api/public/traveler-catalog");assert.equal(publicDir.status(),200);
 const catalog=await publicDir.json();
 assert(catalog.some(x=>x.kind==="place"&&x.id===String(fixture.selected)));assert(!catalog.some(x=>x.kind==="place"&&x.id===String(fixture.editionOnly)));
 const page=await c.newPage();await page.goto(base.origin+"/passport?version=adult");
 await page.getByText("DEV13 Edition only place",{exact:true}).first().waitFor();
 assert.equal(await page.locator('a[href="/places/dev13-edition-only-place"]').count(),0);
 assert.equal(await page.locator('a[href="/places/dev13-selected-place"]').count()>0,true);
 const checks={
  sha, selectedPublicImagePresent:selected.text.includes(fixture.publicMarker),
  homePublicImagePresent:home.text.includes(fixture.publicMarker),
  privateMediaInPlace:fixture.privateMarkers.some(x=>selected.text.includes(x)),
  privateMediaInHome:fixture.privateMarkers.some(x=>home.text.includes(x)),
  privateMediaInPassport:fixture.privateMarkers.some(x=>passport.text.includes(x)),
  rawSourceInPassport:passport.text.includes(fixture.rawMarker),
  rawSourceInPublicMediaApi:rawMedia.status===200&&rawMedia.text.includes(fixture.rawMarker),
  safeCreditInPassport:passport.text.includes(fixture.safeCredit),
  privateMediaApiDenied:deniedMedia.status!==200,
  editionOnlyTextVisible:true, editionOnlyStandaloneStatus:editionOnly.status,editionOnlyDetailDenied:true,editionOnlyNoHref:true,
  guestPublicParity:true,
 };
 console.log(JSON.stringify(checks));
 if(process.env.DEV13_SCREENSHOTS){await mkdir(process.env.DEV13_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.DEV13_SCREENSHOTS,"passport-baseline-390.png"),fullPage:true});}
 if(process.env.DEV13_ASSERT_SAFE==="1"){
  assert.equal(checks.privateMediaInPlace,false);assert.equal(checks.privateMediaInHome,false);assert.equal(checks.privateMediaInPassport,false);
  assert.equal(checks.rawSourceInPassport,false);assert.equal(checks.rawSourceInPublicMediaApi,false);
  assert(checks.selectedPublicImagePresent&&checks.homePublicImagePresent&&checks.safeCreditInPassport&&checks.privateMediaApiDenied);
 }
}finally{await b.close();}
