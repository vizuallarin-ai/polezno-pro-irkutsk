import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const home=readFileSync(new URL("../components/home/soft-heritage-home.tsx",import.meta.url),"utf8");
test("home has one intentional editorial section sequence and direct scenario transitions",()=>{
 const markers=['data-home-section="hero"','data-home-section="author"','data-home-section="scenarios"','<HomeFreshness','data-home-section="passport"','data-home-section="baikal"','data-home-section="business"','data-home-section="contact"'];
 const offsets=markers.map(m=>home.indexOf(m));assert(offsets.every(x=>x>=0));
 assert.deepEqual([...offsets].sort((a,b)=>a-b),offsets);
 for(const href of ["/discover/guest","/discover/local","/events","/map?filter=guided","/explore","/passport","/contact"])assert(home.includes(href),href);
 for(const duplicate of ["<EditorialPhotoGrid","<PlacesPreviewSection","<SouvenirsPreviewSection","<PassportMediaSection",'id="home-stories"',"styles.scenarioLinks"])assert(!home.includes(duplicate),duplicate);
 const freshness=readFileSync(new URL("../components/home/home-freshness.tsx",import.meta.url),"utf8");
 assert.match(freshness,/<EditorialCardAction href="\/updates">Смотреть всё<\/EditorialCardAction>/u);
 assert(!freshness.includes('href="/press"'));assert(!freshness.includes('href="/explore"'));
});

test("current-updates aligns its content grid, reserves scroller shadow bleed and retains 16px mobile gutter",()=>{
 const freshness=readFileSync(new URL("../components/home/home-freshness.module.css",import.meta.url),"utf8");
 const homeCSS=readFileSync(new URL("../components/home/soft-heritage-home.module.css",import.meta.url),"utf8");
 const globals=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
 assert.match(homeCSS,/\.hero,\.scenarios,[^{}]+\{width:var\(--page-width\)/u);
 assert.match(globals,/--page-width:\s*min\(calc\(100% - var\(--page-gutter\) \* 2\)/u);
 assert.match(freshness,/\.section\{[^{}]+width:var\(--page-width\)/u);
 assert.match(freshness,/\.section\{width:calc\(100% - 2rem\)\}/u);
 assert.match(freshness,/\.track\{grid-auto-columns:92%\}/u);
 assert.match(freshness,/overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory/u);
 assert.match(freshness,/--shadow-room:12px/u);
 assert.match(freshness,/margin-inline:calc\(-1 \* var\(--shadow-room\)\)/u);
 assert.match(freshness,/padding:var\(--shadow-room\) var\(--shadow-room\) 24px/u);
 assert.match(freshness,/scroll-padding-inline:var\(--shadow-room\)/u);
 assert.match(freshness,/scrollbar-width:none/u);
});
test("remaining portrait visual uses a short label; text-led cards cannot clip native copy",()=>{
 const card=readFileSync(new URL("../components/visual/editorial-card.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../components/visual/editorial-card.module.css",import.meta.url),"utf8");
 assert(card.includes('<span>Фото</span>'));assert(!card.includes('<span>Фотоматериал</span>'));
 assert.match(css,/\.textCard\{min-block-size:clamp\(/u);
 assert.match(css,/\.textCard\{min-block-size:0\}/u);
 assert(!/line-clamp/u.test(css));assert.match(css,/text-decoration:none/u);
});
