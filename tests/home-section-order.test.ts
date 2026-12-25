import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const home=readFileSync(new URL("../components/home/soft-heritage-home.tsx",import.meta.url),"utf8");
test("home has one intentional editorial section sequence and direct source transitions",()=>{
 const markers=['data-home-section="hero"','data-home-section="author"','data-home-section="scenarios"','<HomeFreshness','data-home-section="passport"','data-home-section="baikal"','data-home-section="business"','data-home-section="contact"'];
 const offsets=markers.map(m=>home.indexOf(m));assert(offsets.every(x=>x>=0));
 assert.deepEqual([...offsets].sort((a,b)=>a-b),offsets);
 for(const href of ["/discover/guest#places","/explore/photos","/souvenirs","/press","/explore","/passport","/contact"])assert(home.includes(href),href);
 for(const duplicate of ["<EditorialPhotoGrid","<PlacesPreviewSection","<SouvenirsPreviewSection","<PassportMediaSection","id=\"home-stories\""])assert(!home.includes(duplicate),duplicate);
});

test("current-updates uses master home width on desktop and retains 16px mobile gutter and controlled track",()=>{
 const freshness=readFileSync(new URL("../components/home/home-freshness.module.css",import.meta.url),"utf8");
 const homeCSS=readFileSync(new URL("../components/home/soft-heritage-home.module.css",import.meta.url),"utf8");
 const globals=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
 assert.match(homeCSS,/\.hero,\.scenarios,[^{}]+\{width:var\(--page-width\)/u);
 assert.match(globals,/--page-width:\s*min\(calc\(100% - var\(--page-gutter\) \* 2\)/u);
 assert.match(freshness,/\.section\{width:var\(--page-width\)/u);
 assert.match(freshness,/@media\(max-width:600px\)\{\.section\{width:calc\(100% - 2rem\)\}\.track\{grid-auto-columns:92%\}/u);
 assert.match(freshness,/overflow-x:auto;scroll-snap-type:x mandatory/u);assert.match(freshness,/scrollbar-width:none/u);
});
test("shared portrait preview label is short for narrow cards",()=>{
 const card=readFileSync(new URL("../components/visual/editorial-card.tsx",import.meta.url),"utf8");
 assert(card.includes('<span>Фото</span>'));assert(!card.includes('<span>Фотоматериал</span>'));
});
