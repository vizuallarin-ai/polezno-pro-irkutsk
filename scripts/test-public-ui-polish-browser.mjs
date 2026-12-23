/** Browser regression for the public UI's reading hierarchy, touch targets and fixed utilities.
 * Uses only a loopback QA origin and GET/HEAD. It never submits forms or writes CMS data.
 */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {writeFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.QA_PLAYWRIGHT_PATH || "playwright");
const base=new URL(process.env.BASE_URL || "http://127.0.0.1:3157");
assert.equal(base.protocol,"http:");
assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname));
assert.equal(base.pathname,"/");
assert.ok(!base.username&&!base.password&&!base.search&&!base.hash);
const out=process.env.QA_SCREENSHOT_DIR;
if(out) mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH,headless:true}:{headless:true});
const report={sha:"",rows:[]};
const screenshot=async(p,n)=>{if(out)await p.screenshot({path:join(out,n+".jpg"),type:"jpeg",quality:86,animations:"disabled"})};
const formPages=[
  ["/business?taskType=partner_program",'form:has(select[name="taskType"])'],
  ["/contact","form#contact-lead-form"],
  ["/explore/photos/submit","main form"],
  ["/souvenirs/submit-maker","main form"]
];
const utilitiesVisible=()=>[...document.querySelectorAll(".sh-floating-contact-button,.sh-scroll-to-top")].filter(el=>!el.closest("[inert]")&&getComputedStyle(el).pointerEvents!=="none"&&getComputedStyle(el).visibility!=="hidden").length;
const assertNoHorizontalOverflow=async(page,w)=>assert.ok(await page.evaluate(width=>document.documentElement.scrollWidth<=width+1&&document.body.scrollWidth<=width+1,w));
try {
  const h=await (await fetch(new URL("/api/health",base))).json();
  assert.equal(h.database,"up");report.sha=h.commitSha;
  if(process.env.QA_SHA) assert.equal(report.sha,process.env.QA_SHA);
  for(const w of [320,390,768,1440]){
    const height=w<800?844:900;
    const c=await browser.newContext({viewport:{width:w,height},isMobile:w<800,hasTouch:w<800,serviceWorkers:"block"}),page=await c.newPage();
    await c.route("**/*",route=>new URL(route.request().url()).origin===base.origin&&["GET","HEAD"].includes(route.request().method())?route.continue():route.abort());
    const visit=async(path)=>{await page.goto(new URL(path,base).href,{waitUntil:"load"});await page.evaluate(()=>document.fonts.ready)};
    await visit("/search?q="+encodeURIComponent("Мавританский замок"));
    const title=page.locator("main .sh-search-result-primary").first();await title.waitFor();
    await page.keyboard.press("Tab");await title.focus();
    const hierarchy=await title.evaluate(el=>{const s=getComputedStyle(el);return {size:parseFloat(s.fontSize),weight:Number(s.fontWeight),height:el.getBoundingClientRect().height,outline:s.outlineStyle,underlined:s.textDecorationLine.includes("underline")}});
    assert.ok(hierarchy.size>=18&&hierarchy.size<=22&&hierarchy.weight>=600&&hierarchy.height>=44&&hierarchy.underlined&&hierarchy.outline!=="none",JSON.stringify(hierarchy));
    const links=await page.locator("main .sh-search-related-link").evaluateAll(els=>els.slice(0,3).map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height}}));
    assert.ok(links.length>=2&&links.every((r,i)=>r.height>=44&&(!i||r.top>=links[i-1].bottom-1)),JSON.stringify(links));
    await assertNoHorizontalOverflow(page,w);await screenshot(page,"polish-search-"+w);
    await visit("/places/mauritanian-castle-irkutsk");await page.getByRole("button",{name:"Сохранить у себя",exact:true}).click();
    await page.getByRole("button",{name:"Сохранено у меня",exact:true}).waitFor();
    await page.locator('[data-traveler-save] a[href="/my"]').click();await page.getByRole("heading",{name:"Мой Иркутск",exact:true}).waitFor();
    const remove=page.getByRole("button",{name:/^Убрать:/});const clear=page.getByRole("button",{name:"Очистить список",exact:true});
    await remove.waitFor();await clear.waitFor();
    const sizes=[await remove.boundingBox(),await clear.boundingBox()].map(r=>[r.width,r.height]);
    assert.ok(sizes.every(([width,height])=>width>=44&&height>=44),JSON.stringify(sizes));
    await assertNoHorizontalOverflow(page,w);await screenshot(page,"polish-my-"+w);
    await remove.click();await page.getByText("Запись убрана из списка.").waitFor();
    report.rows.push({w,hierarchy,relatedRows:links.length,hitAreas:sizes,individualRemoval:true});
    for(const [path,selector] of formPages){
      await visit(path);const form=page.locator(selector).first();await form.waitFor();
      const choices=form.locator("select");
      const field=await choices.count()?choices.last():form.locator('textarea,input:not([type=hidden]):not([tabindex="-1"])').last();
      await field.evaluate((el,h)=>window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-(h-70),behavior:"instant"}),height);
      await page.waitForFunction(()=>[...document.querySelectorAll(".sh-floating-contact-button,.sh-scroll-to-top")].every(el=>el.closest("[inert]")||getComputedStyle(el).pointerEvents==="none"));
      await page.waitForTimeout(330);
      const measured=await field.evaluate(el=>{
        const r=el.getBoundingClientRect(), x=r.x+r.width/2,y=Math.max(0,Math.min(innerHeight-1,r.y+r.height/2)),hit=document.elementFromPoint(x,y);
        const hidden=[...document.querySelectorAll(".sh-floating-contact-button,.sh-scroll-to-top")].every(b=>b.closest("[inert]")||getComputedStyle(b).pointerEvents==="none");
        return {marked:el.form?.hasAttribute("data-action-form")??false,fieldInteracts:hit===el||el.contains(hit),utilitiesHidden:hidden,vertical:innerHeight};
      });
      assert.ok(measured.marked&&measured.fieldInteracts&&measured.utilitiesHidden,JSON.stringify({w,path,measured}));
      if(path.startsWith("/business")){
        await screenshot(page,"polish-partner-"+w);
        // Outside an action form, utilities still exist and are usable. Focusing a form
        // without scrolling also hides the fixed controls until focus leaves.
        await field.evaluate(el=>el.blur());
        const outside=await form.evaluate(f=>Math.min(900,window.scrollY+f.getBoundingClientRect().top-innerHeight-150));
        assert.ok(outside>600,"Expected a real non-form stretch of the business page");
        await page.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),outside);
        await page.waitForFunction(utilitiesVisible);
        await field.evaluate(el=>el.focus({preventScroll:true}));
        await page.waitForFunction(()=>[...document.querySelectorAll(".sh-floating-contact-button,.sh-scroll-to-top")].every(el=>el.closest("[inert]")||getComputedStyle(el).pointerEvents==="none"));
        await field.evaluate(el=>el.blur());await page.waitForFunction(utilitiesVisible);
        measured.utilityReturnsOutsideForm=true;measured.focusGuard=true;
      }
      report.rows.push({w,path,...measured});
    }
    await c.close();
  }
} finally {
  await browser.close();
  if (out) writeFileSync(join(out,"ui-polish.json"),JSON.stringify(report,null,2));
}
console.log(JSON.stringify({sha:report.sha,scenarios:report.rows.length}));
