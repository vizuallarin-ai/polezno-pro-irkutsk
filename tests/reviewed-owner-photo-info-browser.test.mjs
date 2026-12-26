import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import test from "node:test";
import {build} from "esbuild";
import {chromium} from "playwright";

// Component-only browser fixture: no Next server, CMS, credentials or network.
// This proves actual open dialog semantics, not full-page visual acceptance.
test("reviewed owner information opens on tap/keyboard, returns focus, leaves other bylines visible", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const bundle = await build({
    stdin: {resolveDir:root, loader:"tsx", contents:`
      import {createRoot} from "react-dom/client";
      import {PhotoCredit} from "./components/visual/photo-credit";
      import {reviewedOwnerPhotoInfoId} from "./lib/reviewed-owner-photo-info";
      const doc = {slug:"owner-req-city-angara-bridge", status:"published", moderationStatus:"approved", permissionConfirmed:true, rightsType:"user_permission", authorName:"Илья Киселёв",sourceName:"Фотография предоставлена Алёной Ямщиковой",image:{ownerMediaId:"owner-req-city-angara-bridge", filename:"irkutsk-angara-bridge-ilya-kiselev.webp",visibility:"public",url:"/api/media/file/irkutsk-angara-bridge-ilya-kiselev.webp"}};
      const props={author:doc.authorName,sourceLabel:doc.sourceName,photoTitle:"Иркутский мост над Ангарой",reviewedOwnerPhoto:{assetId:reviewedOwnerPhotoInfoId(doc),imageSrc:doc.image.url}};
      createRoot(document.getElementById("app")).render(<><div id="approved"><PhotoCredit {...props}/></div><div id="licensed"><PhotoCredit {...props} license="CC BY 4.0"/></div><a id="linked" href="#"><PhotoCredit {...props} linked/></a></>);
    `}, bundle:true, write:false, minify:true, format:"iife", jsx:"automatic", tsconfig:`${root}tsconfig.json`, define:{"process.env.NODE_ENV":"\"production\""},
  });
  const rawCss = readFileSync(new URL("../app/design-system/soft-heritage.css", import.meta.url),"utf8");
  const creditCss = rawCss.split("\n").filter(line=>line.startsWith(".sh-public .photo-credit-")).join("\n");
  const browser = await chromium.launch({headless:true});
  try {
    for (const viewport of [{width:320,height:740}, {width:1440,height:900}]) {
      const context=await browser.newContext({viewport,hasTouch:viewport.width===320});
      await context.route("**/*",route=>route.abort());
      const page=await context.newPage();
      await page.setContent(`<style>body{--brand-shadow-rgb:16 40 53;--brand-dark:#102835;--background:white;--foreground:black;--border:#aaa;--sh-radius-control:8px;--sh-radius-panel:12px;--sh-font-interface:Arial;--sh-font-editorial:serif;--sh-wave:#1c7299} ${creditCss}</style><main class="sh-public" id="app"></main>`);
      await page.addScriptTag({content:bundle.outputFiles[0].text});
      const approved=page.locator("#approved");
      const trigger=approved.getByRole("button",{name:"Информация о фотографии. Фото: Илья Киселёв"});
      await trigger.waitFor();
      assert.equal(await approved.locator(".photo-credit-byline").count(),0);
      const bounds=await trigger.boundingBox();assert.ok(bounds && bounds.width>=44 && bounds.height>=44);
      const modal=approved.getByRole("dialog");assert.equal(await modal.isVisible(),false);
      if(viewport.width===320) await trigger.tap(); else {await trigger.focus();await trigger.press("Enter");}
      await modal.waitFor({state:"visible"});
      assert.equal(await modal.getByText("Илья Киселёв",{exact:true}).isVisible(),true);
      assert.equal(await modal.getByText("Фотография предоставлена Алёной Ямщиковой",{exact:true}).isVisible(),true);
      await page.keyboard.press("Escape");await modal.waitFor({state:"hidden"});
      assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
      await trigger.click();await modal.waitFor({state:"visible"});
      await modal.getByRole("button",{name:"Закрыть сведения о фотографии"}).click();await modal.waitFor({state:"hidden"});
      assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
      assert.equal(await page.locator("#licensed .photo-credit-byline").isVisible(),true);
      assert.equal(await page.locator("#linked .photo-credit-byline").isVisible(),true);
      assert.equal(await page.locator("#linked button,#linked dialog").count(),0);
      await context.close();
    }
  } finally {await browser.close();}
});
