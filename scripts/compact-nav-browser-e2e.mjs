/** §33.6 read-only browser gate. Local disposable exact artifact only. */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.COMBINED_PLAYWRIGHT_MODULE||"playwright");
import {mkdir} from "node:fs/promises";
const base=new URL(process.env.NAV_BASE_URL||"http://127.0.0.1:3240/");
assert.equal(base.protocol,"http:");assert.equal(base.hostname,"127.0.0.1");assert.equal(base.pathname,"/");assert(!base.search&&!base.hash&&!base.username&&!base.password);assert(Number(base.port)>=3200);
const expected=process.env.NAV_EXPECTED_SHA;assert.match(expected||"",/^[a-f0-9]{40}$/);
const health=await fetch(new URL("api/health",base)).then(r=>r.json());
assert.equal(health.commitSha,expected);assert.equal(health.identityComplete,true);assert.equal(health.worktreeDirty,false);assert.equal(health.database,"up");
const screenshotDir=process.env.NAV_SCREENSHOTS;if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.COMBINED_BROWSER_EXECUTABLE?{executablePath:process.env.COMBINED_BROWSER_EXECUTABLE}:{}),args:["--disable-gpu"]});
const names=["Паспорт","Иркутск","Байкал","На память"];
const club="https://boosty.to/polezno_irkutsk";
const expectHref=async(locator,href)=>assert.equal(await locator.getAttribute("href"),href);
async function verifyMenu(scope){
 const labels=["Куда пойти","Самостоятельно","Жителям и гостям"];
 for(const label of labels)await scope.getByRole("heading",{name:label,exact:true}).waitFor();
 for(const [label,href] of [["Экскурсии с гидом","/map?filter=guided"],["Мероприятия","/events"],["Готовые маршруты","/map?filter=self-guided"],["Достопримечательности","/discover/guest#places"],["Истории города","/explore"],["Фотоархив","/explore/photos"],["Для иркутян","/discover/local"],["Для гостей города","/discover/guest"]]) await expectHref(scope.getByRole("link",{name:label,exact:true}),href);
 assert.equal(await scope.getByRole("link",{name:"Все прогулки и маршруты",exact:true}).count(),0);
 const external=scope.getByRole("link",{name:/Клуб отчаянных краеведов/});await expectHref(external,club);assert.equal(await external.getAttribute("target"),"_blank");assert.match(await external.getAttribute("rel"),/noopener/);assert.match(await external.innerText(),/Клуб/);
}
async function firstClick(page,desktop,label,href,inside=false){
 await page.goto(base.href);
 const header=page.locator("header.sh-site-header"),open=header.getByRole("button",{name:"Открыть меню"});
 if(!desktop){await open.click();}
 const main=desktop?header.getByRole("navigation",{name:"Основная навигация"}):page.getByRole("dialog").getByRole("navigation",{name:"Основная навигация"});
 if(inside){
  const group=typeof inside==="string"?inside:"Иркутск";
  if(desktop)await main.getByRole("button",{name:group,exact:true}).click();
  else await main.locator("summary").filter({hasText:group}).click();
 }
 await main.getByRole("link",{name:label,exact:true}).click();
 await page.waitForURL(url=>url.pathname+url.search+url.hash===new URL(href,base).pathname+new URL(href,base).search+new URL(href,base).hash,{timeout:30000});
}
try{
 for(const width of [1920,1440,1300,1280,768,390,320]){
  const desktop=width>=1280;
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:!desktop,isMobile:!desktop});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base.origin&&["GET","HEAD"].includes(r.request().method())?r.continue():r.abort());
  const page=await context.newPage();await page.goto(base.href);
  const archive=page.locator('a[href="/updates"]').filter({hasText:"Смотреть всё"});assert(await archive.first().count()>0);assert(await page.locator('footer a[href="/press"]').count()>0);
  const header=page.locator("header.sh-site-header");await header.waitFor();assert.equal(await page.locator("#home-places").count(),1);
  const my=header.getByRole("link",{name:"Мой Иркутск",exact:true});assert(await my.isVisible());await expectHref(my,"/my");
  const search=header.getByRole("link",{name:"Поиск по сайту"});assert(await search.isVisible());await expectHref(search,"/search");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"header overflow "+width);
  if(screenshotDir)await page.screenshot({path:screenshotDir+"/nav-header-"+width+".png"});
  if(desktop){
   const main=header.getByRole("navigation",{name:"Основная навигация"});
   assert.deepEqual(await main.locator(":scope > a, :scope > div > button").allTextContents(),names);
   const passportTrigger=main.getByRole("button",{name:"Паспорт",exact:true});await passportTrigger.focus();await page.keyboard.press("Enter");
   assert.equal(await passportTrigger.getAttribute("aria-expanded"),"true");
   const passportPanel=page.locator("#site-mega-menu-passport");
   await expectHref(passportPanel.getByRole("link",{name:"О паспорте",exact:true}),"/passport");
   await expectHref(passportPanel.getByRole("link",{name:"Где поставить печать",exact:true}),"/passport#partners");
   const passportBounds=await passportPanel.boundingBox();assert(passportBounds&&passportBounds.x>=0&&passportBounds.x+passportBounds.width<=width+1,"passport dropdown overflow "+width);
   await page.keyboard.press("Escape");assert.equal(await passportTrigger.getAttribute("aria-expanded"),"false");assert(await passportTrigger.evaluate(el=>document.activeElement===el));
   const trigger=main.getByRole("button",{name:"Иркутск",exact:true});await trigger.focus();await page.keyboard.press("Enter");
   assert.equal(await trigger.getAttribute("aria-expanded"),"true");
   const panel=page.locator("#site-mega-menu-irkutsk");await verifyMenu(panel);
   const bounds=await panel.boundingBox();assert(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1,"dropdown overflow "+width);
   if(screenshotDir)await page.screenshot({path:screenshotDir+"/nav-irkutsk-"+width+".png"});
   await page.keyboard.press("Escape");assert.equal(await trigger.getAttribute("aria-expanded"),"false");assert(await trigger.evaluate(el=>document.activeElement===el));
   await trigger.click();await page.mouse.click(8,800);assert.equal(await trigger.getAttribute("aria-expanded"),"false");
   await main.getByRole("button",{name:"На память",exact:true}).click();
   const keepsakes=page.locator("#site-mega-menu-keepsakes");await expectHref(keepsakes.getByRole("link",{name:"Иркутский мерч и сувениры"}),"/souvenirs");await expectHref(keepsakes.getByRole("link",{name:"AR-открытки"}),"/ar-postcards");
   await page.keyboard.press("Escape");
  }else{
   await page.evaluate(()=>window.scrollTo(0,600));await page.waitForTimeout(420);await page.evaluate(()=>window.scrollTo(0,240));await page.waitForTimeout(420);
   await page.locator('header[data-hidden="false"]').waitFor();const scrollBefore=await page.evaluate(()=>window.scrollY);
   const opener=header.getByRole("button",{name:"Открыть меню"});await opener.click();
   const dialog=page.getByRole("dialog",{name:"Навигация по сайту"});await dialog.waitFor();
   const main=dialog.getByRole("navigation",{name:"Основная навигация"});
   assert.deepEqual(await main.locator("[data-mobile-entry] > a,[data-mobile-entry] > details > summary").allTextContents(),names);
   await expectHref(dialog.getByRole("link",{name:"Мой Иркутск",exact:true}),"/my");await expectHref(dialog.getByRole("link",{name:"Поиск",exact:true}),"/search");
   await expectHref(dialog.getByRole("link",{name:"Связаться с Алёной",exact:true}),"/contact");
   await main.locator("[data-mobile-entry=passport] summary").click();
   await expectHref(main.getByRole("link",{name:"О паспорте",exact:true}),"/passport");
   await expectHref(main.getByRole("link",{name:"Где поставить печать",exact:true}),"/passport#partners");
   await main.locator("summary").filter({hasText:"Иркутск"}).click();await verifyMenu(main);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   if(screenshotDir)await page.screenshot({path:screenshotDir+"/nav-irkutsk-"+width+".png"});
   await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert(await opener.evaluate(el=>document.activeElement===el));assert(Math.abs(await page.evaluate(()=>window.scrollY)-scrollBefore)<=2,"drawer changed page scroll "+width);
  }
  if(width===1440||width===390){
   for(const [label,href,inside] of [["О паспорте","/passport","Паспорт"],["Где поставить печать","/passport#partners","Паспорт"],["Экскурсии с гидом","/map?filter=guided",true],["Мероприятия","/events",true],["Готовые маршруты","/map?filter=self-guided",true],["Байкал","/contact?intent=baikal&sourceBlock=baikal#lead-form",false]])await firstClick(page,desktop,label,href,inside);
   await firstClick(page,desktop,"Экскурсии с гидом","/map?filter=guided",true);
   const allFilter=page.getByRole("button",{name:"Все",exact:true});await allFilter.waitFor();await allFilter.click();await page.waitForURL(url=>url.pathname==="/map"&&url.searchParams.get("filter")==="all");assert.equal(await allFilter.getAttribute("aria-pressed"),"true");
  }
  await context.close();
 }
 console.log("PASS compact four-label nav, all 3 groups, real club, prominent My/Search, first-click five scenarios, 1920/1440/1300/1280/768/390/320 and focus/overflow");
}finally{await browser.close();}