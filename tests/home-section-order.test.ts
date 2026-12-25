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
