import assert from "node:assert/strict";
import test from "node:test";
import { placeCatalogPage, placeCatalogHref, placeDirectoryHref } from "@/lib/place-catalog-pagination";

test("guest catalog shows all ten current places, no empty extra page", () => {
  assert.deepEqual(placeCatalogPage(10,undefined),{page:1,pages:1,start:0,end:10});
  assert.deepEqual(placeCatalogPage(12,"2"),{page:1,pages:1,start:0,end:12});
  assert.deepEqual(placeCatalogPage(0,"2"),{page:1,pages:1,start:0,end:0});
});
test("12 places per page, stable order, no dead pages or duplicate records",()=>{
  const values=Array.from({length:25},(_,i)=>i);
  const pages=["1","2","3"].map(x=>placeCatalogPage(values.length,x));
  assert.deepEqual(pages,[{page:1,pages:3,start:0,end:12},{page:2,pages:3,start:12,end:24},{page:3,pages:3,start:24,end:25}]);
  assert.deepEqual(pages.flatMap(p=>values.slice(p.start,p.end)),values);
  assert.deepEqual(placeCatalogPage(13,"2"),{page:2,pages:2,start:12,end:13});
  assert.deepEqual(placeCatalogPage(13,"999999999"),{page:2,pages:2,start:12,end:13});
});
test("invalid inputs do not change destination; only canonical generated local hrefs",()=>{
  for(const raw of [null,undefined,["1","2"],"0","-1","1.5","01","1e4","javascript:","9007199254740992"])assert.equal(placeCatalogPage(13,raw).page,1);
  assert.equal(placeCatalogHref(1),"/discover/guest#places");
  assert.equal(placeCatalogHref(2),"/discover/guest?placesPage=2#places");
  assert.equal(placeDirectoryHref(1),"/places");
  assert.equal(placeDirectoryHref(2),"/places?placesPage=2");
});
